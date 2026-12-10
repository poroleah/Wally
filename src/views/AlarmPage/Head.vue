<template>
  <div :class="$style.head">
    <div :class="$style.topBar">
      <button :class="$style.closeButton" type="button" aria-label="닫기" @click="emit('close')"><img :class="$style.backIcon" src="/icons/Common/Close.svg" alt="" /></button>
      <b :class="$style.title">알림</b>
      <button :class="$style.trashButton" type="button" aria-label="알림 삭제" @click="!clearing && emit('clear')">
        <img :class="$style.trashIcon" src="/icons/Common/Trash.svg" alt="" />
      </button>
    </div>
    <div :class="$style.tabs">
      <span :class="$style.tabIndicator" :style="{ transform: `translateX(${tabs.indexOf(activeTab) * 100}%)` }" aria-hidden="true" />
      <button
        v-for="tab in tabs"
        :key="tab"
        type="button"
        :aria-pressed="activeTab === tab"
        :class="[$style.tab, activeTab === tab && $style.tabActive]"
        @click="selectTab(tab)"
      >{{ tab }}</button>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

defineProps({ clearing: Boolean })
const emit = defineEmits(['close', 'update:tab', 'clear'])

const tabs = ['전체', '일정', '이벤트']

const activeTab = ref('전체')

const selectTab = (tab) => {
  activeTab.value = tab
  emit('update:tab', tab)
}
</script>

<style module>


.head {
  width: 100%;
  padding: 1rem 2rem 0;
  box-sizing: border-box;
  background-color: var(--log-bg);
}

.topBar {
  display: flex;
  align-items: center;
  height: 4.4rem;
  position: relative;
}

.backIcon {
  width: 2.4rem;
  height: 2.4rem;
  cursor: pointer;
  filter: var(--log-icon-filter);
}
.closeButton { display: grid; place-items: center; width: 2.4rem; height: 2.4rem; padding: 0; border: 0; background: transparent; }

.title {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  font-size: 1.6rem;
  line-height: 100%;
  color: var(--log-text);
  font-family: 'MalangBold', sans-serif;
  width: 6.2rem;
  height: 2.4rem;
  text-align: center;
}

.trashButton {
  position: absolute;
  right: 0;
  width: 2.4rem;
  height: 2.4rem;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  opacity: 1;
  transition: opacity 0.18s ease, transform 0.18s ease;
  -webkit-tap-highlight-color: transparent;
}

.trashIcon {
  width: 2.4rem;
  height: 2.4rem;
  object-fit: contain;
  filter: var(--log-icon-filter);
}

.tabs {
  position: relative;
  display: flex;
  height: 4rem;
  padding: 0.2rem;
  box-sizing: border-box;
  border-radius: 999px;
  background: var(--log-surface-soft);
  overflow: hidden;
}
.tabIndicator { position: absolute; top: 0.2rem; left: 0.2rem; width: calc((100% - 0.4rem) / 3); height: 3.6rem; border-radius: 999px; background: var(--log-surface); transition: transform 0.3s ease-in-out; }

.tab {
  position: relative;
  flex: 1;
  height: 3.6rem;
  border: 0;
  border-radius: 3.3rem;
  background-color: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
  padding: 0;
  font-family: 'MalangBold', sans-serif;
  font-weight: normal;
  font-size: 1.05rem;
  line-height: 1.925rem;
  color: var(--log-text);
  cursor: pointer;
  outline: none;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  opacity: 0.5;
}

.tab:focus,
.tab:focus-visible {
  outline: none;
}

.tabActive {
  background-color: transparent;
  color: var(--log-text);
  opacity: 1;
}
@media (prefers-reduced-motion: reduce) { .tabIndicator { transition: none; } }
</style>
