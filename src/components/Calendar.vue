<template>
  <div
    :class="[$style.calendar, warmDayMarkers ? $style.warmDayMarkers : '', compact ? $style.compact : '']"
    @click.capture="handleClickCapture"
    @touchstart="handleTouchStart"
    @touchmove="handleTouchMove"
    @touchend="handleTouchEnd"
    @touchcancel="cancelSwipe"
  >
    <div :class="$style.monthYearLine">
      <img :class="$style.chevronLeftIcon" src="/icons/Common/chevron.svg" alt="" @click="prevMonth" />
      <button ref="monthButton" type="button" :class="$style.month" :aria-expanded="yearPickerOpen" @click="handleMonthClick">{{ currentMonth }}월</button>
      <img :class="[$style.chevronLeftIcon, $style.chevronRight]" src="/icons/Common/chevron.svg" alt="" @click="nextMonth" />
    </div>
    <div v-if="yearPickerOpen" ref="yearPopup" :class="$style.yearPopup" role="dialog" aria-label="연도 선택" @touchstart.stop @touchmove.stop @touchend.stop @keydown.esc.stop="yearPickerOpen = false">
      <div :class="$style.yearHeader"><button type="button" aria-label="이전 12년" @click="yearStart -= 12">‹</button><span>{{ yearStart }}–{{ yearStart + 11 }}</span><button type="button" aria-label="다음 12년" @click="yearStart += 12">›</button></div>
      <div :class="$style.yearGrid"><button v-for="year in 12" :key="yearStart + year - 1" type="button" :class="currentYear === yearStart + year - 1 && $style.yearActive" @click="selectYear(yearStart + year - 1)">{{ yearStart + year - 1 }}</button></div>
    </div>
    <div :class="$style.calwnderLine" />
    <div :class="$style.dayDate">
      <div :class="$style.dayLine">
        <div v-for="day in dayNames" :key="day" :class="$style.sun">
          <div :class="$style.sun2">{{ day }}</div>
        </div>
      </div>
      <div :class="$style.dateLine">
        <div v-for="(week, i) in calendarWeeks" :key="i" :class="$style.dateNumberLine01">
          <div
            v-for="(day, j) in week"
            :key="j"
            :class="[$style[getDayClass(day, j)], day === null && compact ? $style.adjacentDate : '', isFutureDate(day) && $style.futureDate]"
            :aria-disabled="isFutureDate(day) || undefined"
            @click="selectDate(day)"
          >
            <div
              :class="[
                $style.dateFace,
                hasLogDate(day) ? $style.logDateFace : '',
                isSelected(day) && !hasLogDate(day) ? $style.selected : '',
                hasLogDate(day) && isSelected(day) ? $style.selectedLogDate : '',
              ]"
            >
              <span
                v-if="hasLogDate(day)"
                :class="$style.logBoneIcon"
                aria-hidden="true"
              />
              <div :class="[isToday(day) ? $style.div23 : $style.div, hasLogDate(day) ? $style.logDateNumber : '']">
                {{ day !== null ? day : compact ? adjacentDay(i, j) : '' }}
              </div>
              <span v-if="!hidePlanMarkers && hasPlanDate(day)" :class="$style.planDot" />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
// 월별 로그 날짜 캐시 — 페이지 재방문(재마운트) 시 fetch 완료 전에도
// 마지막으로 알던 마커를 즉시 표시하기 위해 모듈 스코프에 보관한다.
const logDateKeysCache = new Map()
</script>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { usePlans } from '@/composables/usePlans'
import { fetchRealtimeEventDateKeys } from '@/composables/useRealtimeEvents'
import { dateObjectToKey } from '@/utils/date'

const props = defineProps({
  warmDayMarkers: Boolean,
  compact: Boolean,
  hidePlanMarkers: Boolean,
  disableFuture: Boolean,
  doubleTapToday: Boolean,
  initialDate: { type: Object, default: null },
})

const emit = defineEmits(['selectDate'])

