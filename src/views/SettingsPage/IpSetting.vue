<template>
  <Teleport to="body">
    <div v-if="modelValue" :class="$style.pageBackdrop" aria-hidden="true" />
    <Transition name="ip-slide">
      <div v-if="modelValue" :class="$style.settingIp">
        <div :class="$style.head">
          <button type="button" :class="$style.closeButton" aria-label="닫기" @click="emit('update:modelValue', false)"><img :class="$style.iconArrowRight" src="/icons/Common/Close.svg" alt="" /></button>
          <b :class="$style.title">카메라 설정</b>
          <button type="button" :class="$style.saveBtn" :disabled="saving || loading || streamingActive !== false" @click="handleSave">{{ saving ? '저장 중' : '저장' }}</button>
        </div>
        <div :class="$style.frame">
          <p :class="$style.notice">ⓘ &nbsp;연결정보를 저장하려면 먼저 카메라를 꺼주세요.</p>
          <div v-for="(group, index) in fieldGroups" :key="index" :class="$style.fieldGroup">
            <label v-for="field in group" :key="field.key" :class="$style.inputRow"><span>{{ field.label }}</span><input :class="$style.input" v-model="form[field.key]" :placeholder="field.placeholder || ''" :type="field.key === 'password' ? 'password' : 'text'" :inputmode="field.inputmode || 'text'" autocomplete="off" /></label>
          </div>
          <button type="button" :class="$style.cameraButton" :disabled="streamingActive === null || switching || loading || saving" @click="toggleCamera">{{ switching ? '처리 중' : streamingActive === false ? '카메라 켜기' : '카메라 끄기' }}</button>
          <div v-if="statusMessage" :class="$style.statusText">{{ statusMessage }}</div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useCamera } from '@/composables/useCamera'
import { useRealtimeEvents } from '@/composables/useRealtimeEvents'

const props = defineProps({ modelValue: Boolean })
const modelValue = computed(() => props.modelValue)
const emit = defineEmits(['update:modelValue'])

const { settings, config, loading, saving, error, saveStatus, loadCameras, saveCameraSettings, setCameraStreaming } = useCamera()
const { state } = useRealtimeEvents()
const streamingActive = computed(() => state.streaming_active)
const switching = ref(false)
const switchError = ref('')

const fieldGroups = [
  [{ key: 'id', label: '아이디' }, { key: 'password', label: '비밀번호', placeholder: '저장된 비밀번호 유지' }],
  [{ key: 'ip', label: '호스트' }, { key: 'port', label: 'RTSP 포트', inputmode: 'numeric' }, { key: 'onvifPort', label: 'ONVIF 포트', inputmode: 'numeric' }],
  [{ key: 'streamPath', label: '스트림 경로' }],
]

const form = reactive({ ...settings.value })
const statusMessage = computed(() => switchError.value || saveStatus.value || error.value)

function syncFormFromCamera() {
  Object.assign(form, {
    name: config.name || settings.value.name || '',
    id: config.username || settings.value.id || '',
    password: '',
    ip: config.ip || settings.value.ip || '',
    port: String(config.rtsp_port || settings.value.port || ''),
    onvifPort: config.onvif_port == null ? '' : String(config.onvif_port),
    streamPath: config.stream_path || 'stream1',
  })
}

watch(modelValue, async (open) => {
  if (!open) return
  switchError.value = ''
  await loadCameras({ force: true })
  syncFormFromCamera()
}, { immediate: true })

async function toggleCamera() {
  if (streamingActive.value === null || switching.value) return
  switching.value = true
  switchError.value = ''
  try { if (!await setCameraStreaming(!streamingActive.value)) switchError.value = '카메라 상태를 변경하지 못했습니다. 다시 시도해 주세요.' }
  finally { switching.value = false }
}

async function handleSave() {
  if (streamingActive.value !== false) return
  const ok = await saveCameraSettings({
    name: form.name,
    id: form.id,
    password: form.password,
    ip: form.ip,
    port: form.port,
    onvif_port: form.onvifPort,
    stream_path: form.streamPath,
  })
  if (ok) {
    form.password = ''
    syncFormFromCamera()
    emit('update:modelValue', false)
  }
}

