<template>
  <section :class="$style.panel" aria-label="실시간 VLM 분석">
    <div :class="$style.heading"><span>{{ state.vlm_state === 'ready' ? 'VLM 구동중' : 'VLM 상태 확인 중' }}</span><button type="button" aria-label="VLM 닫기" @click="emit('close')"></button></div>
    <div v-if="!connected" :class="$style.message">실시간 분석 연결 중</div>
    <div v-else-if="!entries.length" :class="$style.message">분석 결과를 기다리고 있어요</div>
    <div v-else :class="$style.entries" aria-live="polite">
      <div v-for="entry in entries" :key="entry.id" :class="$style.entry"><time>{{ entry.time }}</time><span>{{ entry.text }}</span></div>
    </div>
  </section>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useRealtimeEvents } from '@/composables/useRealtimeEvents'

const { state, connected } = useRealtimeEvents()
const emit = defineEmits(['close'])
const entries = ref([])
let nextId = 0
watch(() => state.infer_raw, value => {
  const text = typeof value === 'string' ? value.trim() : value == null ? '' : JSON.stringify(value)
  if (!text) return
  entries.value = [{ id: ++nextId, time: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false }), text }, ...entries.value].slice(0, 20)
}, { immediate: true })
</script>

<style module>
.panel { box-sizing: border-box; flex: 0 0 30%; min-width: 0; height: 100%; padding: 1.6rem; background: var(--home-panel-bg); color: var(--home-muted); font: 1rem 'Malang', sans-serif; overflow: hidden; display: flex; flex-direction: column; gap: 1.6rem; }
.heading { flex: 0 0 auto; position: relative; display: flex; align-items: center; justify-content: center; min-height: 2.1rem; padding: 0 2.4rem; color: var(--home-text); font-size: 1.6rem; text-align: center; }
.heading button { position: absolute; top: 50%; right: .4rem; transform: translateY(-50%); width: 2.4rem; height: 2.4rem; border: 0; padding: 0; background: transparent; cursor: pointer; }
.heading button::before { content: ''; display: block; width: 100%; height: 100%; background: var(--home-text); mask: url('/icons/Common/Close.svg') center / contain no-repeat; -webkit-mask: url('/icons/Common/Close.svg') center / contain no-repeat; }
.message { color: #84776e; }
.entries { flex: 1; overflow-y: auto; display: flex; flex-direction: column; }
.entry { min-height: 4.2rem; display: grid; grid-template-columns: 3.9rem minmax(0, 1fr); align-items: start; white-space: pre-wrap; overflow-wrap: anywhere; }
.entry time { color: #84776e; }
</style>
