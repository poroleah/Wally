<template>
  <div
    ref="page"
    :class="$style.page"
    @touchstart="handlePullStart"
    @touchmove="handlePullMove"
    @touchend="handlePullEnd"
    @touchcancel="cancelPull"
  >
    <div
      :class="[$style.pullIndicator, isRefreshing ? $style.refreshing : '']"
      :style="pullIndicatorStyle"
      role="status"
      aria-label="영상 새로고침"
    >
      <img :class="$style.pullRefreshIcon" src="/icons/Home/Cam_Restart.svg" alt="" aria-hidden="true" />
    </div>
    <div :class="[$style.pageContent, isPulling ? $style.pulling : '']" :style="pullContentStyle">
      <div :class="$style.topArea">
        <HomeHeader :protocol="camView?.protocol ?? pendingProtocol" @toggle-protocol="toggleStreamProtocol" @open-alarm="showAlarm = true" />
      </div>
      <div :class="$style.videoArea">
        <CamView v-if="liveStarted" ref="camView" />
        <button v-else type="button" :class="$style.liveStart" @click="startLive">
          <img src="/icons/Home/Play.svg" alt="" />
          <span>탭하여 라이브 보기</span>
        </button>
      </div>
      <div :class="$style.homeIconsArea">
        <HomeControlPanel />
      </div>
    </div>
    <AlarmPage v-model="showAlarm" />
  </div>
</template>

<script>
let hasStartedLive = false
</script>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useHomeData } from '@/composables/useHomeData'
import CamView from './CamView.vue'
import HomeControlPanel from './HomeControlPanel.vue'
import HomeHeader from './HomeHeader.vue'
import { usePullToRefresh } from './usePullToRefresh'
import AlarmPage from '@/views/AlarmPage/AlarmPage.vue'
import { getReliableLandscape, ORIENTATION_DEBOUNCE_MS } from '@/utils/viewportOrientation'

const { loadHomeData } = useHomeData()
const camView = ref(null)
const liveStarted = ref(hasStartedLive)
const pendingProtocol = ref('hls')
try {
  pendingProtocol.value = window.localStorage.getItem('wally_stream_protocol') === 'webrtc' ? 'webrtc' : 'hls'
} catch { /* 저장소를 사용할 수 없으면 HLS를 사용한다. */ }
function toggleStreamProtocol() {
  if (camView.value) return camView.value.toggleProtocol()
  pendingProtocol.value = pendingProtocol.value === 'hls' ? 'webrtc' : 'hls'
  try { window.localStorage.setItem('wally_stream_protocol', pendingProtocol.value) } catch { /* 저장 불가 */ }
}
function startLive() {
  hasStartedLive = true
  liveStarted.value = true
}
const page = ref(null)
const showAlarm = ref(false)
let wasLandscape = false
const { isPulling, isRefreshing, pullContentStyle, pullIndicatorStyle, handlePullStart, handlePullMove, handlePullEnd, cancelPull } = usePullToRefresh(page, () => camView.value?.retryStream?.())

function handleAndroidBack(event) {
  if (!showAlarm.value) return
  showAlarm.value = false
  event.preventDefault()
}

function resetPortraitScroll() {
  if (window.innerHeight >= window.innerWidth && page.value?.scrollTop) {
    page.value.scrollTop = 0
  }
}

let layoutChangeTimer = null

function handleLayoutChange() {
  window.clearTimeout(layoutChangeTimer)
  layoutChangeTimer = window.setTimeout(() => {
    layoutChangeTimer = null
    const isLandscape = getReliableLandscape(wasLandscape)
    if (isLandscape !== wasLandscape) {
      wasLandscape = isLandscape
      cancelPull()
    }
    resetPortraitScroll()
  }, ORIENTATION_DEBOUNCE_MS)
}

onMounted(() => {
  wasLandscape = getReliableLandscape(false)
  window.addEventListener('wally:android-back', handleAndroidBack)
  window.visualViewport?.addEventListener('resize', handleLayoutChange)
  window.addEventListener('orientationchange', handleLayoutChange)
  window.addEventListener('resize', handleLayoutChange)
  nextTick(resetPortraitScroll)
  loadHomeData()
})

onBeforeUnmount(() => {
  window.clearTimeout(layoutChangeTimer)
  window.removeEventListener('wally:android-back', handleAndroidBack)
  window.visualViewport?.removeEventListener('resize', handleLayoutChange)
  window.removeEventListener('orientationchange', handleLayoutChange)
  window.removeEventListener('resize', handleLayoutChange)
})
</script>

