<template>
  <section :class="$style.card">
    <div :class="$style.head">
      <span :class="$style.title">오늘의 활동</span>
      <span v-if="statusLabel" :class="$style.status">
        <i :class="[$style.statusDot, statusAlert && $style.statusDotAlert]" />
        {{ statusLabel }}
      </span>
    </div>

    <div :class="$style.scoreBox">
      <b :class="$style.score">{{ score == null ? '-' : score }}</b>
      <div :class="$style.scoreText">
        <span :class="$style.scoreLabel">활동 지수</span>
        <span :class="$style.scoreHint">100에 가까울수록 활발해요</span>
      </div>
    </div>

    <div :class="$style.graph">
      <div :class="$style.yAxis">
        <span>100</span><span>50</span><span>0</span>
      </div>
      <div :class="$style.plot">
        <div
          v-for="(value, hour) in hourly"
          :key="hour"
          :class="[$style.bar, (value == null || value === 0) && $style.barEmpty]"
          :style="value == null || value === 0 ? null : { height: `${value}%` }"
          :title="value == null ? '' : `${hour + 1}h · ${value}`"
        >
          <b v-if="hour === peakHour && value > 0" :class="[$style.peak, hour === 0 && $style.peakFirst]">{{ value }}</b>
        </div>
      </div>
      <div :class="$style.xAxis">
        <span v-for="tick in X_TICKS" :key="tick" :style="{ left: `${((tick - 0.5) / 24) * 100}%` }">{{ tick }}h</span>
      </div>
    </div>

    <slot />
  </section>
</template>

<script setup>
import { computed } from 'vue'

// 오늘의 활동 카드 — 값은 모두 AnalysisPage가 useInferenceSummary로 계산해 넘긴다.
// hourly: 시간대별 활동 지수(0~100), null은 표본 없음(아직 오지 않은 시간 포함).
const props = defineProps({
  score: { type: Number, default: null }, // 활동 지수 0~100, null이면 표본 없음
  statusLabel: { type: String, default: '' },
  statusAlert: { type: Boolean, default: false }, // 편차 감지 시 점을 강조색으로
  hourly: { type: Array, default: () => Array(24).fill(null) },
})

const X_TICKS = [1, 6, 12, 18, 24]

// 최고값 막대. 동점이면 가장 최근 시간을 택한다(첫 막대에 붙어 세로축과 겹치는 일을 줄인다).
const peakHour = computed(() => {
  let idx = -1
  props.hourly.forEach((v, i) => {
    if (v != null && (idx === -1 || v >= props.hourly[idx])) idx = i
  })
  return idx
})

</script>

<style module>
/* 시안(1142px 캔버스) px ÷ 31.72 = rem */
.card {
  position: relative;
  flex-shrink: 0;
  /* 접힘 27.6rem / 펼침 32.8rem — 내용 높이 + 하단 1.6rem으로 맞는다 */
  padding: 0 2rem 1.6rem;
  box-sizing: border-box;
  border-radius: 1rem;
  background-color: var(--log-surface);
  color: var(--log-text);
  font-family: 'Malang', sans-serif;
}

/* 시안 좌표: 제목 top 49.76px(1.57rem), 상태 top 53.93px(1.7rem), 지수 박스 top 165.21px(5.2rem) */
.head {
  position: relative;
  height: 5.2rem;
}
.title {
  position: absolute;
  top: 1.57rem;
  left: 0;
  font-size: 1.2rem;
  line-height: 1;
}
.status {
  position: absolute;
  top: 1.7rem;
  right: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  max-width: 60%; /* 편차 문구가 길어져도 제목을 덮지 않게 */
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 1rem;
  line-height: 1.4;
  color: var(--log-muted);
}
.statusDot {
  flex-shrink: 0;
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  background-color: #8e735b;
  filter: blur(0.05rem);
}
.statusDotAlert {
  background-color: var(--log-accent);
}

.scoreBox {
  display: flex;
  align-items: center;
  gap: 1.2rem;
  height: 4rem;
  padding: 0 1.2rem;
  box-sizing: border-box;
  border: 0.1rem solid var(--log-accent);
  border-radius: 1rem;
  background: linear-gradient(rgba(255, 176, 133, 0.3), rgba(255, 176, 133, 0.3)), var(--log-surface);
}
.score {
  min-width: 2.5rem;
  font-size: 2rem;
  line-height: 1;
  font-family: 'Malang', sans-serif;
  font-weight: normal;
}
.scoreText {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-size: 1rem;
  line-height: 1;
}
.scoreLabel {
  color: var(--log-text);
  opacity: 0.8;
}
.scoreHint {
  color: var(--log-muted);
}

.graph {
  position: relative;
  height: 9.6rem;
  margin-top: 0.8rem;
  font-size: 0.6rem;
  color: var(--log-text);
}
.yAxis {
  position: absolute;
  top: 0;
  left: 0;
  width: 1.2rem;
  height: 8.4rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: center;
  line-height: 1;
}
.plot {
  position: absolute;
  top: 0.4rem;
  left: 1.2rem;
  right: 0;
  height: 8rem;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
}
.bar {
  position: relative;
  width: 0.8rem;
  border-radius: 0.2rem;
  background-color: var(--log-accent);
}
/* 다크 모드에서도 보이도록 muted 색을 30% 섞어 쓴다(surface-soft는 어두운 카드와 대비가 없다) */
.barEmpty {
  height: 0.2rem;
  background-color: color-mix(in srgb, var(--log-muted) 30%, transparent);
}
.peak {
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  padding-bottom: 0.2rem;
  font-size: 0.6rem;
  line-height: 1;
  font-family: 'MalangBold', sans-serif;
}
/* 첫 시간 막대가 최고값이면 세로축 "100"과 겹치므로 막대 왼쪽 끝에 맞춰 오른쪽으로 붙인다 */
.peakFirst {
  left: 0;
  transform: none;
}
.xAxis {
  position: absolute;
  left: 1.2rem;
  right: 0;
  bottom: 0;
  height: 1rem;
  line-height: 1;
}
.xAxis span {
  position: absolute;
  top: 0.1rem;
  transform: translateX(-50%);
  white-space: nowrap;
}

@media (min-width: 48rem) and (orientation: portrait) {
  .title { font-size: 1.45rem; }
  .status, .scoreText { font-size: 1.2rem; }
  .score { font-size: 2.4rem; }
  .graph { font-size: 0.75rem; }
}
</style>
