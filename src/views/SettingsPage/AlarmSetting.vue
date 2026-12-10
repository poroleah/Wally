<template>
  <Teleport to="body">
    <div v-if="modelValue" :class="$style.pageBackdrop" aria-hidden="true" />
    <Transition name="alarm-setting-slide">
      <div v-if="modelValue" :class="$style.page">
        <header :class="$style.head">
          <button :class="$style.backButton" type="button" aria-label="닫기" @click="emit('update:modelValue', false)">
            <img :class="$style.iconArrowRight" src="/icons/Common/Close.svg" alt="" />
          </button>
          <b :class="$style.headTitle">알림 설정</b>
        </header>

        <section :class="$style.section">
          <button
            v-for="item in items"
            :key="item.key"
            type="button"
            :class="$style.row"
            role="switch"
            :aria-checked="settings[item.key]"
            @click="toggleAlarmSetting(item.key)"
          >
            <span :class="$style.copy"><span :class="$style.label">{{ item.label }}</span><span :class="$style.description">{{ item.description }}</span><span v-if="item.note" :class="$style.note">ⓘ {{ item.note }}</span></span>
            <span :class="[$style.track, settings[item.key] ? $style.on : '']" aria-hidden="true">
              <span :class="$style.thumb" />
            </span>
          </button>
        </section>

      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { useAlarmSettings } from '@/composables/useAlarmSettings'

defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue'])

const items = [
  { key: 'schedule', label: '일정', description: '일정을 설정한 시간에 알려줍니다.', note: '알림을 꺼도 등록한 일정은 유지됩니다.' },
  { key: 'abnormal', label: '행동 감지', description: '감지한 행동이 영상으로 저장되면 알려줍니다.' },
  { key: 'camError', label: '카메라 오류', description: '라이브에 오류가 생기면 알려줍니다.' },
]
const { settings, toggleAlarmSetting } = useAlarmSettings()
</script>

<style>
.alarm-setting-slide-enter-active,
.alarm-setting-slide-leave-active {
  transition: transform 0.25s ease;
}
.alarm-setting-slide-enter-from,
.alarm-setting-slide-leave-to {
  transform: translateX(100%);
}
</style>

<style module>
.pageBackdrop { position: fixed; inset: 0; z-index: 199; background: var(--settings-border); }
.page {
  position: fixed;
  inset: max(env(safe-area-inset-top, 0px), var(--wally-safe-top, 0px)) 0 0;
  border-radius: 3rem 3rem 0 0;
  background-color: var(--settings-page-bg);
  font-family: 'Malang', sans-serif;
  font-size: 1.5rem;
  color: var(--settings-text);
  z-index: 200;
  overflow-y: auto;
  padding-bottom: env(safe-area-inset-bottom);
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
.head {
  position: relative;
  width: 100%;
  height: 5.8rem;
  background-color: var(--settings-page-bg);
  flex-shrink: 0;
  text-align: center;
  color: var(--settings-text);
}
.backButton {
  position: absolute;
  top: 1.7rem;
  left: 2rem;
  width: 2.4rem;
  height: 2.4rem;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}
.iconArrowRight {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: var(--settings-icon-filter);
}
.headTitle {
  position: absolute;
  top: 1.7rem;
  left: 50%;
  transform: translateX(-50%);
  font-family: 'MalangBold', sans-serif;
  font-size: 1.6rem;
  white-space: nowrap;
}
.section {
  background-color: var(--settings-card-bg);
  margin: 0.4rem 2rem 2rem;
  padding: 0.8rem 1.2rem;
  border-radius: 1rem;
  overflow: hidden;
}
.section:last-of-type { margin-bottom: 0; }
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 7.2rem;
  padding: 1rem 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.label {
  font-size: 1.4rem;
  color: var(--settings-text);
}
.copy { display: flex; flex-direction: column; align-items: flex-start; gap: 0.4rem; min-width: 0; padding-right: 1rem; }
.description, .note { color: var(--settings-muted); font-size: 1.1rem; line-height: 1.5; }
.note { font-size: 1rem; }
.track {
  width: 4.3rem;
  height: 2.3rem;
  position: relative;
  flex-shrink: 0;
  border-radius: 2rem;
  background-color: var(--settings-toggle-bg);
  transition: transform 0.18s ease;
}
.track.on {
  background-color: var(--settings-toggle-on);
}
.thumb {
  position: absolute;
  width: 44.19%;
  height: 1.9rem;
  top: calc(50% - 0.95rem);
  left: 4.65%;
  border-radius: 50%;
  background-color: var(--settings-toggle-thumb);

  transition: left 0.24s ease, transform 0.18s ease;
}
.on .thumb {
  left: 51.16%;
}
.track:hover .thumb {
  transform: scale(1.04);
}
.track:active {
  transform: scale(0.97);
}
.track:active .thumb {
  transform: scale(0.96);
}
</style>
