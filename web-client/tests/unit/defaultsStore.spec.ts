import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SrGenUserPresets from '@/components/SrGenUserPresets.vue'
import { useAuthStore } from '@/stores/authStore'
import { useSlideruleDefaults } from '@/stores/defaultsStore'
import { useSysConfigStore } from '@/stores/sysConfigStore'
import * as domainUtils from '@/utils/domainUtils'

const requestParams = vi.hoisted(() => ({
  getMissionValue: vi.fn(() => 'ICESat-2'),
  getIceSat2API: vi.fn(() => 'atl03x'),
  getGediAPI: vi.fn(() => 'gedi04ap'),
  reset: vi.fn(),
  setUseSurfaceFitAlgorithm: vi.fn(),
  setEnablePhoReal: vi.fn(),
  setMissionValue: vi.fn(),
  setIceSat2API: vi.fn(),
  setPoly: vi.fn(),
  setConvexHull: vi.fn(),
  poly: [],
  convexHull: []
}))

vi.mock('@/stores/reqParamsStore', () => ({ useReqParamsStore: () => requestParams }))
vi.mock('@/stores/srToastStore', () => ({ useSrToastStore: vi.fn() }))

function login() {
  const auth = useAuthStore()
  auth.$patch({
    token: 'test-token',
    authTimestamp: Date.now(),
    authStatus: 'authenticated'
  })
}

function response(timeout: number) {
  return new Response(JSON.stringify({ core: { timeout } }), { status: 200 })
}

describe('product settings', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
    vi.spyOn(domainUtils, 'getBaseDomain').mockReturnValue('testsliderule.org')
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it.each(['testsliderule.org', 'slideruleearth.io'])(
    'fetches defaults from the configured cluster on %s with authentication',
    async (domain) => {
      vi.mocked(domainUtils.getBaseDomain).mockReturnValue(domain)
      login()
      useSysConfigStore().subdomain = 'developers'
      fetchMock.mockResolvedValue(response(123))

      const defaults = useSlideruleDefaults()
      await defaults.fetchDefaults()

      expect(fetchMock).toHaveBeenCalledWith(
        `https://developers.${domain}/source/defaults`,
        expect.objectContaining({ headers: { Authorization: 'Bearer test-token' } })
      )
      expect(defaults.getNestedDefault('core', 'timeout')).toBe(123)
    }
  )

  it('rejects invalid cluster names without making a request', async () => {
    login()
    useSysConfigStore().subdomain = 'developers.example.com'
    const defaults = useSlideruleDefaults()
    await defaults.fetchDefaults()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(defaults.error?.message).toContain('Invalid cluster name')
    expect(defaults.fetched).toBe(false)
  })

  it('reloads on cluster changes and ignores an older response', async () => {
    vi.useFakeTimers()
    login()
    const sysConfig = useSysConfigStore()
    sysConfig.subdomain = 'developers'
    let resolveOld!: (_result: Response) => void
    fetchMock
      .mockReturnValueOnce(new Promise<Response>((resolve) => (resolveOld = resolve)))
      .mockResolvedValueOnce(response(456))

    const defaults = useSlideruleDefaults()
    const oldRequest = defaults.fetchDefaults()
    sysConfig.subdomain = 'another'
    sysConfig.subdomain = 'another-cluster'
    expect(defaults.fetched).toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(500)
    expect(fetchMock).toHaveBeenLastCalledWith(
      'https://another-cluster.testsliderule.org/source/defaults',
      expect.any(Object)
    )
    expect(defaults.getNestedDefault('core', 'timeout')).toBe(456)

    resolveOld(response(123))
    await oldRequest
    expect(defaults.getNestedDefault('core', 'timeout')).toBe(456)
  })

  it('retries an anonymous in-flight request after login', async () => {
    let resolveOld!: (_result: Response) => void
    fetchMock
      .mockReturnValueOnce(new Promise<Response>((resolve) => (resolveOld = resolve)))
      .mockResolvedValueOnce(response(456))
    const defaults = useSlideruleDefaults()
    const oldRequest = defaults.fetchDefaults()

    login()
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer test-token')
    expect(defaults.getNestedDefault('core', 'timeout')).toBe(456)
    resolveOld(response(123))
    await oldRequest
    expect(defaults.getNestedDefault('core', 'timeout')).toBe(456)
  })

  it('shows a failure and lets the user retry and select a product', async () => {
    login()
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }))
    const defaults = useSlideruleDefaults()
    await defaults.fetchDefaults()
    const wrapper = mount(SrGenUserPresets)
    expect(wrapper.text()).toContain('Failed to load product settings: HTTP 503')
    expect(wrapper.get('.sr-radio-box').attributes('aria-disabled')).toBe('true')

    fetchMock.mockResolvedValueOnce(response(123))
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
    expect(wrapper.get('.sr-radio-box').attributes('aria-disabled')).toBe('false')
    await wrapper.get('.sr-radio-box').trigger('click')
    expect(requestParams.setIceSat2API).toHaveBeenCalledWith('atl03x-surface')
    wrapper.unmount()
  })
})