const now = new Date()
const currentYear = ref(props.initialDate?.year ?? now.getFullYear())
const currentMonth = ref(props.initialDate?.month ?? now.getMonth() + 1)
const selectedDay = ref(props.initialDate?.day ?? now.getDate())
const yearPickerOpen = ref(false)
const monthButton = ref(null)
const yearPopup = ref(null)
const yearStart = ref(currentYear.value - 5)
const hasUserSelectedDate = ref(Boolean(props.initialDate))
const { plansByDate } = usePlans()
const logDateKeys = ref(new Set())
let logDateRequestId = 0
let swipeStartX = 0
let swipeStartY = 0
let swipeActive = false
let swipeCancelled = false
let ignoreNextClick = false
let clickResetTimer = null
let monthTapTimer = null
const SWIPE_THRESHOLD = 52

const dayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

const calendarWeeks = computed(() => {
  const year = currentYear.value
  const month = currentMonth.value - 1
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const weeks = []
  let week = Array(firstDay).fill(null)
  for (let d = 1; d <= daysInMonth; d++) {
    week.push(d)
    if (week.length === 7) { weeks.push(week); week = [] }
  }
  if (week.length > 0) {
    while (week.length < 7) week.push(null)
    weeks.push(week)
  }
  return weeks
})

function adjacentDay(weekIndex, dayIndex) {
  const firstDay = new Date(currentYear.value, currentMonth.value - 1, 1).getDay()
  const offset = weekIndex * 7 + dayIndex - firstDay + 1
  return new Date(currentYear.value, currentMonth.value - 1, offset).getDate()
}

const isToday = (day) =>
  day !== null &&
  day === now.getDate() &&
  currentMonth.value === now.getMonth() + 1 &&
  currentYear.value === now.getFullYear()

const isSelected = (day) => hasUserSelectedDate.value && day !== null && day === selectedDay.value

function getDateKey(day) {
  if (day === null) return ''
  return dateObjectToKey({ year: currentYear.value, month: currentMonth.value, day })
}

const planDateKeys = computed(() => new Set(
  Object.entries(plansByDate.value)
    .filter(([, plans]) => Array.isArray(plans) && plans.length > 0)
    .map(([dateKey]) => dateKey),
))

const hasPlanDate = (day) => planDateKeys.value.has(getDateKey(day))
const hasLogDate = (day) => logDateKeys.value.has(getDateKey(day))
async function loadLogDateKeys() {
  const cacheKey = `${currentYear.value}-${currentMonth.value}`
  const cached = logDateKeysCache.get(cacheKey)
  logDateKeys.value = cached || new Set()

  const requestId = ++logDateRequestId
  try {
    const keys = await fetchRealtimeEventDateKeys({
      year: currentYear.value,
      month: currentMonth.value,
    })
    logDateKeysCache.set(cacheKey, keys)
    if (requestId === logDateRequestId) logDateKeys.value = keys
  } catch {
    // 일시적 오류로 이미 표시 중인 마커(캐시)를 지우지 않는다.
    if (requestId === logDateRequestId && !cached) logDateKeys.value = new Set()
  }
}

watch([currentYear, currentMonth], loadLogDateKeys, { immediate: true })

const isFutureDate = (day) => props.disableFuture && day !== null && new Date(currentYear.value, currentMonth.value - 1, day).setHours(0, 0, 0, 0) > new Date().setHours(0, 0, 0, 0)

const selectDate = (day) => {
  if (day === null) return
  if (isFutureDate(day)) return
  selectedDay.value = day
  hasUserSelectedDate.value = true
  emit('selectDate', { year: currentYear.value, month: currentMonth.value, day })
}

const getDayClass = (day, dayIndex) => {
  if (day === null) return 'date2'
  if (isToday(day)) return 'date23'
  if (dayIndex === 0) return 'date'
  if (dayIndex === 6) return 'date7'
  return 'date2'
}

const prevMonth = () => {
  if (currentMonth.value === 1) { currentMonth.value = 12; currentYear.value-- }
  else currentMonth.value--
}

