<template>
  <div :class="['homeDrawer', { inlineTalk: inline }]" :role="inline ? undefined : 'dialog'" aria-label="말하기">
    <button v-if="!inline" type="button" class="closeButton" aria-label="닫기" @click="emit('close')">
      <span class="iconClose" aria-hidden="true"></span>
    </button>
    <b v-if="!inline" class="title">말하기</b>
    <button type="button" class="micGroup" :class="{ micGroupOn: isMicOn }" :aria-pressed="isMicOn" :aria-busy="isMicPending" :disabled="!inline && isMicPending" :aria-label="inline ? '누르고 말하기' : '마이크 켜기/끄기'" @click="!inline && toggleMic()" @pointerdown="startHold" @pointerup="endHold" @pointercancel="endHold" @lostpointercapture="endHold" @keydown.space.prevent="startHoldKey" @keyup.space.prevent="endHold" @keydown.enter.prevent="startHoldKey" @keyup.enter.prevent="endHold" @blur="endHold">
      <img class="micLayer micOuter" src="/icons/Home/Ellipse 1.svg" alt="" />
      <img class="micLayer micMiddle" src="/icons/Home/Ellipse 2.svg" alt="" />
      <img class="micLayer micInner" src="/icons/Home/Ellipse 3.svg" alt="" />
      <span class="micIcon" aria-hidden="true"></span>
    </button>
    <div v-if="!inline" class="barGroup" aria-hidden="true">
      <span v-for="(bar, i) in bars" :key="i" class="micBar" :style="bar"></span>
    </div>
    <div v-if="!inline" class="volHead">
      <span class="volLabel">스피커 음량</span>
      <span class="volValue">{{ volume }}%</span>
    </div>
    <div v-if="!inline" class="soundBar">
      <button type="button" class="soundIconBtn" aria-label="음량 줄이기" @click="slideVolumeTo(Math.max(volume - 20, 0))">
        <span class="soundIcon soundIconMute" aria-hidden="true"></span>
      </button>
      <input
        v-model.number="volume"
        type="range"
        class="volRange"
        min="0"
        max="100"
        step="5"
        aria-label="스피커 음량"
        :style="{ backgroundImage: volumeFill }"
        @pointerdown="stopVolumeSlide"
      >
      <button type="button" class="soundIconBtn" aria-label="음량 키우기" @click="slideVolumeTo(Math.min(volume + 20, 100))">
        <span class="soundIcon soundIconOn" aria-hidden="true"></span>
      </button>
    </div>
    <template v-if="inline">
      <div :key="isMicOn ? 'on' : 'off'" class="inlineLabel">{{ isMicOn ? '전송 중' : '누르고 말하기' }}</div>
      <button type="button" class="inlineBack" @click="emit('close')"><img src="/icons/Common/Arrow.svg" alt="" />뒤로가기</button>
    </template>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'

const emit = defineEmits(['close'])
const props = defineProps({ inline: Boolean })

const VOLUME_STORAGE_KEY = 'wally:speakerVolume'

function loadStoredVolume() {
  try {
    const stored = Number(localStorage.getItem(VOLUME_STORAGE_KEY))
    if (Number.isFinite(stored) && stored >= 0 && stored <= 100) return Math.round(stored / 5) * 5
  } catch { /* Storage may be unavailable. */ }
  return 0
}

// A first-time visitor starts at 0%; later openings restore the user's choice.
const volume = ref(loadStoredVolume())
watch(volume, (value) => {
  try { localStorage.setItem(VOLUME_STORAGE_KEY, String(value)) } catch { /* noop */ }
})
const volumeFill = computed(() =>
  `linear-gradient(to right, var(--home-accent) ${volume.value}%, var(--home-panel-border) ${volume.value}%)`,
)

// 아이콘 버튼으로 0%/100% 이동 시 5%씩 드르륵 훑으며 이동
let volumeSlideTimer = null

function stopVolumeSlide() {
  window.clearInterval(volumeSlideTimer)
  volumeSlideTimer = null
}

function slideVolumeTo(target) {
  stopVolumeSlide()
  const direction = target > volume.value ? 5 : -5
  if (volume.value === target) return
  volumeSlideTimer = window.setInterval(() => {
    const next = volume.value + direction
    volume.value = direction > 0 ? Math.min(next, target) : Math.max(next, target)
    if (volume.value === target) stopVolumeSlide()
  }, 24)
}
const isMicOn = ref(false)
const isMicPending = ref(false)
const targetAmplitude = ref(0)
const currentAmplitude = ref(0)
const waveTime = ref(0)

