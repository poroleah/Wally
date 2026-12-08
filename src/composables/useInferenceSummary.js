import { authFetch } from './useFetch'
import analysis from '../../config/analysis.json'
import network from '../../config/network.json'
import { API_ENDPOINTS } from '@/endpoints'
import { STATE_LABELS, isDayHour, readPresetEpochDate } from './analysisConfig'
import { toIsoDate, parseIsoDate } from '@/utils/date'

// mewly useInferenceSummary 이식 — 분석 상태 탭의 데이터 계층. 게이트웨이 /summary
// (시간 버킷별 추론 카운트)를 읽어 그날의 자세 점유율과 개체 기준선을 계산한다.
// 해석은 주야 이원 체계다: 주간은 자세 3종(눕기/앉기/서기)의 점유율, 야간은 IR에서
// 앉음↔서기 혼동이 있어 누움/비누움 2단계로만 해석하고 "야간 뒤척임"(비누움 비율)을
// 지표로 삼는다. 주야 구분은 로컬 설정(analysisConfig.dayRange)이며, 정규화 분모는
// 라벨이 붙은 표본이다.

export const METRIC_KEYS = ['lying', 'sitting', 'standing', 'restless']

// 백엔드의 간헐 500을 흡수하기 위해 짧게 재시도한다.
const RETRIES = network.summaryRetry.attempts
const RETRY_DELAY_MS = network.summaryRetry.delayMs

async function fetchSummary(dateFrom, dateTo, bucket) {
  const params = new URLSearchParams({ date_from: dateFrom, date_to: dateTo, bucket })
  let lastError
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    try {
      const res = await authFetch(`${API_ENDPOINTS.summary}?${params}`)
      if (res.ok) return (await res.json()).buckets || []
      lastError = new Error(`summary ${res.status}`)
      if (res.status < 500) break // 4xx는 재시도 무의미
    } catch (e) {
      lastError = e
    }
    if (attempt < RETRIES) await new Promise((r) => setTimeout(r, RETRY_DELAY_MS))
  }
  throw lastError
}

function emptyHours() {
  return Array.from({ length: 24 }, () => ({
    total: 0,
    counts: Object.fromEntries(STATE_LABELS.map((l) => [l, 0])),
  }))
}

function accumulate(hours, bucket) {
  const parsed = new Date(bucket.bucket_start)
  if (Number.isNaN(parsed.getTime())) return 0
  const hour = hours[parsed.getHours()]
  hour.total += bucket.total ?? 0
  for (const label of STATE_LABELS) hour.counts[label] += bucket.counts?.[label] ?? 0
  return bucket.total ?? 0
}

// 한 추론이 여러 라벨에 매치될 수 있어 Σcounts는 근사 분모다 —
// 상태 간 상대 분포 목적에는 충분하다.
function segmentCounts(hours, wantDay) {
  const sum = Object.fromEntries(STATE_LABELS.map((l) => [l, 0]))
  for (let h = 0; h < 24; h++) {
    if (isDayHour(h) !== wantDay) continue
    for (const label of STATE_LABELS) sum[label] += hours[h].counts[label]
  }
  return sum
}

// 시간대 활동도: 라벨 표본 중 비누움(앉기+서기) 비율. 표본이 없으면 null.
export function hourActivity(h) {
  const denom = STATE_LABELS.reduce((a, l) => a + h.counts[l], 0)
  return denom ? (h.counts.sitting + h.counts.standing) / denom : null
}

// 하루 활동 지수의 원값: 라벨 표본 중 비누움(앉기+서기) 비율. 표본이 없으면 null.
export function dayActiveShare(hours) {
  let labeled = 0
  let active = 0
  for (const h of hours) {
    for (const l of STATE_LABELS) labeled += h.counts[l]
    active += h.counts.sitting + h.counts.standing
  }
  return labeled ? active / labeled : null
}

