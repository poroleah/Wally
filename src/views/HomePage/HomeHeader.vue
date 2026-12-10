<template>
  <div :class="$style.head">
    <img v-theme-src="{ light: '/icons/Brand/Logo.svg', dark: '/icons/Brand/Logo_Dark.svg' }" :class="$style.logo" src="/icons/Brand/Logo.svg" alt="Wally" />
    <div :class="$style.headActions">
      <button type="button" :class="$style.protocol" aria-label="스트리밍 방식 전환" @click="emit('toggle-protocol')">
        <img :class="$style.protocolDot" src="/icons/Head/Ellipse.svg" alt="" />
        <span>{{ protocol === 'webrtc' ? 'WebRTC' : 'HLS' }}</span>
        <img :class="$style.protocolArrow" src="/icons/Head/Icon_Arrow_RL.svg" alt="" />
      </button>
      <button type="button" :class="$style.alarmLink" aria-label="알림" @click="emit('open-alarm')"><img src="/icons/Common/Bell.svg" alt="" /></button>
    </div>
  </div>
</template>

<script setup>
defineProps({ protocol: { type: String, default: 'hls' } })
const emit = defineEmits(['toggle-protocol', 'open-alarm'])
</script>

<style module>
.head { height: calc(6rem + env(safe-area-inset-top)); padding: env(safe-area-inset-top) 2rem 0 1.7rem; box-sizing: border-box; display: flex; align-items: center; justify-content: space-between; }
.logo { width: 6.8rem; height: 3.61rem; object-fit: contain; }
.headActions { display: flex; align-items: center; gap: .65rem; }
.protocol { display: flex; align-items: center; gap: .4rem; min-height: 4.4rem; border: 0; padding: 0; background: transparent; color: #5c5148; font-family: 'Malang', sans-serif; font-size: 1rem; font-weight: 400; line-height: 1.2; cursor: pointer; }
:global(.theme-dark) .protocol { color: var(--home-muted); }
.protocol span { min-width: 1.8rem; text-align: left; }
.protocolDot { width: .2rem; height: .2rem; }
.protocolArrow { width: 1.2rem; height: 1.2rem; margin-left: .4rem; filter: var(--home-icon-filter); }
.alarmLink { display: grid; place-items: center; width: 4.4rem; height: 4.4rem; margin-right: -.95rem; padding: 0; border: 0; background: transparent; cursor: pointer; }
.alarmLink img { width: 2.5rem; height: 2.5rem; filter: var(--home-icon-filter); }
</style>
