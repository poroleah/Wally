<template>
  <div :class="$style.page">

    <header :class="$style.newHeader"><h1>설정</h1></header>

    <IpSetting v-model="showIp" />
    <ProfilePage v-model="showProfile" />
    <PasswordSetting v-model="showPasswordSetting" />
    <AlarmSetting v-model="showAlarmSetting" />
    <InferenceSetting v-model="showPromptSetting" />

    <main :class="$style.settingsContent">
      <button type="button" :class="$style.profileCard" @click="showProfile = true"><img :class="$style.avatar" :src="profileImg" alt="" /><span :class="$style.profileInfo"><span :class="$style.petName">{{ name || '프로필' }}</span><span :class="$style.petDetails">{{ [breed, petAge].filter(Boolean).join(' · ') }}</span></span><span :class="$style.arrow" /></button>
      <section :class="$style.group"><h2>앱</h2><div :class="$style.groupCard">
        <button type="button" :class="$style.menuRow" @click="showAlarmSetting = true"><span :class="$style.menuIcon"><span :class="$style.bellIcon" aria-hidden="true" /></span><span>알림</span><span :class="$style.arrow" /></button>
        <div :class="$style.menuRow"><span :class="$style.menuIcon"><img src="/icons/Setting/LDMode.svg" alt="" /></span><span>다크 모드</span><button type="button" :class="[$style.themeTrack, isDark && $style.themeOn]" role="switch" :aria-checked="isDark" aria-label="다크 모드" @click="toggleTheme"><span /></button></div>
      </div></section>
      <section :class="$style.group"><h2>계정 및 연결</h2><div :class="$style.groupCard">
        <button type="button" :class="$style.menuRow" @click="showPasswordSetting = true"><span :class="$style.menuIcon"><img src="/icons/Setting/Password.svg" alt="" /></span><span>비밀번호 변경</span><span :class="$style.arrow" /></button>
        <button type="button" :class="$style.menuRow" @click="showServer = true"><span :class="$style.menuIcon"><img src="/icons/Setting/Server.svg" alt="" /></span><span>서버 주소</span><span :class="$style.arrow" /></button>
      </div></section>
      <section :class="$style.group"><h2>하우스</h2><div :class="$style.groupCard">
        <button type="button" :class="$style.menuRow" @click="showPromptSetting = true"><span :class="$style.menuIcon"><img src="/icons/Setting/Light.svg" alt="" /></span><span>추론</span><span :class="$style.arrow" /></button>
        <button type="button" :class="$style.menuRow" @click="showIp = true"><span :class="$style.menuIcon"><img src="/icons/Setting/Camera.svg" alt="" /></span><span>카메라</span><span :class="$style.arrow" /></button>
      </div></section>
      <button type="button" :class="$style.newLogout" @click="handleLogout">로그아웃</button>
    </main>
    <ServerAddress v-model="showServer" />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ROUTES } from '@/constants'
import { useAuth } from '@/composables/useAuth'
import { useProfile } from '@/composables/useProfile'
import { formatPetAge } from '@/utils/date'
import ServerAddress from './ServerAddress.vue'
import IpSetting from './IpSetting.vue'
import ProfilePage from './Profile/Profile.vue'
import PasswordSetting from './PasswordSetting.vue'
import AlarmSetting from './AlarmSetting.vue'
import InferenceSetting from './InferenceSetting.vue'

const router = useRouter()
const route = useRoute()
const { logout } = useAuth()
const { name, profileImg, breed, birthday } = useProfile()
const isDark = ref(false)
const showServer = ref(false)
let unsubscribeTheme
const petAge = computed(() => formatPetAge(birthday.value))
function toggleTheme() { window.__wallyTheme?.setTheme?.(isDark.value ? 'light' : 'dark') }

const showIp = ref(false)
const showProfile = ref(false)
const showPasswordSetting = ref(false)
const showAlarmSetting = ref(false)
const showPromptSetting = ref(false)

watch(
  () => route.query.panel,
  (panel) => {
    if (panel === 'camera') showIp.value = true
  },
  { immediate: true },
)

