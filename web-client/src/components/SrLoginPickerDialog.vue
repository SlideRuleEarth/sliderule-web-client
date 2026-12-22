<script setup lang="ts">
import Dialog from 'primevue/dialog'
import Button from 'primevue/button'
import { useAuthStore, AUTH_PROVIDERS, type AuthProvider } from '@/stores/authStore'
import { useAuthDialogStore } from '@/stores/authDialogStore'

const authStore = useAuthStore()
const authDialogStore = useAuthDialogStore()

function login(provider: AuthProvider) {
  authDialogStore.hide()
  void authStore.initiateLogin(provider)
}
</script>

<template>
  <Dialog
    :visible="authDialogStore.visible"
    @update:visible="(v: boolean) => (v ? authDialogStore.show() : authDialogStore.hide())"
    header="Log in to SlideRule"
    modal
    :draggable="false"
    class="sr-login-picker-dialog"
    :style="{ width: '24rem', maxWidth: '90vw' }"
  >
    <p class="sr-login-picker-text">Choose how you would like to log in:</p>
    <div class="sr-login-picker-options">
      <Button
        v-for="p in AUTH_PROVIDERS"
        :key="p.id"
        :id="`sr-login-${p.id}`"
        :label="p.label"
        :icon="p.icon"
        :severity="authStore.provider === p.id ? undefined : 'secondary'"
        :autofocus="authStore.provider === p.id"
        class="sr-login-picker-button"
        @click="login(p.id)"
      />
    </div>
  </Dialog>
</template>

<style scoped>
.sr-login-picker-text {
  margin-top: 0;
}

.sr-login-picker-options {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.sr-login-picker-button {
  width: 100%;
  justify-content: flex-start;
}
</style>
