<template>
  <div :class="$style.card" :role="isChoice ? 'group' : undefined" :aria-labelledby="`${question.id}-label`">
    <label v-if="!isChoice" :id="`${question.id}-label`" :for="question.id" :class="$style.title">{{ question.label }}<span v-if="question.optional" :class="$style.optional"> (선택)</span></label>
    <div v-else><strong :id="`${question.id}-label`" :class="$style.title">{{ question.label }}</strong><div v-if="question.type === 'multiple'" :class="$style.choiceHint">복수 선택</div></div>
    <textarea v-if="question.type === 'textarea'" :id="question.id" :value="modelValue ?? ''" :placeholder="question.placeholder" @input="update($event.target.value)" />
    <input v-else-if="!isChoice" :id="question.id" :type="question.type" :value="modelValue ?? ''" :placeholder="question.placeholder" @input="update($event.target.value)" />
    <label v-for="option in question.options || []" v-else :key="option" :class="[$style.option, selected(option) && $style.selected]">
      <input :type="question.type === 'single' ? 'radio' : 'checkbox'" :name="question.id" :checked="selected(option)" @change="toggle(option)" />
      <span :class="$style.icon" aria-hidden="true" /><span>{{ option }}</span>
    </label>
    <input v-if="isChoice && (question.options || []).includes('기타') && selected('기타')" :value="otherValue" type="text" :aria-label="`${question.label} 기타 직접 입력`" placeholder="직접 입력해 주세요" @input="$emit('update:otherValue', $event.target.value)" />
  </div>
</template>

<script setup>
import { computed } from 'vue'
const props = defineProps({ question: { type: Object, required: true }, modelValue: { default: '' }, otherValue: { type: String, default: '' } })
const emit = defineEmits(['update:modelValue', 'update:otherValue'])
const isChoice = computed(() => ['single', 'multiple'].includes(props.question.type))
const selected = (option) => props.question.type === 'multiple' ? (props.modelValue || []).includes(option) : props.modelValue === option
const update = (value) => emit('update:modelValue', value)
function toggle(option) {
  if (props.question.type === 'single') return update(option)
  const values = Array.isArray(props.modelValue) ? props.modelValue : []
  update(selected(option) ? values.filter((value) => value !== option) : [...values, option])
}
</script>

<style module>
.card { display: flex; flex-direction: column; gap: 1.6rem; margin-bottom: 1.6rem; padding: 1.6rem 2rem; border-radius: 1rem; background: var(--log-surface); color: var(--log-text); font-size: 1.4rem; box-sizing: border-box; }
.title { font-family: 'MalangBold', sans-serif; font-weight: normal; line-height: 2.2rem; }
.optional { color: var(--log-muted); font-family: 'Malang', sans-serif; }
.choiceHint { margin-top: 0.2rem; color: var(--log-muted); font-size: 1rem; line-height: 1.4rem; }
.card > input, .card > textarea { width: 100%; min-height: 5rem; padding: 1rem; border: 0; border-radius: 1rem; background: var(--log-bg); color: var(--log-text); font: inherit; box-sizing: border-box; }
.card > textarea { min-height: 10rem; resize: none; }
.card > input:focus, .card > textarea:focus { outline: none; }
.card > input:-webkit-autofill, .card > input:-webkit-autofill:hover, .card > input:-webkit-autofill:focus { -webkit-box-shadow: 0 0 0 100rem var(--log-bg) inset; -webkit-text-fill-color: var(--log-text); caret-color: var(--log-text); }
.option { display: flex; align-items: center; gap: 0.9rem; min-height: 4.1rem; padding: 0 0.6rem; border-radius: 1rem; background: var(--log-bg); box-sizing: border-box; }
.selected { background: var(--log-accent); color: white; }
.option input { position: absolute; opacity: 0; }
.icon { width: 2rem; height: 2rem; flex-shrink: 0; background: currentColor; mask: url('/icons/Common/Checkbox.svg') center / contain no-repeat; -webkit-mask: url('/icons/Common/Checkbox.svg') center / contain no-repeat; }
.option input:focus-visible + .icon { outline: 0.2rem solid currentColor; outline-offset: 0.2rem; }
</style>
