import { persistentRef } from './storage'

export const BEHAVIOR_TYPES = [
  { key: 'eating', label: '식이', pattern: /\b(?:eat(?:ing|s)?|ate)\b/i },
  { key: 'drinking', label: '음수', pattern: /\b(?:drink(?:ing|s)?|drank)\b/i },
  { key: 'scratching', label: '긁음', pattern: /\bscratch(?:ing|es|ed)?\b/i },
  { key: 'licking', label: '핥음', pattern: /\blick(?:ing|s|ed)?\b/i },
]
export const behaviorSettings = persistentRef('behaviorDetection', { enabled: false, selected: BEHAVIOR_TYPES.map(({ key }) => key) })

// 구조화된 behaviors 배열만 사용한다. 자유 문장의 부정·가정 표현은 집계하지 않는다.
export function matchBehaviors(event) {
  const raw = event?.raw || {}
  let values = raw.behaviors ?? raw.behaviours
  if (!Array.isArray(values)) {
    const text = raw.vlm_text ?? raw.vlmText ?? raw.description ?? raw.detail
    if (typeof text === 'string') {
      try { const parsed = JSON.parse(text); values = parsed.behaviors ?? parsed.behaviours } catch { /* 비구조화 문장은 판정하지 않는다. */ }
    }
  }
  if (!Array.isArray(values)) return null
  return BEHAVIOR_TYPES.filter(({ pattern }) => values.some((value) => typeof value === 'string' && pattern.test(value))).map(({ key }) => key)
}
