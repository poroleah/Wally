<template>
  <Teleport to="body">
    <div v-if="modelValue" :class="$style.profileBackdrop" aria-hidden="true" />
    <Transition name="profile-slide">
      <div v-if="modelValue" :class="$style.frame">
        <header :class="$style.newHeader"><button type="button" aria-label="닫기" @click="emit('update:modelValue', false)"><img src="/icons/Common/Close.svg" alt="" /></button><strong>프로필</strong><button type="button" :class="$style.headerSave" @click="save">저장</button></header>

        <div :class="$style.contentWrap" @click="showCalendar = false">
          <div :class="$style.photoArea"><button type="button" :class="$style.photoButton" aria-label="프로필 사진 변경" @click="showPhotoOptions"><img :class="$style.photo" :src="previewUrl || '/icons/Setting/Profile_Img.svg'" alt="" /><span :class="$style.cameraBadge"><img src="/icons/Setting/Camera.svg" alt="" /></span></button><span>사진을 눌러 변경</span><input ref="fileInput" type="file" accept="image/*" hidden @change="onFileChange" /></div>
          <div :class="$style.infoCard">
            <label :class="$style.infoRow"><span>이름</span><input v-model="name" placeholder="이름 입력" /></label>
            <div :class="$style.dateRow"><button type="button" :class="$style.infoRow" @click.stop="showCalendar = !showCalendar"><span>생일</span><span :class="$style.valueGroup"><span :class="[$style.rowValue, selectedDate && $style.valueFilled, !selectedDate && $style.datePlaceholder]">{{ selectedDateLabel || '선택' }} <small v-if="selectedAge">{{ selectedAge }}</small></span><span :class="$style.chevron" /></span></button><Transition name="cal-drop"><div v-if="showCalendar" :class="$style.calendarInline" @click.stop><Calendar :initial-date="selectedDate" compact warm-day-markers @selectDate="onSelectDate" /></div></Transition></div>
            <button type="button" :class="$style.infoRow" @click="showSelect = true"><span>견종</span><span :class="[$style.rowValue, selectedBreed && $style.secondaryValue]">{{ selectedBreed || '견종 선택' }}</span></button>
            <button type="button" :class="$style.infoRow" :aria-expanded="genderOpen" @click="toggleChoice('gender')"><span>성별</span><span :class="$style.valueGroup"><span :class="[$style.rowValue, selectedGender && $style.secondaryValue]">{{ selectedGender || '선택' }}</span><span :class="$style.chevron" /></span></button>
            <div :class="[$style.choiceExpand, genderOpen && $style.choiceExpandOpen]" :inert="!genderOpen"><div :class="$style.choiceClip"><div :class="$style.choiceGroup" role="radiogroup" aria-label="성별"><label v-for="option in ['수컷', '암컷']" :key="option" :class="[$style.choice, selectedGender === option && $style.choiceSelected]"><input v-model="selectedGender" type="radio" name="profile-gender" :value="option" @click="scheduleChoiceClose('gender')" /><span :class="$style.choiceIcon" /><span>{{ option }}</span></label></div></div></div>
            <button type="button" :class="$style.infoRow" :aria-expanded="neuteredOpen" @click="toggleChoice('neutered')"><span>중성화 여부</span><span :class="$style.valueGroup"><span :class="[$style.rowValue, selectedNeutered && $style.secondaryValue]">{{ selectedNeutered || '선택' }}</span><span :class="$style.chevron" /></span></button>
            <div :class="[$style.choiceExpand, neuteredOpen && $style.choiceExpandOpen]" :inert="!neuteredOpen"><div :class="$style.choiceClip"><div :class="$style.choiceGroup" role="radiogroup" aria-label="중성화 여부"><label v-for="option in ['예', '아니오']" :key="option" :class="[$style.choice, selectedNeutered === option && $style.choiceSelected]"><input v-model="selectedNeutered" type="radio" name="profile-neutered" :value="option" @click="scheduleChoiceClose('neutered')" /><span :class="$style.choiceIcon" /><span>{{ option }}</span></label></div></div></div>
          </div>
          <div :class="$style.notesCard"><label for="profile-notes">성격, 습관, 주의할 점 등을 기록하세요.</label><textarea id="profile-notes" v-model="selectedNotes" placeholder="우리 아이를 기록해 주세요!" /></div>
        </div>


        <Select v-model="showSelect" @select="selectedBreed = $event" />

        <!-- 웹용 액션시트 (브라우저 전용) -->
        <Transition name="cal-fade">
          <div v-if="showImgOptions" class="img-backdrop" @click="showImgOptions = false" />
        </Transition>
        <Transition name="cal-slideup">
          <div v-if="showImgOptions" class="img-sheet">
            <div class="img-option" @click="fileInput.click(); showImgOptions = false">사진 선택</div>
            <div class="img-divider" />
            <div class="img-option img-option-delete" @click="deletePhoto">삭제</div>
            <div class="img-divider" />
            <div class="img-option" @click="showImgOptions = false">취소</div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import Calendar from '@/components/Calendar.vue'
