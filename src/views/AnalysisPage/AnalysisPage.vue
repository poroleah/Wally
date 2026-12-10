<template>
  <div :class="$style.page">
    <div :class="$style.dateCard">
      <button type="button" :class="$style.dateText" :aria-expanded="calendarOpen" @click="calendarOpen = !calendarOpen">{{ displayDate }} <span :class="[$style.monthArrow, calendarOpen && $style.weekArrowOpen]" aria-hidden="true" /></button>
      <button :class="$style.todayButton" @click="current = new Date()">오늘</button>
      <span :class="[$style.dateArrow, $style.dateArrowPrev]" @click="shiftDate(-7)" />
      <img src="/icons/Common/Arrow_Thin.svg" :class="[$style.dateArrow, $style.dateArrowNext]" @click="shiftDate(7)" />
    </div>

    <Teleport to="#app">
      <Transition :enter-active-class="$style.calendarEnter" :leave-active-class="$style.calendarLeave" :leave-to-class="$style.calendarHidden">
        <div v-if="calendarOpen" :class="$style.calendarOverlay" @click.self="calendarOpen = false">
          <div :class="$style.calendarPopup" role="dialog" aria-modal="true" aria-label="날짜 선택">
            <Calendar :initial-date="calendarInitialDate" compact warm-day-markers hide-plan-markers disable-future @select-date="selectCalendarDate" />
          </div>
        </div>
      </Transition>
    </Teleport>

    <div :class="$style.days">
      <button v-for="(day, i) in weekDates" :key="toIsoDate(day)" :disabled="toIsoDate(day) > toIsoDate(new Date())" :class="[$style.day, eventDays.has(toIsoDate(day)) && $style.hasEvent, toIsoDate(day) > toIsoDate(new Date()) && $style.futureDay, toIsoDate(day) === toIsoDate(current) && $style.selectedDay]" @click="current = day">
        <span>{{ ['월', '화', '수', '목', '금', '토', '일'][i] }}</span><strong>{{ day.getDate() }}</strong>
      </button>
    </div>

    <div :class="$style.toggle" role="tablist">
      <!-- 선택 pill: 홈 온도 토글처럼 좌우로 미끄러진다 -->
      <span :class="$style.toggleThumb" :style="{ transform: `translateX(${mode === 'event' ? 100 : 0}%)` }" aria-hidden="true" />
      <button
        v-for="option in MODE_OPTIONS"
        :key="option.key"
        type="button"
        role="tab"
        :aria-selected="mode === option.key"
        :class="[$style.toggleItem, mode === option.key && $style.toggleItemActive]"
        @click="mode = option.key"
      >
        {{ option.label }}
      </button>
    </div>

    <template v-if="mode === 'state'">
      <AnalysisToday
        :class="$style.today"
        :score="score"
        :hourly="hourly"
        :statusLabel="statusLabel"
        :statusAlert="statusAlert"
      >
        <button :class="$style.weekToggle" @click="weekOpen = !weekOpen" :aria-expanded="weekOpen">주간 활동 <img src="/icons/Common/Arrow_Thin.svg" :class="[$style.weekArrow, weekOpen && $style.weekArrowOpen]" alt="" /></button>
        <AnalysisWeek v-if="weekOpen" :class="$style.week" :daily="week.daily" :average="week.average" />
      </AnalysisToday>
      <section :class="$style.behaviorCard">
        <button type="button" :class="$style.behaviorHead" :aria-expanded="behaviorOpen" @click="behaviorOpen = !behaviorOpen">
          <span>행동 감지</span><small>{{ !behaviorSettings.enabled ? '0건' : behaviorError ? '불러오기 실패' : behaviorLoading ? '불러오는 중' : behaviorIncomplete ? '일부 영상 판정 불가' : '저장된 영상 기준' }}</small><img src="/icons/Common/Arrow_Thin.svg" :class="[$style.behaviorArrow, behaviorOpen && $style.weekArrowOpen]" alt="" />
        </button>
        <div :class="$style.behaviorItems">
          <div v-for="item in BEHAVIOR_TYPES" :key="item.key">
            <span>{{ item.label }}</span><strong>{{ !behaviorSettings.enabled ? 0 : !behaviorLoading && !behaviorError && behaviorSettings.selected.includes(item.key) ? behaviorCounts[item.key] : '-' }}<small>회</small></strong>
          </div>
        </div>
        <div v-if="behaviorOpen" :class="$style.behaviorDetail">
          <template v-if="!behaviorSettings.enabled">
            <div :class="$style.behaviorDonut" aria-hidden="true" />
            <div :class="$style.behaviorLegend"><span v-for="item in BEHAVIOR_TYPES" :key="item.key">{{ item.label }}</span></div>
            <p>행동 감지 빈도를 비교하여 그래프로 표시합니다.<br />실제 행동 횟수와는 차이가 있습니다.</p>
          </template>
          <p v-else>저장된 영상의 행동 목록을 기준으로 집계합니다.<br />실제 행동 횟수와는 차이가 있습니다.</p>
        </div>
      </section>
      <button type="button" :class="$style.questionnaire" @click="questionnaireOpen = true">간이 문진표</button>
    </template>
    <!-- 이벤트 탭: 타임라인 페이지와 같은 그날의 이벤트 목록 -->
    <AnalysisEvents v-else :date="current" />
    <QuestionnaireSheet v-model="questionnaireOpen" />
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import AnalysisToday from './AnalysisToday.vue'
import AnalysisWeek from './AnalysisWeek.vue'
import AnalysisEvents from './AnalysisEvents.vue'
import QuestionnaireSheet from './QuestionnaireSheet.vue'
import Calendar from '@/components/Calendar.vue'
import { toIsoDate } from '@/utils/date'
import { fetchDayStates, fetchBaseline, fetchWeekActivity, judgeRhythm } from '@/composables/useInferenceSummary'
import { fetchRealtimeEventListAll, useRealtimeEvents } from '@/composables/useRealtimeEvents'
import { BEHAVIOR_TYPES, behaviorSettings, matchBehaviors } from '@/composables/behaviorDetection'

