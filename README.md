# Wally

반려동물 카메라를 중심으로 일정, 이상 행동 분석, 알림과 설정을 관리하는 Vue 3 · Capacitor 애플리케이션입니다.

## 시작하기

```bash
npm install
npm run dev
```

프로덕션 빌드는 다음 명령으로 생성합니다.

```bash
npm run build
```

Node.js `^20.19.0` 또는 `>=22.12.0`이 필요합니다.

## 프로젝트 구조

```text
Wally/
├─ src/
│  ├─ assets/                 # 전역 스타일과 폰트
│  ├─ components/             # 여러 화면에서 재사용하는 UI
│  │  ├─ App/                 # 스플래시, 세션 만료 모달
│  │  └─ Nav/                 # 하단 내비게이션
│  ├─ composables/            # 상태, API 통신, 스트림 제어 로직
│  ├─ constants/              # 라우트·네트워크 상수
│  ├─ data/                   # 정적 데이터(견종 목록)
│  ├─ directives/             # Vue 디렉티브
│  ├─ router/                 # 라우트와 인증 가드
│  ├─ types/                  # 타입 선언
│  ├─ utils/                  # 알림, 날짜, 카메라 등 순수 유틸리티
│  ├─ views/                  # 화면 단위 컴포넌트
│  │  ├─ AlarmPage/           # 알림 목록
│  │  ├─ AnalysisPage/        # 오늘/주간 분석 및 설문
│  │  ├─ CalendarPage/        # 캘린더와 일정 관리
│  │  ├─ HomePage/            # 라이브 카메라와 기기 제어
│  │  ├─ LoginPage/           # 서버 주소, 로그인, 비밀번호 변경
│  │  ├─ LogPage/             # 활동 로그와 클립 상세
│  │  └─ SettingsPage/        # 프로필, 카메라, 알림, 추론 설정
│  ├─ App.vue                 # 공통 레이아웃
│  ├─ endpoints.js            # 서버 API·스트림 URL 생성
│  └─ main.js                 # 앱 진입점
├─ config/                    # 배포 환경별 JSON 설정
│  ├─ analysis.json           # 분석 설정
│  ├─ device.json             # 제어 가능한 기기 설정
│  ├─ network.json            # 백엔드·스트림 네트워크 설정
│  └─ ptz.json                # PTZ 프리셋 설정
├─ public/icons/              # 화면 영역별 SVG 아이콘
├─ resources/                 # 앱 아이콘·스플래시 원본 이미지
├─ android/                   # Capacitor Android 네이티브 프로젝트
├─ docs/                      # 개발 기록, Android 알림, 운영 메모
├─ docker/                    # 개발용 컨테이너 설정
└─ vite.config.js             # Vite 설정
```

## 화면과 라우트

| 경로 | 화면 | 역할 |
| --- | --- | --- |
| `/login-address` | `LoginAddress.vue` | 서버 주소 설정 |
| `/login` | `LoginPage.vue` | 로그인 및 최초 비밀번호 변경 |
| `/home` | `HomePage.vue` | 라이브 카메라, PTZ, 기기 제어 |
| `/schedule` | `CalendarPage.vue` | 일정 등록·수정·완료 처리 |
| `/analysis` | `AnalysisPage.vue` | 행동 분석과 설문 |
| `/alarm` | `AlarmPage.vue` | 일정·이상 감지 알림 |
| `/footprint` | `LogPage.vue` | 활동 로그와 영상 클립 |
| `/settings` | `SettingsPage.vue` | 계정, 카메라, 알림, 추론 설정 |

라우트 선언과 인증 가드는 `src/router/index.js`에서 관리합니다. 로그인하지 않은 사용자는 서버 주소 설정 또는 로그인 화면으로 이동하며, 최초 비밀번호 변경이 필요한 세션은 변경 완료 전까지 로그인 화면에 머무릅니다.

## 주요 모듈

- `src/composables/useFetch.js`: 인증 토큰, JSON 응답, 오류와 토큰 갱신을 처리하는 공통 요청 래퍼
- `src/composables/useAuth.js`, `useServerAuth.js`: 사용자·서버 인증 상태 관리
- `src/composables/useCamera.js`, `useWebRtcStream.js`: 카메라 및 HLS/WebRTC 스트림 관리
- `src/composables/useDevices.js`, `usePtz.js`: 기기 제어와 PTZ 제어
- `src/composables/useRealtimeEvents.js`: 서버 실시간 이벤트 수신
- `src/composables/useLogs.js`, `usePlans.js`: 활동 로그와 일정 데이터 관리
- `src/composables/useAlarmSettings.js`, `usePromptSettings.js`: 알림 및 추론 프롬프트 설정 관리
- `src/endpoints.js`: `config/network.json`을 기준으로 API, 이벤트, 스트림 주소 생성

## 설정 파일

환경 또는 기기별 값은 가능한 한 `config/` 아래 JSON 파일에서 관리합니다. 특히 백엔드 스킴·포트, 스트리밍 재시도 정책, WebRTC ICE 서버는 `config/network.json`에서 변경합니다. HTTPS 환경은 클라이언트 기기에서 해당 인증서를 신뢰할 수 있어야 합니다.

## Android

Android 네이티브 코드는 `android/`에 있습니다. 앱 아이콘과 스플래시 원본은 `resources/`에 두고, Android 리소스는 `android/app/src/main/res/`에서 관리합니다.

알림 관련 구현과 검증 순서는 다음 문서를 참고하세요.

- [Android 알림 시스템](./docs/ANDROID_NOTIFICATION_SYSTEM.md)
- [Android 알림 처리 순서](./docs/ANDROID_NOTIFICATION_SEQUENCE.md)
- [개발 기록](./docs/DEVELOPMENT_LOG.md)
- [보류된 설정 작업](./docs/DEFERRED_SETUP.md)
