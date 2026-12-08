<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="modelValue" class="planAdd-backdrop" @click.self="$emit('update:modelValue', false)" />
    </Transition>
    <Transition name="slideup">
      <div v-if="modelValue" :class="$style.sheet">
          <header :class="$style.header">
            <button type="button" :class="$style.close" aria-label="닫기" @click="close"><img src="/icons/Common/Close.svg" alt="" /></button>
            <strong>{{ props.initialValue ? '일정 수정' : '일정 등록' }}</strong>
            <button type="button" :class="$style.save" @click="save">저장</button>
          </header>

          <div :class="$style.body">
            <div :class="$style.dateLabel">{{ dateLabel }}</div>
            <div :class="$style.planOne">
              <input v-model="selectedCategory" :class="$style.content5" type="text" placeholder="일정제목" aria-label="일정 제목" />
            </div>

            <ScheduleTime ref="timeSheetRef" :selectedDate="selectedDate" :initialValue="initialPlan" />

            <div :class="$style.alarmCard">
              <div :class="$style.planOneIcon" @click="toggleAlarm">
                <img :class="$style.iconBellOff" src="/icons/Calendar/Bell.svg" alt="" />
                <div :class="$style.content">알림</div>
                <div :class="$style.content2">{{ selectedAlarm }} <img :class="[$style.chevron, isAlarmOpen && $style.chevronUp]" src="/icons/Common/Arrow_Thin.svg" alt="" /></div>
              </div>
              <Transition :enter-active-class="$style.wheelMotion" :leave-active-class="$style.wheelMotion" :enter-from-class="$style.wheelClosed" :leave-to-class="$style.wheelClosed">
                <div v-if="isAlarmOpen" :class="$style.wheelSlide"><div :class="$style.wheelInner">
                  <OptionWheelPicker v-model="selectedAlarm" label="알림 시간" :options="alarmOptions" />
                </div></div>
              </Transition>
            </div>

            <div :class="$style.alarmCard">
              <div :class="$style.planOneIcon2" @click="toggleRepeat">
                <img :class="$style.iconBellOff" src="/icons/Calendar/Repeat.svg" alt="" />
                <div :class="$style.content">반복</div>
                <div :class="$style.content4">{{ selectedRepeat }} <img :class="[$style.chevron, isRepeatOpen && $style.chevronUp]" src="/icons/Common/Arrow_Thin.svg" alt="" /></div>
              </div>
              <Transition :enter-active-class="$style.wheelMotion" :leave-active-class="$style.wheelMotion" :enter-from-class="$style.wheelClosed" :leave-to-class="$style.wheelClosed">
                <div v-if="isRepeatOpen" :class="$style.wheelSlide"><div :class="$style.wheelInner">
                  <OptionWheelPicker v-model="selectedRepeat" label="반복 주기" :options="REPEAT_OPTIONS" />
                </div></div>
              </Transition>
            </div>

            <div v-if="props.initialValue" :class="$style.deleteBtn" @click="onDelete">
              <img :class="$style.iconTrash" src="/icons/Calendar/Trash.svg" alt="" />
              <div :class="$style.deleteText">삭제</div>
            </div>
          </div>
        </div>
    </Transition>
  </Teleport>

</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { cancelAlarm, schedulePlanAlarm } from '@/utils/alarm.js'
import ScheduleTime from './ScheduleTime.vue'
import OptionWheelPicker from '@/views/common/OptionWheelPicker.vue'
import { DAY_NAMES, REPEAT_OPTIONS } from '@/constants'

const props = defineProps({ modelValue: Boolean, initialValue: [String, Object], selectedDate: Object })
const emit = defineEmits(['update:modelValue', 'add', 'delete'])
const dateLabel = computed(() => {
  const d = props.selectedDate
  if (!d) return ''
  return `${d.year}년 ${d.month}월 ${d.day}일 ${DAY_NAMES[new Date(d.year, d.month - 1, d.day).getDay()]}요일`
})


const timeSheetRef = ref(null)
const isRepeatOpen = ref(false)
const selectedRepeat = ref('안 함')
const isAlarmOpen = ref(false)
const selectedAlarm = ref('없음')
const alarmOptions = ['없음', '정각', '5분 전', '10분 전', '15분 전', '30분 전']
function toggleRepeat() { isRepeatOpen.value = !isRepeatOpen.value }
function toggleAlarm() { isAlarmOpen.value = !isAlarmOpen.value }

