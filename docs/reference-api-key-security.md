---
role: ai-reference-guide
topic: frontend-api-key-security
target_audience: coding-ai-agent
description: 서버가 존재하지 않는 정적 프론트엔드 클라이언트 단에서 사용자 API key를 로컬 저장소에 보관하고 처리할 때 반드시 적용해야 하는 다층 보안 설계 사양
---

# 프론트엔드 API Key 로컬 저장 및 보안 가이드

> [!IMPORTANT]
> **AI 코딩 지침**: 이 문서는 서버 백엔드가 존재하지 않는 순수 정적 프론트엔드 환경에서 사용자가 직접 입력한 API key(Gemini, OpenAI 등)를 처리하고 `localStorage`에 영속화할 때 지켜야 하는 강력한 보안 설계 표준안입니다. XSS 방어, 입력 UI 특성, 만료 시간(TTL) 제어, 모듈 일관성 등 하단에 정의된 원칙을 하나도 빠뜨리지 않고 코드로 구현해야 합니다.

---

## 1. 프론트엔드 위협 모델 (Threat Model)

이 설계는 **"사용자가 자신의 브라우저에 본인의 개인 API key를 보관한다"**는 것을 전제로 합니다. 따라서 기업의 중앙 집중식 마스터 Key 탈취 위협과는 완벽하게 다른 위협 범위를 갖습니다.

| 위협 시나리오 | 위험 수준 | 핵심 대응책 및 방어선 |
| :--- | :--- | :--- |
| **XSS(교차 사이트 스크립팅)** | **중간 ~ 높음** | - `innerHTML` 절대 사용 금지<br>- 외부 라이브러리 연동 시 `DOMPurify` 위생화 적용<br>- HTTP CSP `connect-src` 제한 |
| **npm 공급망 공격 (Supply-chain)** | **높음** | - `.npmrc` 내에 `ignore-scripts=true` 명시<br>- lockfile 버전을 패키지 매니저와 매핑하여 고정 검증 |
| **소스 맵(Source Map) 노출** | **중간** | - Production 빌드 설정 시 `sourcemap: false` 선언 |
| **키 오용 및 요금 폭탄** | **높음** | - Google AI Studio 등 서비스 제공업체 콘솔에서 도메인(Referrer) 제한<br>- 일일/월간 사용량 Quota 제한(코드 외적 방어) |
| **타 탭/타 도메인의 로컬 스토리지 접근** | **없음** | - 브라우저 자체의 동일 출처 정책(Same-Origin Policy)이 원천 차단 |
| **CSRF (사이트 간 요청 위조)** | **없음** | - `localStorage`에 담긴 값은 쿠키와 달리 네트워크 요청 시 자동 첨부되지 않음 |

---

## 2. 보안 8대 핵심 원칙 (Core Security Principles)

### 🔒 원칙 1. XSS 방어 (최소 권한 DOM 제어)
사용자가 직접 입력하는 메시지나 AI의 응답 결과물을 UI에 삽입할 때, 스크립트 인젝션이 발생하지 않도록 조치해야 합니다.

```javascript
// ❌ 절대 금지 패턴 (스크립트가 자동 파싱되어 실행될 수 있음)
element.innerHTML = userInput;
element.outerHTML = userInput;
document.write(userInput);
eval(userInput);
new Function(userInput)();

// ✅ 안전한 대안 (오직 텍스트 노드로만 삽입되므로 원천 안전)
element.textContent = userInput;
element.setAttribute('data-content', userInput);
```

#### 💡 예외 사항: AI 마크다운 및 HTML 포맷 렌더링이 필요한 경우
반드시 정교한 위생화(Sanitization) 도구인 `DOMPurify`를 거친 후에만 제한적으로 삽입을 허용합니다.
```javascript
import DOMPurify from 'dompurify';

const rawHtml = renderMarkdown(aiResponseText);
const safeHtml = DOMPurify.sanitize(rawHtml, {
  ALLOWED_TAGS: ['p', 'ul', 'ol', 'li', 'strong', 'em', 'code', 'pre', 'br', 'span', 'a'],
  ALLOWED_ATTR: ['href', 'target']
});

element.innerHTML = safeHtml; // 위생 처리가 통과된 안전한 HTML만 대입
```

