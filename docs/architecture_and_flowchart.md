# AI 어시스턴트 프로젝트 구조 및 흐름 시각화 가이드

이 문서는 프로그래밍 기초 수준에서 전체 시스템이 어떻게 상호작용하고, 대화와 AI 명령어(Function Calling)가 어떤 흐름으로 작동하는지 쉽게 이해할 수 있도록 설계된 아키텍처 및 플로우차트 가이드입니다.

---

## 1. 뼈대 및 모듈 구조도 (Architecture Block Diagram)

웹앱은 각각의 역할이 명확히 분리된 여러 파일들이 서로 신호를 주고받으며 작동합니다. 
전체적인 구조와 데이터의 흐름은 다음과 같습니다.

```mermaid
flowchart TD
    subgraph UI ["웹 브라우저 화면 (HTML/CSS)"]
        HTML["index.html (UI 프레임)"]
        CSS["style.css (2분할 글래스모피즘 디자인)"]
    end

    subgraph Controller ["중앙 컨트롤러 (Vanilla JS)"]
        UI_Ctrl["uiController.js<br>(화면 토글, 대화창 관리, 마이크 버튼 연결)"]
    end

    subgraph Speech ["음성 제어 엔진"]
        Speech_Eng["speechEngine.js<br>(음성 인식/출력 제어 통로)"]
    end

    subgraph Graphic ["인터랙티브 그래픽"]
        Sketch["sketch.js (p5.js)<br>- 4가지 상태 그래픽 모핑<br>- 마이크 볼륨 실시간 크기 반응<br>- 음성 인식/합성 실제 인스턴스"]
    end

    subgraph AI_Core ["인공지능 통신 코어"]
        Gemini_Cli["geminiClient.js<br>(API 호출 및 Function Calling 순환 루프)"]
        Key_Mgr["apiKeyManager.js<br>(API 키 30일 만료, 30분 비활성 파기, 마스킹)"]
        Tools["aiTools.js<br>(AI에게 보낼 명령어 리스트 및 실행 핸들러)"]
    end

    %% 연결 관계
    HTML --> UI_Ctrl
    CSS --> HTML
    UI_Ctrl --> Speech_Eng
    UI_Ctrl --> Gemini_Cli
    Gemini_Cli --> Key_Mgr
    
    Speech_Eng <--> Sketch
    Gemini_Cli <--> Tools
    Tools --> Sketch
```

---

## 2. 음성 대화 및 AI 명령어 (Function Calling) 순환 흐름도

사용자가 음성으로 질문을 하고, AI가 그에 맞춰 화면의 그래픽을 변경하는 명령을 실행하고, 최종 음성 답변이 나오기까지의 전체 과정입니다.

```mermaid
sequenceDiagram
    autonumber
    actor User as 사용자
    participant HTML as 화면 & 마이크
    participant Controller as uiController.js
    participant Speech as speechEngine.js / sketch.js
    participant Gemini as geminiClient.js (AI 클라이언트)
    participant Tools as aiTools.js (행동 지침)
    participant Canvas as sketch.js (그리기 엔진)
    participant API as Google Gemini API

    %% 1단계: 음성 인식 및 전송
    User->>HTML: 마이크 버튼 클릭 및 말하기
    HTML->>Speech: 음성 녹음 시작 (볼륨 반응 그래픽 활성화)
    Speech->>Controller: 음성을 텍스트(STT)로 변환 완료
    Controller->>HTML: 대화창에 사용자 메시지 렌더링
    Controller->>Gemini: 대화 이력 전달 (상태: 생각 중)

    %% 2단계: AI 분석 및 명령어 수신
    Gemini->>API: API Key 설정과 함께 요청 전송 (System Instruction & Tools 포함)
    API-->>Gemini: 응답 전달 [명령어 포함: drawFace(x, y, angle)]

    %% 3단계: 로컬 명령어 가로채기 및 실행 (Function Calling)
    Note over Gemini, Tools: AI의 행동 명령어가 있으면 즉시 가로채어 실행
    Gemini->>Tools: 명령어 drawFace 매칭 핸들러 실행 요청
    Tools->>Canvas: 캔버스 좌표 (x, y)에 지정된 각도로 그래픽 드로잉 실행
    Canvas-->>Tools: 실행 성공 완료 신호 리턴
    Tools-->>Gemini: 결과 데이터 전달: { success: true }

    %% 4단계: 결과를 AI에 재전송 및 최종 답변 획득
    Gemini->>API: 캔버스 실행 결과를 이력에 담아 재요청 (결과 피드백)
    API-->>Gemini: 최종 텍스트 답변 전달 ("귀여운 얼굴을 그려드렸습니다!")

    %% 5단계: 최종 출력 및 음성 피드백
    Gemini-->>Controller: 최종 텍스트 답변 전달
    Controller->>HTML: 대화창에 AI 메시지 렌더링
    Controller->>Speech: 최종 답변 TTS 음성 출력 요청 (상태: 말하기)
    Speech-->>User: 기계음으로 답변 낭독 및 그래픽 바운싱 작동
```

---

## 3. 그래픽의 4가지 상태 전환 매트릭스

사용자의 상태에 따라 화면 속 인터랙티브 그래픽의 시각적 형태가 아래와 같이 변경됩니다. 
디자이너는 `[대괄호]` 부분의 형태와 이징 움직임을 컨셉에 맞게 커스텀하여 새롭게 연출할 수 있습니다.

| 현재 상태 | 화면 동작 상태 | 트리거 조건 | 그래픽의 인터랙션 반응 |
| :--- | :--- | :--- | :--- |
| **1. 대기 (Idle)** | 마이크가 꺼져 있고 대화 대기 중 | 앱 시작 시, 또는 AI의 말하기가 완전히 끝났을 때 | `[대기 상태에 어울리는 형태 및 색상]` <br> (예: 차분하게 정지해 있거나 느린 펄스 리듬의 초록색 원) |
| **2. 듣기 (Listening)** | 마이크 버튼이 활성화되어 사용자의 목소리를 수집 중 | 마이크 버튼을 클릭했을 때 | `[듣기 상태에 어울리는 형태 및 색상]` <br> (예: 내 목소리 볼륨 레벨에 연동해 실시간으로 팽창/수축하는 하늘색 별) |
| **3. 생각 중 (Waiting)** | AI에게 대화 내용을 전송하고 응답을 기다림 | 사용자 메시지가 입력/전송된 직후 | `[생각 상태에 어울리는 형태 및 색상]` <br> (예: 통신 중임을 암시하듯 계속 360도 회전하는 분홍색 삼각형) |
| **4. 말하기 (Speaking)** | AI 답변이 온 후 음성(TTS)으로 답변을 낭독 중 | 오디오 합성음 재생이 시작될 때 | `[말하기 상태에 어울리는 형태 및 색상]` <br> (예: 말하는 음성의 리듬과 가변 이징에 맞춰 쫀득하게 위아래로 찌그러지며 바운싱하는 노란색 사각형) |
