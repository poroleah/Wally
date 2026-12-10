<template>
  <Teleport to="body">
    <div v-if="modelValue" :class="$style.backdrop" aria-hidden="true" />
    <Transition :enter-active-class="$style.slide" :leave-active-class="$style.slide" :enter-from-class="$style.slideHidden" :leave-to-class="$style.slideHidden"><section v-if="modelValue" :class="$style.page" role="dialog" aria-modal="true" aria-labelledby="server-title">
      <header :class="$style.header"><button type="button" :class="$style.close" aria-label="닫기" @click="emit('update:modelValue', false)"><img src="/icons/Common/Close.svg" alt="" /></button><h1 id="server-title">서버 주소</h1><button type="submit" form="server-address-form" :class="$style.save" :disabled="!address.trim() || address.trim() === original">저장</button></header>
      <form id="server-address-form" :class="$style.content" @submit.prevent="save"><p :class="$style.notice"><span aria-hidden="true">ⓘ</span> 주소를 바꾸면 다시 로그인해야 합니다.</p><label :class="$style.field"><span>서버 주소</span><input v-model="address" type="text" autocomplete="off" spellcheck="false" placeholder="서버 주소 입력" /></label><p v-if="error" :class="$style.error" role="alert">{{ error }}</p></form>
    </section></Transition>
  </Teleport>
</template>
<script setup>
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { getEditableWallyHost, getWallyHost } from '@/endpoints'
import { useServerAuth } from '@/composables/useServerAuth'
import { useAuth } from '@/composables/useAuth'
import { ROUTES } from '@/constants'
const props = defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue'])
const router = useRouter()
const { logout } = useAuth()
const { serverAddress, authenticateServer } = useServerAuth()
const address = ref('')
const original = ref('')
const error = ref('')
watch(() => props.modelValue, (open) => { if (open) { original.value = getEditableWallyHost() || getWallyHost(); address.value = original.value; error.value = '' } })
function save() {
  const input = address.value.trim()
  if (!input || input === original.value) return
  let url
  try { url = new URL(input.includes('://') ? input : `http://${input}`) } catch { error.value = '올바른 서버 주소를 입력해 주세요.'; return }
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password || url.port || (url.pathname !== '/' && url.pathname !== '') || url.search || url.hash) { error.value = '포트나 경로를 제외한 서버 주소를 입력해 주세요.'; return }
  logout({ revoke: false })
  serverAddress.value = url.hostname
  if (!authenticateServer()) { error.value = '서버 주소를 입력해 주세요.'; return }
  emit('update:modelValue', false)
  void router.replace(ROUTES.LOGIN)
}
</script>
<style module>
.backdrop { position: fixed; inset: 0; z-index: 199; background: var(--settings-border); }
.slide { transition: transform 0.25s ease; }
.slideHidden { transform: translateX(100%); }
@media (prefers-reduced-motion: reduce) { .slide { transition: none; } }
.page { position: fixed; inset: max(env(safe-area-inset-top, 0px), var(--wally-safe-top, 0px)) 0 0; z-index: 200; overflow: hidden; border-radius: 3rem 3rem 0 0; background: var(--settings-page-bg); color: var(--settings-text); font-family: 'Malang', sans-serif; }
.header { height: 5.8rem; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding: 0 2rem; }
.header h1 { margin: 0; font: 1.6rem 'MalangBold', sans-serif; }
.close { justify-self: start; width: 2.4rem; height: 2.4rem; padding: 0; border: 0; background: transparent; }
.close img { width: 100%; height: 100%; filter: var(--settings-icon-filter); }
.save { justify-self: end; min-width: 4.1rem; height: 2.5rem; padding: 0 0.6rem; border: 0; border-radius: 1rem; background: #ffb085; color: #fffbf5; font: 1.6rem 'Malang', sans-serif; line-height: 2.1rem; }
.content { padding: 0 2rem; }
.notice { display: flex; justify-content: center; align-items: center; gap: 1rem; margin: 0.6rem 0 2.2rem; color: var(--settings-muted); font-size: 1.4rem; }
.notice span { font-size: 1.8rem; }
.field { display: flex; flex-direction: column; justify-content: center; gap: 0.3rem; min-height: 6.7rem; padding: 1rem 1.2rem; border-radius: 1rem; background: var(--settings-border); }
.field span { color: var(--settings-muted); font-size: 1rem; }
.field input { width: 100%; padding: 0; border: 0; outline: 0; background: transparent; color: var(--settings-text); font: 1.6rem 'Malang', sans-serif; }
.error { color: var(--settings-danger); font-size: 1.2rem; }
</style>
