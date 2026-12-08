<template>
  <div :class="$style.page">
    <div :class="$style.dateCard">
      <span :class="$style.dateText">{{ displayDate }}</span>
      <img src="/icons/Log/Arrow_Right.svg" :class="[$style.dateArrow, $style.dateArrowPrev]" @click="prevDate" />
      <img src="/icons/Log/Arrow_Right.svg" :class="[$style.dateArrow, $style.dateArrowNext]" @click="nextDate" />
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
        :activityCount="activityCount"
        :activityMinutes="activityMinutes"
        :postures="postures"
        :statusLabel="statusLabel"
        :statusAlert="statusAlert"
      />

      <div :class="$style.legendCard">
        <div :class="$style.legendItem">
          <img :class="$style.legendIcon" src="/icons/Analysis/Moon_Fill.svg" alt="" />
          <span :class="$style.legendLabel">야간 뒤척임</span>
          <!-- 야간(주간 구간 밖) 라벨 표본 중 비누움 비율. 기준선 평균은 표본이 있을 때만 -->
          <span :class="$style.legendValue">
            {{ restless.value == null ? '-' : `${restless.value}%` }}
            <small v-if="restless.average != null" :class="$style.legendAvg">평균 {{ restless.average }}%</small>
          </span>
        </div>
        <div :class="$style.legendDivider" />
        <div :class="$style.legendItem">
          <img :class="$style.legendIcon" src="/icons/Calendar/Bone.svg" alt="" />
          <span :class="$style.legendLabel">기타 활동</span>
          <!-- mewly의 "레이블 없음": 그날 추론 중 자세 라벨이 붙지 않은 비율. 기준선 비교는 없다 -->
          <span :class="$style.legendValue">{{ unlabeled == null ? '-' : `${unlabeled}%` }}</span>
        </div>
      </div>

      <AnalysisWeek :class="$style.week" :daily="week.daily" :average="week.average" />
    </template>
    <!-- 이벤트 탭: 타임라인 페이지와 같은 그날의 이벤트 목록 -->
    <AnalysisEvents v-else :date="current" />
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import AnalysisToday from './AnalysisToday.vue'
import AnalysisWeek from './AnalysisWeek.vue'
import AnalysisEvents from './AnalysisEvents.vue'
import { toIsoDate } from '@/utils/date'
import { fetchDayStates, fetchBaseline, fetchWeekActivity, judgeRhythm, BASELINE_MIN_DAYS } from '@/composables/useInferenceSummary'

const MODE_OPTIONS = [
  { key: 'state', label: '상태' },
  { key: 'event', label: '이벤트' },
]
const mode = ref('state')

const current = ref(new Date())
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

const STATE_NAMES = { lying: '눕기', sitting: '앉기', standing: '서기', restless: '야간 뒤척임' }

// 자세 비율 펼침: 오늘 값과 기준선 평균(%). 표본이 없으면 null → 카드가 '-'로 보인다.
const postures = computed(() =>
  ['lying', 'sitting', 'standing'].map((key) => {
    const share = dayStates.value?.metrics?.[key]
    const n = baseline.value?.n?.[key] ?? 0
    return {
      label: STATE_NAMES[key],
      value: share == null ? null : Math.round(share * 100),
      average: n > 0 ? Math.round(baseline.value.mean[key] * 100) : null,
    }
  }),
)

// 야간 뒤척임: 야간 라벨 표본 중 비누움 비율(%)과 기준선 평균
const restless = computed(() => {
  const share = dayStates.value?.metrics?.restless
  const n = baseline.value?.n?.restless ?? 0
  return {
    value: share == null ? null : Math.round(share * 100),
    average: n > 0 ? Math.round(baseline.value.mean.restless * 100) : null,
  }
})

// 기타 활동 = 레이블 없음 비율(%). 추론이 하나도 없으면 null.
const unlabeled = computed(() => {
  const st = dayStates.value
  if (!st?.total) return null
  return Math.round(st.unlabeled * 100)
})

// 리듬 판정: null=기준선 부족, []=이상 없음, [{label, direction}]=편차
const rhythm = computed(() => {
  const st = dayStates.value
  if (!st?.total) return null
  return judgeRhythm(st.metrics, baseline.value)
})

// 상단 배지 문구 — 자리가 좁아 편차는 첫 항목만 짧게, 나머지는 건수로 줄인다
const statusLabel = computed(() => {
  if (statesError.value) return '불러오지 못했어요'
  const st = dayStates.value
  if (!st) return ''
  if (!st.total) return '추론 데이터 없음'
  if (rhythm.value === null) return `기준선 수집 중 ${baseline.value?.days ?? 0}/${BASELINE_MIN_DAYS}일`
  if (rhythm.value.length === 0) return '이상 없음'
  const [first] = rhythm.value
  const rest = rhythm.value.length - 1
  return `${STATE_NAMES[first.label]} ${first.direction === 'high' ? '많음' : '적음'}${rest ? ` 외 ${rest}건` : ''}`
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

// 활동량(N회): 그날 눕기·앉기·서기로 관측된 횟수의 합 — 자세 비율의 분모와 같다. 집계 없으면 null('-').
const activityCount = computed(() => dayStates.value?.labeled ?? null)

// 활동시간(분): 시간대별 비누움 비율 × 60분의 합. 표본 없는 시간은 0으로 본다. 집계 없으면 null('-').
const activityMinutes = computed(() => {
  const st = dayStates.value
  if (!st) return null
  const minutes = st.activity.reduce((a, share) => a + (share == null ? 0 : share * 60), 0)
  return Math.round(minutes)
})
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
  const m = String(current.value.getMonth() + 1).padStart(2, '0')
  const d = String(current.value.getDate()).padStart(2, '0')
  return `${y}.${m}.${d}.`
})

const shiftDate = (days) => {
  const d = new Date(current.value)
  d.setDate(d.getDate() + days)
  current.value = d
}
const prevDate = () => shiftDate(-1)
const nextDate = () => shiftDate(1)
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

.dateCard {
  position: relative;
  flex-shrink: 0;
  height: 4.8rem;
  /* 캘린더 월 표시 줄 중심(0.34 + 1.35 + 2.02/2 = 2.7rem)에 날짜 줄 중심을 맞춘다 */
  margin-top: 0.3rem;
  /* 시안은 배경과 같은 색의 평면 영역 — 테두리·그림자 없음 */
  background: var(--log-surface);
  overflow: hidden;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
.dateText {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: 1.2rem;
  color: var(--log-text);
}
.dateArrow {
  position: absolute;
  top: 50%;
  width: 2.4rem;
  height: 2.4rem;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  filter: var(--log-icon-filter);
}
.dateArrowPrev {
  left: 0;
  transform: translateY(-50%);
}
.dateArrowNext {
  right: 0;
  transform: translateY(-50%) rotate(180deg);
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
  background-color: var(--log-accent);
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
  color: var(--log-on-accent);
}

/* 시안 간격: 토글→오늘 57px(1.8rem), 오늘→범례·범례→주간 51px(1.6rem) */
.today {
  margin-top: 1.8rem;
}
.week {
  margin-top: 1.6rem;
  margin-bottom: 1.6rem;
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
  .dateArrow {
    width: 3rem;
    height: 3rem;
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
