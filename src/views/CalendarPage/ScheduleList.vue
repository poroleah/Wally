<template>
  <div :class="$style.planList">
    <div
      v-if="plans.length === 0"
      :class="[$style.calendarPlan, $style.clickable]"
      @click="isOpen = true"
    >
      <div :class="$style.div">일정이 없습니다.</div>
    </div>

    <div
      v-for="(plan, index) in plans"
      :key="index"
      :class="[$style.calendarPlan, $style.planItem, plan.completed && $style.completed]"
    >
      <button type="button" :class="$style.check" :aria-label="`${plan.title} 완료 표시`" :aria-pressed="Boolean(plan.completed)" @click="toggleComplete(plan, index)"><img :src="plan.completed ? '/icons/Calendar/Checkbox.svg' : '/icons/Calendar/Checkbox_Off.svg'" alt="" /></button>
      <div :class="$style.planContent" @click="openEdit(index)">
        <span :class="$style.title">{{ plan.title }}</span>
        <span :class="$style.meta">{{ planMeta(plan) }}</span>
      </div>
      <span :class="$style.planTime" @click="openEdit(index)">{{ displayTime(plan) }}</span>
    </div>

  </div>

  <ScheduleForm v-model="isOpen" :initialValue="editValue" :selectedDate="selectedDate" @add="onAdd" @delete="onDelete" />
    <div v-if="showCompleteNotice" :class="$style.notice" role="status">
      <span>{{ completeNoticeText }}</span>
      <button type="button" @click="showCompleteNotice = false">닫기</button>
    </div>
</template>

<script setup>
import { ref, computed, onBeforeUnmount } from 'vue'
import ScheduleForm from './ScheduleForm.vue'
import { usePlans } from '@/composables/usePlans'
import { dateObjectToKey } from '@/utils/date'
import { formatTime } from '@/views/common/formatTime'

const props = defineProps({ selectedDate: Object })

const { addPlan, deletePlan, getPlans } = usePlans()
const isOpen = ref(false)
const editIndex = ref(null)
const editValue = ref(null)
const showCompleteNotice = ref(false)
const completeNoticeText = ref('')
let noticeTimer
onBeforeUnmount(() => clearTimeout(noticeTimer))

const dateKey = computed(() => dateObjectToKey(props.selectedDate))

const plans = computed(() => getPlans(dateKey.value))

function planMeta(plan) {
  const pieces = []
  if (plan.alarm && plan.alarm !== '없음') pieces.push(`알림 ${plan.alarm}`)
  if (plan.repeat && plan.repeat !== '안 함') pieces.push(plan.repeat)
  return pieces.join(' · ')
}
function displayTime(plan) {
  if (plan.allDay) return '하루 종일'
  return formatTime(plan.startTime)
}
function toggleComplete(plan, index) {
  const completed = !plan.completed
  addPlan(dateKey.value, { ...plan, completed }, index)
  clearTimeout(noticeTimer)
  completeNoticeText.value = completed ? '완료로 표시했습니다!' : '완료를 되돌렸습니다.'
  showCompleteNotice.value = true
  noticeTimer = setTimeout(() => { showCompleteNotice.value = false }, 4000)
}

const openNew = () => {
  editIndex.value = null
  editValue.value = null
  isOpen.value = true
}
defineExpose({ openNew })
const openEdit = (index) => {
  editIndex.value = index
  editValue.value = plans.value[index]
  isOpen.value = true
}
const onAdd = (value) => {
  const targetDateKey = dateObjectToKey(value.startDate) || dateKey.value
  if (editIndex.value !== null && targetDateKey !== dateKey.value) {
    deletePlan(dateKey.value, editIndex.value)
    addPlan(targetDateKey, value)
  } else {
    addPlan(targetDateKey, value, editIndex.value)
  }
  editIndex.value = null
  editValue.value = null
}
const onDelete = () => {
  if (editIndex.value !== null) {
    deletePlan(dateKey.value, editIndex.value)
    editIndex.value = null
    editValue.value = null
  }
}
</script>

