<template>
    <Teleport to="#app">
      <Transition :enter-active-class="$style.backdropTransition" :leave-active-class="$style.backdropTransition" :enter-from-class="$style.backdropHidden" :leave-to-class="$style.backdropHidden">
        <div v-if="questionnaireOpen" :class="$style.questionnaireBackdrop" aria-hidden="true" />
      </Transition>
      <Transition :enter-active-class="$style.sheetTransition" :leave-active-class="$style.sheetTransition" :enter-from-class="$style.sheetHidden" :leave-to-class="$style.sheetHidden">
      <section v-if="questionnaireOpen" :class="$style.questionnaireScreen" role="dialog" aria-modal="true" aria-labelledby="questionnaire-title">
        <header :class="$style.questionnaireHeader">
          <button type="button" :aria-label="questionnaireSection ? '뒤로가기' : '닫기'" @click="questionnaireBack"><img :src="questionnaireSection ? '/icons/Common/Arrow.svg' : '/icons/Common/Close.svg'" alt="" /></button>
          <h1 id="questionnaire-title">{{ questionnaireSection || '간이 문진표' }}</h1>
          <button v-if="['생활 환경', '피부 상태', '행동 변화'].includes(questionnaireSection) && !questionnaireFormOpen" type="button" :class="$style.questionnairePlusButton" aria-label="문진표 작성" @click="openQuestionnaireForm"><span :class="$style.questionnairePlus" /></button>
          <button v-if="questionnaireFormOpen && questionnaireReadOnly" type="button" :class="$style.questionnaireSave" @click="questionnaireReadOnly = false">수정</button>
          <button v-else-if="questionnaireFormOpen" type="button" :class="$style.questionnaireSave" :disabled="!answeredCount" @click="saveQuestionnaire">저장</button>
        </header>
        <div v-if="!questionnaireSection" :class="$style.questionnaireList">
          <div v-for="item in questionnaireItems" :key="item.title" :class="$style.questionnaireItem" role="button" tabindex="0" @click="questionnaireSection = item.title" @keydown.enter="questionnaireSection = item.title" @keydown.space.prevent="questionnaireSection = item.title">
            <div><div :class="$style.questionnaireTitle">{{ item.title }}</div><div :class="$style.questionnaireDescription">{{ item.description }}</div></div>
            <span :class="$style.questionnaireArrow" aria-hidden="true" />
          </div>
        </div>
        <div v-else-if="questionnaireFormOpen && questionnaireReadOnly" :class="$style.formContent">
          <p :class="$style.formHint">보호자가 관찰한 내용을 기록해 주세요. 작성한 항목만 저장할 수 있습니다.</p>
          <p :class="$style.formProgress">{{ answeredCount }} / {{ currentQuestions.length }} 항목 작성</p>
          <div v-for="question in currentQuestions" :key="question.id" :class="$style.detailCard"><strong>{{ question.label }}</strong><div v-if="question.type === 'multiple'" :class="$style.detailHint">복수 선택</div><p>{{ displayAnswer(formAnswers[question.id], formAnswers[`${question.id}Other`]) }}</p></div>
          <button type="button" :class="$style.deleteQuestionnaire" @click="deleteDialogOpen = true">삭제</button>
        </div>
        <div v-else-if="questionnaireFormOpen" :class="$style.formContent">
          <p :class="$style.formHint">보호자가 관찰한 내용을 기록해 주세요. 작성한 항목만 저장할 수 있습니다.</p>
          <p :class="$style.formProgress">{{ answeredCount }} / {{ currentQuestions.length }} 항목 작성</p>
          <QuestionnaireQuestion v-for="question in currentQuestions" :key="question.id" v-model="formAnswers[question.id]" v-model:other-value="formAnswers[`${question.id}Other`]" :question="question" />
          <p :class="$style.formNotice">이 문진표는 수의사의 진단 및 진료를 대신하지 않습니다.</p>
        </div>
        <div v-else :class="$style.questionnaireHistory"><h2>작성 이력</h2><template v-if="questionnaireHistory.length"><button v-for="entry in questionnaireHistory" :key="entry.id" type="button" :class="$style.historyEntry" @click="openHistory(entry)"><span><span :class="$style.historyName">{{ entry.answers.petName || '이름 미입력' }}</span><span :class="$style.historyDate">{{ formatHistoryDate(entry.savedAt) }}</span></span><span :class="$style.questionnaireArrow" aria-hidden="true" /></button></template><p v-else>저장된 문진표가 없습니다.</p></div>
        <p v-if="questionnaireError" :class="$style.saveError" role="alert">{{ questionnaireError }}</p>
        <p v-if="!questionnaireFormOpen" :class="$style.questionnaireNotice">이 문진표는 수의사의 진단 및 진료를 대신하지 않습니다.</p>
        <div v-if="deleteDialogOpen" :class="$style.deleteOverlay" @click.self="deleteDialogOpen = false" @keydown.esc="deleteDialogOpen = false">
          <div :class="$style.deleteDialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-title" aria-describedby="delete-description">
            <h2 id="delete-title">이 이력을 삭제할까요?</h2>
            <p id="delete-description">삭제한 내용은 복구할 수 없습니다.</p>
            <div :class="$style.deleteActions"><button type="button" :class="$style.deleteCancel" @click="deleteDialogOpen = false">취소</button><button type="button" :class="$style.deleteConfirm" @click="deleteQuestionnaire">삭제하기</button></div>
          </div>
        </div>
      </section>
      </Transition>
    </Teleport>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useProfile } from '@/composables/useProfile'