<style module>
.page {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  background: var(--home-bg);
  color: var(--home-text);
  overscroll-behavior-y: contain;
}

.pageContent {
  position: relative;
  z-index: 1;
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  width: 100%;
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
}

.pageContent.pulling {
  transition: none;
}

.pullIndicator {
  position: absolute;
  top: 0;
  left: 50%;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.35rem;
  height: 2.35rem;
  border-radius: 50%;
  background: var(--home-muted);
  box-shadow: 0 0.2rem 0.7rem rgba(0, 0, 0, 0.2);
  pointer-events: none;
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;
  backdrop-filter: blur(0.4rem);
}

.pullRefreshIcon {
  width: 1.25rem;
  height: 1.25rem;
  display: block;
  filter: brightness(0) invert(1);
  transform: rotate(calc(var(--pull-progress) * 280deg));
  transition: transform 0.08s linear;
}

.refreshing .pullRefreshIcon {
  animation: pullRefreshSpin 0.75s linear infinite;
}

@keyframes pullRefreshSpin {
  to {
    transform: rotate(360deg);
  }
}


.topArea {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  width: 100%;
  background-color: var(--home-bg);
}

.homeIconsArea {
  position: relative;
  z-index: 91;
  display: block;
  flex: 0 0 auto;
  width: 100%;
}

@media (orientation: portrait) {
  .page {
    scroll-padding-top: 0;
  }

  .pageContent {
    min-height: min-content;
  }
}

.videoArea {
  display: flex;
  flex-direction: column;
}
.liveStart { width: 100%; aspect-ratio: 20 / 11; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: .8rem; border: 0; padding: 0; background: var(--home-panel-border); color: var(--home-muted); font: 1rem 'Malang', sans-serif; cursor: pointer; }
.liveStart img { width: 3.2rem; height: 3.2rem; }

@media (orientation: portrait) {
  .videoArea { margin: 0 2rem; border-radius: 1.5rem; overflow: hidden; }
}


@media (orientation: landscape) {
  .page {
    position: fixed;
    inset: 0;
    width: 100dvw;
    height: 100dvh;
    min-width: 100dvw;
    min-height: 100dvh;
    display: flex;
    flex-direction: row;
    align-items: stretch;
    overflow: hidden;
    background-color: #000;
    color: #fff;
  }

  .pageContent {
    position: fixed;
    inset: 0;
    width: 100dvw;
    height: 100dvh;
    min-width: 100dvw;
    min-height: 100dvh;
    flex-direction: row;
    align-items: stretch;
    transform: none !important;
  }

  .pullIndicator {
    display: none;
  }

  .topArea,
  .homeIconsArea {
    display: none;
  }

  .videoArea {
    width: 100%;
    height: 100%;
    flex: 1 1 100%;
    min-width: 0;
    min-height: 0;
  }
}

:global(html.home-force-portrait) .page {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
  background: var(--home-bg);
  color: var(--home-text);
}

:global(html.home-force-portrait) .pageContent {
  position: relative;
  inset: auto;
  width: 100%;
  height: max-content;
  min-width: 0;
  min-height: 0;
  display: block;
  flex: none;
  overflow: visible;
}

:global(html.home-force-portrait) .topArea {
  display: flex;
}

:global(html.home-force-portrait) .homeIconsArea {
  display: block !important;
  flex: 0 0 auto;
  width: 100%;
  height: auto;
  min-height: 0;
  overflow: visible;
  visibility: visible;
  opacity: 1;
}

:global(html.home-force-portrait) .videoArea {
  flex: 0 0 auto;
  width: auto;
  margin: 0 2rem;
  border-radius: 1.5rem;
  height: auto;
  aspect-ratio: 20 / 11;
  min-height: 0;
  overflow: hidden;
}

@media (orientation: landscape) {
  :global(html.home-force-portrait) .page {
    height: 100%;
    overflow-x: hidden;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-y;
  }

  :global(html.home-force-portrait) .pageContent {
    display: flex;
    flex-direction: column;
    flex: 0 0 auto;
    height: auto;
    min-height: 100%;
    padding-bottom: 7.2rem;
  }

  :global(html.home-force-portrait) .topArea {
    display: flex;
  }

  :global(html.home-force-portrait) .videoArea {
    flex: 0 0 auto;
    width: auto;
    height: auto;
    min-height: 0;
    aspect-ratio: 20 / 11;
  }

  :global(html.home-force-portrait) .homeIconsArea {
    display: block !important;
    position: relative;
    z-index: 99;
    flex: 0 0 auto;
    width: 100%;
    height: auto;
    visibility: visible;
    opacity: 1;
  }
}

</style>
