// src/composables/useOrgMemberFeatures.ts
import { computed } from 'vue'
import { useAuthStore } from '@/stores/authStore'

/**
 * Composable for checking SlideRuleEarth organization membership and feature access.
 * Use this to gate features that should only be available to SlideRuleEarth
 * organization members.
 */
export function useOrgMemberFeatures() {
  const authStore = useAuthStore()

  /**
   * Whether the user is authenticated and the auth is still valid
   */
  const isAuthenticated = computed(() => authStore.hasValidAuth)

  /**
   * Whether the user is a member of the SlideRuleEarth organization
   */
  const isMember = computed(() => authStore.isMember)

  /**
   * Whether the user is an owner of the SlideRuleEarth organization
   */
  const isOwner = computed(() => authStore.isOwner)

  /**
   * Whether the user can access member-only features.
   * This requires both valid authentication and organization membership.
   */
  const canAccessMemberFeatures = computed(() => authStore.canAccessMemberFeatures)

  /**
   * The authenticated username, or null if not authenticated
   */
  const username = computed(() => authStore.username)

  /**
   * Check and potentially clear expired auth on component mount.
   * Call this in components that depend on auth state.
   */
  function checkAuthValidity(): boolean {
    return authStore.checkAuthValidity()
  }

  return {
    isAuthenticated,
    isMember,
    isOwner,
    canAccessMemberFeatures,
    username,
    checkAuthValidity
  }
}
