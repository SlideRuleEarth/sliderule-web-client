/**
 * Unit tests for authStore provider selection (GitHub vs NASA Earthdata Login)
 *
 * The client registers with the authenticator once per provider, passing
 * `provider` so /auth/login knows where to send the user, and uses a
 * provider-specific redirect URI. The selected provider survives token expiry
 * and is only forgotten on an explicit logout.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { createApp } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { createPersistedState } from 'pinia-plugin-persistedstate'
import { useAuthStore } from '@/stores/authStore'

vi.mock('@/utils/oauthDiscovery', () => ({
  getASMetadata: vi.fn().mockResolvedValue({
    authorization_endpoint: 'https://login.example.com/auth/login',
    token_endpoint: 'https://login.example.com/auth/token',
    registration_endpoint: 'https://login.example.com/auth/register'
  }),
  clearASMetadataCache: vi.fn()
}))

// Pinia only applies plugins once it is installed on an app
function freshPinia() {
  const pinia = createPinia()
  pinia.use(createPersistedState())
  createApp({}).use(pinia)
  setActivePinia(pinia)
}

const fetchMock = vi.fn()

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  })
}

function stubNavigation() {
  const location = { origin: window.location.origin, pathname: window.location.pathname, href: '' }
  vi.stubGlobal('window', { location })
  return location
}

describe('authStore providers', () => {
  beforeEach(() => {
    sessionStorage.clear()
    freshPinia()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each(['github', 'edl'] as const)(
    'registers the client for %s with a matching redirect uri',
    async (provider) => {
      fetchMock.mockResolvedValueOnce(jsonResponse({ client_id: `id-${provider}` }, 201))
      const authStore = useAuthStore()

      await authStore.registerClient(provider)

      const body = JSON.parse(fetchMock.mock.calls[0][1].body)
      expect(body.provider).toBe(provider)
      expect(body.redirect_uris).toEqual([`${window.location.origin}/auth/${provider}/callback`])
      expect(authStore.clientId).toBe(`id-${provider}`)
      expect(authStore.clientProvider).toBe(provider)
    }
  )

  it('re-registers when the user switches provider', async () => {
    const location = stubNavigation()
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ client_id: 'id-github' }, 201))
      .mockResolvedValueOnce(jsonResponse({ client_id: 'id-edl' }, 201))
    const authStore = useAuthStore()

    await authStore.initiateLogin('github')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(authStore.authStatus).toBe('authenticating')
    await authStore.exchangeCodeForToken({ error: 'access_denied' })
    expect(authStore.authStatus).toBe('error')

    await authStore.initiateLogin('edl')
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(authStore.provider).toBe('edl')
    expect(authStore.clientId).toBe('id-edl')
    expect(authStore.clientProvider).toBe('edl')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).provider).toBe('edl')
    expect(new URL(location.href).searchParams.get('redirect_uri')).toBe(
      `${location.origin}/auth/edl/callback`
    )
  })

  it('ignores another login while the first attempt is in progress', async () => {
    stubNavigation()
    let resolveRegistration!: (_response: Response) => void
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        resolveRegistration = resolve
      })
    )
    const authStore = useAuthStore()

    const firstLogin = authStore.initiateLogin('github')
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    await authStore.initiateLogin('edl')
    expect(authStore.provider).toBe('github')
    expect(authStore.authStatus).toBe('authenticating')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    resolveRegistration(jsonResponse({ client_id: 'id-github' }, 201))
    await firstLogin
    expect(authStore.clientProvider).toBe('github')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('refuses to log in without a provider', async () => {
    const authStore = useAuthStore()
    await authStore.initiateLogin()
    expect(authStore.authStatus).toBe('error')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('exchanges the code using the redirect uri of the registered provider', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ client_id: 'id-edl' }, 201))
    const authStore = useAuthStore()
    await authStore.registerClient('edl')

    sessionStorage.setItem('oauth_state', 'state-1')
    sessionStorage.setItem('oauth_code_verifier', 'verifier-1')
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ access_token: 'jwt', info: { username: 'earthdata-user' } })
    )
    // fetchUserProfile runs after a successful exchange; let it fail quietly
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }))

    const ok = await authStore.exchangeCodeForToken({ code: 'code-1', state: 'state-1' })

    expect(ok).toBe(true)
    const tokenParams = new URLSearchParams(fetchMock.mock.calls[1][1].body)
    expect(tokenParams.get('redirect_uri')).toBe(`${window.location.origin}/auth/edl/callback`)
    expect(tokenParams.get('client_id')).toBe('id-edl')
    expect(authStore.username).toBe('earthdata-user')
  })

  it('keeps the provider on expiry but forgets it on logout', () => {
    const authStore = useAuthStore()
    authStore.provider = 'edl'
    authStore.authStatus = 'authenticated'
    authStore.authTimestamp = 0 // long expired

    expect(authStore.checkAuthValidity()).toBe(false)
    expect(authStore.provider).toBe('edl')

    authStore.logout()
    expect(authStore.provider).toBeNull()
  })
})