const MODE_OPTIONS = [
  { key: 'state', label: '요약' },
  { key: 'event', label: '이벤트' },
]
const mode = ref('state')
const weekOpen = ref(false)
const behaviorOpen = ref(false)
const questionnaireOpen = ref(false)
const current = ref(new Date())
const calendarOpen = ref(false)
const calendarInitialDate = computed(() => ({ year: current.value.getFullYear(), month: current.value.getMonth() + 1, day: current.value.getDate() }))
function selectCalendarDate({ year, month, day }) {
  current.value = new Date(year, month - 1, day)
  calendarOpen.value = false
}
const weekDates = computed(() => Array.from({ length: 7 }, (_, i) => { const d = weekMonday(current.value); d.setDate(d.getDate() + i); return d }))
const eventDays = ref(new Set())
const { eventVersion } = useRealtimeEvents()
const behaviorCounts = ref(Object.fromEntries(BEHAVIOR_TYPES.map(({ key }) => [key, 0])))
const behaviorLoading = ref(false)
const behaviorError = ref(false)
const behaviorIncomplete = ref(false)
let behaviorSeq = 0
watch([current, eventVersion, () => behaviorSettings.value.enabled], async ([date, , enabled]) => {
  const seq = ++behaviorSeq
  behaviorError.value = false
  behaviorLoading.value = enabled
  if (!enabled) return
  try {
    const events = await fetchRealtimeEventListAll({ date, maxItems: 1000 })
    const counts = Object.fromEntries(BEHAVIOR_TYPES.map(({ key }) => [key, 0]))
    let incomplete = false
    for (const event of events) {
      const matches = matchBehaviors(event)
      if (matches === null) { incomplete = true; continue }
      for (const key of matches) counts[key]++
    }
    if (seq === behaviorSeq) { behaviorCounts.value = counts; behaviorIncomplete.value = incomplete }
  } catch { if (seq === behaviorSeq) behaviorError.value = true }
  finally { if (seq === behaviorSeq) behaviorLoading.value = false }
}, { immediate: true })
let eventDaysSeq = 0
watch([() => toIsoDate(weekMonday(current.value)), eventVersion], async ([monday]) => {
  const seq = ++eventDaysSeq
  eventDays.value = new Set()
  try {
    const start = weekMonday(current.value)
    const end = new Date(start)
    end.setDate(end.getDate() + 6)
    const events = await fetchRealtimeEventListAll({ dateFrom: start, dateTo: end })
    if (seq === eventDaysSeq) eventDays.value = new Set(events.filter(event => event.date).map(event => toIsoDate(event.date)))
  } catch {
    // 조회 실패 시 점을 표시하지 않는다.
  }
}, { immediate: true })
const weekActivity = ref([])
let weekSeq = 0

