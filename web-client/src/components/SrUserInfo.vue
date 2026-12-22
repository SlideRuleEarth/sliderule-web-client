<script setup lang="ts">
import { computed } from 'vue'
import Fieldset from 'primevue/fieldset'
import { useAuthStore, AUTH_PROVIDERS } from '@/stores/authStore'

const authStore = useAuthStore()

// User info from store state (not decoded from JWT - provided separately by server)
const username = computed(() => authStore.username)
const providerLabel = computed(
  () => AUTH_PROVIDERS.find((p) => p.id === authStore.provider)?.label ?? null
)
const org = computed(() => authStore.org)
const isOrgMember = computed(() => authStore.isOrgMember)
const isOrgOwner = computed(() => authStore.isOrgOwner)
const orgRoles = computed(() => authStore.orgRoles)
const knownClusters = computed(() => authStore.knownClusters)
const deployableClusters = computed(() => authStore.deployableClusters)

// Token metadata from store state (provided separately by server for UX)
const maxNodes = computed(() => authStore.maxNodes)
const maxTTL = computed(() => authStore.maxTTL)
const tokenIssuedAt = computed(() => authStore.tokenIssuedAtDate)
const tokenExpiresAt = computed(() => authStore.tokenExpiresAt)
const tokenIssuer = computed(() => authStore.tokenIssuer)

// Show user info when user is authenticated
const isAuthenticated = computed(() => authStore.authStatus === 'authenticated')
</script>

<template>
  <Fieldset v-if="isAuthenticated" legend="User Info" toggleable :collapsed="false">
    <div class="sr-user-info">
      <table class="sr-user-table">
        <tbody>
          <tr>
            <td class="sr-user-label">Username:</td>
            <td class="sr-user-value">{{ username ?? 'N/A' }}</td>
          </tr>
          <tr>
            <td class="sr-user-label">Logged In With:</td>
            <td class="sr-user-value">{{ providerLabel ?? 'N/A' }}</td>
          </tr>
          <tr>
            <td class="sr-user-label">Organization:</td>
            <td class="sr-user-value">{{ org ?? 'N/A' }}</td>
          </tr>
          <tr>
            <td class="sr-user-label">Org Member:</td>
            <td class="sr-user-value">{{ isOrgMember ? 'Yes' : 'No' }}</td>
          </tr>
          <tr>
            <td class="sr-user-label">Org Owner:</td>
            <td class="sr-user-value">{{ isOrgOwner ? 'Yes' : 'No' }}</td>
          </tr>
          <tr>
            <td class="sr-user-label">Org Roles:</td>
            <td class="sr-user-value">
              <span v-if="orgRoles.length === 0" class="sr-no-value">None</span>
              <span v-else>{{ orgRoles.join(', ') }}</span>
            </td>
          </tr>
          <tr>
            <td class="sr-user-label">Known Clusters:</td>
            <td class="sr-user-value">
              <span v-if="knownClusters.length === 0" class="sr-no-value">None</span>
              <span v-else>{{ knownClusters.join(', ') }}</span>
            </td>
          </tr>
          <tr>
            <td class="sr-user-label">Deployable Clusters:</td>
            <td class="sr-user-value">
              <span v-if="deployableClusters.length === 0" class="sr-no-value">None</span>
              <span v-else>{{ deployableClusters.join(', ') }}</span>
            </td>
          </tr>
          <tr>
            <td class="sr-user-label">Max Nodes Deployable:</td>
            <td class="sr-user-value">{{ maxNodes ?? 'N/A' }}</td>
          </tr>
          <tr>
            <td class="sr-user-label">Deployed Cluster's TTL:</td>
            <td class="sr-user-value">
              {{ maxTTL != null ? `${maxTTL} minutes` : 'N/A' }}
            </td>
          </tr>
          <tr>
            <td class="sr-user-label">Token Issued:</td>
            <td class="sr-user-value">
              {{ tokenIssuedAt ? tokenIssuedAt.toLocaleString() : 'N/A' }}
            </td>
          </tr>
          <tr>
            <td class="sr-user-label">Token Expires:</td>
            <td class="sr-user-value">
              {{ tokenExpiresAt ? tokenExpiresAt.toLocaleString() : 'N/A' }}
            </td>
          </tr>
          <tr>
            <td class="sr-user-label">Token Issuer:</td>
            <td class="sr-user-value">{{ tokenIssuer ?? 'N/A' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </Fieldset>
</template>

<style scoped>
.sr-user-info {
  padding: 0.5rem 0;
}

.sr-user-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8125rem;
}

.sr-user-table td {
  padding: 0.25rem 0.5rem;
  vertical-align: top;
}

.sr-user-label {
  font-weight: 500;
  color: var(--text-color-secondary);
  white-space: nowrap;
  width: 1%;
}

.sr-user-value {
  color: var(--text-color);
  word-break: break-word;
}

.sr-no-value {
  color: var(--text-color-secondary);
  font-style: italic;
}

.sr-team-roles {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.sr-team-role {
  font-size: 0.75rem;
}
</style>
