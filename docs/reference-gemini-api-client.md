---
role: ai-reference-guide
topic: gemini-api-fetch-client
target_audience: coding-ai-agent
description: Fetch API를 통해 Gemini 3.x/2.x API의 고급 기능을 직접 연동할 때 사용하는 API 레퍼런스 및 요청 규격
---

# Gemini API — Fetch JSON 요청 및 연동 가이드

> [!IMPORTANT]
> **AI 코딩 지침**: 이 문서는 프론트엔드 전용 애플리케이션에서 백엔드 프록시 없이 HTTP `fetch`를 사용해 Gemini API와 직접 연동하는 코드를 생성할 때의 절대적인 레퍼런스입니다. 특히 `generationConfig` 내의 키 케이스 규칙(snake_case 와 camelCase 혼합), REST API 전용 대문자 타입 명세 등을 철저히 준수하여 코드를 생성해야 합니다.

---

## 1. 기본 API 엔드포인트 및 인증 구조

모든 API 요청은 표준 HTTP POST 메소드를 사용하며, 인증 키는 `x-goog-api-key` 헤더를 통해 전달합니다.

- **Base URL**: `https://generativelanguage.googleapis.com/v1beta/models`
- **인증 헤더**: `"x-goog-api-key": API_KEY`
- **기본 모델**: `gemini-3.5-flash` (혹은 상황에 맞게 `gemini-3.1-pro-preview` 등 활용)

### 💻 기본 비동기 Fetch 요청 패턴

```javascript
const BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";
const MODEL = "gemini-3.5-flash";
const API_KEY = "YOUR_GEMINI_API_KEY"; // 사용자로부터 입력받아 안전하게 전달된 키

async function generateContent(payload) {
  const url = `${BASE_URL}/${MODEL}:generateContent`;
  
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": API_KEY,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error?.message || "API 호출 도중 오류가 발생했습니다.");
  }

  const data = await response.json();
  
  // 최종 텍스트 추출 경로
  const resultText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  return { text: resultText, raw: data };
}
```

### 📝 단일 텍스트 요청 페이로드
```javascript
const singleTextPayload = {
  contents: [
    {
      role: "user",
      parts: [{ text: "AI 기술의 미래에 대해 한 문장으로 요약해줘." }],
    },
  ],
};
```

### 💬 멀티턴 대화(채팅) 히스토리 페이로드
- 대화 내역을 유지하려면 `role`을 `"user"`와 `"model"`로 교대로 배치해야 합니다.
```javascript
const chatHistoryPayload = {
  contents: [
    { role: "user",  parts: [{ text: "안녕? 나는 고양이 두 마리를 길러." }] },
    { role: "model", parts: [{ text: "반갑습니다! 고양이들은 에너지가 넘치고 정말 사랑스럽죠. 이름이 어떻게 되나요?" }] },
    { role: "user",  parts: [{ text: "첫째는 코코, 둘째는 라떼야. 첫째 이름이 뭐라고?" }] },
  ],
};
```

---

## 2. 세부 생성 옵션 제어 (generationConfig)

`generationConfig` 오브젝트는 결과 텍스트의 창의성, 길이, 포맷 등을 세부적으로 제한하는 용도입니다.

> [!WARNING]
> **케이스 혼재 규칙 (가장 중요)**
> - 일반적인 파라미터는 `camelCase`를 사용합니다.
> - **단, 응답 형식 지정에 해당하는 `response_mime_type`과 `response_schema`는 REST JSON 명세상 반드시 `snake_case`로 작성해야 합니다.**

```javascript
const configPayload = {
  contents: [
    { role: "user", parts: [{ text: "창의적인 SF 단편 시나리오 시놉시스를 작성해줘." }] }
  ],
  generationConfig: {
    // ─── 창의성 및 샘플링 제어 ──────────────────────────────────
    temperature: 1.0,         // 0.0 ~ 2.0 (Gemini 3 모델군에서는 1.0 기본값 유지를 매우 강력히 권장)
    topP: 0.95,               // 누적 확률 필터링
    topK: 40,                 // 후보 토큰 개수 제한
    
    // ─── 길이 및 토큰 제한 ──────────────────────────────────────
    maxOutputTokens: 2048,    // 최대 생성 가능한 토큰 제한
    candidateCount: 1,        // 생성할 답변 후보 수 (1 고정)
    
    // ─── 억제 및 정지 조건 ──────────────────────────────────────
    presencePenalty: 0.0,     // 다채로운 토픽 유도 정도 (-2.0 ~ 2.0)
    frequencyPenalty: 0.0,    // 동일 표현의 중복 억제 정도 (-2.0 ~ 2.0)
    stopSequences: ["###"],   // 여기에 도달하면 텍스트 생성을 즉각 중단
    
    // ─── 응답 형식 설정 (반드시 snake_case 사용) ─────────────
    response_mime_type: "text/plain", // "text/plain" 또는 구조화 출력을 위한 "application/json"
  }
};
```

