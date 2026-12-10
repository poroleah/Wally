<template>
  <div :class="$style.page">
    <header :class="$style.header">
      <img :class="$style.logo" src="/icons/Brand/Logo.svg" alt="Wally" />
      <button type="button" :class="$style.addButton" aria-label="일정 추가" @click="scheduleList?.openNew()">
        <span aria-hidden="true"></span>
      </button>
    </header>
    <Calendar :selectedDate="selectedDate" warm-day-markers compact double-tap-today @selectDate="onSelectDate" />
    <section :class="$style.scheduleSection">
      <SelectedDate :selectedDate="selectedDate" />
      <ScheduleList ref="scheduleList" :selectedDate="selectedDate" />
    </section>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Calendar from '@/components/Calendar.vue'
import SelectedDate from './SelectedDate.vue'
import ScheduleList from './ScheduleList.vue'

const route = useRoute()
const scheduleList = ref(null)
const now = new Date()

function parseDateQuery(value) {
  const [year, month, day] = String(value || '').split('-').map(Number)
  const date = new Date(year, month - 1, day)
  if (!year || !month || !day || Number.isNaN(date.getTime())) return null
  if (date.getFullYear() !== year || date.getMonth() + 1 !== month || date.getDate() !== day) return null
  return { year, month, day }
}

const selectedDate = ref(
  parseDateQuery(route.query.date)
  || { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() },
)
const onSelectDate = (date) => { selectedDate.value = date }

watch(() => route.query.date, (value) => {
  const date = parseDateQuery(value)
  if (date) selectedDate.value = date
})
</script>

<style module>
.page {
  min-height: 100%;
  display: flex;
  flex-direction: column;
  padding-top: env(safe-area-inset-top, 0px);
  background-color: var(--calendar-bg);
  color: var(--calendar-text);
}
.header { height: 6rem; flex: 0 0 6rem; display: flex; align-items: center; justify-content: space-between; padding: 0 2rem; box-sizing: border-box; }
.logo { width: 6.8rem; height: 3.6rem; object-fit: contain; }
.addButton { display: grid; place-items: center; width: 2.5rem; height: 2.5rem; padding: 0; border: 0; background: transparent; cursor: pointer; }
.addButton span { display: block; width: 100%; height: 100%; background: var(--calendar-text); mask: url('/icons/Common/Plus.svg') center / contain no-repeat; -webkit-mask: url('/icons/Common/Plus.svg') center / contain no-repeat; }
.scheduleSection { width: 100%; flex: 1; background-color: transparent; padding-top: 3.7rem; box-sizing: border-box; }
</style>