function closeOpenPanel() {
  if (showServer.value) { showServer.value = false; return true }
  if (showPromptSetting.value) {
    showPromptSetting.value = false
    return true
  }
  if (showAlarmSetting.value) {
    showAlarmSetting.value = false
    return true
  }
  if (showPasswordSetting.value) {
    showPasswordSetting.value = false
    return true
  }
  if (showProfile.value) {
    showProfile.value = false
    return true
  }
  if (showIp.value) {
    showIp.value = false
    return true
  }
  return false
}

function handleAndroidBack(event) {
  if (!closeOpenPanel()) return
  event.preventDefault()
}

function handleLogout() {
  logout()
  router.replace(ROUTES.LOGIN)
}

onMounted(() => {
  unsubscribeTheme = window.__wallyTheme?.subscribe?.((theme) => { isDark.value = theme === 'dark' })
  window.addEventListener('wally:android-back', handleAndroidBack)
})

onBeforeUnmount(() => {
  unsubscribeTheme?.()
  window.removeEventListener('wally:android-back', handleAndroidBack)
})
</script>

<style module>
.newHeader { padding: calc(env(safe-area-inset-top, 0px) + 2rem) 2rem 0; }
.newHeader h1 { margin: 0; font-family: 'MalangBold', sans-serif; font-weight: normal; font-size: 2.4rem; line-height: 3rem; }
.settingsContent { padding: 2rem 2rem 3rem; }
.profileCard, .menuRow { width: 100%; border: 0; color: var(--settings-text); font: inherit; text-align: left; }
.profileCard { display: flex; align-items: center; gap: 1rem; min-height: 7.2rem; padding: 1.2rem; border-radius: 1rem; background: var(--settings-card-bg); }
.avatar { width: 4.8rem; height: 4.8rem; border-radius: 50%; object-fit: cover; }
.profileInfo { display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 0.3rem; }
.petName { font-size: 2rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.petDetails { color: var(--settings-muted); font-size: 1rem; }
.group { margin-top: 2rem; }
.group h2 { margin: 0 0 0.6rem; font-size: 1.2rem; font-weight: normal; }
.groupCard { overflow: hidden; border-radius: 1rem; background: var(--settings-card-bg); }
.menuRow { display: flex; align-items: center; gap: 0.8rem; height: 5rem; padding: 0 1.2rem; background: transparent; font-size: 1.2rem; }
.menuIcon { display: grid; place-items: center; flex-shrink: 0; width: 2.6rem; height: 2.6rem; border-radius: 0.6rem; background: var(--settings-border); }
.menuIcon img { width: 2rem; height: 2rem; object-fit: contain; filter: var(--calendar-icon-filter); }
.bellIcon { width: 2rem; height: 2rem; background: #84776e; mask: url('/icons/Common/Bell.svg') center / contain no-repeat; -webkit-mask: url('/icons/Common/Bell.svg') center / contain no-repeat; }
:global(.theme-dark) .bellIcon { background: var(--settings-text); }
.arrow { width: 1.6rem; height: 1.6rem; margin-left: auto; background: var(--settings-text); mask: url('/icons/Common/Arrow_Thin.svg') center / contain no-repeat; -webkit-mask: url('/icons/Common/Arrow_Thin.svg') center / contain no-repeat; transform: rotate(-90deg); }
.themeTrack { position: relative; width: 4.2rem; height: 2.3rem; margin-left: auto; padding: 0; border: 0; border-radius: 2rem; background: var(--settings-toggle-bg); }
.themeTrack span { position: absolute; top: 0.2rem; left: 0.2rem; width: 1.9rem; height: 1.9rem; border-radius: 50%; background: var(--settings-toggle-thumb); transition: transform 0.24s ease; }
.themeOn { background: var(--settings-toggle-on); }
.themeOn span { transform: translateX(1.9rem); }
.newLogout { margin-top: 2rem; padding: 0; border: 0; background: transparent; color: #ffb085; font: inherit; font-size: 1.2rem; }

.page {
  width: 100%;
  min-height: 100%;
  background-color: var(--settings-page-bg);
  padding-bottom: 2rem;
  font-family: 'Malang', sans-serif;
  font-size: 1.8rem;
  color: var(--settings-text);
}

@media (orientation: landscape) {
  .page {
    height: 100%;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior-y: contain;
    padding-bottom: max(2rem, env(safe-area-inset-bottom));
  }

}
</style>
