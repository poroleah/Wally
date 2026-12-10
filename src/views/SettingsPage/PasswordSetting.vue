<template>
  <Teleport to="body">
    <div v-if="modelValue" :class="$style.pageBackdrop" aria-hidden="true" />
    <Transition name="password-slide">
      <div v-if="modelValue" :class="$style.page">
        <div :class="$style.head">
          <button type="button" :class="$style.closeButton" aria-label="닫기" @click="close"><img :class="$style.iconBack" src="/icons/Common/Close.svg" alt="" /></button>
          <b :class="$style.title">비밀번호 변경</b>
          <button type="submit" form="password-change-form" :class="$style.saveButton" :disabled="saving">{{ saving ? '변경 중' : '저장' }}</button>
        </div>

        <form id="password-change-form" :class="$style.frame" @submit.prevent="handleSave">
          <label v-for="field in fields" :key="field.key" :class="$style.inputRow">
            <input
              v-model="form[field.key]"
              :class="$style.input"
              :type="visible[field.key] ? 'text' : 'password'"
              :placeholder="field.placeholder"
              :autocomplete="field.autocomplete"
            />
            <button
              type="button"
              :class="$style.eyeButton"
              :aria-label="visible[field.key] ? '비밀번호 숨기기' : '비밀번호 보기'"
              @click="visible[field.key] = !visible[field.key]"
            >
              <img
                :class="$style.eyeIcon"
                :src="visible[field.key] ? '/icons/Common/Eye_On.svg' : '/icons/Common/Eye_Off.svg'"
                alt=""
              />
            </button>
          </label>

          <div v-if="message" :class="[$style.statusText, success ? $style.success : '']">{{ message }}</div>
        </form>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { API_ENDPOINTS } from '@/endpoints'
import { authFetch, failureMessage } from '@/composables/useFetch'
import { useAuth } from '@/composables/useAuth'
import { LOGIN_NOTICE_STORAGE_KEY, PASSWORD_CHANGED_NOTICE, ROUTES } from '@/constants'

const props = defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue'])
const router = useRouter()
const { logout } = useAuth()

const fields = [
  { key: 'currentPassword', placeholder: '현재 비밀번호', autocomplete: 'current-password' },
  { key: 'newPassword', placeholder: '새 비밀번호', autocomplete: 'new-password' },
  { key: 'confirmPassword', placeholder: '새 비밀번호 확인', autocomplete: 'new-password' },
]

const form = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})
const visible = reactive({
  currentPassword: false,
  newPassword: false,
  confirmPassword: false,
})
const saving = ref(false)
const message = ref('')
const success = ref(false)

function resetForm() {
  form.currentPassword = ''
  form.newPassword = ''
  form.confirmPassword = ''
  visible.currentPassword = false
  visible.newPassword = false
  visible.confirmPassword = false
  message.value = ''
  success.value = false
}

function close() {
  emit('update:modelValue', false)
}

function validate() {
  if (!form.currentPassword || !form.newPassword || !form.confirmPassword) {
    return '비밀번호를 모두 입력해주세요.'
  }
  if (form.currentPassword === form.newPassword) {
    return '새 비밀번호가 현재 비밀번호와 같습니다.'
  }
  if (form.newPassword.length < 4) {
    return '새 비밀번호는 4자 이상이어야 합니다.'
  }
  if (form.newPassword !== form.confirmPassword) {
    return '새 비밀번호가 일치하지 않습니다.'
  }
  return ''
}

async function handleSave() {
  message.value = ''
  success.value = false

  const validationMessage = validate()
  if (validationMessage) {
    message.value = validationMessage
    return
  }

  saving.value = true
  try {
    const res = await authFetch(API_ENDPOINTS.changePassword, {
      method: 'POST',
      body: {
        current_password: form.currentPassword,
        new_password: form.newPassword,
      },
    })
    const data = await res.json().catch(() => null)
    if (!res.ok) {
      message.value = failureMessage(data, '비밀번호 변경에 실패했습니다.')
      return
    }

    window.sessionStorage.setItem(LOGIN_NOTICE_STORAGE_KEY, PASSWORD_CHANGED_NOTICE)
    close()
    logout({ revoke: false })
    await router.replace(ROUTES.LOGIN)
  } catch {
    message.value = '서버에 연결할 수 없습니다.'
  } finally {
    saving.value = false
  }
}

watch(() => props.modelValue, (open) => {
  if (open) resetForm()
})
</script>

<style module>
.pageBackdrop { position: fixed; inset: 0; z-index: 199; background: var(--settings-border); }

.page {
  position: fixed;
  inset: max(env(safe-area-inset-top, 0px), var(--wally-safe-top, 0px)) 0 0;
  border-radius: 3rem 3rem 0 0;
  overflow: hidden;
  background-color: var(--settings-page-bg);
  font-size: 1.6rem;
  color: var(--settings-text);
  font-family: 'Malang', sans-serif;
  display: flex;
  flex-direction: column;
  z-index: 200;
}

.head {
  position: relative;
  width: 100%;
  height: 5.8rem;
  flex-shrink: 0;
  text-align: center;
}

.iconBack {
  width: 2.4rem;
  height: 2.4rem;
  object-fit: contain;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  filter: var(--settings-icon-filter);
}
.closeButton { position: absolute; top: 1.7rem; left: 2rem; width: 2.4rem; height: 2.4rem; padding: 0; border: 0; background: transparent; }

.title {
  position: absolute;
  top: 1.7rem;
  left: 50%;
  transform: translateX(-50%);
  font-family: 'MalangBold', sans-serif;
  font-size: 1.6rem;
}

.frame {
  flex: 1;
  background-color: var(--settings-page-bg);
  font-size: 1.2rem;
  color: var(--settings-muted);
  padding: 0.4rem 2rem calc(env(safe-area-inset-bottom) + 1.8rem);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.inputRow {
  width: 100%;
  height: 4.6rem;
  padding: 0 1.2rem;
  border-radius: 1rem;
  background: var(--settings-border);
  display: flex;
  align-items: center;
}

.input {
  width: 100%;
  height: 100%;
  border: none;
  outline: none;
  background: transparent;
  font-size: 1.2rem;
  font-family: 'Malang', sans-serif;
  color: var(--settings-text);
  line-height: 2.2rem;
}

.input::placeholder {
  color: var(--settings-muted);
}

.eyeButton {
  width: 3.2rem;
  height: 3.2rem;
  flex-shrink: 0;
  border: 0;
  padding: 0.6rem;
  background: transparent;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.eyeIcon {
  width: 2rem;
  height: 2rem;
  display: block;
  filter: var(--settings-icon-filter);
}

.saveButton {
  position: absolute;
  top: 1.2rem;
  right: 2rem;
  min-width: 4.1rem;
  height: 2.5rem;
  padding: 0 0.6rem;
  border: 0;
  border-radius: 1rem;
  background-color: #ffb085;
  color: #fffbf5;
  font-family: 'Malang', sans-serif;
  font-size: 1.6rem;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.saveButton:disabled {
  opacity: 0.55;
  cursor: default;
}

.statusText {
  min-height: 2.4rem;
  color: var(--settings-danger);
  font-size: 1rem;
  line-height: 1.4;
  text-align: center;
}

.success {
  color: var(--settings-muted);
}
</style>

<style>
.password-slide-enter-active,
.password-slide-leave-active {
  transition: transform 0.25s ease;
}
.password-slide-enter-from,
.password-slide-leave-to {
  transform: translateX(100%);
}
</style>
