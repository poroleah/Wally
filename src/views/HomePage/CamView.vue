<template>
  <div :class="[$style.wrapper, vlmOpen && $style.vlmLayout]">
    <div v-if="isLandscape && !vlmOpen" :class="$style.landscapeTitle">{{ selectedCamera?.name || '카메라' }}</div>
    <div :class="$style.video">
      <div :class="$style.streamFrame" :style="streamFrameStyle">
      
      <video
        ref="inlineVideo"
        :src="nativeVideoSrc"
        :class="[$style.videoImg, !inlineVideoReady ? $style.mediaHidden : '']"
        autoplay
        muted
        preload="auto"
        loop
        :muted="isMuted"
        playsinline
        webkit-playsinline
        crossorigin="anonymous"
        @loadeddata="playVideo(inlineVideo)"
        @canplay="playVideo(inlineVideo)"
        @playing="handleMediaPlaying('inline')"
        @loadedmetadata="updateVideoAspectRatio"
        @error="handleVideoError"
      />
      <div v-if="!inlineVideoReady" :class="$style.streamPlaceholder" aria-hidden="true">
        <img src="/icons/Brand/Logo_Mark_Dark.svg" :class="$style.streamPlaceholderLogo" alt="" />
      </div>
      </div>
      <div v-if="statusText" :class="$style.statusOverlay">
        <span>{{ statusText }}</span>
        <button v-if="canRetry" type="button" :class="[$style.retryBtn, 'streamRetryButton']" @click.stop="retryStream">다시 시도</button>
      </div>
      
      
      
      <div :class="$style.overlay">
        <div :class="[$style.iconBtn, $style.soundToggleButton]" @click="isMuted = !isMuted">
          <img v-if="!isMuted" src="/icons/Home/Sound.svg?v=2" :class="$style.soundIcon" />
          <img v-else src="/icons/Common/Sound_Mute.svg?v=2" :class="$style.soundIcon" />
        </div>
        <div v-if="!isLandscape" :class="$style.iconBtn" @click="openExpandedView">
          <img src="/icons/Home/Zoom.svg?v=2" :class="$style.soundIcon" />
        </div>
      </div>
      
      
      <div v-if="isLandscape" :class="$style.landscapeTopButtons">
        <button type="button" aria-label="VLM 분석" :aria-expanded="vlmOpen" @click="vlmOpen = !vlmOpen"><img src="/icons/Home/Line.svg" alt="" /></button>
        <button type="button" aria-label="가로 화면 닫기" @click="exitLandscapeView"><img src="/icons/Home/Zoom2.svg" alt="" /></button>
      </div>
      <button v-if="isLandscape" type="button" :class="$style.landscapeSound" :aria-label="isMuted ? '소리 켜기' : '소리 끄기'" @click="isMuted = !isMuted"><img :src="isMuted ? '/icons/Common/Sound_Mute.svg?v=2' : '/icons/Home/Sound.svg?v=2'" alt="" /></button>
      <Transition name="cameraRotationCover">
        <div v-if="isOrientationTransition" :class="$style.rotationCam" aria-hidden="true">
          <img src="/icons/Brand/Logo_Mark_Dark.svg" :class="$style.rotationLogo" alt="" />
        </div>
      </Transition>
    </div>
    <VlmPanel v-if="isLandscape && vlmOpen" @close="vlmOpen = false" />
  </div>
  
  <Teleport to="body">
    <div v-if="isExpanded && !isLandscape" :class="[$style.fullscreen, $style.rotatedFallback, 'fullscreenNoHighlight']">
      <div :class="[$style.fullscreenStage, vlmOpen && $style.vlmLayout]">
        <div :class="$style.fallbackTitle">{{ selectedCamera?.name || '카메라' }}</div>
        <div :class="$style.fullscreenContent" @click.stop>
          <div :class="$style.fullVideoArea">
            
            <div :class="$style.fullStreamFrame" :style="streamFrameStyle">
            <video
              ref="expandedVideo"
              :src="nativeVideoSrc"
              :class="[$style.fullImg, !expandedVideoReady ? $style.mediaHidden : '']"
              autoplay
              muted
              preload="auto"
              loop
              :muted="isMuted"
              playsinline
              webkit-playsinline
              @loadeddata="playVideo(expandedVideo)"
              @canplay="playVideo(expandedVideo)"
              @playing="handleMediaPlaying('expanded')"
              @loadedmetadata="updateVideoAspectRatio"
              @error="handleVideoError"
            />
            <div v-if="!expandedVideoReady" :class="$style.streamPlaceholder" aria-hidden="true">
              <img src="/icons/Brand/Logo_Mark_Dark.svg" :class="$style.streamPlaceholderLogo" alt="" />
            </div>
            </div>
            <div v-if="statusText" :class="[$style.statusOverlay, $style.fullStatusOverlay]">
              <span>{{ statusText }}</span>
              <button v-if="canRetry" type="button" :class="[$style.retryBtn, 'streamRetryButton']" @click.stop="retryStream">다시 시도</button>
            </div>
            
            
            
            
            <div :class="$style.landscapeTopButtons">
              <button type="button" aria-label="VLM 분석" :aria-expanded="vlmOpen" @click="vlmOpen = !vlmOpen"><img src="/icons/Home/Line.svg" alt="" /></button>
              <button type="button" aria-label="확대 화면 닫기" @click="closeExpandedView"><img src="/icons/Home/Zoom2.svg" alt="" /></button>
            </div>
            <button type="button" :class="$style.landscapeSound" :aria-label="isMuted ? '소리 켜기' : '소리 끄기'" @click="isMuted = !isMuted"><img :src="isMuted ? '/icons/Common/Sound_Mute.svg?v=2' : '/icons/Home/Sound.svg?v=2'" alt="" /></button>
          </div>
        </div>
        <VlmPanel v-if="vlmOpen" @close="vlmOpen = false" />
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { Capacitor } from '@capacitor/core'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useAuth } from '@/composables/useAuth'
import { probeSession } from '@/composables/useFetch'
import { useCamera } from '@/composables/useCamera'
import { getHlsUrl, getWhepUrl } from '@/endpoints'
import network from '../../../config/network.json'
import { useWebRtcStream } from '@/composables/useWebRtcStream'
import VlmPanel from './VlmPanel.vue'
import { getReliableLandscape, ORIENTATION_DEBOUNCE_MS } from '@/utils/viewportOrientation'

