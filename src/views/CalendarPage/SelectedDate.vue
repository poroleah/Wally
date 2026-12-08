<template>
  <div :class="$style.calendarDate">
    <div :class="$style.date">{{ today }}</div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { DAY_NAMES } from '@/constants'

const props = defineProps({ selectedDate: Object })
const days = DAY_NAMES

const today = computed(() => {
  const d = props.selectedDate
  if (!d) return ''
  const dow = new Date(d.year, d.month - 1, d.day).getDay()
  return `${d.month}월 ${d.day}일 (${days[dow]})`
})

</script>

<style module>
.calendarDate {
  width: calc(100% - 4rem);
  margin: 0 2rem;
  height: 2.4rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-radius: 1rem;
  background-color: rgba(255, 251, 245, 0);
  font-size: 1.6rem;
  color: var(--calendar-text);
  font-family: 'Malang', sans-serif;
}
.date {
  line-height: 2.2rem;
}
@media (min-width: 48rem) and (orientation: portrait) {
  .calendarDate {
    width: calc(100% - 4rem);
    margin: 0 2rem;
    height: 3.2rem;
    font-size: 1.48rem;
  }

  .date {
    line-height: 2.8rem;
  }

}

</style>