// 주간 3종 점유율 + 야간 뒤척임(비누움 비율). 분모 없는 지표는 null로 둔다.
function computeMetrics(hours) {
  const day = segmentCounts(hours, true)
  const night = segmentCounts(hours, false)
  const dayLabeled = STATE_LABELS.reduce((a, l) => a + day[l], 0)
  const nightLabeled = STATE_LABELS.reduce((a, l) => a + night[l], 0)
  return {
    lying: dayLabeled ? day.lying / dayLabeled : null,
    sitting: dayLabeled ? day.sitting / dayLabeled : null,
    standing: dayLabeled ? day.standing / dayLabeled : null,
    restless: nightLabeled ? (night.sitting + night.standing) / nightLabeled : null,
  }
}

// 지정 일자의 집계. 반환: { total, labeled, unlabeled, hours[24], metrics, activity[24] }
// ── 지난 날짜 시간별 집계의 영구 캐시 ──
// 지난 날의 /summary 결과는 바뀌지 않으므로 날짜별 hours를 localStorage에 둔다.
// 기준선(14일)은 매번 336버킷 범위 질의라 느린데, 캐시가 있으면 빠진 날짜 구간만 받는다.
// 오늘은 계속 갱신되므로 저장하지 않는다. 최근 DAY_CACHE_LIMIT일만 남긴다.
const DAY_CACHE_KEY = 'wally.summaryDayCache'
const DAY_CACHE_LIMIT = 30

function loadDayCache() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(DAY_CACHE_KEY))
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function saveDayCache(cache) {
  try {
    const keys = Object.keys(cache).sort().slice(-DAY_CACHE_LIMIT)
    window.localStorage.setItem(DAY_CACHE_KEY, JSON.stringify(Object.fromEntries(keys.map((k) => [k, cache[k]]))))
  } catch {
    // 저장 실패는 무시 — 다음에 다시 받으면 된다
  }
}

// 버킷 목록을 날짜별 hours로 재구성한다 (bucket_start는 로컬 시각).
function bucketsByDay(buckets) {
  const byDay = new Map()
  for (const b of buckets) {
    const parsed = new Date(b.bucket_start)
    if (Number.isNaN(parsed.getTime())) continue
    const day = toIsoDate(parsed)
    if (!byDay.has(day)) byDay.set(day, emptyHours())
    accumulate(byDay.get(day), b)
  }
  return byDay
}

function listDates(fromIso, toIso) {
  const out = []
  const end = parseIsoDate(toIso)
  for (let d = parseIsoDate(fromIso); d <= end; d.setDate(d.getDate() + 1)) out.push(toIsoDate(d))
  return out
}

// [fromIso, toIso] 구간의 날짜별 hours를 돌려준다. 캐시에 없는 날짜만 한 번의 범위 질의로 받는다.
// 데이터가 없는 날도 빈 hours로 캐시해 다음에 다시 묻지 않는다. 오늘(이후)은 캐시하지 않는다.
async function fetchDaysHours(fromIso, toIso) {
  const todayIso = toIsoDate()
  const cache = loadDayCache()
  const dates = listDates(fromIso, toIso)
  const missing = dates.filter((d) => d >= todayIso || !cache[d])
  if (missing.length) {
    const buckets = await fetchSummary(missing[0], missing[missing.length - 1], 'hour')
    const byDay = bucketsByDay(buckets)
    let dirty = false
    for (const d of listDates(missing[0], missing[missing.length - 1])) {
      const hours = byDay.get(d) ?? emptyHours()
      if (d < todayIso) {
        cache[d] = hours
        dirty = true
      } else if (dates.includes(d)) {
        cache[d] = hours // 오늘은 반환용으로만 — 저장은 하지 않는다
      }
    }
    if (dirty) {
      const persist = { ...cache }
      for (const d of Object.keys(persist)) if (d >= todayIso) delete persist[d]
      saveDayCache(persist)
    }
  }
  return new Map(dates.map((d) => [d, cache[d] ?? emptyHours()]))
}

export async function fetchDayStates(dateIso) {
  const hours = (await fetchDaysHours(dateIso, dateIso)).get(dateIso)
  const total = hours.reduce((a, h) => a + h.total, 0)

  const labeled = hours.reduce(
    (a, h) => a + STATE_LABELS.reduce((s, l) => s + h.counts[l], 0), 0,
  )
  return {
    total,
    labeled,
    unlabeled: total ? Math.max(0, (total - labeled) / total) : 0,
    hours,
    metrics: computeMetrics(hours),
    activity: hours.map(hourActivity),
  }
}