function weekMonday(date) {
  const monday = new Date(date)
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  return monday
}

async function loadWeek() {
  const seq = ++weekSeq
  weekActivity.value = []
  const monday = weekMonday(current.value)
  try {
    const days = await fetchWeekActivity(toIsoDate(monday), toIsoDate(monday, 6))
    if (seq === weekSeq) weekActivity.value = days
  } catch {
    // 조회 실패 시 기록 없는 차트로 둔다.
  }
}
watch(current, loadWeek, { immediate: true })

// ── 그날의 상태 집계와 기준선 (useInferenceSummary) ──
const dayStates = ref(null) // fetchDayStates 반환값
const baseline = ref(null) // fetchBaseline 반환값
const statesError = ref(false)
let statesSeq = 0

// 지난 날짜의 집계·기준선은 바뀌지 않으므로 세션 안에서 캐시한다(오늘은 계속 갱신되니 제외).
const statesCache = new Map()
const baselineCache = new Map()

function cachedOrFetch(cache, iso, fetcher, cacheable) {
  if (cacheable && cache.has(iso)) return cache.get(iso)
  const p = fetcher(iso)
  if (cacheable) {
    cache.set(iso, p)
    p.catch(() => cache.delete(iso)) // 실패는 캐시하지 않는다
  }
  return p
}

async function loadStates() {
  const mySeq = ++statesSeq
  statesError.value = false
  // 이전 날 값이 새 응답 전까지 남지 않도록 먼저 비운다 → 카드는 '-'로 보인다
  dayStates.value = null
  baseline.value = null
  const iso = toIsoDate(current.value)
  const isPast = iso < toIsoDate(new Date())
  // 두 요청을 동시에 보내고 먼저 오는 것부터 반영한다 — 기준선(14일치)이 더 느리다.
  const statesP = cachedOrFetch(statesCache, iso, fetchDayStates, isPast)
  const baselineP = cachedOrFetch(baselineCache, iso, fetchBaseline, true)
  try {
    const st = await statesP
    if (mySeq !== statesSeq) return
    dayStates.value = st
  } catch {
    if (mySeq !== statesSeq) return
    statesError.value = true
  }
  try {
    const bl = await baselineP
    if (mySeq !== statesSeq) return
    baseline.value = bl
  } catch {
    // fetchBaseline은 실패 시 빈 기준선을 돌려주므로 여기 오는 일은 드물다 — 그대로 null
  }
}
watch(current, loadStates, { immediate: true })

// 리듬 판정: null=기준선 부족, []=이상 없음, [{label, direction}]=편차
const rhythm = computed(() => {
  const st = dayStates.value
  if (!st?.total) return null
  return judgeRhythm(st.metrics, baseline.value)
})

// 상단 배지는 세부 편차나 기준선 수집 현황 대신 이상 여부만 표시한다.
const statusLabel = computed(() => {
  if (statesError.value) return '불러오지 못했어요'
  const st = dayStates.value
  if (!st) return ''
  if (!st.total) return '추론 데이터 없음'
  if (rhythm.value === null) return '이상 없음'
  if (rhythm.value.length === 0) return '이상 없음'
  return '이상 있음'
})
const statusAlert = computed(() => Array.isArray(rhythm.value) && rhythm.value.length > 0)

// 활동 지수(0~100): 그날 라벨 표본 중 비누움(앉기+서기) 비율. 표본이 없으면 null.
const score = computed(() => {
  const st = dayStates.value
  if (!st?.labeled) return null
  const active = st.hours.reduce((a, h) => a + h.counts.sitting + h.counts.standing, 0)
  return Math.round((active / st.labeled) * 100)
})

