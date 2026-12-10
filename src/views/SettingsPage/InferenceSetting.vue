<template>
  <Teleport to="body">
    <div v-if="modelValue" :class="$style.backdrop" aria-hidden="true" />
    <Transition :enter-active-class="$style.slide" :leave-active-class="$style.slide" :enter-from-class="$style.slideHidden" :leave-to-class="$style.slideHidden"><section v-if="modelValue" :class="$style.page" role="dialog" aria-modal="true" aria-labelledby="inference-title">
      <header :class="$style.header"><button type="button" :class="$style.close" aria-label="닫기" @click="emit('update:modelValue', false)"><img src="/icons/Common/Close.svg" alt="" /></button><h1 id="inference-title">추론 설정</h1><button type="button" :class="$style.save" :disabled="saving || !ready || !draftPrompt.trim() || !dirty" @click="savePrompt">{{ saving ? '저장 중' : '저장' }}</button></header>
      <div :class="$style.content">
        <section :class="$style.promptCard"><button type="button" :class="$style.prompt" :aria-expanded="promptOpen" @click="promptOpen = !promptOpen"><span>프롬포트</span><span :class="[$style.arrow, promptOpen && $style.arrowOpen]" aria-hidden="true" /></button><div :class="[$style.expand, promptOpen && $style.expandOpen]" :inert="!promptOpen"><div :class="$style.clip"><textarea v-model="draftPrompt" :class="$style.promptText" aria-label="프롬포트" /></div></div></section>
        <p v-if="status" :class="$style.status" role="status">{{ status }}</p>
        <p v-else-if="!ready" :class="$style.status" role="status">서버 설정을 불러오는 중입니다.</p>
        <section :class="$style.behavior"><div :class="$style.row"><span>행동 감지</span><button type="button" :class="[$style.switch, draftEnabled && $style.switchOn]" role="switch" :aria-checked="draftEnabled" aria-label="행동 감지" :disabled="!ready || saving" @click="draftEnabled = !draftEnabled"><span /></button></div><p>감지한 행동이 영상으로 저장되면 알려줍니다.</p><div :class="$style.types"><button v-for="item in BEHAVIOR_TYPES" :key="item.key" type="button" :disabled="!ready || saving" :class="draftSelected.includes(item.key) && $style.typeSelected" :aria-pressed="draftSelected.includes(item.key)" @click="toggleBehavior(item.key)">{{ item.label }}</button></div></section>
      </div>
    </section></Transition>
  </Teleport>