</script>

<style module>
.pageBackdrop { position: fixed; inset: 0; z-index: 199; background: var(--settings-border); }

.settingIp {
  position: fixed;
  inset: max(env(safe-area-inset-top, 0px), var(--wally-safe-top, 0px)) 0 0;
  border-radius: 3rem 3rem 0 0;
  overflow: hidden;
  background-color: var(--settings-page-bg);
  font-size: 1.6rem;
  color: var(--settings-text);
  font-family: 'Malang', sans-serif;
  display: flex;
  flex-direction: column;
  z-index: 200;
}

.head {
  position: relative;
  width: 100%;
  height: 5.8rem;
  flex-shrink: 0;
  text-align: center;
}

.iconArrowRight {
  position: absolute;
  top: 1.7rem;
  left: 2rem;
  width: 2.4rem;
  height: 2.4rem;
  object-fit: contain;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  filter: var(--settings-icon-filter);
}

.title {
  position: absolute;
  top: 1.7rem;
  left: 50%;
  transform: translateX(-50%);
  font-family: 'MalangBold', sans-serif;
  font-size: 1.6rem;
}

.frame {
  flex: 1;
  background-color: var(--settings-page-bg);
  font-size: 1.2rem;
  color: var(--settings-muted);
  padding: 2.2rem 2rem calc(env(safe-area-inset-bottom) + 1.8rem);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 1.8rem;
}

.inputRow {
  width: 100%;
  border-bottom: 0.03rem solid var(--settings-muted);
  display: flex;
  align-items: center;
}

.input {
  width: 100%;
  height: 4.8rem;
  border: none;
  outline: none;
  background: transparent;
  font-size: 1.2rem;
  font-family: 'Malang', sans-serif;
  color: var(--settings-text);
  line-height: 2.2rem;
}

.input::placeholder {
  color: var(--settings-muted);
}
.saveBtn {
  width: 100%;
  min-height: 4.8rem;
  margin-top: auto;
  border: 0;
  border-radius: 1rem;
  background-color: #ffb085;
  color: var(--settings-button-text);
  font-family: 'MalangBold', sans-serif;
  font-size: 1.2rem;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.saveBtn:disabled { cursor: default; }
.statusText {
  min-height: 2.4rem;
  color: var(--settings-muted);
  font-size: 1rem;
  line-height: 1.4;
  text-align: center;
}
.closeButton { position: absolute; top: 1.7rem; left: 2rem; width: 2.4rem; height: 2.4rem; padding: 0; border: 0; background: transparent; }
.closeButton .iconArrowRight { position: static; display: block; }
.head .saveBtn { position: absolute; top: 1.2rem; right: 2rem; width: auto; min-width: 4.1rem; min-height: 0; height: 2.5rem; margin: 0; padding: 0 0.6rem; color: #fffbf5; font: 1.6rem 'Malang', sans-serif; }
.frame { overflow-y: auto; gap: 2.4rem; padding: 0.4rem 2rem calc(env(safe-area-inset-bottom, 0px) + 2rem); }
.notice { margin: 0; color: var(--settings-muted); font-size: 1.2rem; text-align: center; line-height: 2.2rem; }
.fieldGroup { border-radius: 1rem; background: var(--settings-card-bg); overflow: hidden; }
.inputRow { min-height: 5rem; padding: 0 1.2rem; border: 0; gap: 1rem; color: var(--settings-text); }
.inputRow > span { flex-shrink: 0; font-size: 1.2rem; }
.input { flex: 1; min-width: 0; text-align: right; }
.cameraButton { flex-shrink: 0; min-height: 4.6rem; border: 0; border-radius: 1rem; background: #ffb085; color: #fffbf5; font: 1.2rem 'Malang', sans-serif; }
</style>

<style>
.ip-slide-enter-active,
.ip-slide-leave-active {
  transition: transform 0.25s ease;
}
.ip-slide-enter-from,
.ip-slide-leave-to {
  transform: translateX(100%);
}
</style>