---

### 🔒 원칙 2. 단일 모듈 상태 관리 (Single Source of Truth)
`localStorage`의 저장/삭제/로드를 산발적으로 수행하면 유출 및 일관성 오류 위험이 커집니다. 반드시 하나의 싱글톤 클래스 혹은 집중형 파일에서 관리를 독점하도록 작성해야 합니다.

- **필수 포함 인터페이스**: `save()`, `load()`, `clear()`, `mask()`, `validate()`

```javascript
// 서비스별 정밀 정규식 유효성 체크
const KEY_VALIDATORS = {
  gemini: (key) => /^AIza[0-9A-Za-z\-_]{35}$/.test(key),
  openai: (key) => /^sk-[A-Za-z0-9]{20,}$/.test(key),
  default: (key) => key.trim().length >= 10,
};

// 어깨너머 훔쳐보기 방지용 마스킹 처리 (앞 4글자, 뒤 4글자만 노출하고 가운데는 마스킹)
const maskKey = (key) => {
  if (key.length > 8) {
    return `${key.slice(0, 4)}${'•'.repeat(12)}${key.slice(-4)}`;
  }
  return '••••••••';
};
```

---

### 🔒 원칙 3. 만료 정책(TTL) 및 비활성 타이머 수립
로컬 저장소에 키가 영구적으로 보존되는 위험을 제한하기 위해, 저장 일자 타임스탬프를 기재하고 메모리 이중 보관 전략을 구사합니다.

```javascript
// 저장 시점 타임스탬프 기록
const STORAGE_KEY = "user_api_key";
const STORAGE_META = "user_api_key_meta";
const TTL_DURATION = 30 * 24 * 60 * 60 * 1000; // 30일 유효기간

function saveKeyToStorage(key, service) {
  localStorage.setItem(STORAGE_KEY, key);
  localStorage.setItem(STORAGE_META, JSON.stringify({
    savedAt: Date.now(),
    service: service
  }));
}

// 로드 시 유효기간 검증
function loadKeyFromStorage() {
  const key = localStorage.getItem(STORAGE_KEY);
  const metaRaw = localStorage.getItem(STORAGE_META);
  
  if (!key || !metaRaw) return null;
  
  const meta = JSON.parse(metaRaw);
  if (Date.now() - meta.savedAt > TTL_DURATION) {
    clearStorage(); // 만료 시 강제 초기화
    return null;
  }
  return key;
}
```
- **메모리 보호**: 로드된 키는 `_memoryKey` 전용 런타임 변수에 바인딩하고, 30분간 마우스나 키보드 액션이 감지되지 않으면 메모리 변수를 자동으로 파괴하여 노출 창을 좁힙니다.

---

### 🔒 원칙 4. 안전한 입력 UI 가이드라인
비밀번호와 동등한 수준의 보호가 필요하므로 입력 인터페이스 태그에는 반드시 어깨너머 훔쳐보기 및 브라우저 클라우드 데이터 전송 차단 속성을 선언해야 합니다.

```html
<!-- ✅ 완벽한 보안이 적용된 API Key 입력 폼 예시 -->
<input
  type="password"
  autocomplete="off"
  autocorrect="off"
  autocapitalize="off"
  spellcheck="false"
  placeholder="AIza로 시작하는 Gemini API Key 입력"
  required
/>
```
- **주의**: 입력 폼에 작성된 평문 Key는 로컬 저장이 성공하는 즉시 `input.value = ""` 처리를 통해 브라우저 DOM 껍데기에 잔류하지 못하도록 깔끔하게 제거하십시오.

---

