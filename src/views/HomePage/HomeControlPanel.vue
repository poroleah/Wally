<template>
  <section :class="$style.panel" aria-label="홈 제어" @touchstart.passive="onSwipeStart" @touchend="onSwipeEnd" @touchcancel="swipeStart = null" @click.capture="preventSwipeClick">
    <div :class="$style.summary">
      <div :class="$style.metric">
        <span>조명</span><strong v-if="displayedPower" :class="$style.metricValue">{{ device.connected && device.brightness != null ? device.brightness : '—' }}<small v-if="device.connected && device.brightness != null">%</small></strong><i v-else :class="$style.metricLine" aria-hidden="true"></i>
        <span>{{ displayedPower ? '전원 켜짐' : '전원 꺼짐' }}</span>
      </div>
      <div :class="$style.modes">
        <button type="button" @click="nightOpen = true"><span>나이트모드</span><span :class="!nightPreview && $style.modeOff">{{ nightPreview ? '켜짐' : '꺼짐' }}</span></button>
        <button type="button" @click="scheduleOpen = true"><span>냉난방예약</span><span :class="!schedulePreview && $style.modeOff">{{ schedulePreview ? '켜짐' : '꺼짐' }}</span></button>
        <button type="button" @click="patrolOpen = true"><span>자동순찰</span><span :class="!patrolEnabled && $style.modeOff">{{ patrolEnabled ? '켜짐' : '꺼짐' }}</span></button>
      </div>
      <div :class="$style.metric">
        <span>{{ displayedPower && displayedMode === 'heat' ? '난방' : displayedPower && displayedMode === 'cool' ? '냉방' : '온도' }}</span><strong v-if="displayedPower" :class="$style.metricValue">{{ device.connected && device.setTemp != null ? device.setTemp : '—' }}<small v-if="device.connected && device.setTemp != null">℃</small></strong><i v-else :class="$style.metricLine" aria-hidden="true"></i>
        <span>현재 {{ !device.connected || device.roomTemp == null ? '—' : `${device.roomTemp}℃` }}</span>
      </div>
    </div>
    <Transition name="home-talk" mode="out-in">
    <div v-if="talkOpen" key="talk" :class="$style.talkArea"><HomeTalkDrawer :inline="true" @close="talkOpen = false" /></div>
    <TimeWheelPicker v-else-if="timeTarget" :key="timeTarget" :label="timeTarget === 'start' ? '시작' : '종료'" :value="(scheduleOpen ? scheduleTimes : nightTimes)[timeTarget]" @confirm="setSelectedTime" />
    <div v-else-if="patrolOpen" key="patrol" :class="$style.patrolScreen">
      <div :class="$style.nightHeader"><div><div :class="$style.nightTitle">자동순찰</div><div :class="$style.nightHint">저장된 위치를 순서대로 순회합니다</div></div><button type="button" :class="$style.nightToggle" :disabled="patrolBusy" aria-label="자동순찰" :aria-pressed="patrolEnabled" @click="togglePatrol"><span></span></button></div>
      <div :class="[$style.patrolIntervals, patrolEnabled && $style.patrolIntervalsOn]" role="group" aria-label="순찰 간격">
        <button v-for="option in patrolOptions" :key="option.seconds" type="button" :class="[$style.patrolInterval, patrolInterval === option.seconds && $style.patrolIntervalSelected]" :aria-pressed="patrolInterval === option.seconds" :disabled="patrolBusy" @click="choosePatrolInterval(option.seconds)">{{ option.label }}</button>
      </div>
      <button type="button" :class="$style.patrolBack" @click="patrolOpen = false"><img src="/icons/Common/Arrow.svg" alt="" />뒤로가기</button>
    </div>
    <div v-else-if="presetOpen" key="presets" :class="$style.presetScreen">
      <div :class="[$style.direction, $style.presetDirection]" aria-label="카메라 방향 제어" data-no-page-swipe>
        <img :class="[$style.directionImage, isDirectionPressed && $style.directionPressed]" src="/icons/Home/Dpad.svg" alt="" aria-hidden="true" />
        <button v-for="item in directions" :key="item.label" type="button" :class="$style[item.place]" :aria-label="item.label" :disabled="!!state.ptz_patrol?.enabled" @pointerdown.prevent="move($event, item.pan, item.tilt)" @pointerup="stop" @pointercancel="stop" @lostpointercapture="stop"></button>
      </div>
      <div :class="$style.presetSlots">
        <button v-for="slot in 4" :key="slot" type="button" :class="[$style.presetSlot, selectedSlot === slot && $style.presetSelected]" :disabled="!!state.ptz_patrol?.enabled" :aria-pressed="selectedSlot === slot" :aria-busy="presetBusy && selectedSlot === slot" @click="selectPreset(slot)"><span>{{ slot }}</span><span>{{ presetSaved(slot) ? '저장됨' : '미지정' }}</span></button>
      </div>
      <button type="button" :class="$style.presetSave" :disabled="!selectedSlot || !!state.ptz_patrol?.enabled" :aria-busy="presetBusy" @click="handlePresetAction">{{ selectedSlot && presetSaved(selectedSlot) ? '삭제하기' : '현재 위치 저장' }}</button>
      <button type="button" :class="$style.presetBack" @click="closePresets"><img src="/icons/Common/Arrow.svg" alt="" />뒤로가기</button>
    </div>
    <div v-else-if="scheduleSettingsOpen" key="schedule-settings" :class="$style.scheduleSettings">
      <div :class="[$style.scheduleModes, scheduleMode === 'heat' && $style.scheduleModesHeat]" role="group" aria-label="예약 냉난방 모드">
        <button v-for="option in scheduleModes" :key="option.value" type="button" :class="[$style.scheduleMode, scheduleMode === option.value && $style.scheduleModeActive]" :aria-pressed="scheduleMode === option.value" @click="selectScheduleMode(option.value)">{{ option.label }}</button>
      </div>
      <div :class="$style.scheduleTargetTitle">희망 온도</div>
      <div :class="$style.scheduleTarget"><button type="button" aria-label="예약 희망 온도 낮추기" @click="adjustScheduleTarget(-1)">−</button><span>{{ scheduleTarget ?? '—' }}<small v-if="scheduleTarget != null">℃</small></span><button type="button" aria-label="예약 희망 온도 높이기" @click="adjustScheduleTarget(1)">＋</button></div>
      <button type="button" :class="$style.nightBack" @click="scheduleSettingsOpen = false"><img src="/icons/Common/Arrow.svg" alt="" />뒤로가기</button>
    </div>
    <div v-else-if="nightOpen" key="night" :class="$style.nightArea">
      <div :class="$style.nightHeader"><div><div :class="$style.nightTitle">나이트 모드</div><div :class="$style.nightHint">지정한 시간 동안 조명을 끕니다.</div><div :class="$style.nightHint">{{ nightPreview ? `${formatNightTime(nightTimes.start)} ~ ${formatNightTime(nightTimes.end)}` : '사용 안 함' }}</div></div><button type="button" :class="$style.nightToggle" aria-label="나이트 모드 미리보기" :aria-pressed="nightPreview" @click="nightPreview = !nightPreview"><span></span></button></div>
      <div :class="$style.nightRow"><span>시작</span><button type="button" :class="[$style.nightTime, !nightPreview && $style.nightTimeOff]" @click="timeTarget = 'start'">{{ formatNightTime(nightTimes.start) }}</button></div>
      <div :class="$style.nightRow"><span>종료</span><button type="button" :class="[$style.nightTime, !nightPreview && $style.nightTimeOff]" @click="timeTarget = 'end'">{{ formatNightTime(nightTimes.end) }}</button></div>
      <button type="button" :class="$style.nightBack" @click="nightOpen = false"><img src="/icons/Common/Arrow.svg" alt="" />뒤로가기</button>
    </div>
    <div v-else-if="scheduleOpen" key="schedule" :class="$style.nightArea">
      <div :class="$style.nightHeader"><div><div :class="$style.nightTitle">냉난방 예약</div><div :class="$style.nightHint">지정한 시간 동안 냉난방을 켭니다.</div><button type="button" :class="[$style.scheduleBadge, !schedulePreview && $style.scheduleBadgeOff]" @click="openScheduleSettings">{{ scheduleMode === 'heat' ? '난방' : scheduleMode === 'cool' ? '냉방' : '모드 미확인' }} · {{ scheduleTarget == null ? '—' : `${scheduleTarget}℃` }}</button></div><button type="button" :class="$style.nightToggle" aria-label="냉난방 예약 미리보기" :aria-pressed="schedulePreview" @click="schedulePreview = !schedulePreview"><span></span></button></div>
      <div :class="$style.nightRow"><span>시작</span><button type="button" :class="[$style.nightTime, !schedulePreview && $style.nightTimeOff]" @click="timeTarget = 'start'">{{ formatNightTime(scheduleTimes.start) }}</button></div>
      <div :class="$style.nightRow"><span>종료</span><button type="button" :class="[$style.nightTime, !schedulePreview && $style.nightTimeOff]" @click="timeTarget = 'end'">{{ formatNightTime(scheduleTimes.end) }}</button></div>
      <button type="button" :class="$style.nightBack" @click="scheduleOpen = false"><img src="/icons/Common/Arrow.svg" alt="" />뒤로가기</button>
    </div>
    <div v-else key="controls" :class="$style.pageViewport">
    <div :class="[$style.pageTrack, pageIndex === 1 && $style.pageTrackSecond]">
    <div :class="$style.page" :inert="pageIndex === 1" :aria-hidden="pageIndex === 1">
    <div :class="$style.controls">
      <div :class="[$style.rocker, $style.lightRocker]">
        <button type="button" aria-label="조명 밝기 높이기" :disabled="!canAdjustLight || lightBrightness === 100" @click="adjustLight(LIGHT_BRIGHTNESS_STEP)"><img :class="[$style.lightArrow, $style.lightArrowUp]" src="/icons/Common/Arrow_Thin.svg" alt="" /></button>
        <span :class="$style.rockerLabel">조명</span>
        <button type="button" aria-label="조명 밝기 낮추기" :disabled="!canAdjustLight || lightBrightness === 0" @click="adjustLight(-LIGHT_BRIGHTNESS_STEP)"><img :class="$style.lightArrow" src="/icons/Common/Arrow_Thin.svg" alt="" /></button>
      </div>
      <div :class="$style.direction" aria-label="카메라 방향 제어" data-no-page-swipe>
        <img :class="[$style.directionImage, isDirectionPressed && $style.directionPressed]" src="/icons/Home/Dpad.svg" alt="" aria-hidden="true" />
        <button v-for="item in directions" :key="item.label" type="button" :class="$style[item.place]" :aria-label="item.label" :disabled="!!state.ptz_patrol?.enabled" @pointerdown.prevent="move($event, item.pan, item.tilt)" @pointerup="stop" @pointercancel="stop" @lostpointercapture="stop"></button>
        <span :class="$style.directionCenter" aria-hidden="true"></span>
      </div>
      <div :class="[$style.rocker, $style.temperatureRocker]">
        <button type="button" aria-label="희망 온도 높이기" :disabled="!canAdjustTemperature" @click="adjustTemperature(1)"><img :class="$style.temperatureIcon" src="/icons/Common/Plus.svg" alt="" /></button>
        <span :class="$style.rockerLabel">온도</span>
        <button type="button" aria-label="희망 온도 낮추기" :disabled="!canAdjustTemperature" @click="adjustTemperature(-1)"><img :class="$style.temperatureIcon" src="/icons/Home/Minus.svg" alt="" /></button>
      </div>
    </div>
    <div :class="$style.actions">
      <button type="button" :class="$style.powerButton" :disabled="device.busy" @click="togglePower"><span :class="[$style.powerIcon, displayedPower && $style.powerIconOn]"><img :src="displayedPower ? '/icons/Home/Power_On.svg' : '/icons/Home/Power.svg?v=2'" alt="" /></span>전원</button>
      <button type="button" :class="!displayedPower && $style.mutedAction" :disabled="!displayedPower || (device.connected && locked)" aria-label="냉방 난방 전환" @click="toggleTemperatureMode"><span><i :class="$style.modeIcon" aria-hidden="true"></i></span>모드</button>
      <button type="button" :class="$style.mutedAction" @click="gotoHome"><span><i :class="$style.returnIcon" aria-hidden="true"></i></span>복귀</button>
      <button type="button" @click="talkOpen = true"><span><i :class="$style.micIcon" aria-hidden="true"></i></span>마이크</button>
    </div>
    </div>
    <div :class="$style.emptyPage" :inert="pageIndex === 0" :aria-hidden="pageIndex === 0">
      <div :class="$style.extraActions">
        <button type="button" @click="nightOpen = true"><span><img src="/icons/Home/Moon.svg" alt="" /></span>나이트모드</button>
        <button type="button" @click="scheduleOpen = true"><span><img src="/icons/Home/Time90.svg" alt="" /></span>냉난방예약</button>
        <button type="button" @click="presetOpen = true"><span><img :class="$style.bookmarkIcon" src="/icons/Home/Vector.svg" alt="" /></span>위치저장</button>
        <button type="button" @click="patrolOpen = true"><span><img src="/icons/Home/Repeat.svg" alt="" /></span>자동순찰</button>
      </div>
    </div>
    </div>
    </div>
    </Transition>
    <div v-if="!talkOpen && !nightOpen && !scheduleOpen && !presetOpen && !patrolOpen" :class="$style.pages" role="group" aria-label="제어 페이지 선택">
      <button v-for="index in 2" :key="index" type="button" :aria-label="`${index}번째 페이지`" :aria-current="pageIndex === index - 1 ? 'page' : undefined" @click="setPage(index - 1)"><span :class="[$style.pageMark, pageIndex === index - 1 && $style.pageMarkActive]"></span></button>
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useDevices, tempRangeOf } from '@/composables/useDevices'
import { usePtz } from '@/composables/usePtz'
import { useRealtimeEvents } from '@/composables/useRealtimeEvents'
import { usePresetMeta } from '@/composables/usePresetMeta'
import HomeTalkDrawer from './HomeTalkDrawer.vue'
import TimeWheelPicker from '@/views/common/TimeWheelPicker.vue'
import { LIGHT_BRIGHTNESS_LEVELS, LIGHT_BRIGHTNESS_STEP, PATROL_INTERVALS, PATROL_PENDING_TIMEOUT_MS, PAGE_SWIPE_THRESHOLD_PX, SWIPE_CLICK_GUARD_MS } from './homeControlConfig'

