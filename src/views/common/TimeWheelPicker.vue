<template>
  <div :class="[$style.dialog, hideBack && $style.inlinePicker]" :aria-label="`${label} 시간 선택`">
      <div :class="$style.wheels">
        <div :class="$style.selection" aria-hidden="true"></div>
        <div v-for="column in columns" :key="column.key" :ref="el => { if (el) wheelRefs[column.key] = el }" :class="$style.wheel" :aria-label="column.label" role="listbox" @scroll="onScroll(column.key, $event)">
          <div :class="$style.spacer"></div>
          <button v-for="(value, index) in column.values" :key="value" type="button" role="option" :aria-selected="selection[column.key] === index" :class="[$style.option, selection[column.key] === index && $style.selected, Math.abs(selection[column.key] - index) === 1 && $style.adjacent]" @click="scrollToIndex(column.key, index)">{{ value }}</button>
          <div :class="$style.spacer"></div>
        </div>
      </div>
    <button v-if="!hideBack" type="button" :class="$style.back" @click="confirm"><img src="/icons/Common/Arrow.svg" alt="" />뒤로가기</button>
  </div>
</template>

<script setup>
import { nextTick, onMounted, reactive } from 'vue'

const props = defineProps({ label: { type: String, required: true }, value: { type: String, default: '' }, hideBack: Boolean })
const emit = defineEmits(['confirm'])
const now = new Date()
const initial = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(props.value)
const hour24 = initial ? Number(initial[1]) : now.getHours()
const selection = reactive({ hour: (hour24 % 12 || 12) - 1, minute: initial ? Number(initial[2]) : now.getMinutes(), period: hour24 >= 12 ? 1 : 0 })
const columns = [
  { key: 'hour', label: '시', values: Array.from({ length: 12 }, (_, i) => String(i + 1)) },
  { key: 'minute', label: '분', values: Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')) },
  { key: 'period', label: '오전 오후', values: ['AM', 'PM'] },
]
const wheelRefs = {}
function scrollToIndex(key, index, behavior = 'smooth') {
  const wheel = wheelRefs[key]
  if (!wheel) return
  selection[key] = index
  wheel.scrollTo({ top: index * wheel.clientHeight / 5, behavior })
}
function onScroll(key, event) {
  const wheel = event.target
  const max = columns.find(column => column.key === key).values.length - 1
  selection[key] = Math.max(0, Math.min(max, Math.round(wheel.scrollTop / (wheel.clientHeight / 5))))
}
function getValue() {
  const hour = (selection.hour + 1) % 12 + selection.period * 12
  return `${String(hour).padStart(2, '0')}:${String(selection.minute).padStart(2, '0')}`
}
function confirm() { emit('confirm', getValue()) }
defineExpose({ getValue })
onMounted(async () => {
  await nextTick()
  for (const column of columns) scrollToIndex(column.key, selection[column.key], 'instant')
})
</script>

<style module>
.dialog { min-height: 23rem; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 1.6rem 0 .5rem; background: var(--home-panel-bg); color: var(--home-text); font-family: 'Malang', sans-serif; }
.wheels { width: min(100%, 18rem); height: 17.28rem; position: relative; display: grid; grid-template-columns: repeat(3, 1fr); overflow: hidden; mask-image: linear-gradient(transparent, #000 24%, #000 76%, transparent); -webkit-mask-image: linear-gradient(transparent, #000 24%, #000 76%, transparent); }
.selection { position: absolute; top: 40%; left: 0; right: 0; height: 20%; pointer-events: none; }
.wheel { position: relative; overflow-y: auto; overscroll-behavior: contain; scroll-snap-type: y mandatory; scrollbar-width: none; touch-action: pan-y; }
.wheel::-webkit-scrollbar { display: none; }
.spacer { height: 40%; }
.option { display: flex; align-items: center; justify-content: center; width: 100%; height: 20%; padding: 0; border: 0; background: transparent; color: var(--home-muted); font: 1.6rem 'Malang', sans-serif; scroll-snap-align: center; cursor: pointer; }
.option.selected { color: var(--home-text); font-size: 2.1rem; font-weight: 600; }
.inlinePicker { min-height: 19rem; justify-content: center; padding: .8rem 0; }
.inlinePicker .wheels { width: min(100%, 20rem); }
.inlinePicker .option.adjacent { color: var(--home-text); }
.inlinePicker .option.selected { font-size: 2.3rem; font-weight: 600; }
.dialog .back { display: inline-flex; align-items: center; gap: .6rem; padding: .8rem; border: 0; background: transparent; color: var(--home-text); font: 1.1rem 'Malang', sans-serif; cursor: pointer; }
.back img { width: 1.2rem; height: 1.2rem; filter: var(--home-icon-filter); }
</style>