### 🔒 원칙 5. 콘텐츠 보안 정책 (CSP) 도입
XSS 인젝션이 우연히 뚫려 악성 스크립트가 주입되어도, 로컬에 저장된 Key를 공격자의 외부 수집 서버로 탈취해 가지 못하도록 막는 가장 강력한 방어선입니다.

`connect-src` 항목을 실제 사용 가능한 신뢰 도메인으로만 차단하십시오.
- **Gemini**: `https://generativelanguage.googleapis.com`
- **OpenAI**: `https://api.openai.com`

#### Vercel (`vercel.json`) 설정 예시:
```json
{
  "headers": [{
    "source": "/(.*)",
    "headers": [
      {
        "key": "Content-Security-Policy",
        "value": "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://generativelanguage.googleapis.com; object-src 'none'; base-uri 'self';"
      }
    ]
  }]
}
```

---

### 🔒 원칙 6. 패키지 공급망 보안 통제
타사 모듈 설치 과정에서 악성 postinstall 스크립트를 통한 키 로깅 유출 사고를 방지합니다.

- 프로젝트 루트에 **`.npmrc`** 파일을 작성하여 불필요한 라이프사이클 스크립트를 원천 비활성화합니다.
```ini
# .npmrc
ignore-scripts=true
audit-level=moderate
```
- 의존 라이브러리는 버전 유동성 기호(`^`, `~`)를 완전히 지우고 고정 버전만 기록합니다.
  - ❌ `"dompurify": "^3.0.0"`
  - ✅ `"dompurify": "3.1.6"`

---

### 🔒 원칙 7. 프로덕션 빌드 최적화 및 노출 검사
개발용 소스 맵이 정적 배포물에 함께 제공될 경우, 내부 핵심 로직과 통신 모듈 경로가 외부인에게 그대로 노출되어 리버스 엔지니어링 및 우회 공격 경로를 찾기 쉬워집니다.

- **Vite 설정 (`vite.config.js`)**:
```javascript
export default {
  build: {
    sourcemap: false // 프로덕션 빌드에서 소스 맵 완전 비활성화
  }
};
```
- **환경 변수 통제**: 절대 `VITE_API_KEY`, `REACT_APP_API_KEY` 등의 환경 변수에 실제 서비스 키를 하드코딩하여 집어넣지 마십시오. 빌드 시 자바스크립트 내부에 평문으로 박히게 됩니다.

---

### 🔒 원칙 8. 써드파티 서비스 콘솔 보호망 가동
가장 근본적으로 유출 피해 규모를 차단하는 장치입니다.
- **HTTP Referrer**: Google AI Studio 콘솔 등에서 API Key 발급 후, 해당 Key가 본인의 도메인(`https://your-app.netlify.app/*`) 내에서만 Fetch 요청 시 승인되도록 도메인 고정 필터를 설정하십시오.
- **할당량(Quota) 제한**: 월간 최대 사용 한도 및 일일 사용 예산을 최소한의 한도로 통제하십시오.

---

## 3. 프레임워크별 표준 구현 템플릿

### 💻 Vanilla JS 모듈 (`apiKeyManager.js`)
```javascript
const STORAGE_KEY = 'api_key';
const STORAGE_META = 'api_key_meta';
const TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const ApiKeyManager = (() => {
  let _key = null;

  const maskKey = (k) => k.length > 8 ? `${k.slice(0, 4)}${'•'.repeat(12)}${k.slice(-4)}` : '••••••••';

  const clear = () => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_META);
    _key = null;
  };

  const load = (service = 'gemini') => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      const meta = JSON.parse(localStorage.getItem(STORAGE_META) ?? '{}');
      if (!stored || !meta.savedAt) return { key: null, status: 'empty' };
      
      if (Date.now() - meta.savedAt > TTL_MS) {
        clear();
        return { key: null, status: 'expired' };
      }
      _key = stored;
      return { key: stored, status: 'ok' };
    } catch {
      clear();
      return { key: null, status: 'error' };
    }
  };

  const save = (rawKey, service = 'gemini') => {
    const key = rawKey.trim();
    const validator = KEY_VALIDATORS[service] || KEY_VALIDATORS.default;
    if (!validator(key)) {
      return { ok: false, error: 'API Key 규격 형식이 올바르지 않습니다.' };
    }
    try {
      localStorage.setItem(STORAGE_KEY, key);
      localStorage.setItem(STORAGE_META, JSON.stringify({ savedAt: Date.now(), service }));
      _key = key;
      return { ok: true };
    } catch {
      return { ok: false, error: '스토리지 저장 실패: 저장 공간 용량을 확인하세요.' };
    }
  };

  const getKey = () => _key;

  return { load, save, clear, getKey, maskKey };
})();
```