// 주간 차트는 기준선 기간과 관계없이 해당 주의 일별 활동 지수를 사용한다.
export async function fetchWeekActivity(fromIso, toIso) {
  const todayIso = toIsoDate()
  const endIso = toIso < todayIso ? toIso : todayIso
  if (fromIso > endIso) return []
  // 주간 차트 재조회는 늦게 추가·수정된 과거 기록도 반영하도록 캐시를 우회한다.
  const byDay = bucketsByDay(await fetchSummary(fromIso, endIso, 'hour'))
  return listDates(fromIso, endIso).map((date) => ({
    date,
    activeShare: dayActiveShare(byDay.get(date) ?? emptyHours()),
  }))
}

// ── 기준선: 직전 N일의 지표별 평균·표준편차 ──
// 야간 지표가 필요하므로 bucket=hour 범위 질의 1회로 받아 날짜별로 재구성한다
// (14일 = 336버킷). 프리셋 구성 변경일(presetEpoch) 이전의 날은 비교 가능성이
// 없어 제외한다.
// 반환: { days, n{key}, mean{key}, sd{key}, history[{ date, activity[24], metrics, activeShare }] }
export async function fetchBaseline(dateIso, days = analysis.baseline.days) {
  const base = parseIsoDate(dateIso)
  let from = toIsoDate(base, -days)
  const to = toIsoDate(base, -1)
  const epoch = readPresetEpochDate()
  if (epoch && epoch > from) from = epoch

  const empty = { days: 0, n: {}, mean: {}, sd: {}, history: [] }
  if (from > to) return empty
  let byDay
  try {
    byDay = await fetchDaysHours(from, to)
  } catch {
    return empty
  }
  // 데이터가 없는 날은 이력·통계에서 제외한다(원래 버킷이 없던 날과 같은 취급)
  for (const [day, hours] of byDay) if (!hours.some((h) => h.total > 0)) byDay.delete(day)

  // 일별 이력 (최신일 우선) — 주간 카드가 요일별 활동도로 쓴다
  const history = [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([date, hours]) => ({
      date,
      activity: hours.map(hourActivity),
      metrics: computeMetrics(hours),
      activeShare: dayActiveShare(hours), // 주간 카드의 요일별 활동 지수 원값
    }))

  const perDay = [...byDay.values()].map(computeMetrics)
  const n = {}
  const mean = {}
  const sd = {}
  for (const key of METRIC_KEYS) {
    const xs = perDay.map((m) => m[key]).filter((x) => x !== null)
    n[key] = xs.length
    const m = xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0
    mean[key] = m
    sd[key] = xs.length
      ? Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / xs.length)
      : 0
  }
  return { days: Math.max(...Object.values(n), 0), n, mean, sd, history }
}

// ── 리듬 판정 ──
// 지표별 표본이 minDays 미만이면 판정하지 않고(null), 편차 문턱은
// max(thresholdShare, sigmaMultiplier·σ)로 한다.
// 반환: null=기준선 부족 | []=이상 없음 | [{ label, direction: 'high'|'low' }]
export const BASELINE_MIN_DAYS = analysis.baseline.minDays

export function judgeRhythm(metrics, baseline) {
  if (!baseline || baseline.days < BASELINE_MIN_DAYS) return null
  const deviations = []
  for (const key of METRIC_KEYS) {
    if (metrics[key] === null || (baseline.n[key] ?? 0) < BASELINE_MIN_DAYS) continue
    const threshold = Math.max(analysis.baseline.thresholdShare, analysis.baseline.sigmaMultiplier * baseline.sd[key])
    const delta = metrics[key] - baseline.mean[key]
    if (Math.abs(delta) > threshold) {
      deviations.push({ label: key, direction: delta > 0 ? 'high' : 'low' })
    }
  }
  return deviations
}
