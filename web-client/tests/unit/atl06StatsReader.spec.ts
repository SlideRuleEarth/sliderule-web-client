import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createPinia, setActivePinia } from 'pinia'
import { describe, it, expect, vi } from 'vitest'

vi.mock('@/utils/fetchUtils', () => ({ fetchS3AccessCredentials: vi.fn() }))
vi.mock('@/stores/authStore', () => ({ useAuthStore: () => ({ authToken: null }) }))
vi.mock('aws4fetch', () => ({
  AwsClient: class {
    sign(url: string) {
      return { url }
    }
  }
}))

import { fillTile, listStatFiles, readStatTile, TILE_SIDE } from '@/utils/atl06StatsReader'
import { cellIdToFaceIJ } from '@/utils/s2CellGrid'
import { useS3CredentialsStore } from '@/stores/s3CredentialsStore'

describe('atl06StatsReader.fillTile', () => {
  it('places valid means at their local cell and drops fill-value means', () => {
    const ids = new BigUint64Array([0x452ad49900000000n, 0x452ad4a100000000n, 0x452ad58f00000000n])
    const heights = new Float64Array([1.25, 3.0934758785320806e38, NaN])
    const tile = { values: new Float32Array(TILE_SIDE * TILE_SIDE).fill(NaN), meanColumns: [] }
    fillTile(tile, ids, heights, 14)

    const faceIJ = new Int32Array(3)
    cellIdToFaceIJ(0x452ad499, 0, 14, faceIJ)
    const mask = TILE_SIDE - 1
    expect(tile.values[(faceIJ[1] & mask) * TILE_SIDE + (faceIJ[2] & mask)]).toBe(1.25)
    expect(tile.values.filter((v) => !Number.isNaN(v)).length).toBe(1)
  })
})

describe('ATL06 statistics Content Security Policy', () => {
  it('allows the listing and tile request origins in both deployments', async () => {
    setActivePinia(createPinia())
    useS3CredentialsStore().setCredentials('fake-access-key', 'fake-secret-key', '')
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('<ListBucketResult/>', { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
    vi.stubGlobal('fetch', fetchMock)
    try {
      await listStatFiles()
      await readStatTile('0123456789ABCDEF', 0, undefined, 'h_li_mean')

      expect(fetchMock).toHaveBeenCalledTimes(2)
      const templatePath = resolve(
        dirname(fileURLToPath(import.meta.url)),
        '../../../cloudformation/web-client.yaml'
      )
      const template = readFileSync(templatePath, 'utf8')
      const policy = template.match(/ContentSecurityPolicy: !Sub "([^"]+)"/)?.[1]
      expect(policy).toBeDefined()
      for (const domain of ['testsliderule.org', 'slideruleearth.io']) {
        const rendered = policy!.replaceAll('${DomainApex}', domain)
        const connectSrc = rendered
          .split(';')
          .find((directive) => directive.trim().startsWith('connect-src '))
          ?.trim()
          .split(/\s+/)
        for (const [url] of fetchMock.mock.calls) {
          expect(connectSrc).toContain(new URL(url).origin)
        }
        expect(rendered.length).toBeLessThanOrEqual(1783)
      }
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