let animationFrame = 0
let audioContext
let analyser
let timeData
let mediaStream
let holdActive = false
let disposed = false

async function beginHold() {
  if (!props.inline || holdActive) return
  holdActive = true
  isMicOn.value = true
  if (isMicPending.value) return
  isMicPending.value = true
  const ready = await startAudioInput()
  isMicPending.value = false
  if (!holdActive || disposed) {
    stopWaveLoop()
    return
  }
  if (ready) startWaveLoop()
}
function startHold(event) {
  if (!props.inline || event.button !== 0) return
  event.preventDefault()
  event.currentTarget.setPointerCapture(event.pointerId)
  void beginHold()
}
function startHoldKey(event) {
  if (props.inline && !event.repeat) void beginHold()
}
function endHold() {
  if (!props.inline) return
  holdActive = false
  isMicOn.value = false
  stopWaveLoop()
}

const toggleMic = async () => {
  if (isMicPending.value) return

  if (isMicOn.value) {
    isMicOn.value = false
    stopWaveLoop()
    return
  }

  isMicPending.value = true
  const ready = await startAudioInput()
  isMicPending.value = false

  if (!ready) {
    // 홈 화면의 임시 미리보기: 입력을 사용할 수 없어도 시안 상태를 확인한다.
    isMicOn.value = props.inline
    return
  }

  isMicOn.value = true
  startWaveLoop()
}

// 시안 기준 막대 높이 프로필(px): 가운데가 봉우리인 10개 막대
const BAR_HEIGHTS = [6, 8, 10, 22, 30, 14, 16, 12, 8, 6]
const bars = computed(() => BAR_HEIGHTS.map((maxPx, i) => {
  if (!isMicOn.value) return { height: '0.4rem', opacity: 0.35 }

  const wobble = 0.5 + 0.5 * Math.sin(waveTime.value * (2.1 + (i % 4) * 0.55) + i * 1.7)
  // 하이브리드: 무음에도 wobble이 직접 잔잔한 흔들림을 만들고, 목소리가 잡히면 그 위로 크게 반응
  const voice = currentAmplitude.value * (0.45 + wobble * 0.55) * 1.12
  const idle = 0.08 + wobble * 0.28
  const strength = Math.min(Math.max(voice, idle), 1)
  return {
    height: `${(0.4 + (maxPx / 10 - 0.4) * strength).toFixed(2)}rem`,
    opacity: Number((0.55 + strength * 0.45).toFixed(2)),
  }
}))

const readMicLevel = () => {
  if (!analyser || !timeData) return 0

  analyser.getByteTimeDomainData(timeData)
  const total = timeData.reduce((sum, value) => {
    const centered = (value - 128) / 128
    return sum + centered * centered
  }, 0)
  const rms = Math.sqrt(total / timeData.length)

  return Math.min(Math.max((rms - 0.01) * 8.5, 0), 1)
}

const startAudioInput = async () => {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return false

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        autoGainControl: true,
        echoCancellation: false,
        noiseSuppression: false,
      },
    })
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    audioContext = new AudioContextClass()
    await audioContext.resume()
    analyser = audioContext.createAnalyser()
    analyser.fftSize = 256
    analyser.smoothingTimeConstant = 0.68
    timeData = new Uint8Array(analyser.fftSize)
    audioContext.createMediaStreamSource(mediaStream).connect(analyser)
    return true
  } catch {
    analyser = undefined
    timeData = undefined
    mediaStream?.getTracks().forEach((track) => track.stop())
    mediaStream = undefined
    void audioContext?.close()
    audioContext = undefined
    return false
  }
}

const startWaveLoop = () => {
  cancelAnimationFrame(animationFrame)

  const draw = () => {
    waveTime.value += 0.045
    targetAmplitude.value = readMicLevel()
    currentAmplitude.value += (targetAmplitude.value - currentAmplitude.value) * 0.12
    animationFrame = requestAnimationFrame(draw)
  }

  if (analyser && timeData) draw()
}

const stopWaveLoop = () => {
  cancelAnimationFrame(animationFrame)
  animationFrame = 0
  targetAmplitude.value = 0
  currentAmplitude.value = 0
  analyser = undefined
  timeData = undefined

  mediaStream?.getTracks().forEach((track) => track.stop())
  mediaStream = undefined

  void audioContext?.close()
  audioContext = undefined
}


onBeforeUnmount(() => {
  disposed = true
  holdActive = false
  stopVolumeSlide()
  stopWaveLoop()
})
</script>

