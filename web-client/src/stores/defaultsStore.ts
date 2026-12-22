import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import type {
  CreConfig,
  BathyConfig,
  CoreConfig,
  Icesat2Config,
  SwotConfig,
  GediConfig
} from '@/types/slideruleDefaultsInterfaces'
import { createLogger } from '@/utils/logger'
import { authenticatedFetch, getClusterBaseUrl } from '@/utils/fetchUtils'
import { useSysConfigStore } from '@/stores/sysConfigStore'
import { useAuthStore } from '@/stores/authStore'

const logger = createLogger('DefaultsStore')

export interface SlideRuleDefaults {
  cre: CreConfig
  bathy: BathyConfig
  core: CoreConfig
  icesat2: Icesat2Config
  swot: SwotConfig
  gedi: GediConfig
}

export const useSlideruleDefaults = defineStore('slideruleDefaults', () => {
  const defaults = ref<SlideRuleDefaults | null>(null)
  const loading = ref(false)
  const error = ref<Error | null>(null)
  const fetched = ref(false)
  const sysConfig = useSysConfigStore()
  const auth = useAuthStore()
  let requestGeneration = 0
  let reloadTimer: ReturnType<typeof setTimeout> | undefined

  async function fetchDefaults() {
    clearTimeout(reloadTimer)
    reloadTimer = undefined
    if (fetched.value || loading.value) return
    const generation = ++requestGeneration
    loading.value = true
    error.value = null
    try {
      const url = `${getClusterBaseUrl(sysConfig.subdomain, sysConfig.domain)}/source/defaults`
      const res = await authenticatedFetch(url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const json = await res.json()
      if (!json || Object.keys(json).length === 0)
        throw new Error('Fetched defaults are null or empty')
      if (generation !== requestGeneration) return
      defaults.value = json as SlideRuleDefaults
      fetched.value = true
      logger.debug('Fetched defaults', { defaults: defaults.value })
    } catch (err) {
      if (generation !== requestGeneration) return
      error.value = err instanceof Error ? err : new Error(String(err))
      logger.warn('Failed to load product settings', { error: error.value.message })
    } finally {
      if (generation === requestGeneration) loading.value = false
    }
  }

  watch(
    [() => sysConfig.subdomain, () => sysConfig.domain, () => auth.authToken],
    ([subdomain, domain, token], [oldSubdomain, oldDomain]) => {
      requestGeneration++
      clearTimeout(reloadTimer)
      defaults.value = null
      fetched.value = false
      loading.value = false
      error.value = null
      if (!token) return
      if (subdomain !== oldSubdomain || domain !== oldDomain) {
        reloadTimer = setTimeout(() => void fetchDefaults(), 500)
      } else {
        void fetchDefaults()
      }
    },
    { flush: 'sync' }
  )

  function getNestedDefault<T = unknown>(apiKey: string, nestedPath: string): T | null {
    const validKeys: (keyof SlideRuleDefaults)[] = [
      'core',
      'icesat2',
      'cre',
      'gedi',
      'swot',
      'bathy'
    ]
    if (!defaults.value) throw new Error('getNestedDefault - Defaults not yet loaded')
    if (!validKeys.includes(apiKey as keyof SlideRuleDefaults)) {
      logger.warn('Invalid API key', { apiKey })
      return null
    }

    const typedKey = apiKey as keyof SlideRuleDefaults
    const fallbackOrder: Partial<Record<keyof SlideRuleDefaults, (keyof SlideRuleDefaults)[]>> = {
      bathy: ['core', 'icesat2', 'bathy'],
      gedi: ['core', 'gedi'],
      swot: ['core', 'swot'],
      cre: ['core', 'cre'],
      core: ['core'],
      icesat2: ['core', 'icesat2']
    }
    const tryKeys = fallbackOrder[typedKey] || [typedKey]

    for (const key of tryKeys) {
      let section: any = defaults.value?.[key]
      if (!section) continue
      const pathParts = nestedPath.split('.')
      let value = section
      let found = true
      for (const part of pathParts) {
        if (value && typeof value === 'object' && part in value) {
          value = value[part]
        } else {
          found = false
          break
        }
      }
      if (found) return value as T
    }
    logger.warn('Nested key path not found in any fallbacks', { nestedPath, apiKey })
    return null
  }

  function getNestedMissionDefault<T = unknown>(missionKey: string, nestedKey: string): T | null {
    if (missionKey === 'ICESat-2') {
      return getNestedDefault<T>('icesat2', nestedKey)
    }
    if (missionKey === 'GEDI') {
      return getNestedDefault<T>('gedi', nestedKey)
    }
    logger.error('Invalid mission key', { missionKey })
    return null
  }

  function getDefaults(): SlideRuleDefaults | null {
    if (!defaults.value) throw new Error('getDefaults - Defaults not yet loaded')
    return defaults.value
  }

  return {
    loading,
    error,
    fetched,
    defaults,
    fetchDefaults,
    getNestedDefault,
    getNestedMissionDefault,
    getDefaults
  }
})