import { useProfile } from '@/composables/useProfile'
import { formatPetAge } from '@/utils/date'
import Select from './Select.vue'
import { ActionSheet, ActionSheetButtonStyle } from '@capacitor/action-sheet'
import { Capacitor } from '@capacitor/core'

const props = defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue'])

const { name: profileName, profileImg, breed, birthday, gender, neutered, notes } = useProfile()

const fileInput = ref(null)
const previewUrl = ref(null)
const showCalendar = ref(false)
const showSelect = ref(false)
const selectedBreed = ref('')
const showImgOptions = ref(false)
const selectedDate = ref(null)
const name = ref('')
const selectedGender = ref('')
const selectedNeutered = ref('')
const genderOpen = ref(false)
const neuteredOpen = ref(false)
const choiceCloseTimers = { gender: null, neutered: null }
function toggleChoice(kind) {
  clearTimeout(choiceCloseTimers[kind])
  choiceCloseTimers[kind] = null
  if (kind === 'gender') genderOpen.value = !genderOpen.value
  else neuteredOpen.value = !neuteredOpen.value
}
function scheduleChoiceClose(kind) {
  clearTimeout(choiceCloseTimers[kind])
  choiceCloseTimers[kind] = setTimeout(() => {
    if (kind === 'gender') genderOpen.value = false
    else neuteredOpen.value = false
    choiceCloseTimers[kind] = null
  }, 450)
}
function clearChoiceTimers() {
  for (const kind of Object.keys(choiceCloseTimers)) {
    clearTimeout(choiceCloseTimers[kind])
    choiceCloseTimers[kind] = null
  }
}
onBeforeUnmount(clearChoiceTimers)
const selectedNotes = ref('')

watch(() => props.modelValue, (val) => {
  clearChoiceTimers()
  if (val) {
    name.value = profileName.value
    previewUrl.value = profileImg.value !== '/icons/Setting/Profile_Img.svg' ? profileImg.value : null
    selectedBreed.value = breed.value
    selectedDate.value = birthday.value
    selectedGender.value = gender.value
    selectedNeutered.value = neutered.value
    selectedNotes.value = notes.value
    showCalendar.value = false
    genderOpen.value = false
    neuteredOpen.value = false
  }
})

const selectedDateLabel = computed(() => {
  if (!selectedDate.value) return ''
  const { year, month, day } = selectedDate.value
  return `${year} - ${String(month).padStart(2, '0')}- ${String(day).padStart(2, '0')}`
})
const selectedAge = computed(() => formatPetAge(selectedDate.value))

async function showPhotoOptions() {
  if (Capacitor.isNativePlatform()) {
    const result = await ActionSheet.showActions({
      title: '프로필 사진',
      options: [
        { title: '사진 선택' },
        { title: '삭제', style: ActionSheetButtonStyle.Destructive },
        { title: '취소', style: ActionSheetButtonStyle.Cancel },
      ],
    })
    if (result.index === 0) fileInput.value.click()
    else if (result.index === 1) deletePhoto()
  } else {
    showImgOptions.value = true
  }
}

function deletePhoto() {
  previewUrl.value = null
  showImgOptions.value = false
}