<style scoped>
.homeDrawer {
  position: relative;
  z-index: 90;
  width: 100%;
  flex: 0 0 auto;
  /* 홈 드로어 4종 공통 높이 42rem. 작은 화면에서는 뷰포트에 맞춰 줄어든다 */
  height: min(clamp(27.2rem, 70dvh, 42rem), calc(100dvh - 9rem));
  margin-top: 2.4rem;
  border-radius: 2rem 2rem 0 0;
  background-color: var(--home-panel-bg);
  overflow: hidden;
  text-align: center;
  font-size: 1.6rem;
  color: var(--home-text);
  font-family: Malang, "Hancom MalangMalang", sans-serif;
  box-shadow: 0 -1.2rem 2.4rem rgba(45, 41, 38, 0.08);
}
.homeDrawer.inlineTalk { height: 23rem; min-height: 23rem; margin: 0; border-radius: 0; box-shadow: none; overflow: visible; }
.inlineTalk .micGroup { top: 2.4rem; width: 12rem; height: 12rem; }
.inlineTalk .micGroup { touch-action: none; }
.inlineTalk .micOuter { width: 12rem; height: 12rem; }
.inlineTalk .micMiddle { width: 10.66rem; height: 10.66rem; }
.inlineTalk .micInner { width: 10.16rem; height: 10rem; }
.inlineTalk .micIcon { width: 2.7rem; height: 4rem; }
.inlineLabel { position: absolute; top: 15rem; left: 0; width: 100%; min-height: 1.8rem; background: var(--home-panel-bg); font-size: 1.2rem; }
.inlineBack { position: absolute; bottom: 1rem; left: 50%; transform: translateX(-50%); display: inline-flex; align-items: center; gap: .6rem; border: 0; padding: .8rem; background: transparent; color: var(--home-text); font: 1.1rem Malang, sans-serif; cursor: pointer; white-space: nowrap; }
.inlineBack img { width: 1.2rem; height: 1.2rem; filter: var(--home-icon-filter); }