const { device, locked, refresh, apply } = useDevices()
const { startMove, stopMove, gotoHome, savePreset, gotoPreset, setPatrol } = usePtz()
const { state } = useRealtimeEvents()
const { presetNames, hiddenSlots } = usePresetMeta()
// 장치 상태를 받지 못한 경우에만 화면 확인용 전원 표시를 사용한다.
const previewPower = ref(false)
const lastMode = ref('cool')
watch(() => device.mode, (mode) => { if (mode === 'cool' || mode === 'heat') lastMode.value = mode }, { immediate: true })
const displayedPower = computed(() => device.connected && device.power != null ? device.power : previewPower.value)
const displayedMode = computed(() => device.connected && device.power != null ? device.mode : lastMode.value)
function toggleTemperatureMode() {
  if (!displayedPower.value) return
  if (device.connected && device.power != null) {
    if (locked.value) return
    apply({ mode: (device.mode ?? lastMode.value) === 'heat' ? 'cool' : 'heat' })
  } else {
    lastMode.value = lastMode.value === 'heat' ? 'cool' : 'heat'
  }
}
function togglePower() {
  if (!device.connected || device.power == null) {
    previewPower.value = !previewPower.value
    return
  }
  apply(device.power ? { power: false } : { power: true, mode: lastMode.value })
}
const pageIndex = ref(0)
const talkOpen = ref(false)
const nightOpen = ref(false)
const nightPreview = ref(false)
const scheduleOpen = ref(false)
const presetOpen = ref(false)
const patrolOpen = ref(false)
const patrolBusy = ref(false)
const patrolPending = ref(null)
const patrolEnabled = computed(() => patrolPending.value?.enabled ?? !!state.ptz_patrol?.enabled)
const patrolOptions = PATROL_INTERVALS
const patrolInterval = ref(patrolOptions[0].seconds)
let patrolPendingTimer = null
watch(() => state.ptz_patrol, (patrol) => {
  if (patrol?.interval_s && patrolOptions.some(option => option.seconds === Number(patrol.interval_s)) && !patrolPending.value) patrolInterval.value = Number(patrol.interval_s)
  if (patrolPending.value && patrol && !!patrol.enabled === patrolPending.value.enabled && (!patrol.enabled || Number(patrol.interval_s) === patrolPending.value.interval)) {
    clearTimeout(patrolPendingTimer)
    patrolPending.value = null
  }
}, { immediate: true, deep: true })
async function requestPatrol(enabled, interval) {
  if (patrolBusy.value) return
  patrolBusy.value = true
  patrolPending.value = { enabled, interval }
  clearTimeout(patrolPendingTimer)
  patrolPendingTimer = setTimeout(() => { patrolPending.value = null }, PATROL_PENDING_TIMEOUT_MS)
  try {
    const ok = enabled ? await setPatrol(true, interval) : await setPatrol(false)
    if (!ok) { clearTimeout(patrolPendingTimer); patrolPending.value = null }
    return ok
  } finally { patrolBusy.value = false }
}
function togglePatrol() { void requestPatrol(!patrolEnabled.value, patrolInterval.value) }
async function choosePatrolInterval(seconds) {
  if (patrolEnabled.value && !await requestPatrol(true, seconds)) return
  patrolInterval.value = seconds
}
const selectedSlot = ref(null)
const presetBusy = ref(false)
function presetSaved(slot) { return !hiddenSlots.value.includes(slot) && !!(state.ptz_preset_positions?.[slot] || presetNames.value[slot]) }
async function selectPreset(slot) {
  if (presetBusy.value || moving) return
  selectedSlot.value = slot
  if (!presetSaved(slot)) return
  presetBusy.value = true
  try { await gotoPreset(slot) } finally { presetBusy.value = false }
}
function handlePresetAction() {
  if (!selectedSlot.value || presetBusy.value || moving) return
  if (presetSaved(selectedSlot.value)) {
    hiddenSlots.value = [...hiddenSlots.value, selectedSlot.value]
    return
  }
  void saveSelectedPreset()
}
async function saveSelectedPreset() {
  if (!selectedSlot.value || presetBusy.value || moving) return
  const slot = selectedSlot.value
  presetBusy.value = true
  try {
    if (await savePreset(slot)) {
      presetNames.value = { ...presetNames.value, [slot]: presetNames.value[slot] || `위치 ${slot}` }
      if (hiddenSlots.value.includes(slot)) hiddenSlots.value = hiddenSlots.value.filter(item => item !== slot)
    }
  } finally { presetBusy.value = false }
}
function closePresets() { stop(); presetOpen.value = false }
const schedulePreview = ref(false)
const scheduleSettingsOpen = ref(false)
const scheduleMode = ref(null)
const scheduleTarget = ref(null)
const scheduleModes = [{ value: 'cool', label: '냉방' }, { value: 'heat', label: '난방' }]
function openScheduleSettings() {
  if (scheduleMode.value == null) scheduleMode.value = device.mode ?? 'cool'
  if (scheduleTarget.value == null && Number.isFinite(device.setTemp)) scheduleTarget.value = device.setTemp
  scheduleSettingsOpen.value = true
}
function selectScheduleMode(mode) {
  scheduleMode.value = mode
  const { min, max } = tempRangeOf(mode)
  if (scheduleTarget.value != null) scheduleTarget.value = Math.max(min, Math.min(max, scheduleTarget.value))
}
function adjustScheduleTarget(delta) {
  const { min, max } = tempRangeOf(scheduleMode.value)
  scheduleTarget.value = scheduleTarget.value == null ? min : Math.max(min, Math.min(max, scheduleTarget.value + delta))
}
const nightTimes = reactive({ start: '', end: '' })
const scheduleTimes = reactive({ start: '', end: '' })
const timeTarget = ref(null)
function setSelectedTime(value) { if (timeTarget.value) (scheduleOpen.value ? scheduleTimes : nightTimes)[timeTarget.value] = value; timeTarget.value = null }
function formatNightTime(value) {
  if (!value) return '시간 선택'
  const [hours, minutes] = value.split(':').map(Number)
  return `${hours < 12 ? '오전' : '오후'} ${hours % 12 || 12}:${String(minutes).padStart(2, '0')}`
}
let swipeStart = null
let ignoreClickUntil = 0
function setPage(index) { stop(); pageIndex.value = index }
function onSwipeStart(event) {
  if (nightOpen.value || scheduleOpen.value || presetOpen.value || patrolOpen.value || talkOpen.value || event.touches.length !== 1 || event.target.closest('[data-no-page-swipe]')) return
  swipeStart = { x: event.touches[0].clientX, y: event.touches[0].clientY }
}
function onSwipeEnd(event) {
  if (!swipeStart || !event.changedTouches.length) return
  const dx = event.changedTouches[0].clientX - swipeStart.x
  const dy = event.changedTouches[0].clientY - swipeStart.y
  swipeStart = null
  if (Math.abs(dx) < PAGE_SWIPE_THRESHOLD_PX || Math.abs(dx) <= Math.abs(dy)) return
  ignoreClickUntil = Date.now() + SWIPE_CLICK_GUARD_MS
  setPage(dx < 0 ? 1 : 0)
}
function preventSwipeClick(event) {
  if (Date.now() >= ignoreClickUntil) return
  event.preventDefault()
  event.stopPropagation()
  ignoreClickUntil = 0
}
const canAdjustLight = computed(() => device.connected && !locked.value && device.power === true)
const lightSteps = LIGHT_BRIGHTNESS_LEVELS
const lightBrightness = computed(() => {
  if (!Number.isFinite(device.brightness)) return 0
  return lightSteps.reduce((best, step) => Math.abs(step - device.brightness) < Math.abs(best - device.brightness) ? step : best, lightSteps[0])
})
const canAdjustTemperature = computed(() => device.connected && !locked.value && device.power === true && device.setTemp != null && device.mode != null)
const directions = [
  { label: '위로 이동', place: 'up', symbol: '⌃', pan: 0, tilt: 1 },
  { label: '왼쪽으로 이동', place: 'left', symbol: '‹', pan: -1, tilt: 0 },
  { label: '오른쪽으로 이동', place: 'right', symbol: '›', pan: 1, tilt: 0 },
  { label: '아래로 이동', place: 'down', symbol: '⌄', pan: 0, tilt: -1 },
]
let moving = false
const isDirectionPressed = ref(false)
function move(event, pan, tilt) { event.currentTarget.setPointerCapture(event.pointerId); moving = true; isDirectionPressed.value = true; startMove(pan, tilt) }
function stop() { isDirectionPressed.value = false; if (moving) { moving = false; stopMove() } }
function adjustLight(delta) {
  if (!canAdjustLight.value) return
  const next = Math.max(0, Math.min(100, lightBrightness.value + delta))
  if (next !== lightBrightness.value) apply({ brightness: next })
}
function adjustTemperature(delta) {
  if (!canAdjustTemperature.value) return
  const { min, max } = tempRangeOf(device.mode)
  const next = Math.max(min, Math.min(max, device.setTemp + delta))
  if (next !== device.setTemp) apply({ mode: device.mode, setTemp: next })
}
onMounted(refresh)
onBeforeUnmount(() => { stop(); clearTimeout(patrolPendingTimer) })
</script>