</template>
<script setup>
import { computed, ref, watch } from 'vue'
import { usePromptSettings } from '@/composables/usePromptSettings'
import { BEHAVIOR_TYPES, behaviorSettings } from '@/composables/behaviorDetection'
import { useRealtimeEvents } from '@/composables/useRealtimeEvents'
const props = defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue'])
const promptOpen = ref(false)
const draftPrompt = ref('')
const draftEnabled = ref(false)
const draftSelected = ref([])
const ready = ref(false)
const initial = ref('')
const { prompt, triggers, saving, status, syncRealtimeValues, savePromptSettings, clearStatus } = usePromptSettings()
const { snapshotSeq, lastPayload } = useRealtimeEvents()
const stateKey = () => JSON.stringify([draftPrompt.value, draftEnabled.value, [...draftSelected.value].sort()])
const dirty = computed(() => stateKey() !== initial.value)
function loadSettings() {
  syncRealtimeValues(true)
  draftPrompt.value = prompt.value
  const keywords = new Set(triggers.value.split(',').map((item) => item.trim().toLowerCase()).filter(Boolean))
  const active = BEHAVIOR_TYPES.filter(({ key }) => keywords.has(key)).map(({ key }) => key)
  draftEnabled.value = active.length > 0
  draftSelected.value = active.length ? active : [...behaviorSettings.value.selected]
  initial.value = stateKey()
  ready.value = true
}
watch([() => props.modelValue, snapshotSeq], ([open, seq]) => {
  if (!open) { promptOpen.value = false; ready.value = false; return }
  if (!ready.value && seq > 0 && typeof lastPayload.value?.inference_prompt === 'string' && typeof lastPayload.value?.trigger_keywords === 'string') { clearStatus(); loadSettings() }
}, { immediate: true })
async function savePrompt() {
  const managed = new Set(BEHAVIOR_TYPES.map(({ key }) => key))
  const existing = triggers.value.split(',').map((item) => item.trim()).filter(Boolean)
  const preserved = existing.filter((item) => !managed.has(item.toLowerCase()))
  const nextTriggers = [...preserved, ...(draftEnabled.value ? draftSelected.value : [])].join(', ')
  try {
    await savePromptSettings({ prompt: draftPrompt.value, triggers: nextTriggers })
    behaviorSettings.value = { enabled: draftEnabled.value, selected: [...draftSelected.value] }
    draftPrompt.value = prompt.value
    initial.value = stateKey()
  } catch { /* 오류 문구는 status에 표시된다. */ }
}
function toggleBehavior(key) { draftSelected.value = draftSelected.value.includes(key) ? draftSelected.value.filter((item) => item !== key) : [...draftSelected.value, key] }
</script>
<style module>
.backdrop { position: fixed; inset: 0; z-index: 199; background: var(--settings-border); }
.slide { transition: transform 0.25s ease; }
.slideHidden { transform: translateX(100%); }
@media (prefers-reduced-motion: reduce) { .slide { transition: none; } }
.page { position: fixed; inset: max(env(safe-area-inset-top, 0px), var(--wally-safe-top, 0px)) 0 0; z-index: 200; border-radius: 3rem 3rem 0 0; overflow: hidden; background: var(--settings-page-bg); color: var(--settings-text); font-family: 'Malang', sans-serif; }
.header { height: 5.8rem; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding: 0 2rem; }
.header h1 { margin: 0; font: 1.6rem 'MalangBold', sans-serif; }
.save { justify-self: end; min-width: 4.1rem; height: 2.5rem; padding: 0 0.6rem; border: 0; border-radius: 1rem; background: #ffb085; color: #fffbf5; font: 1.6rem 'Malang', sans-serif; line-height: 2.1rem; }
.close { justify-self: start; width: 2.4rem; height: 2.4rem; padding: 0; border: 0; background: transparent; }
.close img { width: 100%; height: 100%; filter: var(--settings-icon-filter); }
.content { padding: 1.4rem 2rem; }
.promptCard { border-radius: 1rem; background: var(--settings-card-bg); overflow: hidden; }
.prompt { width: 100%; height: 4.6rem; display: flex; align-items: center; justify-content: space-between; padding: 0 1.2rem; border: 0; border-radius: 1rem; background: var(--settings-card-bg); color: inherit; font: 1.4rem 'Malang', sans-serif; text-align: left; }
.arrow { width: 1rem; height: 1rem; background: var(--settings-text); mask: url('/icons/Common/Arrow_Thin.svg') center / contain no-repeat; -webkit-mask: url('/icons/Common/Arrow_Thin.svg') center / contain no-repeat; transition: transform 0.2s ease; }
.arrowOpen { transform: rotate(180deg); }
.expand { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 0.3s ease; }
.expandOpen { grid-template-rows: 1fr; }
.clip { min-height: 0; overflow: hidden; }
.promptText { display: block; width: calc(100% - 2.4rem); height: 17.8rem; margin: 0 1.2rem 1.2rem; padding: 1.2rem; border: 0; outline: none; border-radius: 1rem; background: var(--settings-border); color: var(--settings-text); font: 1.2rem/2.2rem 'Malang', sans-serif; resize: none; }
.status { color: var(--settings-muted); font-size: 1.2rem; }
.content { height: calc(100% - 5.8rem); overflow-y: auto; }
@media (prefers-reduced-motion: reduce) { .expand, .arrow { transition: none; } }
.behavior { margin-top: 1.8rem; min-height: 12.6rem; padding: 1.2rem; border-radius: 1rem; background: var(--settings-card-bg); font-size: 1.4rem; box-sizing: border-box; }
.row { display: flex; align-items: center; justify-content: space-between; }
.switch { position: relative; width: 4.3rem; height: 2.3rem; padding: 0; border: 0; border-radius: 2rem; background: var(--settings-toggle-bg); opacity: 0.6; }
.switch span { position: absolute; top: 0.2rem; left: 0.2rem; width: 1.9rem; height: 1.9rem; border-radius: 50%; background: var(--settings-toggle-thumb); }
.switchOn { background: #ffb085; opacity: 1; }
.switchOn span { left: 2.2rem; }
.behavior p { margin: 0.3rem 0 1.2rem; color: var(--settings-text); opacity: 0.5; font-size: 1.2rem; line-height: 2.2rem; }
.types { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.8rem; }
.types button { height: 4.2rem; border: 0; border-radius: 1rem; background: var(--settings-border); color: var(--settings-text); font: inherit; }
.types .typeSelected { background: transparent; color: var(--settings-text); }
</style>
