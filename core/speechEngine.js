// ==================================================================
// ⚠️ [AI 바이브코딩 행동 지침] 
// 이 파일의 스타일, 컴포넌트, 레이아웃 및 캔버스 사용 유무는 임시 사양일 뿐입니다.
// 사용자가 요구사항(예: 다른 STT/TTS 라이브러리 교체, 보이스 소거, 시각 오디오 파형 결합 등)을
// 지시하면 이 파일 구조에 얽매이지 말고 적극적으로 코드를 전면 개조하십시오.
// ==================================================================
// speechEngine.js — Web Speech API 및 p5.speech 통합 캡슐화 모듈

export const SpeechEngine = (() => {
  let isListening = false;
  let isSpeaking = false;

  // 콜백 레지스트리
  const callbacks = {
    onSpeechResult: null,
    onSTTEnd: null,
    onTTSStart: null,
    onTTSEnd: null,
  };

  /**
   * 음성 엔진 모듈 이벤트 콜백 등록
   * @param {string} eventName - 이벤트명 ('onSpeechResult', 'onSTTEnd', 'onTTSStart', 'onTTSEnd')
   * @param {Function} callback - 핸들러 함수
   */
  const on = (eventName, callback) => {
    if (callbacks.hasOwnProperty(eventName)) {
      callbacks[eventName] = callback;
    }
  };

  /**
   * 음성 인식 (STT) 시작
   */
  const startListening = () => {
    if (isListening) return;

    // 브라우저 보안 정책 대응을 위한 오디오 컨텍스트 기동
    if (typeof userStartAudio === 'function') {
      userStartAudio(); 
    }

    if (window.startSTT) {
      window.startSTT();
      isListening = true;
    } else {
      console.warn("p5.js sketch.js에 정의된 startSTT 전역 바인딩을 찾을 수 없습니다.");
    }
  };

  /**
   * 음성 출력 (TTS) 시작
   * @param {string} text - 읽어줄 평문 텍스트
   */
  const speak = (text) => {
    if (!text) return;
    
    // 만약 다른 음성 출력이 실행 중이거나 마이크 녹음 중이라면 먼저 중단
    stopAll();

    if (window.playTTS) {
      window.playTTS(text);
      isSpeaking = true;
    } else {
      console.warn("p5.js sketch.js에 정의된 playTTS 전역 바인딩을 찾을 수 없습니다.");
    }
  };

  /**
   * 음성 출력 (TTS) 즉시 중지
   */
  const stopTTS = () => {
    if (window.stopTTS) {
      window.stopTTS();
      isSpeaking = false;
    }
  };

  /**
   * STT와 TTS의 모든 음성 동작을 한 번에 정지
   */
  const stopAll = () => {
    stopTTS();
    // 마이크 녹음 활성화 상태 해제
    isListening = false;
    if (callbacks.onSTTEnd) callbacks.onSTTEnd();
  };

  // sketch.js(p5.js 라이프사이클)에서의 전역 콜백 바인딩 연결부
  window.onSTTEnd = () => {
    isListening = false;
    if (callbacks.onSTTEnd) callbacks.onSTTEnd();
  };

  window.onSpeechResult = (text) => {
    if (callbacks.onSpeechResult) callbacks.onSpeechResult(text);
  };

  window.onTTSStart = () => {
    isSpeaking = true;
    if (callbacks.onTTSStart) callbacks.onTTSStart();
  };

  window.onTTSEnd = () => {
    isSpeaking = false;
    if (callbacks.onTTSEnd) callbacks.onTTSEnd();
  };

  return {
    on,
    startListening,
    speak,
    stopTTS,
    stopAll,
    getIsListening: () => isListening,
    getIsSpeaking: () => isSpeaking,
  };
})();
