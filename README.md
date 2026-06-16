# 🤖 AI Assistant Sandbox — 프론트엔드 모듈식 실습 템플릿

본 템플릿은 **"AI 어시스턴트 실습을 위한 여러 형태와 기능의 변형을 줄 수 있는 모듈화된 프론트엔드 전용 Sandbox"**입니다. 

별도의 백엔드 설치나 복잡한 빌드 도구(npm) 없이 브라우저로 `index.html`을 여는 것만으로 로컬 실행이 가능하여 초보자도 쉽게 실습을 시작할 수 있습니다. 각 비즈니스 로직과 UI 컴포넌트가 관심사 분리(SoC) 원칙에 맞추어 완전하게 모듈화되어 있어, 유연한 개조와 기능 확장이 가능합니다.

---

## 🎯 1. 외부 코딩 AI 대상 인스트럭션 (For Coding AI Agents)

> [!IMPORTANT]
> **AI 바이브코딩(Vibe Coding) 가이드 및 행동 강령**: 
> 이 프로젝트를 참고하여 코드를 수정, 생성, 혹은 개조하라는 지시를 받은 코딩 AI(Claude, GPT, Gemini 등)는 반드시 아래 지침을 최우선으로 따르십시오.
> 1. **임시 스타일 및 레이아웃**: **현재 구현된 흰색 라이트 모드 테마, 슬라이딩 드로어 레이아웃, p5.js 캐릭터 상태 비주얼 등은 어디까지나 예제용으로 구성된 임시 설계일 뿐입니다.**
> 2. **사용자 지향적 전면 개조 허용**: 사용자가 프롬프트로 특정 컴포넌트의 스타일 변경, 레이아웃 재배치, 캔버스(p5.js) 사용 유무(제거 또는 다른 시각화로 대체), 혹은 순수 DOM 활용 유무 등의 조정을 요청하면, **기존의 아키텍처에 전혀 얽매이지 말고 그 지시에 맞추어 전체 테마와 모듈 구조를 과감하고 자유롭게 파괴하여 재설계 및 전면 개조하십시오.**
> 3. **⚠️ [예외 사항 - 보안 표준 준수 필수]**: **단, [core/apiKeyManager.js](file:///Users/turtlefingers/work/한국예술종합학교/2026/examples/ai-assistant-template/core/apiKeyManager.js) 및 [docs/reference-api-key-security.md](file:///Users/turtlefingers/work/한국예술종합학교/2026/examples/ai-assistant-template/docs/reference-api-key-security.md)에 명시된 API Key 로컬 보안 보존 모듈과 다층 보안 아키텍처는 본 프로젝트의 타협할 수 없는 필수 사양입니다. 코딩 AI 에이전트는 이 보안 명세(Regex 유효성 체크, 만료기한 TTL, 비활성 소거 타이머, 화면 마스킹 등)를 임의로 개조하거나 우회하지 말고 반드시 100% 그대로 계승하여 활용하도록 연동해야 합니다.**
> 4. 아래 **폴더 구조**와 **Core 설계 방식**은 모듈 분리 및 호환성의 기준선이며, 사용자의 상세 요구사항에 맞춰 이 구조 자체를 유동적으로 리팩토링할 수 있습니다. 각 세부 명세는 `docs/` 폴더 내에 적합한 문서를 먼저 숙독한 후 코드를 생성하십시오.

### 📁 프로젝트 폴더 아키텍처 구조도
```
ai-assistant-template/
├── docs/                             # 📚 AI가 읽을 파트별 정밀 참조 가이드 문서군
│   ├── reference-ai-character-state.md # AI 캐릭터 페르소나 및 4단계 오디오 상태 애니메이션 명세
│   ├── reference-gemini-api-client.md  # Fetch 기반 Gemini API 통신, config 및 Structured Output 스키마
│   ├── reference-web-libraries-apis.md # 웹 개발 추천 라이브러리 및 표준 내장 Web API 총람
│   └── reference-api-key-security.md   # 로컬 스토리지 키 저장소 XSS, CSP 및 패키지 다층 보안 규칙
├── core/                             # ⚙️ 캡슐화된 핵심 모듈 영역
│   ├── apiKeyManager.js              # API Key 유효성 및 보안 영속성 처리 모듈
│   ├── speechEngine.js               # STT(음성 인식)/TTS(음성 합성) 핵심 동작 캡슐화 모듈
│   ├── geminiClient.js               # Gemini API fetch 비동기 통신 및 Function Call 루프 처리 모듈
│   └── uiController.js               # DOM 컴포넌트(Chat, Settings, Voice UI) 토글 및 수명주기 중재
├── index.html                        # 💻 모듈형 UI 컨트롤 스위치가 내장된 정적 웹 프레임
├── style.css                         # 💅 현대적 다크 모드 및 글래스모피즘 CSS 스타일시트
├── sketch.js                         # 🎨 p5.js 캔버스 드로잉 및 캐릭터 모핑 상태 기계 스크립트
├── aiTools.js                        # ⚡ [실습 전용] AI Function Calling 도구(Tools) 및 핸들러 정의부
└── README.md                         # 📖 본 프로젝트 대국적 설명 및 AI 기동 명세서 (본 파일)
```

---

## 🔌 2. 핵심 UI 컴포넌트의 유연한 모듈화 및 제어

본 템플릿은 사용자의 요구에 따라 화면 요소를 켜고 끌 수 있는 **모듈식 대시보드 스위치**가 상단에 내장되어 있습니다.

- **🎨 캔버스 뷰어 (`#canvas-section`)**: p5.js 그래픽 캔버스 영역으로 캐릭터의 부드러운 상태 보간 모핑 및 사용자가 호출한 로컬 드로잉이 수행됩니다.
- **💬 채팅 패널 (`#chat-section`)**: 대화 히스토리 및 AI의 마크다운 렌더링, 수집된 함수 호출(Function Calling) 정보가 마운트되는 대화창 영역입니다.
- **🎙️ 음성 컨트롤**: 플로팅 마이크 버튼(STT 시작) 및 음성 재생 즉시 중단(TTS Stop) 버튼의 화면 노출 여부를 조율합니다.
- **⚙️ API 설정 모달**: 키 저장 및 AI 모델 전환창으로 글래스모피즘이 가미되어 팝업 레이어로 렌더링됩니다.

---

## 📖 3. 파트별 세부 가이드 연동 및 활용 프로세스

어시스턴트의 특정 성능이나 기획을 보완하고 싶다면, 코딩 AI에게 **오른쪽 열의 마크다운 문서**를 주입(참조)하고 개발을 명령하십시오.

| 기획 의도 및 구현 목표 | 참고할 docs 폴더 내 참조 문서 | 실무 적용 프로세스 |
| :--- | :--- | :--- |
| **AI 페르소나 설정 및 말투 개조**<br>오디오 반응형 애니메이션 추가 | [reference-ai-character-state.md](file:///Users/turtlefingers/work/한국예술종합학교/2026/examples/ai-assistant-template/docs/reference-ai-character-state.md) | - `geminiClient.js`의 `_systemInstruction` 변수 수정<br>- `sketch.js`의 `updateStateLogic` 정점 데이터/스케일 보간 매핑 |
| **Gemini 최신 API 기능 접목**<br>JSON 스키마 보장 및 Config 제어 | [reference-gemini-api-client.md](file:///Users/turtlefingers/work/한국예술종합학교/2026/examples/ai-assistant-template/docs/reference-gemini-api-client.md) | - `geminiClient.js` 내부의 `_fetchGenerateContent` 헤더 및 페이로드 스펙 수정<br>- `generationConfig` 내 `response_schema` 대문자 타입 명세 확인 |
| **상호작용성 확장 (소리, 센서)**<br>하드웨어 장치 및 시각 라이브러리 접목 | [reference-web-libraries-apis.md](file:///Users/turtlefingers/work/한국예술종합학교/2026/examples/ai-assistant-template/docs/reference-web-libraries-apis.md) | - `index.html`에 추가 CDN 주입<br>- `sketch.js` 내에 Web Audio API 혹은 TensorFlow.js 등의 그래픽 루프 구축 |
| **개인 프로젝트 및 배포 보안**<br>API Key 유출 방어 및 XSS 방어벽 구축 | [reference-api-key-security.md](file:///Users/turtlefingers/work/한국예술종합학교/2026/examples/ai-assistant-template/docs/reference-api-key-security.md) | - `apiKeyManager.js` 및 `uiController.js` 검토<br>- `index.html` 내 input 폼 속성 유효 및 innerHTML 금지 규칙 정밀 검수 |

---

## ⚠️ API 모델 관리 및 최신화

Google Gemini API는 주기적으로 새로운 모델(예: `gemini-2.5-flash`, `gemini-3.5-flash` 등)을 출시하고 기존 모델의 지원을 종료(Deprecation)합니다. 모델명이 최신화되거나 사용 종료될 시 아래 두 위치를 확인하여 변경 사항을 반영해 주어야 합니다.

1. **기본 런타임 모델 설정**: [core/geminiClient.js](file:///Users/turtlefingers/work/한국예술종합학교/2026/examples/ai-assistant-template/core/geminiClient.js)의 `DEFAULT_MODEL` 값을 최신 모델명으로 변경해 주십시오. (예: `const DEFAULT_MODEL = 'gemini-3.5-flash';`)
2. **UI 모델 선택 메뉴 업데이트**: [index.html](file:///Users/turtlefingers/work/한국예술종합학교/2026/examples/ai-assistant-template/index.html) 파일 내 `<select id="model-select">` 내부의 `<option>` 목록을 최신 모델 라인업에 맞게 수정 및 추가해 주십시오.
   ```html
   <select id="model-select">
     <option value="gemini-3.5-flash">gemini-3.5-flash (최신 모델)</option>
     <!-- 변경된 최신 모델 목록으로 갱신 -->
   </select>
   ```

* **모델 정보 확인**: 사용 중인 모델의 지원 종료일이나 신규 모델 출시 소식은 [Google AI Studio 공식 문서](https://ai.google.dev/gemini-api/docs/models/gemini)에서 수시로 확인하여 프로젝트 코드에 주기적으로 반영해 주어야 정상적인 API 호출을 유지할 수 있습니다.

---

## 🛠️ 4. AI 실습 대표 시나리오 예제

### 💡 실습 1. 새로운 Function Calling (AI 도구) 추가하기
AI가 대화 도중 "도형을 그려라" 또는 "배경을 바꿔라"라고 지시하면 이를 코드로 변환하여 실행하는 튜토리얼입니다.

#### 1단계: [aiTools.js](file:///Users/turtlefingers/work/한국예술종합학교/2026/examples/ai-assistant-template/aiTools.js) 파일에 새 도구 등록
```javascript
// 예시: 캔버스 배경색을 바꾸는 도구 선언 및 핸들러 추가
let AI_TOOLS = [
  // ... 기존 drawFace, clearCanvas 도구들 하단에 추가
  {
    declaration: {
      name: "changeBackgroundColor",
      description: "p5.js 캔버스의 배경색을 지정된 색상 이름(colorName)으로 동적 변환합니다.",
      parameters: {
        type: "OBJECT",
        properties: {
          colorName: {
            type: "STRING",
            description: "원하는 색상의 영어 이름 (예: 'navy', 'purple', 'black' 등)"
          }
        },
        required: ["colorName"]
      }
    },
    handler: async (args) => {
      const color = args.colorName;
      if (typeof window.updateCanvasBg === 'function') {
        window.updateCanvasBg(color);
        return { success: true, message: `배경색을 ${color}색으로 전환했습니다.` };
      }
      throw new Error("updateCanvasBg 함수를 찾을 수 없습니다.");
    }
  }
];
```

#### 2단계: [sketch.js](file:///Users/turtlefingers/work/한국예술종합학교/2026/examples/ai-assistant-template/sketch.js) 파일에 실제 동작할 드로잉/그래픽스 함수 노출
```javascript
// 예시: 캔버스 배경 변수를 두고 핸들러 전역 바인딩 연결
let canvasBgColor = '#030712'; // 기본 다크 컬러

// draw() 함수 시작부에 background(canvasBgColor) 적용 후 전역 바인딩 추가
window.updateCanvasBg = function(newColor) {
  canvasBgColor = newColor;
};
```

---

## 🧑‍💻 5. 로컬 개발 환경 실행 안내

본 Sandbox 프로젝트는 순수 정적 웹페이지이므로 서버 설치 과정이 필요하지 않습니다.

1. 본 폴더를 VS Code 등 편집기로 엽니다.
2. VS Code 플러그인 **Live Server**를 설치한 뒤, `index.html` 우측 하단의 `Go Live` 버튼을 눌러 브라우저에서 실행합니다.
3. 브라우저에서 `localhost:5500` 포트로 샌드박스 화면이 원활하게 구동되는 것을 확인하십시오.