<style module>
.planList {
  display: flex;
  flex-direction: column;
  gap: 0;
  padding-bottom: clamp(1.2rem, 3vw, 2.4rem);
}
.calendarPlan {
  width: calc(100% - 4rem);
  margin: 1rem 2rem 0;
  height: 4.8rem;
  position: relative;
  border-radius: 1rem;
  background-color: var(--calendar-surface);
  box-shadow: inset 0 0 0 0.06rem var(--calendar-border), var(--calendar-shadow);
  overflow: hidden;
  text-align: left;
  font-size: 1.2rem;
  color: var(--calendar-text);
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
.clickable {
  cursor: pointer;
  margin-top: 2.2rem;
  height: 2.2rem;
  background: transparent;
  box-shadow: none;
}
.clickable .div { left: .3rem; width: calc(100% - .3rem); font-size: 1.6rem; }
.planItem { display: flex; align-items: center; gap: 1rem; box-sizing: border-box; min-height: 7.2rem; height: auto; padding: 1.2rem 2rem; box-shadow: none; font-family: 'Malang', sans-serif; }
.check { position: relative; width: 2rem; height: 2rem; flex: 0 0 2rem; border: 0; border-radius: 50%; padding: 0; background: transparent; display: grid; place-items: center; cursor: pointer; }
.check img { width: 120%; height: 120%; max-width: none; }
.planContent { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: .3rem; cursor: pointer; }
.planContent .title { font-size: 1.6rem; }
.planContent .meta, .planTime { font-size: 1rem; color: var(--calendar-muted); }
.planTime { flex: none; cursor: pointer; }
.completed { background-color: var(--calendar-bg); }
.planContent .title { position: relative; width: fit-content; max-width: 100%; transition: color .25s ease; }
.planContent .title::after { content: ''; position: absolute; top: 50%; left: 0; width: 100%; height: 1px; background: currentColor; transform: scaleX(0); transform-origin: left; transition: transform .3s ease; pointer-events: none; }
.completed .title { color: var(--calendar-muted); }
.completed .title::after { transform: scaleX(1); }
@media (prefers-reduced-motion: reduce) { .planContent .title, .planContent .title::after { transition: none; } }
.completed .meta, .completed .planTime { opacity: .6; }
.completed .check { opacity: .6; }
.completed .check img { opacity: .7; filter: grayscale(1); }
.notice { position: fixed; z-index: 101; bottom: calc(6.6rem + env(safe-area-inset-bottom, 0px)); left: 50%; transform: translateX(-50%); box-sizing: border-box; width: calc(100% - 4rem); max-width: 60rem; min-height: 5.6rem; display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0 2rem; border-radius: 1rem; background: #84776e; color: #fffbf5; font: 1.3rem/1.8rem 'Malang', sans-serif; letter-spacing: .02rem; }
.notice button { padding: .5rem 0 .5rem 1rem; border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; }
@media (min-width: 48rem) and (orientation: portrait) { .notice { bottom: calc(8.2rem + env(safe-area-inset-bottom, 0px)); } }
.div {
  width: calc(100% - 1.8rem);
  min-height: 3rem;
  position: absolute;
  top: 50%;
  left: 0.9rem;
  transform: translateY(-50%);
  font-size: 1.2rem;
  line-height: 1.4;
  font-family: 'Malang', sans-serif;
  color: var(--calendar-muted);
  text-align: left;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.2rem;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
.title {
  color: var(--calendar-text);
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.meta {
  font-size: 0.95rem;
  color: var(--calendar-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
@media (min-width: 48rem) and (orientation: portrait) {
  .div {
    font-size: 1.42rem;
    line-height: 1.45;
  }

  .meta {
    font-size: 1.12rem;
  }
}

</style>
