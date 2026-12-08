<template>
  <div :class="$style.planThreeIcon">
    <div :class="$style.row">
      <img :class="$style.rowIcon" src="/icons/Calendar/Time.svg" alt="" />
      <div :class="$style.rowLabel">하루 종일</div>
      <div :class="[$style.track, isAllDay ? $style.on : '']" @click="saveAndClose(); isAllDay = !isAllDay">
        <div :class="$style.thumb" />
      </div>
    </div>

    <Transition :enter-active-class="$style.timeRowsActive" :leave-active-class="$style.timeRowsActive" :enter-from-class="$style.timeRowsClosed" :leave-to-class="$style.timeRowsClosed">
    <div v-if="!isAllDay" :class="$style.timeRows">
    <div :class="$style.timeRowsInner">
    <div :class="$style.divider" />

    <div :class="$style.row" @click="saveAndClose()">
      <img :class="$style.rowIcon" src="/icons/Calendar/Start.svg" alt="" />
      <div :class="$style.rowLabel">시작</div>
      <div :class="$style.rowRight" @click.stop>
        <div
          v-if="!isAllDay"
          :class="[$style.pill, $style.timePill]"
          data-picker-trigger
          @click="toggle('start-time')"
        >{{ displayTime(startSaved.timeStr) }}</div>
      </div>
    </div>

    <Transition :enter-active-class="$style.pickerMotion" :leave-active-class="$style.pickerMotion" :enter-from-class="$style.pickerClosed" :leave-to-class="$style.pickerClosed">
      <div v-if="activeSection === 'start-time'" :class="$style.pickerSlide" data-picker-content><div :class="$style.pickerInner">
        <TimeWheelPicker ref="timePicker" label="시작" :value="startSaved.timeStr" :hide-back="true" @confirm="confirmTime" />
      </div></div>
    </Transition>

    <div :class="$style.divider" />

    <div :class="$style.row" @click="saveAndClose()">
      <img :class="$style.rowIcon" src="/icons/Calendar/End.svg" alt="" />
      <div :class="$style.rowLabel">종료</div>
      <div :class="$style.rowRight" @click.stop>
        <div
          v-if="!isAllDay"
          :class="[$style.pill, $style.timePill]"
          data-picker-trigger
          @click="toggle('end-time')"
        >{{ displayTime(endSaved.timeStr) }}</div>
      </div>
    </div>

    <Transition :enter-active-class="$style.pickerMotion" :leave-active-class="$style.pickerMotion" :enter-from-class="$style.pickerClosed" :leave-to-class="$style.pickerClosed">
      <div v-if="activeSection === 'end-time'" :class="$style.pickerSlide" data-picker-content><div :class="$style.pickerInner">
        <TimeWheelPicker ref="timePicker" label="종료" :value="endSaved.timeStr" :hide-back="true" @confirm="confirmTime" />
      </div></div>
    </Transition>
    </div>
    </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, watch, onBeforeUnmount } from 'vue'
import TimeWheelPicker from '@/views/common/TimeWheelPicker.vue'
import { formatTime as displayTime } from '@/views/common/formatTime'

const props = defineProps({ selectedDate: Object, initialValue: Object })

const isAllDay = ref(false)
const activeSection = ref(null)
const timePicker = ref(null)

function saveAndClose() {
  const prev = activeSection.value
  if (!prev) return
  activeSection.value = null
  if (prev === 'start-time') {
    startSaved.value = { ...startSaved.value, timeStr: timePicker.value?.getValue() || startSaved.value.timeStr }
  } else if (prev === 'end-time') {
    endSaved.value = { ...endSaved.value, timeStr: timePicker.value?.getValue() || endSaved.value.timeStr }
  }
}

function confirmTime(value) {
  if (activeSection.value === 'start-time') startSaved.value = { ...startSaved.value, timeStr: value }
  if (activeSection.value === 'end-time') endSaved.value = { ...endSaved.value, timeStr: value }
  activeSection.value = null
}

function onDocClick(e) {
  if (e.target.closest?.('[data-picker-content], [data-picker-trigger]')) return
  saveAndClose()
}

watch(activeSection, (val) => {
  if (val) {
    document.addEventListener('click', onDocClick, true)
  } else {
    document.removeEventListener('click', onDocClick, true)
  }
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick, true)
})

const startDate = ref(null)
const endDate = ref(null)

const startSaved = ref({ timeStr: '09:00' })
const endSaved = ref({ timeStr: '12:00' })

function getDefaultDate() {
  const d = new Date()
  return props.selectedDate || { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() }
}

function getDefaultStartTime() {
  return '09:00'
}

function toggle(section) {
  const prev = activeSection.value
  if (prev === section) {
    saveAndClose()
    return
  }
  // 다른 섹션으로 전환 시 이전 것 저장
  if (prev) saveAndClose()
  activeSection.value = section
}

function applyInitialValue(value = {}) {
  const baseDate = getDefaultDate()
  const nextStartDate = value.startDate || baseDate
  const nextEndDate = value.endDate || nextStartDate
  const defaultStartTime = getDefaultStartTime()
  isAllDay.value = Boolean(value.allDay)
  startDate.value = nextStartDate
  endDate.value = nextEndDate
  startSaved.value = {
    timeStr: value.startTime || defaultStartTime,
  }
  endSaved.value = {
    timeStr: value.endTime || '12:00',
  }
  activeSection.value = null
}