const CAMERA_CONTROL_STORAGE_KEY = 'wally:cameraControlState'

function readCameraControlState() {
  try {
    const value = JSON.parse(window.localStorage.getItem(CAMERA_CONTROL_STORAGE_KEY) || '{}')
    return {
      muted: typeof value.muted === 'boolean' ? value.muted : true,
      videoMode: typeof value.videoMode === 'boolean' ? value.videoMode : false,
    }
  } catch {
    return { muted: true, videoMode: false }
  }
}

function saveCameraControlState() {
  try {
    window.localStorage.setItem(CAMERA_CONTROL_STORAGE_KEY, JSON.stringify({
      muted: isMuted.value,
      videoMode: storedCameraControlState.videoMode,
    }))
  } catch { /* Storage may be unavailable. */ }
}

const storedCameraControlState = readCameraControlState()
const isMuted = ref(storedCameraControlState.muted)
const isExpanded = ref(false)
const isLandscape = ref(false)
const vlmOpen = ref(false)
const isOrientationTransition = ref(false)
const inlineVideo = ref(null)
const expandedVideo = ref(null)
const inlineVideoReady = ref(false)
const expandedVideoReady = ref(false)
const videoAspectRatio = ref(16 / 9)
const streamFrameStyle = computed(() => ({ '--video-aspect-ratio': videoAspectRatio.value }))

function updateVideoAspectRatio(event) {
  const video = event.currentTarget
  if (video?.videoWidth > 0 && video?.videoHeight > 0) {
    videoAspectRatio.value = video.videoWidth / video.videoHeight
  }
}
const STREAM_PROTOCOL_STORAGE_KEY = 'wally_stream_protocol'
const STREAM_PROTOCOLS = new Set(['hls', 'webrtc'])

function normalizeProtocol(value) {
  return STREAM_PROTOCOLS.has(value) ? value : network.stream.defaultProtocol
}

function readStoredProtocol() {
  try {
    return normalizeProtocol(window.localStorage.getItem(STREAM_PROTOCOL_STORAGE_KEY))
  } catch {
    return network.stream.defaultProtocol
  }
}

const protocol = ref(readStoredProtocol())
const { accessToken } = useAuth()
const { cameraUrl, selectedCamera, loading, error, cameraViewState, reconnectKey, loadCameras, setConnected, setDisconnected } = useCamera()
let orientationTransitionTimer = null
let orientationUpdateTimer = null

function showOrientationTransition() {
  isOrientationTransition.value = true
  window.clearTimeout(orientationTransitionTimer)
  orientationTransitionTimer = window.setTimeout(() => {
    requestAnimationFrame(() => {
      isOrientationTransition.value = false
    })
  }, 320)
}

function handleOrientationChange() {
  queueOrientationUpdate()
}

function handleViewportResize() {
  queueOrientationUpdate()
}

function queueOrientationUpdate() {
  window.clearTimeout(orientationUpdateTimer)
  orientationUpdateTimer = window.setTimeout(() => {
    orientationUpdateTimer = null
    void updateOrientation()
  }, ORIENTATION_DEBOUNCE_MS)
}

function closeExpandedView() {
  isExpanded.value = false
  vlmOpen.value = false
}

function openExpandedView() {
  const viewportLandscape = window.innerWidth > window.innerHeight

  if (viewportLandscape) {
    document.documentElement.classList.remove('home-force-portrait')
    window.dispatchEvent(new CustomEvent('wally:home-force-portrait', { detail: false }))
    isExpanded.value = false
    isLandscape.value = true
    setNativeImmersiveMode(true)
    void nextTick().then(() => replayInlineVideo())
    return
  }

  isExpanded.value = true
}

function handleAndroidBack(event) {
  if (isLandscape.value) {
    event.preventDefault()
    void exitLandscapeView()
    return
  }

  if (isExpanded.value) {
    event.preventDefault()
    closeExpandedView()
  }
}

defineExpose({
  protocol,
  toggleProtocol: () => selectProtocol(protocol.value === 'hls' ? 'webrtc' : 'hls'),
  retryStream: () => retryStream(),
})

async function exitLandscapeView() {
  setNativeImmersiveMode(false)
  isExpanded.value = false
  isLandscape.value = false
  vlmOpen.value = false
  document.documentElement.classList.add('home-force-portrait')
  window.dispatchEvent(new CustomEvent('wally:home-force-portrait', { detail: true }))

  if (document.fullscreenElement) {
    try {
      await document.exitFullscreen?.()
    } catch {
      // Ignore unsupported fullscreen exit failures.
    }
  }
}

const playbackError = ref('')
const streamLoading = ref(false)
const timedOut = ref(false)
let inlineHls = null
let expandedHls = null
let HlsLib = null
let timeoutTimer = null
let retryTimer = null
let longRecoveryTimer = null
let networkRecoveryTimer = null
const setNativeImmersiveMode = (enabled) => {
  try {
    window.WallySystemUi?.setImmersive(Boolean(enabled))
  } catch (err) {
    console.warn('Failed to update Android system bars', err)
  }
}
const setPortraitExpandedStatusBar = (expanded) => {
  try {
    const appUsesDarkTheme = document.documentElement.classList.contains('theme-dark')
    window.WallySystemUi?.setStatusBarLightContent(Boolean(expanded) || appUsesDarkTheme)
  } catch (err) {
    console.warn('Failed to update Android status bar contrast', err)
  }
}
let stallTimer = null
let streamSessionId = 0
let connectDeadline = 0
let retryAttempts = 0
let longRecoveryAttempts = 0
const CONNECT_TIMEOUT = network.stream.connectTimeoutMs
const RETRY_DELAY = network.stream.retryBackoffMs
const STALL_TIMEOUT = network.stream.stallTimeoutMs
const MAX_AUTO_RETRIES = network.stream.maxAutoRetries
const LONG_RECOVERY_DELAYS = network.stream.longRecoveryDelaysMs

