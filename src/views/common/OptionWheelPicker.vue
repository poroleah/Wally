<template>
  <div :class="$style.wrap">
    <div :class="$style.highlight" aria-hidden="true"></div>
    <div ref="wheel" :class="$style.wheel" role="listbox" :aria-label="label" @scroll="onScroll">
      <div :class="$style.spacer"></div>
      <button v-for="option in options" :key="option" type="button" role="option" :aria-selected="modelValue === option" :class="[$style.option, modelValue === option && $style.selected]" @click="selectOption(option)">{{ option }}</button>
      <div :class="$style.spacer"></div>
    </div>
  </div>
</template>

<script setup>
import { nextTick, onMounted, ref } from 'vue'

const props = defineProps({ modelValue: String, label: String, options: { type: Array, required: true } })
const emit = defineEmits(['update:modelValue'])
const wheel = ref(null)

onMounted(async () => {
  await nextTick()
  const index = props.options.indexOf(props.modelValue)
  if (index >= 0 && wheel.value) wheel.value.scrollTop = index * wheel.value.clientHeight / 5
})

function onScroll(event) {
  const element = event.target
  if (!element.clientHeight) return
  const index = Math.max(0, Math.min(props.options.length - 1, Math.round(element.scrollTop / (element.clientHeight / 5))))
  emit('update:modelValue', props.options[index])
}

function selectOption(option) {
  emit('update:modelValue', option)
  if (wheel.value) wheel.value.scrollTo({ top: props.options.indexOf(option) * wheel.value.clientHeight / 5, behavior: 'smooth' })
}
</script>

<style module>
.wrap { position: relative; height: 18rem; }
.highlight { position: absolute; left: 0; right: 0; top: 40%; height: 20%; border-radius: 1rem; background: var(--calendar-border); pointer-events: none; }
.wheel { position: relative; height: 100%; overflow-y: auto; scroll-snap-type: y mandatory; scrollbar-width: none; overscroll-behavior: contain; mask-image: linear-gradient(transparent, #000 23%, #000 77%, transparent); -webkit-mask-image: linear-gradient(transparent, #000 23%, #000 77%, transparent); }
.wheel::-webkit-scrollbar { display: none; }
.spacer { height: 40%; }
.option { display: flex; justify-content: center; align-items: center; width: 100%; height: 20%; padding: 0; border: 0; background: transparent; color: var(--calendar-muted); font: 1.6rem 'Malang', sans-serif; scroll-snap-align: center; }
.selected { color: var(--calendar-text); font-size: 2.1rem; }
</style>
