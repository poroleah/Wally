import { ref } from 'vue'

// 사용자가 카메라를 끈 동안 자동 재시작을 막는다. 앱 세션에서만 유지한다.
export const cameraManuallyStopped = ref(false)