function onFileChange(e) {
  const file = e.target.files[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    previewUrl.value = typeof reader.result === 'string' ? reader.result : null
  }
  reader.readAsDataURL(file)
}

function onSelectDate(date) {
  selectedDate.value = date
  showCalendar.value = false
}

function save() {
  profileName.value = name.value
  profileImg.value = previewUrl.value || '/icons/Setting/Profile_Img.svg'
  breed.value = selectedBreed.value
  birthday.value = selectedDate.value
  gender.value = selectedGender.value
  neutered.value = selectedNeutered.value
  notes.value = selectedNotes.value
  emit('update:modelValue', false)
}
</script>

<style module>
.frame {
  position: fixed;
  inset: 0;
  background-color: var(--settings-card-bg);
  display: flex;
  flex-direction: column;
  font-size: clamp(0.875rem, 3.85vw, 1.25rem);
  color: var(--settings-muted);
  font-family: 'Malang';
  z-index: 200;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
.frame * {
  -webkit-tap-highlight-color: transparent;
  outline: none;
}
.contentWrap {
  flex: 1;
  position: relative;
  overflow-y: auto;
  padding: 0 2rem;
  box-sizing: border-box;
}
.profileBackdrop { position: fixed; inset: 0; z-index: 199; background: var(--settings-border); }
.frame { inset: max(env(safe-area-inset-top, 0px), var(--wally-safe-top, 0px)) 0 0; border-radius: 3rem 3rem 0 0; overflow: hidden; background: var(--settings-page-bg); color: var(--settings-text); }
.newHeader { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; min-height: 5.4rem; padding: 0 2rem; }
.newHeader strong { font-family: 'MalangBold', sans-serif; font-size: 1.6rem; }
.newHeader button { border: 0; background: transparent; padding: 0; justify-self: start; }
.newHeader button img { width: 2.4rem; height: 2.4rem; filter: var(--settings-icon-filter); }
.newHeader .headerSave { justify-self: end; padding: 0.3rem 0.7rem; border-radius: 1rem; background: #ffb085; color: #fffbf5; font: 1.6rem 'Malang', sans-serif; }
.contentWrap { padding: 0 2rem calc(2rem + env(safe-area-inset-bottom, 0px)); }
.photoArea { display: flex; flex-direction: column; align-items: center; gap: 1rem; margin: 0.8rem 0 2.4rem; color: var(--settings-muted); font-size: 1rem; }
.photoArea > span { font-family: 'MalangBold', sans-serif; }
.photoButton { position: relative; width: 8rem; height: 8rem; padding: 0; border: 0; border-radius: 50%; background: transparent; }
.photo { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
.cameraBadge { position: absolute; right: 0; bottom: 0; display: grid; place-items: center; width: 2.4rem; height: 2.4rem; border: 0.1rem solid var(--settings-card-bg); border-radius: 50%; background: var(--settings-text); }
.cameraBadge img { width: 1.6rem; height: 1.6rem; filter: brightness(0) invert(1); }
.infoCard, .notesCard { border-radius: 1rem; background: var(--settings-card-bg); }
.infoCard { padding: 0 1.2rem; }
.infoRow { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: 5rem; padding: 0; border: 0; background: transparent; color: var(--settings-text); font: 1.2rem 'Malang', sans-serif; text-align: left; }
.infoRow input, .infoRow select { border: 0; background: transparent; color: var(--settings-muted); font: inherit; text-align: right; }
.infoRow input { width: 65%; color: var(--settings-text); }
.infoRow input::placeholder { color: var(--settings-muted); }
.infoRow select { appearance: none; -webkit-appearance: none; padding: 0; text-align-last: right; }
.valueGroup { display: inline-flex; align-items: center; gap: 1.2rem; min-width: 0; }
.chevron { width: 1.2rem; height: 1.2rem; flex-shrink: 0; background: var(--settings-muted); mask: url('/icons/Common/Arrow_Thin.svg') center / contain no-repeat; -webkit-mask: url('/icons/Common/Arrow_Thin.svg') center / contain no-repeat; }
.choiceExpand { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows 0.3s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease; }
.choiceExpandOpen { grid-template-rows: 1fr; opacity: 1; }
.choiceClip { min-height: 0; overflow: hidden; }
.choiceGroup { display: flex; justify-content: center; gap: 2.4rem; padding: 0.6rem 0 1.4rem; }
@media (prefers-reduced-motion: reduce) { .choiceExpand { transition: none; } }
.choice { position: relative; display: inline-flex; align-items: center; gap: 0.8rem; min-width: 6.5rem; height: 2.8rem; padding: 0 0.4rem; border-radius: 1rem; background: var(--settings-page-bg); color: var(--settings-muted); font-size: 1.4rem; }
.choiceSelected { background: #ffb085; color: #fffbf5; }
.choice input { position: absolute; opacity: 0; }
.choiceIcon { width: 2rem; height: 2rem; flex-shrink: 0; background: currentColor; mask: url('/icons/Common/Checkbox_Off.svg') center / contain no-repeat; -webkit-mask: url('/icons/Common/Checkbox_Off.svg') center / contain no-repeat; }
.choiceSelected .choiceIcon { mask-image: url('/icons/Common/Checkbox.svg'); -webkit-mask-image: url('/icons/Common/Checkbox.svg'); }
.choice input:focus-visible + .choiceIcon { outline: 0.2rem solid currentColor; outline-offset: 0.2rem; }
.rowValue { color: var(--settings-muted); text-align: right; }
.secondaryValue { color: var(--settings-text); opacity: 0.5; }
.dateRow .rowValue { display: flex; align-items: center; justify-content: flex-end; gap: 0.8rem; min-height: 2.2rem; font-size: 1.4rem; white-space: nowrap; }
.dateRow .datePlaceholder { font-size: 1.2rem; }
.dateRow .valueFilled { color: var(--settings-text); }
.rowValue small { color: var(--settings-text); opacity: 0.5; font-size: 1rem; }
.dateRow { position: relative; }
.calendarInline { position: relative; top: auto; z-index: 2; padding: 0.8rem 0 1.2rem; }
.calendarInline > div { width: 100%; margin: 0; }
.notesCard { display: flex; flex-direction: column; gap: 1rem; margin-top: 1.6rem; padding: 1.2rem; font-size: 1.2rem; }
.notesCard textarea { width: 100%; min-height: 6rem; padding: 1rem; border: 0; border-radius: 1rem; background: var(--settings-border); color: var(--settings-text); font: inherit; resize: none; }
</style>

<style>
.profile-slide-enter-active,
.profile-slide-leave-active {
  transition: transform 0.25s ease;
}
.profile-slide-enter-from,
.profile-slide-leave-to {
  transform: translateX(100%);
}
.img-backdrop {
  position: fixed;
  inset: 0;
  z-index: 300;
  background-color: var(--settings-backdrop);
}
.img-sheet {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 301;
  background-color: var(--settings-card-bg);
  border-radius: 2rem 2rem 0 0;
  overflow: hidden;
  padding-bottom: env(safe-area-inset-bottom);
  font-family: 'Malang';
  font-size: clamp(0.875rem, 3.85vw, 1.25rem);
  color: var(--settings-text);
}
.img-option {
  display: flex;
  align-items: center;
  justify-content: center;
  height: clamp(3rem, 12.3vw, 4rem);
  cursor: pointer;
}
.img-option-delete {
  color: var(--settings-delete);
}
.img-divider {
  height: 0.03rem;
  background-color: var(--settings-border);
}
.cal-fade-enter-active,
.cal-fade-leave-active {
  transition: opacity 0.25s ease;
}
.cal-fade-enter-from,
.cal-fade-leave-to {
  opacity: 0;
}
.cal-slideup-enter-active,
.cal-slideup-leave-active {
  transition: transform 0.3s cubic-bezier(0.32, 0.72, 0, 1);
}
.cal-slideup-enter-from,
.cal-slideup-leave-to {
  transform: translateY(100%);
}
.cal-drop-enter-active,
.cal-drop-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}
.cal-drop-enter-from,
.cal-drop-leave-to {
  opacity: 0;
  transform: translateY(-0.5rem);
}
</style>