const selectedCategory = ref('')

function close() {
  emit('update:modelValue', false)
}

function handleAndroidBack(event) {
  if (!props.modelValue) return

  event.preventDefault()
  if (isRepeatOpen.value) {
    isRepeatOpen.value = false
    return
  }
  if (isAlarmOpen.value) {
    isAlarmOpen.value = false
    return
  }

  close()
}

function normalizeInitialPlan(value) {
  if (typeof value === 'string') {
    return value ? { title: value, category: value } : null
  }
  return value && typeof value === 'object' ? value : null
}

const initialPlan = ref(null)

watch(() => props.modelValue, (val) => {
  if (val) {
    initialPlan.value = normalizeInitialPlan(props.initialValue)
    selectedCategory.value = initialPlan.value?.title || initialPlan.value?.category || ''
    selectedAlarm.value = initialPlan.value?.alarm || '없음'
    selectedRepeat.value = initialPlan.value?.repeat || '안 함'
    isRepeatOpen.value = false
    isAlarmOpen.value = false
  }
})
const onDelete = () => {
  if (initialPlan.value?.id) cancelAlarm(initialPlan.value.id)
  emit('delete')
  close()
}
const save = async () => {
  const title = selectedCategory.value.trim()
  if (!title) {
    close()
    return
  }

  const timeValue = timeSheetRef.value?.getValue?.() || {}
  const plan = {
    id: initialPlan.value?.id || Date.now().toString(),
    title,
    category: title,
    allDay: Boolean(timeValue.allDay),
    startDate: timeValue.startDate || props.selectedDate,
    startTime: timeValue.startTime || '09:00',
    endDate: timeValue.endDate || timeValue.startDate || props.selectedDate,
    endTime: timeValue.endTime || '12:00',
    alarm: selectedAlarm.value,
    repeat: selectedRepeat.value,
    completed: Boolean(initialPlan.value?.completed),
  }

  emit('add', plan)

  if (initialPlan.value?.id) {
    await cancelAlarm(plan.id)
  }

  if (plan.alarm !== '없음' && plan.startDate) {
    await schedulePlanAlarm(plan)
  }

  close()
}

onMounted(() => {
  window.addEventListener('wally:android-back', handleAndroidBack)
})

onBeforeUnmount(() => {
  window.removeEventListener('wally:android-back', handleAndroidBack)
})
</script>