const nextMonth = () => {
  if (currentMonth.value === 12) { currentMonth.value = 1; currentYear.value++ }
  else currentMonth.value++
}

function toggleYearPicker() {
  if (!yearPickerOpen.value) yearStart.value = currentYear.value - 5
  yearPickerOpen.value = !yearPickerOpen.value
}
function handleMonthClick() {
  if (!props.doubleTapToday) return toggleYearPicker()
  if (monthTapTimer) {
    clearTimeout(monthTapTimer)
    monthTapTimer = null
    yearPickerOpen.value = false
    const today = new Date()
    currentYear.value = today.getFullYear()
    currentMonth.value = today.getMonth() + 1
    selectedDay.value = today.getDate()
    hasUserSelectedDate.value = true
    emit('selectDate', { year: currentYear.value, month: currentMonth.value, day: selectedDay.value })
    return
  }
  monthTapTimer = setTimeout(() => {
    monthTapTimer = null
    toggleYearPicker()
  }, 300)
}
function selectYear(year) {
  currentYear.value = year
  hasUserSelectedDate.value = false
  yearPickerOpen.value = false
}
function closeYearPickerOutside(event) {
  if (yearPickerOpen.value && !yearPopup.value?.contains(event.target) && !monthButton.value?.contains(event.target)) yearPickerOpen.value = false
}
onMounted(() => document.addEventListener('pointerdown', closeYearPickerOutside))
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', closeYearPickerOutside)
  clearTimeout(monthTapTimer)
  clearTimeout(clickResetTimer)
})

function handleTouchStart(event) {
  if (event.touches.length !== 1) return
  const touch = event.touches[0]
  swipeStartX = touch.clientX
  swipeStartY = touch.clientY
  swipeActive = true
  swipeCancelled = false
}

function handleTouchMove(event) {
  if (!swipeActive || swipeCancelled || event.touches.length !== 1) return
  const touch = event.touches[0]
  const deltaX = touch.clientX - swipeStartX
  const deltaY = touch.clientY - swipeStartY

  if (Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaY) > 10) {
    swipeCancelled = true
    return
  }

  if (Math.abs(deltaX) > 10) event.preventDefault()
}

function handleTouchEnd(event) {
  if (!swipeActive || swipeCancelled) {
    cancelSwipe()
    return
  }

  const touch = event.changedTouches[0]
  const deltaX = touch.clientX - swipeStartX
  const deltaY = touch.clientY - swipeStartY
  const isHorizontalSwipe = Math.abs(deltaX) >= SWIPE_THRESHOLD && Math.abs(deltaX) > Math.abs(deltaY) * 1.2

  swipeActive = false
  if (!isHorizontalSwipe) return

  ignoreNextClick = true
  clearTimeout(clickResetTimer)
  clickResetTimer = window.setTimeout(() => { ignoreNextClick = false }, 250)
  if (deltaX < 0) nextMonth()
  else prevMonth()
}

function cancelSwipe() {
  swipeActive = false
  swipeCancelled = false
}

function handleClickCapture(event) {
  if (!ignoreNextClick) return
  event.preventDefault()
  event.stopPropagation()
}
</script>

