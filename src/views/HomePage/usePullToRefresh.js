import { computed, ref } from 'vue'

const PULL_THRESHOLD = 72
const MAX_PULL_DISTANCE = 112
const PULL_RESISTANCE = 0.48
const REFRESH_DISTANCE = 56
const INDICATOR_FADE_DISTANCE = 28
const INDICATOR_OFFSET = 48

export function usePullToRefresh(page, refresh) {
  const pullDistance = ref(0)
  const isPulling = ref(false)
  const isRefreshing = ref(false)
  let pullStartX = 0
  let pullStartY = 0
  let pullEligible = false

  const pullContentStyle = computed(() => ({ transform: `translateY(${pullDistance.value}px)` }))
  const pullIndicatorStyle = computed(() => ({
    '--pull-progress': Math.min(1, pullDistance.value / PULL_THRESHOLD),
    opacity: Math.min(1, pullDistance.value / INDICATOR_FADE_DISTANCE),
    transform: `translate(-50%, ${pullDistance.value - INDICATOR_OFFSET}px)`,
  }))

  function handlePullStart(event) {
    if (isRefreshing.value || window.innerHeight < window.innerWidth || page.value?.scrollTop > 0 || event.touches.length !== 1) return
    if (event.target?.closest?.('button, a, input, textarea, select, [data-no-pull]')) return
    const touch = event.touches[0]
    pullStartX = touch.clientX
    pullStartY = touch.clientY
    pullEligible = true
  }

  function cancelPull() {
    pullEligible = false
    isPulling.value = false
    if (!isRefreshing.value) pullDistance.value = 0
  }

  function handlePullMove(event) {
    if (!pullEligible || isRefreshing.value || event.touches.length !== 1) return
    const touch = event.touches[0]
    const deltaX = touch.clientX - pullStartX
    const deltaY = touch.clientY - pullStartY
    if (Math.abs(deltaX) > Math.abs(deltaY)) { cancelPull(); return }
    if (deltaY <= 0) return
    event.preventDefault()
    isPulling.value = true
    pullDistance.value = Math.min(MAX_PULL_DISTANCE, deltaY * PULL_RESISTANCE)
  }

  async function handlePullEnd() {
    if (!pullEligible) return
    pullEligible = false
    isPulling.value = false
    if (pullDistance.value < PULL_THRESHOLD) { pullDistance.value = 0; return }
    isRefreshing.value = true
    pullDistance.value = REFRESH_DISTANCE
    try { await refresh() } finally { isRefreshing.value = false; pullDistance.value = 0 }
  }

  return { isPulling, isRefreshing, pullContentStyle, pullIndicatorStyle, handlePullStart, handlePullMove, handlePullEnd, cancelPull }
}