const {
  mediaStream: webRtcMediaStream,
  connect: connectWebRtc,
  disconnect: disconnectWebRtc,
} = useWebRtcStream({
  getUrl: getWhepUrl,
  connectTimeout: CONNECT_TIMEOUT,
  retryDelay: RETRY_DELAY,
  onTerminalFailure: () => fallbackToHls(),
})

const videoSrc = computed(() => cameraUrl.value || (cameraViewState.value === 'configured' ? getHlsUrl() : ''))
const isHlsStream = computed(() => protocol.value === 'hls' && videoSrc.value.includes('.m3u8'))
const nativeVideoSrc = computed(() => (protocol.value === 'webrtc' || isHlsStream.value ? undefined : videoSrc.value))

const statusText = computed(() => {
  if (loading.value || streamLoading.value) return '카메라 연결 중'
  if (timedOut.value) return '카메라 연결 시간이 초과되었습니다.'
  if (error.value) return error.value
  if (playbackError.value && videoSrc.value) return playbackError.value
  if (cameraViewState.value === 'unconfigured') return '등록된 카메라가 없습니다.'
  if (!videoSrc.value) return '카메라 영상이 없습니다.'
  return ''
})
const canRetry = computed(() => Boolean(timedOut.value || error.value || playbackError.value || (!loading.value && !videoSrc.value)))

const syncMutedState = (target) => {
  if (!target) return
  target.defaultMuted = isMuted.value
  target.muted = isMuted.value
}

const handleVideoError = () => {
  if (!videoSrc.value) return
  playbackError.value = '카메라 영상을 재생할 수 없습니다.'
  streamLoading.value = false
  setDisconnected()
  scheduleLongRecovery()
}

const clearLongRecovery = ({ resetAttempts = false } = {}) => {
  if (longRecoveryTimer) {
    clearTimeout(longRecoveryTimer)
    longRecoveryTimer = null
  }
  if (resetAttempts) longRecoveryAttempts = 0
}

const clearStreamTimers = () => {
  if (timeoutTimer) {
    clearTimeout(timeoutTimer)
    timeoutTimer = null
  }
  if (retryTimer) {
    clearTimeout(retryTimer)
    retryTimer = null
  }
  if (stallTimer) {
    clearInterval(stallTimer)
    stallTimer = null
  }
  clearLongRecovery()
}

const onPlaying = () => {
  streamLoading.value = false
  timedOut.value = false
  playbackError.value = ''
  retryAttempts = 0
  clearLongRecovery({ resetAttempts: true })
  setConnected()
  if (timeoutTimer) {
    clearTimeout(timeoutTimer)
    timeoutTimer = null
  }
}

function scheduleLongRecovery() {
  if (longRecoveryTimer || !videoSrc.value || !navigator.onLine || document.visibilityState !== 'visible') return

  const delayIndex = Math.min(longRecoveryAttempts, LONG_RECOVERY_DELAYS.length - 1)
  const delay = LONG_RECOVERY_DELAYS[delayIndex]
  longRecoveryAttempts += 1
  longRecoveryTimer = setTimeout(() => {
    longRecoveryTimer = null
    if (!videoSrc.value || !navigator.onLine || document.visibilityState !== 'visible') return
    void replayInlineVideo()
  }, delay)
}

const scheduleRetry = (sessionId) => {
  if (Date.now() >= connectDeadline || retryAttempts >= MAX_AUTO_RETRIES) {
    streamLoading.value = false
    timedOut.value = true
    setDisconnected()
    scheduleLongRecovery()
    return
  }
  retryAttempts += 1
  if (retryTimer) clearTimeout(retryTimer)
  retryTimer = setTimeout(() => {
    if (sessionId !== streamSessionId || Date.now() >= connectDeadline) return
    replayInlineVideo({ preserveRetryCount: true })
  }, RETRY_DELAY)
}

const startTimeout = (sessionId) => {
  if (timeoutTimer) clearTimeout(timeoutTimer)
  timeoutTimer = setTimeout(() => {
    if (sessionId !== streamSessionId) return
    streamLoading.value = false
    timedOut.value = true
    setDisconnected()
    destroyHls('inline')
    scheduleLongRecovery()
  }, CONNECT_TIMEOUT)
}

const startStallDetection = (sessionId) => {
  if (stallTimer) clearInterval(stallTimer)
  let lastTime = 0
  stallTimer = setInterval(() => {
    if (sessionId !== streamSessionId) {
      clearInterval(stallTimer)
      stallTimer = null
      return
    }

    const video = inlineVideo.value
    if (!video || streamLoading.value || timedOut.value) return
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.paused || video.ended || video.currentTime <= lastTime + 0.05) {
      scheduleRetry(sessionId)
      return
    }
    lastTime = video.currentTime
  }, STALL_TIMEOUT)
}

const ensureHls = async () => {
  if (HlsLib) return HlsLib
  const mod = await import('hls.js/light')
  HlsLib = mod.default
  return HlsLib
}

const destroyHls = (target = 'all') => {
  if ((target === 'all' || target === 'inline') && inlineHls) {
    inlineHls.destroy()
    inlineHls = null
  }

  if ((target === 'all' || target === 'expanded') && expandedHls) {
    expandedHls.destroy()
    expandedHls = null
  }
}