<style module>
.panel { margin: 1.6rem 2rem; padding: 1.6rem 2rem 1.2rem; border-radius: 1rem; background: var(--home-panel-bg); color: var(--home-text); font-family: 'Malang', sans-serif; }
.panel button { font: inherit; color: inherit; border: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.panel button:disabled { opacity: .45; }
.summary { min-height: 11.4rem; border-radius: 1rem; padding: 1.6rem 0; box-sizing: border-box; background: var(--home-panel-border); color: #2d2926; display: grid; grid-template-columns: minmax(0, 28%) minmax(0, 44%) minmax(0, 28%); align-items: stretch; font-size: 1rem; }
:global(.theme-dark) .summary { color: var(--home-text); }
.metric { min-width: 0; padding: 0; background: transparent; display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: .7rem; white-space: nowrap; line-height: 1.3rem; }
.metricLine { width: 1.9rem; height: 1px; box-sizing: border-box; border-top: 1px solid #2d2926; }
.metricValue { display: flex; align-items: baseline; font-size: 2.8rem; line-height: 1; font-weight: 400; }
.metricValue small { font-size: 1rem; font-weight: 400; }
:global(.theme-dark) .metricLine { border-color: var(--home-text); }
.modes { width: 7.7rem; max-width: 100%; justify-self: center; display: flex; flex-direction: column; justify-content: center; gap: .8rem; }
.modes button { display: flex; justify-content: space-between; gap: .6rem; padding: 0; background: transparent; white-space: nowrap; text-align: left; line-height: 1.3rem; }
.modes .modeOff { color: #5c5148; }
:global(.theme-dark) .modes .modeOff { color: var(--home-muted); }
.controls { display: grid; grid-template-columns: 4rem minmax(0, 12.8rem) 4rem; justify-content: space-between; align-items: center; gap: 1rem; margin: 2.4rem 1.2rem 1.6rem; }
.rocker { height: 12.8rem; border-radius: 2.5rem; background: var(--home-panel-border); display: flex; flex-direction: column; align-items: stretch; justify-content: space-between; overflow: hidden; }
.rocker button { background: transparent; min-height: 3.4rem; padding: 0; font-size: 1rem; }
.rockerLabel { min-height: 3.4rem; display: flex; align-items: center; justify-content: center; font-size: 1rem; }
.rocker button:first-child, .rocker button:last-child { font-size: 2.2rem; color: var(--home-muted); }
.lightArrow { display: block; width: 2.4rem; height: 2.4rem; margin: auto; }
.lightArrowUp { transform: rotate(180deg); }
.temperatureIcon { display: block; width: 2.4rem; height: 2.4rem; margin: auto; }
.temperatureRocker button:first-child, .temperatureRocker button:last-child { opacity: 1; }
.lightRocker { border-radius: 2rem; }
.lightRocker button:first-child, .lightRocker button:last-child { opacity: 1; }
.direction { position: relative; display: grid; width: 100%; aspect-ratio: 1; grid-template: repeat(3, 1fr) / repeat(3, 1fr); }
.directionImage { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; transition: transform .24s cubic-bezier(.22, 1.56, .44, 1); }
.directionPressed { transform: scale(.96); transition: transform .12s ease; }
@media (prefers-reduced-motion: reduce) { .directionImage { transition: none; } }
:global(.theme-dark) .directionImage { filter: invert(.88) hue-rotate(180deg); }
.direction button { position: relative; background: transparent; border: 0; touch-action: none; }
.up { grid-area: 1 / 2; border-radius: 1.4rem 1.4rem 0 0; }
.left { grid-area: 2 / 1; border-radius: 1.4rem 0 0 1.4rem; }
.right { grid-area: 2 / 3; border-radius: 0 1.4rem 1.4rem 0; }
.down { grid-area: 3 / 2; border-radius: 0 0 1.4rem 1.4rem; }
.direction .directionCenter { grid-area: 2 / 2; border: 0; }
.actions { display: flex; justify-content: space-between; gap: .5rem; }
.actions button { min-width: 4.5rem; padding: 0; background: transparent; display: flex; flex-direction: column; align-items: center; gap: .35rem; color: #5c5148; font-size: 1rem; }
.actions span { display: grid; place-items: center; width: 2.8rem; height: 2.8rem; border-radius: 50%; background: var(--home-panel-border); font-size: 2rem; line-height: 1; }
.actions img { width: 1.7rem; height: 1.7rem; filter: var(--home-icon-filter); }
.modeIcon, .returnIcon, .micIcon { width: 1.7rem; height: 1.7rem; background: #84776e; mask-position: center; mask-size: contain; mask-repeat: no-repeat; -webkit-mask-position: center; -webkit-mask-size: contain; -webkit-mask-repeat: no-repeat; }
.modeIcon { mask-image: url('/icons/Head/Icon_Arrow_RL.svg'); -webkit-mask-image: url('/icons/Head/Icon_Arrow_RL.svg'); }
.returnIcon { mask-image: url('/icons/Home/Return.svg'); -webkit-mask-image: url('/icons/Home/Return.svg'); }
.micIcon { mask-image: url('/icons/Home/Bar_Mic.svg'); -webkit-mask-image: url('/icons/Home/Bar_Mic.svg'); }
.actions .mutedAction { color: #84776e; opacity: .45; }
.mutedAction .modeIcon, .mutedAction .returnIcon { background-color: #84776e; }
.actions .powerIcon { width: 2.6rem; height: 2.6rem; background: var(--home-panel-border); }
.actions .powerIconOn { background: transparent; }
.actions .powerIcon img { width: 2.6rem; height: 2.6rem; filter: none; }
.panel .powerButton:disabled { opacity: 1; }
.pageViewport { overflow: hidden; }
.pageTrack { display: flex; align-items: stretch; transition: transform .3s ease; }
.pageTrackSecond { transform: translateX(-100%); }
.page, .emptyPage { flex: 0 0 100%; min-width: 0; }
.talkArea { min-height: 23rem; overflow: hidden; }
.presetScreen { display: flex; flex-direction: column; align-items: center; gap: .8rem; padding-top: .8rem; }
.presetDirection { width: min(12.8rem, 100%); }
.presetSlots { width: 100%; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .7rem; }
.panel .presetSlot { min-width: 0; min-height: 4.6rem; padding: .5rem .2rem; display: flex; flex-direction: column; justify-content: space-between; align-items: center; border-radius: 1rem; background: var(--home-panel-border); color: var(--home-text); font-size: 1rem; }
.presetSlot span:last-child { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.panel .presetSelected { background: rgba(255, 176, 133, .5); box-shadow: inset 0 0 0 .1rem #ffb085; }
.panel .presetSave { width: 100%; min-height: 3rem; border-radius: 999px; background: var(--home-bg); color: var(--home-text); font-size: 1rem; }
.panel .presetBack { display: inline-flex; align-items: center; gap: .6rem; padding: .8rem; background: transparent; color: var(--home-text); font-size: 1.1rem; }
.presetBack img { width: 1.2rem; height: 1.2rem; filter: var(--home-icon-filter); }
.patrolScreen { min-height: 23rem; box-sizing: border-box; padding: 2.5rem .8rem 4.5rem; position: relative; }
.patrolIntervals { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem 2rem; margin-top: 3rem; }
.panel .patrolInterval { min-height: 4.8rem; border-radius: 1rem; background: var(--home-bg); color: var(--home-muted); font-size: 1.4rem; }
.panel .patrolInterval:disabled { opacity: 1; }
.panel .patrolIntervalSelected { background: rgba(255, 176, 133, .5); color: #fffbf5; }
.panel .patrolIntervalsOn .patrolInterval { background: var(--home-panel-border); color: var(--home-text); }
.panel .patrolIntervalsOn .patrolIntervalSelected { background: #ffb085; color: #fffbf5; }
.panel .patrolBack { position: absolute; bottom: .5rem; left: 50%; transform: translateX(-50%); display: inline-flex; align-items: center; gap: .6rem; padding: .8rem; background: transparent; color: var(--home-text); white-space: nowrap; font-size: 1.1rem; }
.patrolBack img { width: 1.2rem; height: 1.2rem; filter: var(--home-icon-filter); }
.nightArea { min-height: 23rem; box-sizing: border-box; padding: 2.5rem .8rem 4.5rem; position: relative; font-size: 1.2rem; }
.nightHeader { display: flex; justify-content: space-between; align-items: flex-start; }
.nightTitle { font-size: 1.4rem; }
.nightHint { margin-top: .4rem; color: var(--home-muted); font-size: 1rem; }
.panel .scheduleBadge { display: inline-block; margin-top: .4rem; padding: .25rem .45rem; border-radius: .7rem; background: var(--home-bg); color: var(--home-text); font-size: 1rem; }
.panel .scheduleBadgeOff { color: #84776e; opacity: .45; }
.scheduleSettings { min-height: 23rem; position: relative; box-sizing: border-box; padding: 2.4rem 0 4.5rem; text-align: center; }
.scheduleModes { position: relative; display: flex; overflow: hidden; padding: .2rem; border-radius: 999px; background: var(--home-bg); }
.scheduleModes::before { content: ''; position: absolute; top: .2rem; bottom: .2rem; left: .2rem; width: calc(50% - .2rem); border-radius: 999px; background: var(--home-panel-border); transition: transform .24s ease; }
.scheduleModesHeat::before { transform: translateX(100%); }
.panel .scheduleMode { position: relative; flex: 1; min-height: 2.8rem; border-radius: 999px; background: transparent; color: var(--home-muted); font-size: 1.1rem; }
.panel .scheduleModeActive { color: var(--home-text); font-weight: bold; }
@media (prefers-reduced-motion: reduce) { .scheduleModes::before { transition: none; } }
.scheduleTargetTitle { margin-top: 2.4rem; font-size: 1.6rem; font-weight: bold; }
.scheduleTarget { display: flex; align-items: center; justify-content: center; gap: 2.4rem; margin-top: 1.6rem; font-size: 3.6rem; line-height: 1; }
.panel .scheduleTarget button { padding: .4rem; background: transparent; font-size: 2.4rem; }
.scheduleTarget small { font-size: 1.4rem; }
.nightToggle { width: 3.93rem; height: 2.1rem; padding: 0; border-radius: 1.826rem; background: var(--home-panel-border); opacity: 1 !important; position: relative; transition: background-color .24s ease; }
.nightToggle span { display: block; position: absolute; top: 50%; left: 4.87%; width: 44.02%; height: 1.73rem; border-radius: 50%; background: var(--home-panel-bg); transform: translateY(-50%); transition: left .24s cubic-bezier(.22, 1, .36, 1); }
.nightToggle[aria-pressed='true'] { background: #ffb085; }
.nightToggle[aria-pressed='true'] span { left: 51.11%; }
@media (prefers-reduced-motion: reduce) { .nightToggle, .nightToggle span { transition: none; } }
.nightRow { display: flex; align-items: center; justify-content: space-between; margin-top: 1.8rem; }
.panel .nightTime { width: 6.8rem; box-sizing: border-box; padding: .6rem .4rem; border-radius: 1rem; color: #2d2926; background: var(--home-bg); text-align: center; white-space: nowrap; transition: color .2s ease, opacity .2s ease; }
.panel .nightTimeOff { color: #84776e; opacity: .45; }
:global(.theme-dark) .panel .nightTime:not(.nightTimeOff) { color: var(--home-text); }
.nightBack { position: absolute; bottom: .5rem; left: 50%; transform: translateX(-50%); display: inline-flex; align-items: center; gap: .6rem; padding: .8rem; background: transparent; white-space: nowrap; font-size: 1.1rem !important; }
.nightBack img { width: 1.2rem; height: 1.2rem; filter: var(--home-icon-filter); }
:global(.home-talk-enter-active), :global(.home-talk-leave-active) { transition: opacity .14s ease, transform .17s ease; }
:global(.home-talk-enter-from), :global(.home-talk-leave-to) { opacity: 0; transform: translateY(.8rem); }
@media (prefers-reduced-motion: reduce) { :global(.home-talk-enter-active), :global(.home-talk-leave-active) { transition: none; } }
.extraActions { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); padding-top: 2rem; }
.extraActions button { display: flex; flex-direction: column; align-items: center; gap: .5rem; padding: 0; background: transparent; font-size: 1rem; color: #5c5148; white-space: nowrap; }
.extraActions button:disabled { opacity: 1; }
.extraActions span { display: grid; place-items: center; width: 2.8rem; height: 2.8rem; border-radius: 50%; background: var(--home-panel-border); }
.extraActions img { width: 1.8rem; height: 1.8rem; object-fit: contain; }
.extraActions .bookmarkIcon { width: .9rem; height: 1.5rem; }
@media (prefers-reduced-motion: reduce) { .pageTrack { transition: none; } }
.pages { display: flex; justify-content: center; align-items: center; gap: .35rem; margin-top: 1.1rem; }
.pages button { position: relative; display: grid; place-items: center; min-width: 0; height: 2.4rem; padding: 0; background: transparent; }
.pages button::before { content: ''; position: absolute; inset: 0 -.17rem; }
.pageMark { width: .2rem; height: .2rem; border-radius: 999px; background: var(--home-panel-border); }
.pageMarkActive { width: .8rem; height: .2rem; background: #ffb085; }
</style>