### 📊 generationConfig 매개변수 요약
| 파라미터 명 | 표기법 | 권장 범위 | 용도 설명 |
| :--- | :--- | :--- | :--- |
| `temperature` | `camelCase` | `0.0 ~ 2.0` | 값이 낮을수록 결정론적/구조적 응답, 높을수록 창의적 응답. **Gemini 3 모델은 1.0 권장** |
| `topP` | `camelCase` | `0.0 ~ 1.0` | 상위 P% 확률 토큰 내에서 샘플링 |
| `topK` | `camelCase` | `1 ~` | 후보군 토큰을 K개로 제한 |
| `maxOutputTokens` | `camelCase` | `1 ~` | 출력 가능한 최대 토큰 길이 제한 |
| `presencePenalty` | `camelCase` | `-2.0 ~ 2.0` | 양수 설정 시 동일 토픽 중복 회피 및 새 토픽 전개 증가 |
| `frequencyPenalty` | `camelCase` | `-2.0 ~ 2.0` | 양수 설정 시 유사 단어/어미 반복 억제 |
| `stopSequences` | `camelCase` | `Array` | 특정 단어가 반환되는 순간 생성 종료 |
| `response_mime_type` | **`snake_case`** | `String` | 출력 결과 포맷 지정 (`"text/plain"`, `"application/json"`) |
| `response_schema` | **`snake_case`** | `Object` | 응답을 JSON으로 받을 때의 데이터 구조 스키마 정의 |

---

## 3. 시스템 프롬프트 지정 (systemInstruction)

모델에게 특정한 인격이나 페르소나, 비즈니스 룰을 지키게 하려면 최상위 레벨의 `systemInstruction` 필드를 포함해야 합니다.

- `contents` 블록 밖에 존재하는 **최상위 필드**입니다.
- OpenAI 계열과 달리 `role: "system"` 형태를 사용하지 않고, 전용 구조를 취합니다.

```javascript
const systemInstructionPayload = {
  systemInstruction: {
    parts: [
      {
        text: `
          당신은 전문 기술 블로그를 운영하는 시니어 프론트엔드 에디터입니다.
          - 모든 지식은 비전공자도 완벽하게 이해할 수 있도록 쉬운 단어로 예시를 들어 설명합니다.
          - 마크다운 문법을 적극 사용하여 가독성을 높입니다.
          - 비속어, 유행어는 절대 사용하지 않으며 공손하고 격조 있는 존댓말을 유지합니다.
        `.trim()
      }
    ]
  },
  contents: [
    { role: "user", parts: [{ text: "자바스크립트의 비동기 처리가 무엇인지 설명해줘." }] }
  ]
};
```

---

## 4. 구조화된 JSON 응답 보장 (Structured Outputs)

AI 응답을 JSON으로 받아 컴포넌트 데이터로 바인딩하거나 특정 폼에 노출할 때는 `response_schema`를 지정하는 것이 대단히 효과적입니다.

> [!WARNING]
> **REST 스키마 표기법 규칙**
> - REST API `fetch` 요청 본문의 `response_schema` 정의 내 타입명은 소문자(`"object"`, `"string"`)가 아닌, **대문자(`"OBJECT"`, `"STRING"`, `"INTEGER"`, `"ARRAY"`, `"NUMBER"`, `"BOOLEAN"`)**를 채택해야 오류가 발생하지 않습니다.

```javascript
const structuredOutputPayload = {
  contents: [
    { role: "user", parts: [{ text: "프론트엔드 시니어 개발자 채용 공고에서 제목, 기술스택, 최소경력연수를 데이터로 추출해줘." }] }
  ],
  generationConfig: {
    response_mime_type: "application/json", // JSON으로 출력 고정
    response_schema: {
      type: "OBJECT",
      properties: {
        jobTitle: {
          type: "STRING",
          description: "채용 공고의 직무명 혹은 포지션명"
        },
        requiredTechStack: {
          type: "ARRAY",
          items: { type: "STRING" },
          description: "요구하는 기술 스택의 배열"
        },
        experienceRequiredYears: {
          type: "INTEGER",
          description: "지원 자격에 명시된 최소 경력 연수"
        }
      },
      required: ["jobTitle", "requiredTechStack"]
    }
  }
};
```