.closeButton {
  position: absolute;
  top: 1.4rem;
  left: 2rem;
  width: 2.4rem;
  height: 2.4rem;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.closeButton:focus,
.closeButton:focus-visible,
.micGroup:focus,
.micGroup:focus-visible {
  outline: none;
}

.iconClose {
  width: 2.4rem;
  height: 2.4rem;
  display: block;
  background-color: var(--home-text);
  mask: url("/icons/Common/Close.svg") center / contain no-repeat;
  -webkit-mask: url("/icons/Common/Close.svg") center / contain no-repeat;
}

.title {
  position: absolute;
  width: 6.2rem;
  top: 1.4rem;
  left: 50%;
  transform: translateX(-50%);
  display: inline-block;
  height: 2.4rem;
  font-family: MalangBold, Malang, "Hancom MalangMalang", sans-serif;
}

.micGroup {
  position: absolute;
  /* 마이크(13rem)+파형 묶음(총 17.6rem)을 제목 아래~음량 영역 위 공간의 세로 중앙에.
     시안 320px 카드에서는 6.4rem, 공통 420px 카드에서는 7.4rem */
  top: 8.4rem; /* 시안 64px × 1.31 (320px 시안을 420px 카드에 비례 확대) */
  left: 50%;
  width: 17rem; /* 시안 130px × 1.31 */
  height: 17rem;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
  transform: translateX(-50%);
  transition: transform 0.18s ease;
  -webkit-tap-highlight-color: transparent;
}

.micGroup:active {
  transform: translateX(-50%) scale(0.95);
}

.micGroup:disabled {
  cursor: default;
}

.micGroupOn {
  transform: translateX(-50%);
}

.micGroupOn:active {
  transform: translateX(-50%) scale(0.95);
}

.micLayer,
.micIcon {
  position: absolute;
  top: 50%;
  left: 50%;
  display: block;
  object-fit: contain;
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.micOuter {
  width: 17rem;
  height: 17rem;
  transition: filter 0.18s ease, opacity 0.18s ease;
}

.micGroupOn .micOuter {
  opacity: 1;
  animation: micOrangeGlow 1.42s ease-in-out infinite;
}

.micMiddle {
  width: 15.1rem;
  height: 15.1rem;
  opacity: 0.82;
}

body.theme-dark .micMiddle,
#app.theme-dark .micMiddle {
  opacity: 0.9;
  filter: saturate(1.08) contrast(1.06);
}

.micGroupOn .micMiddle {
  opacity: 1;
  animation: micOrangeGlow 1.42s 0.18s ease-in-out infinite;
}

.micInner {
  width: 14.4rem;
  height: 14.2rem;
  opacity: 0.9;
}

.micGroupOn .micInner {
  opacity: 1;
}

.micIcon {
  width: 3.8rem;
  height: 5.8rem;
  /* 마스크로 그려 색을 상태에 따라 바꿀 수 있게 — 꺼짐: 진갈색, 말하기 중: 주황.
     뒤의 원(Ellipse 3)은 테마와 무관한 크림색 SVG라 본문색 대신 고정 진갈색 토큰을 쓴다. */
  background-color: var(--home-mic-icon);
  mask: url('/icons/Home/Frame.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/Home/Frame.svg') center / contain no-repeat;
  transition: transform 0.18s ease, background-color 0.18s ease;
}

.micGroupOn .micIcon {
  background-color: var(--home-accent);
}

.barGroup {
  position: absolute;
  /* 마이크 하단 +1.6rem 을 따라간다 (320px: 21rem, 420px: 24rem) */
  top: 27.6rem; /* 시안 210px × 1.31 */
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: flex-end;
  gap: 0.5rem;
  height: 3.9rem; /* 시안 30px × 1.31 */
  pointer-events: none;
}

.micBar {
  width: 0.4rem;
  border-radius: 0.2rem;
  background-color: var(--home-accent);
  transition: height 0.15s ease, opacity 0.15s ease;
}

.volHead {
  position: absolute;
  /* 슬라이더(soundBar) 바로 위에 하단 기준으로 고정 — 시안 라벨 top 257px = soundBar top −1.3rem */
  bottom: 9.3rem; /* soundBar bottom(4rem) + 높이(5.2rem) + 0.1rem */
  right: 1.6rem;
  left: 1.6rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 1rem;
  color: var(--home-text);
}

.soundBar {
  position: absolute;
  /* 하단 고정: 슬라이더 중심이 카드 하단에서 6.5rem — 조명 슬라이더·카메라 확대축소 슬라이더와 같은 선 */
  bottom: 4rem; /* 하단 정렬: 카메라·온도 프레임 하단(4rem)과 동일, 슬라이더 중심 6.6rem */
  right: 0;
  left: 0;
  display: flex;
  align-items: center;
  gap: 0.8rem;
  height: 5.2rem; /* 시안 40px × 1.31 */
  padding: 0 1.6rem;
}

.soundIconBtn {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.28s cubic-bezier(0.34, 1.86, 0.44, 1);
}

.soundIconBtn:active {
  transform: scale(0.95);
  transition-duration: 0.08s;
}

.soundIconBtn:focus,
.soundIconBtn:focus-visible {
  outline: none;
}

.soundIcon {
  display: block;
  width: 3.1rem; /* 시안 24px × 1.31 */
  height: 3.1rem;
  background-color: var(--home-text);
}

.soundIconMute {
  mask: url('/icons/Common/Sound_Mute.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/Common/Sound_Mute.svg') center / contain no-repeat;
}

.soundIconOn {
  mask: url('/icons/Home/Sound.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/Home/Sound.svg') center / contain no-repeat;
}

.volRange {
  flex: 1;
  min-width: 0;
  height: 0.8rem;
  margin: 0;
  appearance: none;
  -webkit-appearance: none;
  border-radius: 0.4rem;
  background-color: var(--home-panel-border);
  outline: none;
  cursor: pointer;
}

.volRange::-webkit-slider-thumb {
  appearance: none;
  -webkit-appearance: none;
  width: 1.6rem;
  height: 1.6rem;
  border: 0;
  border-radius: 50%;
  background-color: var(--home-slider-thumb);
  box-shadow: 0.2rem 0.2rem 0.4rem rgba(0, 0, 0, 0.25);
}

.volRange::-moz-range-thumb {
  width: 1.6rem;
  height: 1.6rem;
  border: 0;
  border-radius: 50%;
  background-color: var(--home-slider-thumb);
  box-shadow: 0.2rem 0.2rem 0.4rem rgba(0, 0, 0, 0.25);
}

@keyframes micOrangeGlow {
  0%, 100% {
    filter: brightness(1) drop-shadow(0 0 0 rgba(255, 176, 133, 0));
  }

  42% {
    filter: brightness(1.18) drop-shadow(0 0 1.15rem rgba(255, 176, 133, 0.72));
  }
}

@media (orientation: landscape) {
  .homeDrawer {
    display: none;
  }
}

:global(html.home-force-portrait) .homeDrawer {
  display: block;
}
</style>