function handleMediaPlaying(target) {
  const video = target === 'expanded' ? expandedVideo.value : inlineVideo.value
  const revealVideo = () => {
    if (!video || video.paused || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return
    if (target === 'inline') inlineVideoReady.value = true
    if (target === 'expanded') expandedVideoReady.value = true
  }

  if (typeof video?.requestVideoFrameCallback === 'function') {
    video.requestVideoFrameCallback(revealVideo)
  } else {
    window.setTimeout(revealVideo, 120)
  }
  onPlaying()
}

function selectProtocol(nextProtocol) {
  const normalizedProtocol = normalizeProtocol(nextProtocol)
  if (normalizedProtocol === protocol.value) return

  // Hide both video elements before either one is reset. In portrait expanded
  // mode the expanded HLS element was otherwise still marked ready while
  // load() briefly exposed Android WebView's native playback placeholder.
  inlineVideoReady.value = false
  expandedVideoReady.value = false
  protocol.value = normalizedProtocol
}

function writeStoredProtocol(nextProtocol) {
  try {
    window.localStorage.setItem(STREAM_PROTOCOL_STORAGE_KEY, normalizeProtocol(nextProtocol))
  } catch {
    // The in-memory selection remains usable when storage is unavailable.
  }
}

function fallbackToHls() {
  if (protocol.value !== 'webrtc') return
  protocol.value = 'hls'
}

function clearVideoStream(video) {
  if (!video?.srcObject) return
  video.pause()
  video.srcObject = null
}

async function attachSharedWebRtcStream(video) {
  if (!video || !webRtcMediaStream.value) return false
  if (video.srcObject !== webRtcMediaStream.value) {
    if (video === inlineVideo.value) inlineVideoReady.value = false
    if (video === expandedVideo.value) expandedVideoReady.value = false
    resetVideoElement(video)
    video.srcObject = webRtcMediaStream.value
  }
  await playVideo(video)
  return true
}

async function startWebRtcStream() {
  if (!videoSrc.value || protocol.value !== 'webrtc') return
  streamLoading.value = true
  timedOut.value = false
  playbackError.value = ''
  setDisconnected()

  const stream = await connectWebRtc()
  if (!stream || protocol.value !== 'webrtc') return

  if (isExpanded.value) await attachSharedWebRtcStream(expandedVideo.value)
  else await attachSharedWebRtcStream(inlineVideo.value)
  onPlaying()
}

const resetVideoElement = (video) => {
  if (!video) return
  video.pause()
  video.removeAttribute('src')
  video.load()
}

const attachHls = async (video, target, sessionId = streamSessionId) => {
  if (!video || !videoSrc.value || !isHlsStream.value) return

  const Hls = await ensureHls().catch(() => null)
  if (!Hls) {
    handleVideoError()
    return
  }

  destroyHls(target)
  if (Hls.isSupported()) {
    const hls = new Hls({
      // 라이브 지연 튜닝 — 키는 hls.js 옵션명 그대로 (config/network.json)
      ...network.stream.hlsBuffer,
      // The HLS relay sits behind the gateway; every request — playlist and
      // segments alike — must carry the access token.
      xhrSetup: (xhr) => {
        if (accessToken.value) xhr.setRequestHeader('Authorization', `Bearer ${accessToken.value}`)
      },
    })
    hls.loadSource(videoSrc.value)
    hls.attachMedia(video)
    hls.on(Hls.Events.MANIFEST_PARSED, () => playVideo(video))
    hls.on(Hls.Events.ERROR, (_, data) => {
      if (!data?.fatal) return
      // A dead token 401s every relay request without surfacing here as
      // auth; the probe refreshes it so the retry carries a live token.
      probeSession()
      if (target === 'inline' && sessionId === streamSessionId && Date.now() < connectDeadline) {
        scheduleRetry(sessionId)
        return
      }
      handleVideoError()
    })

    if (target === 'inline') inlineHls = hls
    if (target === 'expanded') expandedHls = hls
    return
  }

  if (video.canPlayType('application/vnd.apple.mpegurl')) {
    // Native HLS cannot set headers; the token rides the playlist URL.
    // Segment requests do not inherit it, so native-only browsers are
    // limited — hls.js above is the supported path.
    const separator = videoSrc.value.includes('?') ? '&' : '?'
    video.src = `${videoSrc.value}${separator}token=${encodeURIComponent(accessToken.value || '')}`
    await playVideo(video)
    return
  }

  handleVideoError()
}

const setupVideoSource = async (video, target, sessionId = streamSessionId) => {
  if (!video) return
  syncMutedState(video)

  if (protocol.value === 'webrtc') {
    if (webRtcMediaStream.value) {
      await attachSharedWebRtcStream(video)
    } else if (target === 'inline') {
      await startWebRtcStream()
    }
    return
  }

  if (isHlsStream.value) {
    if (target === 'inline') inlineVideoReady.value = false
    if (target === 'expanded') expandedVideoReady.value = false
    await attachHls(video, target, sessionId)
    return
  }

  destroyHls(target)
  if (videoSrc.value && video.src !== videoSrc.value) {
    video.src = videoSrc.value
  }
  await playVideo(video)
}

const playVideo = async (target) => {
  if (!target) return

  try {
    syncMutedState(target)
    await target.play()
    if (target === inlineVideo.value) onPlaying()
  } catch (error) {
    // Ignore autoplay failures; browser policies may require user interaction.
  }
}

const replayInlineVideo = async ({ preserveRetryCount = false } = {}) => {
  if (!videoSrc.value) return
  if (!preserveRetryCount) retryAttempts = 0
  const sessionId = ++streamSessionId
  streamLoading.value = true
  timedOut.value = false
  playbackError.value = ''
  setDisconnected()
  connectDeadline = Date.now() + CONNECT_TIMEOUT
  if (protocol.value === 'hls') startTimeout(sessionId)
  startStallDetection(sessionId)
  await nextTick()
  await setupVideoSource(inlineVideo.value, 'inline', sessionId)
}

const retryStream = async () => {
  streamSessionId++
  clearStreamTimers()
  destroyHls()
  disconnectWebRtc()
  clearVideoStream(inlineVideo.value)
  clearVideoStream(expandedVideo.value)
  resetVideoElement(inlineVideo.value)
  resetVideoElement(expandedVideo.value)
  playbackError.value = ''
  timedOut.value = false
  retryAttempts = 0
  longRecoveryAttempts = 0
  await loadCameras({ force: true })
  await replayInlineVideo()
  if (isExpanded.value) {
    await setupVideoSource(expandedVideo.value, 'expanded')
  }
}

const handleVisibilityChange = () => {
  if (document.visibilityState === 'visible' && navigator.onLine) {
    clearLongRecovery({ resetAttempts: true })
    replayInlineVideo()
  } else {
    clearLongRecovery()
  }
}

const clearNetworkRecoveryTimer = () => {
  if (!networkRecoveryTimer) return
  clearTimeout(networkRecoveryTimer)
  networkRecoveryTimer = null
}

const handleNetworkOffline = () => {
  clearNetworkRecoveryTimer()
  streamSessionId += 1
  clearStreamTimers()
  destroyHls()
  disconnectWebRtc()
  clearVideoStream(inlineVideo.value)
  clearVideoStream(expandedVideo.value)
  streamLoading.value = false
  timedOut.value = false
  playbackError.value = '네트워크 연결을 확인해주세요.'
  setDisconnected()
}

const handleNetworkOnline = () => {
  clearNetworkRecoveryTimer()
  if (document.visibilityState !== 'visible') return

  networkRecoveryTimer = setTimeout(() => {
    networkRecoveryTimer = null
    if (!navigator.onLine || document.visibilityState !== 'visible') return
    void retryStream()
  }, 500)
}

const updateOrientation = async () => {
  const wasLandscape = isLandscape.value
  const viewportLandscape = getReliableLandscape(wasLandscape)
  const rawViewportLandscape = window.innerWidth > window.innerHeight

  if (document.documentElement.classList.contains('home-force-portrait')) {
    if (!rawViewportLandscape) {
      document.documentElement.classList.remove('home-force-portrait')
      window.dispatchEvent(new CustomEvent('wally:home-force-portrait', { detail: false }))
    } else {
      isLandscape.value = false
      return
    }
  }

  if (wasLandscape !== viewportLandscape) showOrientationTransition()
  isLandscape.value = viewportLandscape
  setNativeImmersiveMode(isLandscape.value)

  if (isLandscape.value) {
    isExpanded.value = false
  } else if (wasLandscape) {
    closeExpandedView()
  }

  if (wasLandscape !== isLandscape.value) {
    await nextTick()
    await replayInlineVideo()
  }
}

onMounted(async () => {
  updateOrientation()
  window.addEventListener('resize', handleViewportResize)
  window.addEventListener('wally:android-back', handleAndroidBack)
  window.addEventListener('orientationchange', handleOrientationChange)
  window.visualViewport?.addEventListener('resize', handleViewportResize)
  window.addEventListener('pageshow', replayInlineVideo)
  window.addEventListener('online', handleNetworkOnline)
  window.addEventListener('offline', handleNetworkOffline)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  await loadCameras({ force: true })
})

onBeforeUnmount(() => {
  setNativeImmersiveMode(false)
  setPortraitExpandedStatusBar(false)
  window.clearTimeout(orientationTransitionTimer)
  window.clearTimeout(orientationUpdateTimer)
  clearNetworkRecoveryTimer()
  document.documentElement.classList.remove('home-force-portrait')
  window.dispatchEvent(new CustomEvent('wally:home-force-portrait', { detail: false }))
  streamSessionId++
  clearStreamTimers()
  destroyHls()
  disconnectWebRtc()
  clearVideoStream(inlineVideo.value)
  clearVideoStream(expandedVideo.value)
  window.removeEventListener('resize', handleViewportResize)
  window.removeEventListener('wally:android-back', handleAndroidBack)
  window.removeEventListener('orientationchange', handleOrientationChange)
  window.visualViewport?.removeEventListener('resize', handleViewportResize)
  window.removeEventListener('pageshow', replayInlineVideo)
  window.removeEventListener('online', handleNetworkOnline)
  window.removeEventListener('offline', handleNetworkOffline)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
})

watch(
  videoSrc,
  async () => {
    streamSessionId++
    clearStreamTimers()
    destroyHls('inline')
    playbackError.value = ''
    if (!videoSrc.value) {
      streamLoading.value = false
      timedOut.value = false
      longRecoveryAttempts = 0
      setDisconnected()
      return
    }
    await replayInlineVideo()
    if (isExpanded.value) {
      await setupVideoSource(expandedVideo.value, 'expanded')
    }
  },
  { immediate: true },
)

watch(protocol, async (nextProtocol) => {
  writeStoredProtocol(nextProtocol)
  inlineVideoReady.value = false
  expandedVideoReady.value = false
  streamSessionId++
  clearStreamTimers()
  destroyHls()
  disconnectWebRtc()
  clearVideoStream(inlineVideo.value)
  clearVideoStream(expandedVideo.value)
  resetVideoElement(inlineVideo.value)
  resetVideoElement(expandedVideo.value)
  playbackError.value = ''
  timedOut.value = false
  retryAttempts = 0
  longRecoveryAttempts = 0
  await replayInlineVideo()
  if (isExpanded.value) await setupVideoSource(expandedVideo.value, 'expanded')
})

watch(webRtcMediaStream, async (stream) => {
  if (protocol.value !== 'webrtc') return
  if (!stream) {
    clearVideoStream(inlineVideo.value)
    clearVideoStream(expandedVideo.value)
    return
  }
  await nextTick()
  if (isExpanded.value) await attachSharedWebRtcStream(expandedVideo.value)
  else await attachSharedWebRtcStream(inlineVideo.value)
})

watch(reconnectKey, async () => {
  await retryStream()
})

watch(isMuted, () => {
  syncMutedState(inlineVideo.value)
  syncMutedState(expandedVideo.value)
  saveCameraControlState()
})


watch(isExpanded, async (expanded) => {
  setPortraitExpandedStatusBar(expanded)
  if (!expanded) {
    expandedVideoReady.value = false
    destroyHls('expanded')
    clearVideoStream(expandedVideo.value)
    await nextTick()
    await replayInlineVideo()
    return
  }

  await nextTick()
  await setupVideoSource(expandedVideo.value, 'expanded')
})
</script>

<style module>
.rotationCam {
  position: absolute;
  inset: 0;
  z-index: 40;
  display: grid;
  place-items: center;
  overflow: hidden;
  background-color: #000;
  pointer-events: none;
}

.rotationLogo {
  position: relative;
  display: block;
  width: 100%;
  height: 90px;
  max-width: 100%;
  overflow: hidden;
  object-fit: contain;
}

:global(.cameraRotationCover-enter-active),
:global(.cameraRotationCover-leave-active) {
  transition: opacity 0.08s linear;
}

:global(.cameraRotationCover-enter-from),
:global(.cameraRotationCover-leave-to) {
  opacity: 0;
}

.wrapper {
  --landscape-overlay-icon-size-phone: clamp(2.4rem, 6.2vmin, 4.6rem);
  --landscape-overlay-icon-size-tablet: clamp(3.2rem, 7.4vmin, 5.8rem);
  --landscape-overlay-icon-size: var(--landscape-overlay-icon-size-phone);
  width: 100%;
  background-color: var(--home-bg);
  display: flex;
  justify-content: center;
}
@media (orientation: landscape) {
  .wrapper {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
    background-color: #000;
    justify-content: stretch;
    align-items: stretch;
  }
}
.video {
  width: 100%;
  aspect-ratio: 20 / 11;
  position: relative;
  background-color: #050403;
  border: 0.08rem solid var(--home-camera-border);
  box-shadow: var(--home-shadow);
  overflow: hidden;
}
@media (orientation: portrait) {
  .video { border-radius: 1.5rem; isolation: isolate; }
}
.streamFrame {
  position: relative;
  width: 100%;
  height: 100%;
}

.mediaHidden {
  position: fixed !important;
  top: 0 !important;
  left: -10000px !important;
  width: 1px !important;
  height: 1px !important;
  opacity: 0;
  pointer-events: none;
}

.videoImg::-webkit-media-controls,
.fullImg::-webkit-media-controls,
.videoImg::-webkit-media-controls-overlay-play-button,
.fullImg::-webkit-media-controls-overlay-play-button,
.videoImg::-webkit-media-controls-start-playback-button,
.fullImg::-webkit-media-controls-start-playback-button {
  display: none !important;
  -webkit-appearance: none;
}

.streamPlaceholder {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  place-items: center;
  overflow: hidden;
  background-color: #000;
  pointer-events: none;
}

.streamPlaceholderLogo {
  position: relative;
  display: block;
  width: 100%;
  height: 90px;
  max-width: 100%;
  overflow: hidden;
  object-fit: contain;
}
@media (orientation: landscape) {
  .video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
    aspect-ratio: auto;
    margin: 0;
    border: 0;
    box-shadow: none;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .streamFrame {
    width: min(100%, calc(100vh * var(--video-aspect-ratio)));
    height: auto;
    max-height: 100%;
    aspect-ratio: var(--video-aspect-ratio);
  }

}
.videoImg {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.statusOverlay {
  position: absolute;
  top: 1rem;
  left: 50%;
  z-index: 3;
  transform: translateX(-50%);
  max-width: calc(100% - 2rem);
  min-height: 2rem;
  padding: 0.45rem 0.7rem;
  border-radius: 0.8rem;
  background-color: var(--home-stream-overlay-bg);
  color: var(--home-stream-overlay-text);
  border: 0.06rem solid var(--home-stream-overlay-border);
  box-shadow: 0 0.35rem 1rem rgba(0, 0, 0, 0.22);
  backdrop-filter: blur(0.6rem);
  font-family: 'Malang', sans-serif;
  font-size: clamp(0.9rem, 2.8vw, 1.15rem);
  line-height: 1.3;
  text-align: center;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  flex-wrap: wrap;
  pointer-events: auto;
  box-sizing: border-box;
}
.fullStatusOverlay {
  position: fixed;
  top: 1.7rem;
  left: 50%;
  z-index: 1005;
}
:global(html.wally-native) .fullStatusOverlay {
  top: max(3.7rem, calc(env(safe-area-inset-top) + 1.7rem));
}
.retryBtn {
  min-width: 4.4rem;
  min-height: 1.7rem;
  padding: 0.25rem 0.55rem;
  border: 0.06rem solid var(--home-panel-border);
  border-radius: 0.55rem;
  background-color: var(--home-panel-bg);
  color: var(--home-text);
  font-family: 'Malang', sans-serif;
  font-size: 0.85rem;
  line-height: 1.2;
  cursor: pointer;
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
  -webkit-tap-highlight-color: transparent;
}
.overlay {
  position: absolute;
  bottom: 0.906rem;
  left: 0;
  right: 0;
  display: flex;
  justify-content: space-between;
  padding: 0 0.747rem 0 0.71rem;
  z-index: 2;
}

@media (orientation: landscape) {
  .overlay {
    display: none;
  }
}
.iconBtn {
  cursor: pointer;
  width: 2rem;
  height: 2rem;
  border-radius: 999rem;
  background-color: transparent;
  border: 0;
  box-shadow: none;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition:
    background-color 0.2s ease,
    transform 0.2s ease,
    border-color 0.2s ease;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
.iconBtn:hover {
  background-color: transparent;
}
.iconBtn:active {
  transform: scale(0.94);
}
.soundToggleButton {
  -webkit-tap-highlight-color: rgba(0, 0, 0, 0);
  -webkit-touch-callout: none;
  appearance: none;
  background-color: transparent;
  outline: none;
  user-select: none;
  touch-action: manipulation;
}
.soundToggleButton:hover,
.soundToggleButton:focus,
.soundToggleButton:focus-visible,
.soundToggleButton:active {
  background-color: transparent;
  outline: none;
  transform: none;
}
.soundIcon {
  width: 2rem;
  height: 2rem;
  display: block;
  flex-shrink: 0;
}
@media (orientation: portrait) {
  .iconBtn, .soundIcon { width: 1.78rem; height: 1.78rem; }
}
@media (orientation: landscape) {
  .videoImg {
    width: calc(
      100% - max(env(safe-area-inset-left), var(--wally-safe-left, 0px)) -
      max(env(safe-area-inset-right), var(--wally-safe-right, 0px))
    );
    margin-left: max(env(safe-area-inset-left), var(--wally-safe-left, 0px));
    object-fit: contain;
    object-position: center center;
  }

  .overlay {
    right: auto;
    bottom: 1.5rem;
    justify-content: flex-start;
    padding: 0 0 0 1.5rem;
  }

  .statusOverlay {
    top: max(1rem, env(safe-area-inset-top));
    max-width: min(70vw, 32rem);
    font-size: clamp(0.95rem, 2.2vmin, 1.25rem);
  }

  .iconBtn {
    width: var(--landscape-overlay-icon-size);
    height: var(--landscape-overlay-icon-size);
  }

  .soundIcon {
    width: var(--landscape-overlay-icon-size);
    height: var(--landscape-overlay-icon-size);
  }
}
.fullscreen button,
.fullscreen button:focus,
.fullscreen button:focus-visible,
.fullscreen button:active,
.fullscreen button:hover {
  outline: none !important;
  box-shadow: none !important;
  background-color: transparent !important;
  -webkit-tap-highlight-color: rgba(0, 0, 0, 0) !important;
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
  appearance: none;
  -webkit-appearance: none;
}
.fullscreen button *,
.fullscreen img,
.fullscreen svg,
.fullscreen span {
  outline: none !important;
  box-shadow: none !important;
  -webkit-tap-highlight-color: rgba(0, 0, 0, 0) !important;
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
}
.fullscreen button::-moz-focus-inner {
  border: 0;
}

/* Keep the inline home card in its portrait layout while a failed orientation
   unlock leaves the physical viewport in landscape. */
:global(html.home-force-portrait) .wrapper {
  position: relative;
  inset: auto;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  background-color: var(--home-bg);
  justify-content: center;
  align-items: center;
  container-type: size;
}

:global(html.home-force-portrait) .video {
  position: relative;
  inset: auto;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  aspect-ratio: auto;
  display: block;
  border: 0.08rem solid var(--home-camera-border);
  box-shadow: var(--home-shadow);
  border-radius: 1.5rem;
  isolation: isolate;
}

:global(html.home-force-portrait) .streamFrame {
  width: 100%;
  height: 100%;
  max-height: none;
  aspect-ratio: auto;
}

:global(html.home-force-portrait) .videoImg {
  width: 100%;
  height: 100%;
  margin-left: 0;
  object-fit: cover;
}

:global(html.home-force-portrait) .overlay {
  right: 0;
  bottom: 0.906rem;
  left: 0;
  display: flex;
  justify-content: space-between;
  padding: 0 0.747rem 0 0.71rem;
}

@media (orientation: landscape) {
  :global(html.home-force-portrait) .overlay {
    bottom: 0.906rem;
    z-index: 101;
  }
}
.fullscreen {
  position: fixed;
  inset: 0;
  background-color: #000;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  box-sizing: border-box;
  cursor: pointer;
}
.fullscreenStage {
  position: relative;
  width: 100%;
  height: 100%;
  max-width: 100%;
  max-height: 100%;
  aspect-ratio: auto;
  background-color: #000;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 0;
}
.fullscreenContent {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  max-width: 100%;
  max-height: 100%;
}
.fullVideoArea {
  position: relative;
  container-type: size;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
}
.fullStreamFrame {
  position: relative;
  width: min(100%, calc(100cqh * (16 / 9)));
  height: auto;
  max-height: 100%;
  aspect-ratio: 16 / 9;
  transform: translateY(-2rem);
}
.fullImg {
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: center center;
  transform: none;
}

:global(html.wally-native) .fullscreen {
  background-color: #000;
  align-items: center;
  padding: 0;
}

:global(html.wally-native) .fullscreenStage {
  width: 100%;
  height: 100%;
  max-height: 100%;
  aspect-ratio: auto;
  overflow: visible;
  border-radius: 0;
}

:global(html.wally-native) .fullImg {
  object-position: center center;
}



@media (orientation: landscape) {

  .fullscreenContent {
    width: 100%;
    height: 100%;
  }

  .fullVideoArea {
    position: absolute;
    top: 0;
    right: max(env(safe-area-inset-right), var(--wally-safe-right, 0px));
    bottom: 0;
    left: max(env(safe-area-inset-left), var(--wally-safe-left, 0px));
  }

  .fullImg {
    object-fit: contain;
    object-position: center center;
  }
}

@container (min-aspect-ratio: 1 / 1) {
  .fullStreamFrame {
    position: relative;
    display: block;
    color: var(--home-muted);
    width: min(100%, calc(100cqh * var(--video-aspect-ratio)));
    aspect-ratio: var(--video-aspect-ratio);
    max-height: 100%;
    transform: none;
  }

  .fullStreamFrame > .fullImg {
    width: 100%;
    height: 100%;
    transform: none;
  }
}

@media (orientation: landscape) and (min-width: 56.25rem) and (min-height: 37.5rem) {
  .wrapper {
    --landscape-overlay-icon-size: var(--landscape-overlay-icon-size-tablet);
  }
}
.landscapeTopButtons { position: absolute; top: 1.6rem; right: 1rem; z-index: 10; display: flex; gap: 1.6rem; }
.landscapeTopButtons button, .landscapeSound { display: grid; place-items: center; width: 2.6rem; height: 2.6rem; padding: 0; border: 0; background: transparent; cursor: pointer; }
.landscapeTopButtons img, .landscapeSound img { width: 100%; height: 100%; }
.landscapeTopButtons button[aria-expanded='true'] { position: relative; isolation: isolate; }
.landscapeTopButtons button[aria-expanded='true']::before { content: ''; position: absolute; inset: 0; border-radius: 50%; background: #727272; }
.landscapeTopButtons button[aria-expanded='true'] img { position: relative; mix-blend-mode: lighten; }
.landscapeSound { position: absolute; bottom: 1.6rem; left: 2rem; z-index: 10; width: 2.5rem; height: 2.5rem; }
@media (orientation: portrait) {
  .fullscreen.rotatedFallback, :global(html.wally-native) .fullscreen.rotatedFallback { position: fixed; inset: auto; top: 0; left: 100vw; width: 100dvh; height: 100dvw; transform: rotate(90deg); transform-origin: top left; background: #343434; }
  .rotatedFallback .fullscreenStage, :global(html.wally-native) .rotatedFallback .fullscreenStage { box-sizing: border-box; width: 100%; height: 100%; max-height: none; padding: 0; display: flex; flex-direction: column; align-items: stretch; justify-content: center; background: #000; overflow: hidden; }
  .fallbackTitle { display: none; }
  .rotatedFallback .fullscreenContent { width: 100%; height: 100%; flex: 1 1 100%; overflow: hidden; border-radius: 0; background: #000; }
  .rotatedFallback .fullscreenStage.vlmLayout, :global(html.wally-native) .rotatedFallback .fullscreenStage.vlmLayout { flex-direction: row; }
  .rotatedFallback .vlmLayout .fullscreenContent { width: 70%; height: 100%; flex: 1 1 70%; min-width: 0; }
  .rotatedFallback .fullStreamFrame { width: 100%; height: 100%; max-height: none; aspect-ratio: auto; transform: none; }
  .rotatedFallback .fullImg { width: 100%; height: 100%; object-fit: contain; }
}
@media (orientation: landscape) {
  :global(html:not(.home-force-portrait)) .wrapper { box-sizing: border-box; padding: 0; flex-direction: column; align-items: stretch; justify-content: center; background: #000; }
  .landscapeTitle { display: none; }
  :global(html:not(.home-force-portrait)) .video { position: relative; inset: auto; width: 100%; height: 100%; flex: 1 1 100%; border-radius: 0; overflow: hidden; background: #000; }
  :global(html:not(.home-force-portrait)) .streamFrame { width: 100%; height: 100%; max-height: none; aspect-ratio: auto; }
  :global(html:not(.home-force-portrait)) .videoImg { width: 100%; height: 100%; margin: 0; object-fit: contain; }
  :global(html:not(.home-force-portrait)) .wrapper.vlmLayout { padding: 0; flex-direction: row; align-items: stretch; }
  :global(html:not(.home-force-portrait)) .vlmLayout .video { width: 70%; height: 100%; flex: 1 1 70%; min-width: 0; border-radius: 0; }
}
</style>

<style>
.fullscreenNoHighlight,
.fullscreenNoHighlight *,
.fullscreenNoHighlight button,
.fullscreenNoHighlight button *,
.fullscreenNoHighlight img,
.fullscreenNoHighlight svg {
  -webkit-tap-highlight-color: transparent !important;
  -webkit-touch-callout: none !important;
  -webkit-user-select: none !important;
  user-select: none !important;
  outline: none !important;
  box-shadow: none !important;
}
.fullscreenNoHighlight button,
.fullscreenNoHighlight button:focus,
.fullscreenNoHighlight button:focus-visible,
.fullscreenNoHighlight button:active,
.fullscreenNoHighlight button:hover {
  appearance: none !important;
  -webkit-appearance: none !important;
  background: transparent !important;
  outline: none !important;
  box-shadow: none !important;
}
.fullscreenNoHighlight button::-moz-focus-inner {
  border: 0 !important;
}

.fullscreenNoHighlight button.streamRetryButton,
.fullscreenNoHighlight button.streamRetryButton:focus,
.fullscreenNoHighlight button.streamRetryButton:focus-visible,
.fullscreenNoHighlight button.streamRetryButton:active,
.fullscreenNoHighlight button.streamRetryButton:hover {
  background: var(--home-panel-bg) !important;
  color: var(--home-text) !important;
  border: 0.06rem solid var(--home-panel-border) !important;
}

[data-debug-id='full-protocol-switch'][data-protocol='hls'] {
  background-color: var(--home-protocol-bg) !important;
}

[data-debug-id='full-protocol-switch'][data-protocol='hls'] > button {
  color: var(--home-protocol-text) !important;
  background-color: transparent !important;
}

[data-debug-id='full-protocol-switch'][data-protocol='hls'] > button:first-child {
  color: var(--home-protocol-active-text) !important;
  background-color: transparent !important;
}

[data-debug-id='full-protocol-switch'][data-protocol='webrtc'] {
  background-color: var(--home-protocol-bg) !important;
}

[data-debug-id='full-protocol-switch'][data-protocol='webrtc'] > button {
  color: var(--home-protocol-text) !important;
  background-color: transparent !important;
}

[data-debug-id='full-protocol-switch'][data-protocol='webrtc'] > button:last-child {
  color: var(--home-protocol-active-text) !important;
  background-color: transparent !important;
}

</style>