<style module>
.sheet {
  --sheet-action-color: var(--calendar-accent);
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 201;
  width: 100%;
  height: 100%;
  background-color: var(--calendar-bg);
  border-radius: 0;
  overflow: hidden;
  font-size: var(--fluid-text-sm);
  color: var(--calendar-text);
  font-family: 'Malang', sans-serif;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
.body {
  position: absolute;
  top: calc(var(--fluid-sheet-header-h) + env(safe-area-inset-top));
  left: 0;
  right: 0;
  bottom: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 2.4rem;
  padding: 1.2rem 2rem 2rem;
}
.header { height: calc(var(--fluid-sheet-header-h) + env(safe-area-inset-top)); padding: env(safe-area-inset-top) 2rem 0; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; box-sizing: border-box; }
.header strong { font-size: 1.6rem; color: var(--calendar-text); }
.close { justify-self: start; border: 0; padding: 0; background: transparent; width: 2.4rem; height: 2.4rem; }
.close img { display: block; width: 100%; height: 100%; filter: var(--calendar-icon-filter); }
.save { justify-self: end; border: 0; border-radius: 1rem; padding: .35rem .7rem; background: var(--calendar-accent); color: #fffbf5; font: 1.6rem 'Malang', sans-serif; }
.dateLabel { color: var(--calendar-muted); font-size: 1.6rem; line-height: 2.2rem; margin-bottom: .8rem; }
.planOne {
  position: relative;
  border-radius: 1rem;
  cursor: pointer;
  background-color: var(--calendar-border);
  box-shadow: none;
  width: 100%;
  height: var(--fluid-row-h);
  overflow: hidden;
  flex-shrink: 0;
}
.content5 {
  position: absolute;
  color: #2d2926;
  top: 50%;
  transform: translateY(-50%);
  left: var(--fluid-offset-sm);
  line-height: 1.6;
  display: flex;
  align-items: center;
  right: var(--fluid-offset-sm);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  width: calc(100% - 2 * var(--fluid-offset-sm));
  box-sizing: border-box;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
  font: inherit;
}
.content5::placeholder { color: #84776e; opacity: 1; }
.planOneIcon {
  position: relative;
  border-radius: 1rem;
  background-color: var(--calendar-surface);
  box-shadow: inset 0 0 0 0.06rem var(--calendar-border), var(--calendar-shadow);
  width: 100%;
  height: var(--fluid-row-h);
  overflow: hidden;
  cursor: pointer;
  flex-shrink: 0;
}
.planOneIcon2 {
  position: relative;
  border-radius: 1rem;
  background-color: var(--calendar-surface);
  box-shadow: inset 0 0 0 0.06rem var(--calendar-border), var(--calendar-shadow);
  width: 100%;
  height: var(--fluid-row-h);
  overflow: hidden;
  cursor: pointer;
  flex-shrink: 0;
}
.iconBellOff {
  filter: var(--calendar-icon-filter);
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  left: var(--fluid-offset-md);
  width: var(--fluid-icon-md);
  height: var(--fluid-icon-md);
}
.content {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  left: var(--fluid-label-offset);
  line-height: 1.6;
  display: flex;
  align-items: center;
}
.deleteBtn {
  position: relative;
  border-radius: 1rem;
  background-color: var(--calendar-surface);
  box-shadow: inset 0 0 0 0.06rem var(--calendar-border), var(--calendar-shadow);
  width: 100%;
  height: var(--fluid-row-h);
  overflow: hidden;
  cursor: pointer;
  flex-shrink: 0;
  -webkit-tap-highlight-color: transparent;
}
.iconTrash {
  filter: var(--calendar-icon-filter);
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  left: var(--fluid-offset-md);
  width: var(--fluid-icon-md);
  height: var(--fluid-icon-md);
}
.deleteText {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  left: var(--fluid-label-offset);
  font-size: var(--fluid-text-sm);
  font-family: 'Malang', sans-serif;
  color: var(--calendar-text);
  line-height: 1.6;
  display: flex;
  align-items: center;
}
.content2 {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  right: var(--fluid-offset-md);
  line-height: 1.6;
  color: var(--calendar-muted);
  text-align: right;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  white-space: nowrap;
  max-width: calc(100% - var(--fluid-label-offset) - var(--fluid-offset-md));
  overflow: hidden;
  text-overflow: ellipsis;
}
.content4 {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  right: var(--fluid-offset-md);
  line-height: 1.6;
  color: var(--calendar-muted);
  text-align: right;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  white-space: nowrap;
  max-width: calc(100% - var(--fluid-label-offset) - var(--fluid-offset-md));
  overflow: hidden;
  text-overflow: ellipsis;
}
.chevron { width: 1.2rem; height: 1.2rem; margin-left: .5rem; flex: none; }
.chevronUp { transform: rotate(180deg); }
.alarmCard { border-radius: 1rem; background: var(--calendar-surface); overflow: hidden; flex-shrink: 0; }
.alarmCard .planOneIcon, .alarmCard .planOneIcon2 { box-shadow: none; }
.wheelSlide { display: grid; grid-template-rows: 1fr; opacity: 1; }
.wheelInner { min-height: 0; overflow: hidden; }
.wheelMotion { transition: grid-template-rows .28s ease, opacity .2s ease; }
.wheelClosed { grid-template-rows: 0fr; opacity: 0; }
@media (prefers-reduced-motion: reduce) { .wheelMotion { transition: none; } }
</style>

<style>
.planAdd-backdrop {
  position: fixed;
  inset: 0;
  z-index: 200;
  background-color: rgba(0, 0, 0, 0.4);
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
.slideup-enter-active,
.slideup-leave-active {
  transition: transform 0.5s cubic-bezier(0.32, 0.72, 0, 1);
}
.slideup-enter-from,
.slideup-leave-to {
  transform: translateY(100%);
}
</style>