// 시간대별 활동 지수 — 같은 정의를 시간 단위로. 표본 없는 시간(아직 안 온 시간 포함)은 null.
const hourly = computed(() =>
  dayStates.value ? dayStates.value.activity.map((a) => (a == null ? null : Math.round(a * 100))) : Array(24).fill(null),
)

// ── 주간 활동: 선택한 날이 속한 주(월~일)의 요일별 활동 지수 ──
const week = computed(() => {
  const monday = weekMonday(current.value)
  const history = new Map(weekActivity.value.map((d) => [d.date, d.activeShare]))

  const daily = Array.from({ length: 7 }, (_, i) => {
    const iso = toIsoDate(monday, i)
    const share = history.get(iso)
    return Number.isFinite(share) ? Math.round(share * 100) : null
  })

  const values = daily.filter(Number.isFinite)
  const average = values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null
  return { daily, average }
})

const displayDate = computed(() => {
  const y = current.value.getFullYear()
  const m = current.value.getMonth() + 1
  return `${y}년 ${m}월`
})

const shiftDate = (days) => {
  const d = new Date(current.value)
  d.setDate(d.getDate() + days)
  current.value = toIsoDate(d) > toIsoDate(new Date()) ? new Date() : d
}
</script>

<style module>
/* 시안(1142px 캔버스)을 360px 기준 1rem=10px로 환산: px ÷ 31.72 = rem */
/* 캘린더 페이지와 같은 일반 흐름 레이아웃 — 상단 safe-area만 두고 하단은 App이 Nav 높이를 확보한다 */
.page {
  min-height: 100%;
  display: flex;
  flex-direction: column;
  padding: env(safe-area-inset-top, 0px) 2rem 0;
  box-sizing: border-box;
  background-color: var(--log-surface);
  color: var(--log-text);
  font-family: 'Malang', sans-serif;
}
:global(.theme-light) .page { background-color: #f5f0e9; }

.dateCard {
  position: relative;
  flex-shrink: 0;
  height: 4.8rem;
  /* 캘린더 월 표시 줄 중심(0.34 + 1.35 + 2.02/2 = 2.7rem)에 날짜 줄 중심을 맞춘다 */
  margin-top: 0.3rem;
  /* 시안은 배경과 같은 색의 평면 영역 — 테두리·그림자 없음 */
  background: transparent;
  overflow: hidden;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
.dateText {
  position: absolute;
  top: 50%;
  left: 0;
  transform: translateY(-50%);
  font-size: 1.6rem;
  color: var(--log-text);
  display: flex;
  align-items: center;
  gap: 0.8rem;
  white-space: nowrap;
  padding: 0;
  border: 0;
  background: transparent;
  font-family: inherit;
}
.monthArrow { width: 2rem; height: 2rem; background-color: currentColor; mask: url('/icons/Common/Arrow_Thin.svg') center / contain no-repeat; -webkit-mask: url('/icons/Common/Arrow_Thin.svg') center / contain no-repeat; }
.calendarOverlay { position: fixed; inset: 0; z-index: 150; display: flex; align-items: flex-start; justify-content: center; padding: calc(env(safe-area-inset-top, 0px) + 5.5rem) 2rem 2rem; background: rgba(0, 0, 0, 0.35); }
.calendarPopup { width: 90%; max-width: 32rem; border-radius: 1rem; background: var(--calendar-surface); box-shadow: 0 0.8rem 2.4rem rgba(0, 0, 0, 0.16); }
.calendarPopup > div { width: 100%; margin: 0; }
.calendarEnter .calendarPopup { animation: calendarDrop 0.5s cubic-bezier(0.22, 1, 0.36, 1) both; }
.calendarEnter { animation: calendarFade 0.25s ease both; }
.calendarLeave { transition: opacity 0.18s ease; }
.calendarHidden { opacity: 0; }
@keyframes calendarDrop { 0% { opacity: 0; transform: translateY(-3rem); } 65% { opacity: 1; transform: translateY(0.8rem); } 82% { transform: translateY(-0.3rem); } 100% { transform: translateY(0); } }
@keyframes calendarFade { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .calendarEnter, .calendarEnter .calendarPopup { animation: none; } .calendarLeave { transition: none; } }
.dateArrow {
  position: absolute;
  top: 50%;
  width: 2rem;
  height: 2rem;
  object-fit: contain;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  filter: var(--log-icon-filter);
}
.dateArrowPrev {
  right: 3.6rem;
  background-color: var(--log-text);
  mask: url('/icons/Common/Arrow_Thin.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/Common/Arrow_Thin.svg') center / contain no-repeat;
  filter: none;
  transform: translateY(-50%) rotate(90deg);
}
.todayButton { position: absolute; right: 6.6rem; top: 50%; transform: translateY(-50%); width: 2rem; height: 1.4rem; padding: 0; border: 0; background: transparent; color: var(--log-text); font-family: 'Malang', sans-serif; font-size: 1.2rem; line-height: 1.4rem; text-align: center; opacity: 0.5; }
.days { display: flex; justify-content: space-between; margin: 0.8rem 0 1.6rem; }
.day { position: relative; display: flex; flex-direction: column; align-items: center; width: 11.83%; height: 6.1rem; padding: 0; border: 0; border-radius: 1.452rem; background: transparent; color: var(--log-text); font: inherit; }
.day span { position: absolute; top: 0.581rem; font-size: 1.452rem; }
.day strong { position: absolute; top: 2.469rem; font-size: 2.324rem; font-weight: normal; }
.futureDay { opacity: 0.5; }
.selectedDay { background: var(--log-accent); color: var(--log-on-accent); opacity: 1; }
.hasEvent::after { content: ''; position: absolute; top: 5.4rem; left: 50%; width: 0.2rem; height: 0.2rem; border-radius: 50%; background: var(--log-accent); transform: translateX(-50%); }
.selectedDay.hasEvent::after { background: #fff; }
.weekToggle { display: flex; width: 100%; justify-content: space-between; margin-top: 1.6rem; padding: 0; border: 0; background: transparent; color: var(--log-text); font: inherit; font-size: 1.2rem; }
.weekArrow { width: 1rem; height: 1rem; align-self: center; filter: var(--log-icon-filter); transition: transform 0.18s ease; }
.weekArrowOpen { transform: rotate(180deg); }
.behaviorCard { margin-top: 1.6rem; padding: 1.6rem 2rem; border-radius: 1rem; background: var(--log-surface); }
.behaviorHead { display: flex; width: 100%; align-items: baseline; gap: 0.8rem; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; font-size: 1.6rem; text-align: left; }
.behaviorHead small { color: var(--log-muted); font-size: 1rem; }
.behaviorArrow { margin-left: auto; width: 1rem; height: 1rem; align-self: center; filter: var(--log-icon-filter); transition: transform 0.18s ease; }
.behaviorItems { display: flex; justify-content: space-around; margin-top: 1.8rem; }
.behaviorItems div { display: flex; flex-direction: column; align-items: center; gap: 0.3rem; font-size: 1rem; }
.behaviorItems strong { font-family: 'MalangBold', sans-serif; font-size: 1.6rem; font-weight: bold; }
.behaviorItems strong small { font-family: 'Malang', sans-serif; font-size: 1rem; font-weight: normal; }
.behaviorDetail { display: flex; flex-direction: column; align-items: center; padding-top: 2.8rem; color: var(--log-muted); text-align: center; }
.behaviorDonut { width: 9rem; height: 9rem; border-radius: 50%; background: conic-gradient(#ffb085 0 39%, var(--log-surface) 39% 40%, #ffe5d4 40% 75%, var(--log-surface) 75% 76%, #ffd6bd 76% 90%, var(--log-surface) 90% 91%, #ffb085 91% 99%, var(--log-surface) 99%); -webkit-mask: radial-gradient(circle, transparent 34%, #000 35%); mask: radial-gradient(circle, transparent 34%, #000 35%); }
.behaviorLegend { display: flex; gap: 1.1rem; margin-top: 1rem; font-size: 0.6rem; color: var(--log-text); }
.behaviorLegend span::before { content: ''; display: inline-block; width: 0.4rem; height: 0.4rem; margin-right: 0.2rem; border-radius: 0.1rem; background: #ffb085; }
.behaviorLegend span:nth-child(2)::before { background: #ffe5d4; }
.behaviorLegend span:nth-child(4)::before { background: #ffd6bd; }
.behaviorDetail p { margin: 1.8rem 0 0; font-size: 1rem; line-height: 1.4; }
.questionnaire { align-self: flex-end; margin: 1.6rem 0 2rem; padding: 0; border: 0; background: transparent; color: var(--log-accent); font: inherit; font-size: 1.6rem; }
.dateArrowNext {
  right: 0;
  transform: translateY(-50%) rotate(-90deg);
}

.toggle {
  position: relative;
  display: flex;
  flex-shrink: 0;
  height: 3.2rem;
  margin-top: 0.8rem;
  padding: 0.2rem;
  box-sizing: border-box;
  border-radius: 9999px;
  background-color: var(--log-surface-soft);
}
.toggleThumb {
  position: absolute;
  top: 0.2rem;
  bottom: 0.2rem;
  left: 0.2rem;
  width: calc(50% - 0.2rem);
  border-radius: 9999px;
  background-color: var(--log-surface);
  transition: transform 0.24s ease; /* 홈 온도 토글 썸과 같은 속도·이징 */
}
.toggleItem {
  position: relative;
  z-index: 1;
  flex: 1;
  border: 0;
  padding: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--log-text);
  font-family: 'MalangBold', sans-serif;
  font-size: 1.2rem;
  line-height: 1;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: color 0.18s ease;
}
.toggleItemActive {
  color: var(--log-text);
}

/* 시안 간격: 토글→오늘 57px(1.8rem), 오늘→범례·범례→주간 51px(1.6rem) */
.today {
  margin-top: 1.8rem;
}
.week {
  margin-top: 0.8rem;
}

/* 시안 좌표(px ÷ 31.72): 1행 top 50.7(1.6rem), 구분선 top 180.8(5.7rem), 2행 top 231.5(7.3rem),
   아이콘 76.1(2.4rem), 글자 left 102.45(3.23rem), 글자 38.03px(1.2rem) */
.legendCard {
  position: relative;
  margin-top: 1.6rem;
  flex-shrink: 0;
  height: 11.3rem;
  border-radius: 1rem;
  background-color: var(--log-bg);
}
.legendItem {
  position: absolute;
  left: 2rem;
  right: 2rem;
  height: 2.4rem;
  display: flex;
  align-items: center;
}
.legendItem:first-child {
  top: 1.6rem;
}
.legendItem:last-child {
  top: 7.3rem;
}
.legendIcon {
  width: 2.4rem;
  height: 2.4rem;
  filter: var(--log-icon-filter);
}
.legendLabel {
  margin-left: 0.83rem;
  font-size: 1.2rem;
  line-height: 1;
  color: var(--log-text);
}
/* 오른쪽 값: 오늘의 활동 행 값과 같은 톤(0.8rem, 80%) */
.legendValue {
  margin-left: auto;
  display: inline-flex;
  align-items: baseline;
  gap: 0.5rem;
  font-size: 0.8rem;
  line-height: 1;
  color: var(--log-text);
  opacity: 0.8;
}
.legendAvg {
  font-size: 0.6rem;
  color: var(--log-muted);
}
.legendDivider {
  position: absolute;
  top: 5.7rem;
  left: 6.09%;
  right: 6.08%;
  height: 0.1rem;
  background-color: color-mix(in srgb, var(--log-muted) 30%, transparent); /* 다크 모드 대비 확보 */
}

@media (min-width: 48rem) and (orientation: portrait) {
  .dateCard {
    height: 5.8rem;
    margin-top: 0.5rem;
  }
  .dateText {
    font-size: 1.45rem;
  }
  .dateArrowPrev {
    left: 0.6rem;
  }
  .dateArrowNext {
    right: 0.6rem;
  }
  .toggle {
    height: 3.8rem;
  }
  .toggleItem {
    font-size: 1.45rem;
  }
  .legendLabel {
    font-size: 1.2rem;
  }
  .legendIcon {
    width: 2.8rem;
    height: 2.8rem;
  }
}
</style>