import { formatPetAge } from '@/utils/date'
import QuestionnaireQuestion from './QuestionnaireQuestion.vue'
import { livingEnvironmentQuestions, skinConditionQuestions, behaviorChangeQuestions } from './questionnaireQuestions'
const questionnaireOpen = defineModel({ type: Boolean, default: false })
const questionnaireSection = ref('')
const questionnaireFormOpen = ref(false)
const questionnaireReadOnly = ref(false)
const deleteDialogOpen = ref(false)
const formAnswers = ref({})
const questionnaireStorageKey = computed(() => ({ '생활 환경': 'wally.livingEnvironmentQuestionnaires', '피부 상태': 'wally.skinConditionQuestionnaires', '행동 변화': 'wally.behaviorChangeQuestionnaires' })[questionnaireSection.value] || '')
const currentQuestions = computed(() => ({ '생활 환경': livingEnvironmentQuestions, '피부 상태': skinConditionQuestions, '행동 변화': behaviorChangeQuestions })[questionnaireSection.value] || [])
const questionnaireHistory = ref([])
const questionnaireError = ref('')
const editingQuestionnaireId = ref(null)
watch(questionnaireStorageKey, (key) => {
  questionnaireHistory.value = []
  questionnaireError.value = ''
  if (!key) return
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '[]')
    if (Array.isArray(stored)) questionnaireHistory.value = stored
  } catch { questionnaireError.value = '저장된 문진표를 불러오지 못했습니다.' }
}, { immediate: true, flush: 'sync' })
const answeredCount = computed(() => currentQuestions.value.filter(({ id }) => {
  const value = formAnswers.value[id]
  return Array.isArray(value) ? value.length > 0 : value != null && String(value).trim() !== ''
}).length)
function displayAnswer(value, other) {
  const format = (item) => item === '기타' && other?.trim() ? `기타: ${other.trim()}` : item
  if (Array.isArray(value)) return value.length ? value.map(format).join(', ') : '미응답'
  return value != null && String(value).trim() ? format(value) : '미응답'
}
const { name: profileName, breed: profileBreed, birthday: profileBirthday, gender: profileGender, neutered: profileNeutered } = useProfile()
const basicQuestionIds = ['petName', 'breed', 'age', 'gender', 'neutered']
const basicInfoKey = 'wally.questionnaireBasicInfo'
function readBasicInfo() {
  try {
    const stored = JSON.parse(localStorage.getItem(basicInfoKey) || 'null')
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) return stored
    const keys = ['wally.livingEnvironmentQuestionnaires', 'wally.skinConditionQuestionnaires', 'wally.behaviorChangeQuestionnaires']
    const entries = keys.flatMap((key) => {
      try { const data = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(data) ? data : [] } catch { return [] }
    }).filter((entry) => entry?.answers).sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''))
    const result = {}
    for (const entry of entries) for (const id of basicQuestionIds) {
      if (result[id] == null && entry.answers[id] != null && String(entry.answers[id]).trim()) result[id] = entry.answers[id]
    }
    return result
  } catch { return {} }
}
function openQuestionnaireForm() {
  questionnaireReadOnly.value = false
  editingQuestionnaireId.value = null
  questionnaireError.value = ''
  const basicInfo = readBasicInfo()
  const age = formatPetAge(profileBirthday.value)
  formAnswers.value = {
    ...basicInfo,
    ...(profileName.value ? { petName: profileName.value } : {}),
    ...(profileBreed.value ? { breed: profileBreed.value } : {}),
    ...(age ? { age } : {}),
    ...(profileGender.value ? { gender: profileGender.value } : {}),
    ...(profileNeutered.value ? { neutered: profileNeutered.value } : {}),
  }
  questionnaireFormOpen.value = true
}
function openHistory(entry) {
  editingQuestionnaireId.value = entry.id
  formAnswers.value = JSON.parse(JSON.stringify(entry.answers))
  if (Array.isArray(formAnswers.value.toyMaterial)) {
    formAnswers.value.toyMaterial = formAnswers.value.toyMaterial.map((value) => ({ '섬유/전류': '섬유/천류', '충전대/내부소재': '충전재/내부 소재' })[value] || value)
  }
  questionnaireError.value = ''
  questionnaireReadOnly.value = true
  questionnaireFormOpen.value = true
}
function questionnaireBack() {
  if (questionnaireFormOpen.value && editingQuestionnaireId.value && !questionnaireReadOnly.value) {
    const entry = questionnaireHistory.value.find((item) => item.id === editingQuestionnaireId.value)
    if (entry) openHistory(entry)
  } else if (questionnaireFormOpen.value) questionnaireFormOpen.value = false
  else if (questionnaireSection.value) questionnaireSection.value = ''
  else questionnaireOpen.value = false
}
function saveQuestionnaire() {
  try {
    const entry = { id: editingQuestionnaireId.value || globalThis.crypto.randomUUID(), savedAt: new Date().toISOString(), answers: JSON.parse(JSON.stringify(formAnswers.value)) }
    const next = [entry, ...questionnaireHistory.value.filter((item) => item.id !== entry.id)]
    localStorage.setItem(questionnaireStorageKey.value, JSON.stringify(next))
    questionnaireHistory.value = next
    try {
      const basicInfo = Object.fromEntries(basicQuestionIds.map((id) => [id, entry.answers[id] ?? '']))
      localStorage.setItem(basicInfoKey, JSON.stringify(basicInfo))
    } catch { /* 문진표 저장은 완료됐으므로 이력은 유지한다. */ }
    questionnaireError.value = ''
    questionnaireFormOpen.value = false
  } catch { questionnaireError.value = '저장하지 못했습니다. 다시 시도해 주세요.' }
}
function deleteQuestionnaire() {
  try {
    const next = questionnaireHistory.value.filter((item) => item.id !== editingQuestionnaireId.value)
    localStorage.setItem(questionnaireStorageKey.value, JSON.stringify(next))
    questionnaireHistory.value = next
    questionnaireError.value = ''
    deleteDialogOpen.value = false
    questionnaireFormOpen.value = false
  } catch { deleteDialogOpen.value = false; questionnaireError.value = '삭제하지 못했습니다. 다시 시도해 주세요.' }
}
function formatHistoryDate(value) {
  return new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(value))
}
const questionnaireItems = [
  { title: '생활 환경', description: '주거 환경, 환기, 생활용품과 급여 환경' },
  { title: '피부 상태', description: '피부 증상과 부위, 발생 시점과 치료 이력' },
  { title: '행동 변화', description: '수면, 식사, 활동 등의 변화와 상황별 행동' },
]

