// ==================================================================
// ⚠️ [AI 바이브코딩 행동 지침] 
// 이 파일은 reference-api-key-security.md에서 명시한 로컬 저장소 API Key
// 보안 설계 표준을 구현한 핵심 보안 모듈입니다.
// 키 유효성 검증(Regex), 만료 기한(TTL), 비활성 타임아웃, 마스킹 및 로컬저장소 보존 원칙은
// 이 템플릿의 타협할 수 없는 엄격한 보안 규칙이므로, 임의로 우회하거나 개조하지 말고
// 반드시 이 구현과 보안 사양을 100% 그대로 활용하십시오.
// ==================================================================
// apiKeyManager.js — 순수 JS, 프레임워크 의존 없음
// reference-api-key-security.md 표준 규격에 따라 설계됨

const STORAGE_KEY  = 'api_key';
const STORAGE_META = 'api_key_meta';
const TTL_MS       = 30 * 24 * 60 * 60 * 1000;  // 30일 유효기간 (TTL)
const INACTIVITY_MS = 30 * 60 * 1000;            // 30분 비활성 타이머

const validators = {
  gemini:    (k) => /^AIza[0-9A-Za-z\-_]{35}$/.test(k),
  openai:    (k) => /^sk-[A-Za-z0-9]{20,}$/.test(k),
  anthropic: (k) => /^sk-ant-[A-Za-z0-9\-_]{40,}$/.test(k),
  default:   (k) => k.trim().length >= 10,
};

export const ApiKeyManager = (() => {
  let _key = null;           // 런타임 보안 메모리
  let _timer = null;

  const maskKey = (k) =>
    k.length > 8 ? `${k.slice(0, 4)}${'•'.repeat(12)}${k.slice(-4)}` : '••••••••';

  const clearKey = () => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_META);
    _key = null;
    clearTimeout(_timer);
  };

  const resetInactivity = () => {
    clearTimeout(_timer);
    _timer = setTimeout(() => { _key = null; }, INACTIVITY_MS);
  };

  const load = (service = 'default') => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      const meta   = JSON.parse(localStorage.getItem(STORAGE_META) ?? '{}');
      if (!stored || !meta.savedAt) return { key: null, status: 'empty' };
      if (Date.now() - meta.savedAt > TTL_MS) {
        clearKey();
        return { key: null, status: 'expired' };
      }
      _key = stored;
      resetInactivity();
      return { key: stored, status: 'ok' };
    } catch {
      clearKey();
      return { key: null, status: 'error' };
    }
  };

  const save = (rawKey, service = 'default') => {
    const key = rawKey.trim();
    const validate = validators[service] ?? validators.default;
    if (!validate(key)) return { ok: false, error: '유효하지 않은 API Key 형식입니다.' };
    try {
      localStorage.setItem(STORAGE_KEY, key);
      localStorage.setItem(STORAGE_META, JSON.stringify({ savedAt: Date.now(), service }));
      _key = key;
      resetInactivity();
      return { ok: true };
    } catch {
      return { ok: false, error: '저장 실패: 브라우저 저장 공간을 확인하세요.' };
    }
  };

  const getKey = () => _key;  // 메모리에서만 반환

  return { load, save, clearKey, getKey, maskKey };
})();