---

### ⚛️ React Custom Hook (`useApiKey.ts`)
```typescript
import { useState, useEffect, useCallback } from 'react';
import { ApiKeyManager } from '../utils/apiKeyManager';

export function useApiKey(service = 'gemini') {
  const [keyState, setKeyState] = useState<{
    key: string | null;
    status: 'empty' | 'ok' | 'expired' | 'error';
  }>({ key: null, status: 'empty' });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const result = ApiKeyManager.load(service);
    setKeyState(result);
  }, [service]);

  const saveKey = useCallback((raw: string) => {
    const result = ApiKeyManager.save(raw, service);
    if (result.ok) {
      setKeyState({ key: ApiKeyManager.getKey(), status: 'ok' });
      setError(null);
      return true;
    } else {
      setError(result.error || '저장 오류');
      return false;
    }
  }, [service]);

  const clearKey = useCallback(() => {
    ApiKeyManager.clear();
    setKeyState({ key: null, status: 'empty' });
  }, []);

  return { ...keyState, error, saveKey, clearKey };
}
```

---

### 🟢 Vue 3 Composable (`useApiKey.ts`)
```typescript
import { ref, onMounted } from 'vue';
import { ApiKeyManager } from '../utils/apiKeyManager';

export function useApiKey(service = 'gemini') {
  const key = ref<string | null>(null);
  const status = ref<string>('empty');
  const error = ref<string | null>(null);

  onMounted(() => {
    const result = ApiKeyManager.load(service);
    key.value = result.key;
    status.value = result.status;
  });

  const saveKey = (raw: string) => {
    const result = ApiKeyManager.save(raw, service);
    if (result.ok) {
      key.value = ApiKeyManager.getKey();
      status.value = 'ok';
      error.value = null;
      return true;
    } else {
      error.value = result.error || '저장 실패';
      return false;
    }
  };

  const clearKey = () => {
    ApiKeyManager.clear();
    key.value = null;
    status.value = 'empty';
  };

  return { key, status, error, saveKey, clearKey };
}
```

---

## 4. 프론트엔드 배포용 최종 자가 검사(Checklist)

배포 직전 터미널이나 검사 체크를 통해 보안 취약점이 없는지 100% 검수해야 합니다.

1. **XSS 정적 린팅**: 프로젝트 폴더에서 아래 명령어 수행 시 걸리는 코드가 전혀 없어야 함.
   ```bash
   grep -rn "innerHTML" src/
   grep -rn "eval(" src/
   ```
2. **콘솔 로그 잔류 검사**: API Key 및 암호화 키를 출력하는 로그 잔류 여부 체크.
   ```bash
   grep -rn "console.log" src/ | grep -i "key\|api\|token\|secret"
   ```
3. **입력 요소 스키마**: key 입력 인풋의 패스워드 마스킹 및 자동 완성 차단 여부 검사.
   ```html
   <input type="password" autocomplete="off" spellcheck="false" />
   ```
4. **빌드 유출 검증**: 빌드 실행 후 output 폴더(`dist` 등)에서 실제 평문 키 형식이 인라인되어 유출되었는지 확인.
   ```bash
   grep -r "AIza" dist/
   ```
5. **공급망 및 소스 맵 제어**: `.npmrc` 내 `ignore-scripts=true` 추가 여부 및 빌드 환경설정 파일에서 `sourcemap: false` 적용 여부 교차 판별.