watch(
  () => [props.selectedDate, props.initialValue],
  () => applyInitialValue(props.initialValue || {}),
  { immediate: true },
)

function getValue() {
  saveAndClose()
  const baseDate = getDefaultDate()
  const valueStartDate = startDate.value || baseDate
  return {
    allDay: isAllDay.value,
    startDate: valueStartDate,
    startTime: startSaved.value.timeStr || getDefaultStartTime(),
    endDate: endDate.value || startDate.value || baseDate,
    endTime: endSaved.value.timeStr || '12:00',
  }
}

defineExpose({ isAllDay, getValue })
</script>

<style module>
.planThreeIcon {
  border-radius: 1rem;
  background-color: var(--calendar-surface);
  box-shadow: inset 0 0 0 0.06rem var(--calendar-border), var(--calendar-shadow);
  width: 100%;
  overflow: hidden;
  font-size: 1.2rem;
  color: var(--calendar-text);
  font-family: 'Malang', sans-serif;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
}
.row {
  display: flex;
  align-items: center;
  height: 4.8rem;
  padding: 0 1rem;
  flex-shrink: 0;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
.rowIcon { width: 2.4rem; height: 2.4rem; flex-shrink: 0; filter: var(--calendar-icon-filter); }
.timeRows { display: grid; grid-template-rows: 1fr; opacity: 1; }
.timeRowsInner { min-height: 0; overflow: hidden; }
.timeRowsActive { transition: grid-template-rows .28s ease, opacity .2s ease; }
.timeRowsClosed { grid-template-rows: 0fr; opacity: 0; }
.pickerSlide { display: grid; grid-template-rows: 1fr; opacity: 1; }
.pickerInner { min-height: 0; overflow: hidden; }
.pickerMotion { transition: grid-template-rows .28s ease, opacity .22s ease; }
.pickerClosed { grid-template-rows: 0fr; opacity: 0; }
@media (prefers-reduced-motion: reduce) { .timeRowsActive { transition: none; } }
@media (prefers-reduced-motion: reduce) { .pickerMotion { transition: none; } }
.rowLabel { margin-left: 0.9rem; flex: 1; line-height: 1.4; }
.rowRight { display: flex; align-items: center; gap: 0.2rem; }
.pill {
  padding: 0.3rem 0.2rem;
  border-radius: 0.6rem;
  color: var(--calendar-muted);
  cursor: pointer;
  white-space: nowrap;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 0.15s;
}
.pill:hover { background-color: var(--calendar-hover); }
.timePill { box-sizing: border-box; width: 7.6rem; min-height: 3rem; display: flex; align-items: center; justify-content: center; padding: .4rem .5rem; border-radius: 1.2rem; color: var(--calendar-text); background: var(--calendar-border); }
.divider { height: 0.03rem; background-color: var(--calendar-border); margin: 0 0.8rem; flex-shrink: 0; }
.track {
  width: 4.3rem; height: 2.3rem; border-radius: 2rem;
  background-color: var(--calendar-toggle-bg); border: 0.1rem solid var(--calendar-toggle-border); box-shadow: var(--calendar-toggle-shadow); cursor: pointer; position: relative;
  transition: background-color 0.24s ease, border-color 0.24s ease, box-shadow 0.24s ease, transform 0.18s ease;
  -webkit-tap-highlight-color: transparent; user-select: none; flex-shrink: 0;
}
.on {
  background-color: var(--calendar-toggle-on);
  border-color: var(--calendar-toggle-on);
  box-shadow: inset 0 0 0.2rem rgba(255, 255, 255, 0.18), 0 0.1rem 0.35rem rgba(255, 176, 133, 0.28);
}
.thumb {
  position: absolute; top: calc(50% - 0.95rem); left: 4.65%; width: 44.19%; height: 1.9rem;
  border-radius: 50%; background-color: var(--calendar-toggle-thumb);
  transition: left 0.24s ease, transform 0.18s ease, box-shadow 0.24s ease; box-shadow: var(--calendar-toggle-thumb-shadow);
}
.on .thumb {
  background-color: var(--calendar-toggle-thumb-on);
  left: 51.16%;
}
.track:hover .thumb { transform: scale(1.04); }
.track:active { transform: scale(0.97); }
.track:active .thumb { transform: scale(0.96); }

@media (min-width: 48rem) and (orientation: portrait) {
  .planThreeIcon {
    font-size: var(--fluid-text-sm);
  }

  .row {
    height: var(--fluid-row-h);
    padding: 0 var(--fluid-offset-sm);
  }

  .rowIcon {
    width: var(--fluid-icon-md);
    height: var(--fluid-icon-md);
  }

  .rowLabel {
    margin-left: var(--fluid-offset-sm);
  }

  .rowRight {
    gap: 0.45rem;
  }

  .pill {
    font-size: var(--fluid-text-sm);
    padding: 0.35rem 0.35rem;
  }
}

</style>

