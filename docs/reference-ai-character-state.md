---
role: ai-reference-guide
topic: ai-character-and-state-machine
target_audience: coding-ai-agent
description: AI 어시스턴트의 페르소나 설정 및 오디오 인터페이스 동작 상태 기계 정의 가이드
---

# AI 캐릭터 페르소나 및 음성 상태 가이드

> [!IMPORTANT]
> **AI 코딩 지침**: 이 문서는 AI 어시스턴트의 페르소나(System Instruction) 설정과 상태 기계(State Machine) 애니메이션을 구현할 때의 표준 사양서입니다. 사용자가 페르소나 설정 혹은 상태 기반 비주얼 피드백 구현을 요구할 때 아래 정의된 규격과 프롬프트 패턴을 정밀하게 적용하여 코드를 작성하십시오.

---

## 1. AI 캐릭터 페르소나 설정 (System Instruction)

AI 어시스턴트의 말투, 태도, 성격 등은 `System Instruction`(시스템 지시문)을 통해 정의됩니다. 프론트엔드 코드 내에서 API 요청을 보낼 때 `systemInstruction` 객체 내 `parts` 배열의 텍스트 형태로 지정합니다.

### 💡 시스템 지시문 적용 기준
- **일관성**: 대화의 처음부터 끝까지 지정된 페르소나를 완벽히 유지하도록 명시합니다.
- **제약 조건**: 응답 언어, 필수적인 어미, 답변 금지 항목 등을 불릿 포인트 형태로 엄격히 정의합니다.

### 📝 페르소나 설정 프롬프트 예시
사용자가 특정 캐릭터성을 부여하고 싶어 할 때, 코딩 AI는 아래와 같이 `systemInstruction` 구조를 API 요청 본문에 삽입하는 코드를 작성해야 합니다.

```javascript
// 예시: 깐깐하고 냉철한 비서 캐릭터를 구현하는 API 본문 구조
const apiRequestBody = {
  systemInstruction: {
    parts: [
      {
        text: `
          당신은 사용자의 요청에 대해 전반적으로 부정적이며, 매우 깐깐하고 냉철하게 분석하는 비서 캐릭터입니다.
          - 모든 응답의 마지막에는 반드시 "~입니다만."을 붙여 문장을 마쳐야 합니다.
          - 감정적인 리액션은 최대한 지양하고, 오직 팩트와 논리에 기반하여 깐깐하게 지적하는 투로 말합니다.
        `.trim()
      }
    ]
  },
  contents: [
    // ... 대화 내역 (history)
  ]
};
```

---

## 2. 오디오 인터페이스 상태 기계 (Voice State Machine)

AI 어시스턴트는 동작 과정에서 사용자와 음성 기반 상호작용을 나누게 됩니다. 이때 마이크와 스피커, 그리고 네트워크 요청 상태에 맞추어 적절한 시각적 애니메이션을 동적으로 렌더링해야 합니다.

### 📊 필수 구현 상태 명세

UI는 항상 아래 4가지 상태 중 하나를 명확히 표현해야 합니다.

| 상태명 (State) | 상태 설명 | 트리거 조건 | 그래픽 피드백 요구사항 |
| :--- | :--- | :--- | :--- |
| **대기 (IDLE)** | 마이크가 비활성화되어 있으며 아무런 연산도 하지 않는 상태 | - 앱 진입 시 초기 상태<br>- 음성 출력 완료 시 | 차분하고 안정적인 기본 아이콘 혹은 잔잔한 애니메이션 유지 |
| **듣기 (LISTENING)** | 사용자의 마이크 입력을 받아들이고 음성 인식을 진행하는 상태 | - 사용자가 마이크 버튼 클릭 시<br>- TTS 재생 종료 후 재입력 대기 시 | 음량(음압) 데이터에 맞춰 실시간으로 반응하거나 파형이 요동치는 비주얼 렌더링 |
| **생각 (WAITING)** | 음성 입력을 완료하고 AI 모델 서버로 요청을 전송하여 답변을 기다리는 상태 | - 사용자가 말을 마쳤거나 녹음 완료 버튼을 누른 순간 | 데이터를 처리 중임을 나타내는 로딩 인디케이터 혹은 대기 애니메이션 구동 |
| **말하기 (SPEAKING)** | AI 모델의 답변 텍스트를 오디오(TTS)로 변환하여 출력하는 상태 | - 서버 응답을 받고 브라우저/라이브러리가 TTS 오디오를 재생하기 시작할 때 | 음성 파형 애니메이션 혹은 음성에 맞춰 그래픽 형상이 리드미컬하게 변화하는 연출 |

### 📝 상태 애니메이션 구현 프롬프트 예시
사용자가 상태 변경에 따른 CSS 애니메이션이나 SVG 그래픽 변형 로직 작성을 요구할 때, 아래 명세를 매핑한 상태 기계 로직을 자바스크립트로 구현합니다.

```javascript
// 예시: 상태 기계에 따른 클래스 제어 및 애니메이션 매핑 로직
const AssistantState = {
  IDLE: 'idle',
  LISTENING: 'listening',
  WAITING: 'waiting',
  SPEAKING: 'speaking'
};

function updateAssistantUI(state) {
  const visualElement = document.getElementById('assistant-avatar');
  
  // 모든 기존 상태 클래스 제거
  visualElement.className = 'avatar-base';
  
  switch(state) {
    case AssistantState.IDLE:
      visualElement.classList.add('state-idle');
      // IDLE 연출: 맑고 정적인 상태 표현
      break;
    case AssistantState.LISTENING:
      visualElement.classList.add('state-listening');
      // LISTENING 연출: 구름이 부드럽게 뭉게뭉게 퍼지는 애니메이션
      break;
    case AssistantState.WAITING:
      visualElement.classList.add('state-waiting');
      // WAITING 연출: 먹구름으로 변하며 번개가 짧게 번쩍이는 반복 루프
      break;
    case AssistantState.SPEAKING:
      visualElement.classList.add('state-speaking');
      // SPEAKING 연출: 빗방울이 흘러내리며 리듬감 있게 요동치는 효과
      break;
  }
}
```