</script>

<style module>
.questionnaireScreen { position: fixed; z-index: 200; inset: env(safe-area-inset-top, 0px) 0 0; display: flex; flex-direction: column; padding: 0 2rem env(safe-area-inset-bottom, 0px); border-radius: 3rem 3rem 0 0; background: var(--log-bg); color: var(--log-text); font-family: 'Malang', sans-serif; }
.questionnaireBackdrop { position: fixed; z-index: 199; inset: 0; background: var(--log-border); }
.sheetTransition { transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1); }
.sheetHidden { transform: translateY(100%); }
.backdropTransition { transition: opacity 0.45s ease; }
.backdropHidden { opacity: 0; }
@media (prefers-reduced-motion: reduce) { .sheetTransition, .backdropTransition { transition: none; } }
.questionnaireHeader { position: relative; display: flex; align-items: center; justify-content: center; height: 6.2rem; flex-shrink: 0; }
.questionnaireHeader h1 { font-family: 'MalangBold', sans-serif; font-size: 1.6rem; }
.questionnaireHeader button { position: absolute; left: 0; display: grid; place-items: center; width: 2.4rem; height: 2.4rem; padding: 0; border: 0; background: transparent; }
.questionnaireHeader img { width: 2rem; height: 2rem; filter: var(--log-icon-filter); }
.questionnairePlus { position: absolute; right: 0; width: 2.4rem; height: 2.4rem; background: var(--log-text); mask: url('/icons/Common/Plus.svg') center / 2rem 2rem no-repeat; -webkit-mask: url('/icons/Common/Plus.svg') center / 2rem 2rem no-repeat; }
.questionnaireHeader .questionnairePlusButton { left: auto; right: 0; }
.questionnaireHeader .questionnaireSave { left: auto; right: 0; width: auto; height: 2.7rem; padding: 0 0.6rem; border-radius: 1rem; background: #ffb085; color: #fffbf5; font: inherit; font-size: 1.6rem; }
.formContent { overflow-y: auto; padding-bottom: 2rem; }
.formHint, .formProgress { margin: 0; color: var(--log-muted); font-size: 1.2rem; line-height: 2.2rem; }
.formProgress { margin: 0.8rem 0 1.4rem; }
.formNotice { margin: 3.2rem 0 2rem; color: var(--log-muted); font-size: 1.2rem; text-align: center; line-height: 1.6; }
.detailCard { margin-bottom: 1.6rem; padding: 2rem; border-radius: 1.6rem; background: var(--log-surface); font-size: 1.4rem; line-height: 2.2rem; }
.detailCard strong { font-family: 'MalangBold', sans-serif; font-weight: normal; }
.detailCard p { margin: 1.6rem 0 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.detailHint { color: var(--log-muted); font-size: 1rem; line-height: 1.4rem; }
.deleteQuestionnaire { width: 100%; min-height: 4.8rem; margin-bottom: 1rem; border: 0; border-radius: 1rem; background: var(--log-accent); color: white; font: inherit; font-size: 1.4rem; }
.deleteOverlay { position: fixed; z-index: 210; inset: 0; display: grid; place-items: center; padding: 2rem; background: rgba(0, 0, 0, 0.4); }
.deleteDialog { width: min(100%, 32rem); min-height: 13.7rem; padding: 1.6rem 2rem; box-sizing: border-box; border-radius: 1rem; background: var(--log-surface); color: var(--log-text); }
.deleteDialog h2 { margin: 0; font-family: 'MalangBold', sans-serif; font-size: 2rem; line-height: 2.6rem; }
.deleteDialog p { margin: 1.6rem 0 0; font-size: 1.2rem; line-height: 2.2rem; }
.deleteActions { display: flex; justify-content: flex-end; gap: 1.6rem; margin-top: 0.9rem; }
.deleteActions button { width: 8.8rem; height: 3.2rem; border: 0; border-radius: 1rem; font: inherit; font-size: 1.2rem; }
.deleteCancel { background: var(--log-bg); color: var(--log-text); }
.deleteConfirm { background: var(--log-accent); color: white; }
.questionnaireHistory { padding-top: 0.8rem; }
.questionnaireHistory h2 { font-family: 'MalangBold', sans-serif; font-size: 1.6rem; }
.questionnaireHistory p { margin-top: 2rem; font-size: 1rem; opacity: 0.5; }
.questionnaireHistory { overflow-y: auto; }
.historyEntry { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: 8.8rem; margin-top: 1.6rem; padding: 1.6rem 2rem; border: 0; border-radius: 1rem; background: var(--log-surface); color: var(--log-text); font: inherit; text-align: left; }
.historyName, .historyDate { display: block; }
.historyName { font-size: 1.6rem; }
.historyDate { margin-top: 1.2rem; color: var(--log-muted); font-size: 1.2rem; }
.historyEntry .questionnaireArrow { position: static; }
.saveError { color: var(--log-accent); font-size: 1.2rem; }
.questionnaireSave:disabled { opacity: 0.5; }
.questionnaireList { display: flex; flex-direction: column; gap: 1.6rem; }
.questionnaireItem { display: flex; align-items: center; justify-content: space-between; height: 8.1rem; padding: 0 2rem; border-radius: 1rem; background: var(--log-surface); }
.questionnaireTitle { font-size: 1.6rem; }
.questionnaireDescription { margin-top: 0.8rem; font-size: 1rem; line-height: 1.4; opacity: 0.5; }
.questionnaireArrow { width: 2rem; height: 2rem; flex-shrink: 0; background: #5c5148; mask: url('/icons/Common/Arrow_Thin.svg') center / contain no-repeat; -webkit-mask: url('/icons/Common/Arrow_Thin.svg') center / contain no-repeat; transform: rotate(-90deg); }
:global(.theme-dark) .questionnaireArrow { background: var(--log-muted); }
.questionnaireNotice { margin: auto 0 2.5rem; text-align: center; font-size: 1.2rem; line-height: 2.2rem; opacity: 0.5; }
</style>
