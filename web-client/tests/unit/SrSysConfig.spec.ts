import { mount, flushPromises } from '@vue/test-utils'
import { createApp, nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createPersistedState } from 'pinia-plugin-persistedstate'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SrSysConfig from '@/components/SrSysConfig.vue'
import { useSysConfigStore } from '@/stores/sysConfigStore'
import * as domainUtils from '@/utils/domainUtils'
import { fetchCurrentNodes, fetchServerVersionInfo } from '@/utils/fetchUtils'

vi.mock('@/utils/fetchUtils', () => ({
  fetchServerVersionInfo: vi.fn(),
  fetchCurrentNodes: vi.fn()
}))

describe('server domain', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    vi.mocked(fetchServerVersionInfo).mockResolvedValue({
      success: true,
      version: 'v1',
      cluster: 'public',
      data: 'ok'
    })
    vi.mocked(fetchCurrentNodes).mockResolvedValue({ success: true, nodes: 1 })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it.each([
    ['client.testsliderule.org', 'testsliderule.org'],
    ['client.slideruleearth.io', 'slideruleearth.io'],
    ['localhost', 'slideruleearth.io'],
    ['testsliderule.org.example.com', 'slideruleearth.io']
  ])('derives %s as %s', (hostname, expected) => {
    vi.stubGlobal('window', { location: { hostname } })
    expect(domainUtils.getBaseDomain()).toBe(expected)
  })

  it.each([
    ['testsliderule.org', 'slideruleearth.io'],
    ['slideruleearth.io', 'testsliderule.org']
  ])('uses %s despite a saved %s domain', async (domain, oldDomain) => {
    vi.spyOn(domainUtils, 'getBaseDomain').mockReturnValue(domain)
    localStorage.setItem(
      'sysConfig',
      JSON.stringify({ domain: oldDomain, subdomain: 'custom', desired_nodes: 3, time_to_live: 60 })
    )
    const pinia = createPinia()
    pinia.use(createPersistedState())
    createApp({}).use(pinia)
    setActivePinia(pinia)
    const store = useSysConfigStore()
    const wrapper = mount(SrSysConfig, {
      global: {
        plugins: [pinia],
        stubs: {
          AutoComplete: true,
          Button: {
            props: ['label', 'disabled'],
            template: '<button :disabled="disabled">{{ label }}</button>'
          }
        }
      }
    })
    await flushPromises()

    expect(store.domain).toBe(domain)
    expect(store.subdomain).toBe('custom')
    expect(store.desired_nodes).toBe(3)
    expect(store.time_to_live).toBe(60)
    expect(wrapper.get('#sysconfig-domain').element.tagName).toBe('SPAN')
    expect(wrapper.get('#sysconfig-domain').text()).toBe(domain)
    expect(fetchServerVersionInfo).toHaveBeenCalledWith('custom', domain)
    expect(fetchCurrentNodes).toHaveBeenCalledWith('custom', domain)

    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(store.subdomain).toBe('sliderule')
    expect(store.domain).toBe(domain)
    expect(fetchServerVersionInfo).toHaveBeenLastCalledWith('sliderule', domain)
    expect(fetchCurrentNodes).toHaveBeenLastCalledWith('sliderule', domain)
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()

    await nextTick()
    const saved = JSON.parse(localStorage.getItem('sysConfig')!)
    expect(saved).not.toHaveProperty('domain')
    expect(saved.subdomain).toBe('sliderule')
    wrapper.unmount()
  })
})