---

## 5. Google 고급 기능 도구 활용 (Tools & Extensions)

Gemini API는 서버에서 구동되는 실시간 도구, 특화 검색, 파일 참조 기능 등을 `tools` 배열에 담아 처리할 수 있습니다.

### 🐍 (1) 빌트인 파이썬 코드 실행 (Code Execution)
AI가 수식 계산이나 데이터 전처리가 필요할 때 자체적으로 Python 코드를 생성하여 샌드박스에서 실행한 결과를 토대로 정확한 답변을 유도합니다.

```javascript
const codeExecutionPayload = {
  contents: [
    { role: "user", parts: [{ text: "1부터 10000까지의 자연수 중에서 소수(Prime Number)의 개수를 정확히 세어서 알려줘." }] }
  ],
  tools: [
    { code_execution: {} } // 빌트인 코드 실행 도구 활성화
  ]
};
```
- **응답 파이프라인**: 반환된 JSON에서 `executable_code` 또는 `code_execution_result` 파트를 읽어 코드 내용과 연산 결과를 UI상에 시각화할 수 있습니다.

---

### 🔍 (2) Google Search 실시간 검색 연동 (Grounding)
실시간 주식 정보, 어제 날짜의 스포츠 스코어, 최신 뉴스 등의 최신 데이터를 Google 검색과 결합하여 정확한 답변을 제공합니다.

```javascript
const googleSearchPayload = {
  contents: [
    { role: "user", parts: [{ text: "오늘의 주요 반도체 관련 기술 뉴스 동향과 시장 흐름을 조사해서 정리해줘." }] }
  ],
  tools: [
    { google_search: {} } // Gemini 2.0+ 버전 최적화 도구 지정
  ]
};
```
- **인용 데이터 추출**: 응답으로 돌아오는 `groundingMetadata` 객체 속의 `webSearchQueries`(검색 쿼리), `groundingChunks`(인용 사이트의 제목 및 URI)를 추출해 사용자가 출처를 명확히 확인할 수 있도록 컴포넌트를 설계해야 합니다.

---

### 🗺️ (3) Google Maps 위치 데이터 연동 (Grounding Maps)
지리적 연동을 통해 전 세계 식당 정보, 명소, 주소 등을 실시간 Maps 데이터베이스와 매핑합니다. (Gemini 3 이상 전용 기능)

```javascript
const googleMapsPayload = {
  contents: [
    { role: "user", parts: [{ text: "현재 강남역 근처 분위기 좋은 정통 이탈리안 비스트로 3곳을 선정하고 주소를 알려줘." }] }
  ],
  tools: [
    { googleMaps: {} }
  ],
  // toolConfig는 최상위 레벨 필드 (generationConfig와 동급)
  toolConfig: {
    retrievalConfig: {
      latLng: {
        latitude: 37.4979,  // 강남역 위도
        longitude: 127.0276 // 강남역 경도
      }
    }
  }
};
```

---

### 🔗 (4) 특정 URL 내용 분석 및 요약 (URL Context)
인증 장벽이 없는 대외 PDF, 웹 보고서, HTML 문서 등의 원격 데이터를 직접 로드하여 실시간으로 요약 및 질의응답을 처리합니다.

```javascript
const urlContextPayload = {
  contents: [
    {
      parts: [
        { text: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf PDF 문서를 간략히 분석하고 무슨 문서인지 설명해줘." }
      ]
    }
  ],
  tools: [
    { url_context: {} }
  ]
};
```

---

## 6. 고급 기능 통합 페이로드 구조 요약

각종 기능들을 종합하여 전송할 수 있는 전체적인 최상위 JSON 스키마를 확인하십시오.

```json
{
  "systemInstruction": {
    "parts": [{ "text": "시스템의 정체성을 정의합니다." }]
  },
  "contents": [
    {
      "role": "user",
      "parts": [{ "text": "사용자가 제시한 명령 혹은 요청 사항입니다." }]
    }
  ],
  "tools": [
    { "google_search": {} },
    { "url_context": {} }
  ],
  "toolConfig": {
    "retrievalConfig": {
      "latLng": {
        "latitude": 37.5665,
        "longitude": 126.9780
      }
    }
  },
  "generationConfig": {
    "temperature": 1.0,
    "maxOutputTokens": 4096,
    "response_mime_type": "application/json",
    "response_schema": {
      "type": "OBJECT",
      "properties": {
        "summary": { "type": "STRING" },
        "recommendations": {
          "type": "ARRAY",
          "items": { "type": "STRING" }
        }
      },
      "required": ["summary"]
    }
  }
}
```