<style module>
.futureDate { opacity: 0.5; pointer-events: none; }
.calendar {
  position: relative;
  --calendar-day-marker: var(--calendar-surface-soft);
  width: 100%;
  background-color: var(--calendar-surface);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0.34rem 0;
  gap: 0.67rem;
  box-sizing: border-box;
  text-align: center;
  font-size: 1.686rem;
  color: var(--calendar-text);
  font-family: 'Bazzi', sans-serif;
  touch-action: pan-y;
  overscroll-behavior-x: contain;
}
.warmDayMarkers {
  --calendar-day-marker: var(--color-warm-neutral);
}
.monthYearLine {
  align-self: stretch;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.35rem 2.7rem;
  gap: 0.84rem;
}
.chevronLeftIcon {
  filter: var(--calendar-icon-filter);
  height: 2.02rem;
  width: 2.02rem;
  position: relative;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
.chevronRight {
  transform: rotate(180deg);
}
.month {
  flex: 1;
  position: relative;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
}
.yearPopup { position: absolute; z-index: 20; top: 4.8rem; left: 50%; transform: translateX(-50%); width: min(24rem, 90%); padding: 1rem; border-radius: 1rem; background: var(--calendar-surface); color: var(--calendar-text); box-shadow: 0 0.3rem 1.5rem rgba(0, 0, 0, 0.2); font: 1.3rem 'Malang', sans-serif; }
.yearHeader { display: flex; align-items: center; justify-content: space-between; }
.yearHeader button, .yearGrid button { border: 0; background: transparent; color: inherit; font: inherit; }
.yearHeader button { width: 3.2rem; height: 3.2rem; font-size: 2rem; }
.yearGrid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.4rem; }
.yearGrid button { min-height: 3.2rem; border-radius: 0.8rem; }
.yearGrid .yearActive { background: var(--calendar-accent); color: #fffbf5; }
.calwnderLine {
  align-self: stretch;
  margin: 0 2.7rem;
  height: 0.08rem;
  border-top: 0.08rem solid var(--calendar-border);
  box-sizing: border-box;
}
.dayDate {
  align-self: stretch;
  display: flex;
  flex-direction: column;
  gap: 0.34rem;
  font-size: 1.2rem;
  color: var(--calendar-text);
}
.dayLine {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  padding: 0.67rem 2.7rem;
}
.sun {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.17rem 0;
}
.sun2 {
  letter-spacing: 0.03em;
  line-height: 1.012rem;
  text-transform: uppercase;
}
.dateLine {
  align-self: stretch;
  display: flex;
  flex-direction: column;
  text-align: center;
  font-size: 1.518rem;
  font-family: 'Malang', sans-serif;
}
.dateNumberLine01 {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  padding: 0.34rem 2.7rem;
}
.date {
  position: relative;
  height: 3.54rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  color: var(--calendar-accent);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
.date2 {
  position: relative;
  height: 3.54rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
.date7 {
  position: relative;
  height: 3.54rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  color: var(--calendar-saturday);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
.date23 {
  position: relative;
  height: 3.54rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  font-size: 1.8rem;
  color: var(--calendar-text);
  font-weight: 500;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
.dateFace {
  position: relative;
  width: 3.2rem;
  height: 3.2rem;
  display: flex;
  align-items: center;
  justify-content: center;
}
.div {
  position: relative;
  line-height: 1.855rem;
  transition: font-size 0.18s ease;
}
.div23 {
  width: 3.2rem;
  height: 3.2rem;
  border-radius: 50%;
  background-color: var(--calendar-day-marker);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.518rem;
  font-weight: 400;
  line-height: 1;
  transition: font-size 0.18s ease;
}
.planDot {
  position: absolute;
  top: 0.375rem;
  right: 0.22rem;
  z-index: 3;
  width: 0.42rem;
  height: 0.42rem;
  border-radius: 50%;
  background-color: var(--calendar-accent);
  pointer-events: none;
}
.logDateFace .planDot {
  top: 0.5rem;
  right: 0.03rem;
}
.logBoneIcon {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: 100%;
  overflow: hidden;
  background-color: var(--calendar-day-marker);
  -webkit-mask: url('/icons/Calendar/Bone_Fill.svg') center / contain no-repeat;
  mask: url('/icons/Calendar/Bone_Fill.svg') center / contain no-repeat;
  pointer-events: none;
  z-index: 1;
  transform: translateY(0.125rem) scaleX(1.26) scaleY(1.3);
  transition: transform 0.18s ease;
}
.selectedLogDate::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  background-color: var(--calendar-day-marker);
  -webkit-mask: url('/icons/Calendar/Bone_Selected.svg?v=4') center / contain no-repeat;
  mask: url('/icons/Calendar/Bone_Selected.svg?v=4') center / contain no-repeat;
  transform: translateY(0.125rem) scaleX(1.26) scaleY(1.3);
  pointer-events: none;
}
.selectedLogDate .logBoneIcon {
  transform: translateY(0.125rem) scaleX(1.26) scaleY(1.3);
}
.logDateNumber {
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  transform: translateY(calc(0.125rem - 2.7083%));
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  /* 글자색은 지정하지 않는다 — 뼈 아이콘 위에서도 토·일 요일 색을 셀에서 그대로 물려받아야 한다 */
  font-size: 1.518rem;
  line-height: 1;
  transition: font-size 0.18s ease;
}
.logDateFace .div23 {
  background-color: transparent;
  font-size: 1.518rem;
}
.selectedLogDate .logDateNumber {
  font-size: 1.8rem;
}
.selected {
  width: 3.2rem;
  height: 3.2rem;
  border-radius: 50%;
  font-size: 1.8rem;
  /* 글자색은 지정하지 않는다 — 일요일 주황·토요일 파랑 등 요일 색을 셀에서 그대로 물려받아야 한다 */
  font-weight: 400;
}
.selected .div,
.selected .div23 {
  font-size: inherit;
}
.selected::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 2;
  border: 1px solid var(--calendar-day-marker);
  border-radius: 50%;
  box-sizing: border-box;
  pointer-events: none;
}
.compact {
  width: calc(100% - 4rem);
  margin: .8rem 2rem 0;
  border-radius: 1rem;
  padding: .3rem 0;
  gap: .6rem;
  font: 1.5rem 'Malang', sans-serif;
}
.compact .monthYearLine { padding: 1.2rem 2.4rem; gap: .75rem; }
.compact .chevronLeftIcon { width: 1.8rem; height: 1.8rem; }
.compact .calwnderLine { margin: 0 2.4rem; }
.compact .dayDate { gap: .3rem; font: 1.067rem 'Bazzi', sans-serif; }
.compact .dayLine { padding: .6rem 2.4rem; }
.compact .dateLine { font: 1.264rem 'Malang', sans-serif; }
.compact .dateNumberLine01 { padding: .3rem 2.4rem; }
.compact .date, .compact .date2, .compact .date7, .compact .date23 { height: 3.15rem; font-size: 1.264rem; }
.compact .dateFace, .compact .div23, .compact .selected { width: 3.15rem; height: 3.15rem; font-size: 1.264rem; }
.compact .div, .compact .div23, .compact .logDateNumber { font-size: 1.264rem; line-height: 1.649rem; }
.compact .adjacentDate { opacity: .3; cursor: default; }
.compact .adjacentDate:first-child { color: var(--calendar-accent); }
.compact .adjacentDate:last-child { color: var(--calendar-saturday); }
@media (min-width: 48rem) and (orientation: portrait) {
  .calendar {
    font-size: 1.95rem;
    padding: 0.5rem 0;
    gap: 1rem;
  }

  .monthYearLine {
    padding: 2rem 4rem;
    gap: 1.2rem;
  }

  .chevronLeftIcon {
    width: 2.5rem;
    height: 2.5rem;
  }

  .calwnderLine {
    margin: 0 4rem;
  }

  .dayDate {
    font-size: 1.38rem;
  }

  .dayLine {
    padding: 1rem 4rem;
  }

  .dateLine {
    font-size: 1.78rem;
  }

  .dateNumberLine01 {
    padding: 0.5rem 4rem;
  }

  .date,
  .date2,
  .date7,
  .date23 {
    height: 4.25rem;
  }

  .logDateFace .div23 {
    font-size: 1.78rem;
  }

  .date23,
  .div23,
  .selected {
    font-size: 1.78rem;
  }

  .selected {
    font-size: 2rem;
  }

  .selectedLogDate .logDateNumber {
    font-size: 2rem;
  }

  .dateFace,
  .div23,
  .selected {
    width: 3.8rem;
    height: 3.8rem;
  }

  .planDot {
    top: 0.3rem;
    right: 0.26rem;
    width: 0.5rem;
    height: 0.5rem;
  }

}

</style>
