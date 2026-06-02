// ==================================================================
// ⚠️ [AI 바이브코딩 행동 지침] 
// 이 파일의 스타일, 컴포넌트, 레이아웃 및 캔버스 사용 유무는 임시 사양일 뿐입니다.
// 사용자가 요구사항(예: 다른 DOM 구조 개조, 버튼 액션 재배치, 특정 패널 제거 등)을
// 지시하면 이 파일 구조에 얽매이지 말고 적극적으로 코드를 전면 개조하십시오.
// ==================================================================
// uiController.js — UI 컴포넌트 렌더링 제어 및 애플리케이션 라이프사이클 오케스트레이터

import { ApiKeyManager } from './apiKeyManager.js';
import { SpeechEngine } from './speechEngine.js';
import { GeminiClient } from './geminiClient.js';

document.addEventListener('DOMContentLoaded', () => {
  // --- 1. UI 엘리먼트 ---
  const canvasSection = document.getElementById('canvas-section');
  const chatSection = document.getElementById('chat-section');
  const micBtn = document.getElementById('mic-btn');
  const stopTtsBtn = document.getElementById('stop-tts-btn');

  const chatToggleBtn = document.getElementById('chat-toggle-btn');
  const settingsBtn = document.getElementById('settings-btn');
  const settingsModal = document.getElementById('settings-modal');
  const closeModalBtn = document.getElementById('close-modal-btn');
  
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const chatMessages = document.getElementById('chat-messages');
  const sendBtn = document.getElementById('send-btn');

  const keyForm = document.getElementById('key-form');
  const keyInput = document.getElementById('api-key-input');
  const keyError = document.getElementById('key-error');
  const keyStatus = document.getElementById('key-status');
  const keyMasked = document.getElementById('key-masked');
  const keyDeleteBtn = document.getElementById('key-delete');
  
  const modelSelect = document.getElementById('model-select');

  let chatHistory = [];
  let isResponding = false;

  // ==================================================================
  // 🔌 [실습용 확장 지침 - 코드 모듈 기능 예약]
  // 나중에 사용자가 프롬프트로 "특정 모듈을 켜거나 끄는 토글 기능"의 구현을 요청하면,
  // 아래에 정의된 헬퍼 함수들을 활성화하고 UI 컨트롤 스위치(대시보드 등)와 즉시 매핑하십시오.
  // ==================================================================
  /*
  window.setCanvasVisibility = (visible) => {
    if (visible) {
      canvasSection.classList.remove('hidden-module');
    } else {
      canvasSection.classList.add('hidden-module');
    }
    window.dispatchEvent(new Event('resize'));
  };

  window.setChatVisibility = (visible) => {
    if (visible) {
      chatSection.classList.remove('hidden-module');
    } else {
      chatSection.classList.add('hidden-module');
    }
  };

  window.setVoiceVisibility = (visible) => {
    micBtn.style.display = visible ? 'flex' : 'none';
    if (stopTtsBtn) stopTtsBtn.style.display = visible ? 'flex' : 'none';
  };
  */

  // --- 2. 우측 AI 채팅창 여닫기 (원래 speech-ai-template의 레이아웃 토글 방식) ---
  chatToggleBtn.addEventListener('click', () => {
    chatSection.classList.toggle('open');
    chatToggleBtn.classList.toggle('open');
  });

  // --- 3. 설정 모달 (API 키 설정창) 관리 ---
  const openModal = () => settingsModal.classList.remove('hidden');
  const closeModal = () => settingsModal.classList.add('hidden');

  settingsBtn.addEventListener('click', openModal);
  closeModalBtn.addEventListener('click', closeModal);
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) closeModal();
  });

  // --- 4. API Key 및 모델 연동 동기화 ---
  const updateKeyUI = () => {
    const { key, status } = ApiKeyManager.load('gemini');
    if (status === 'ok') {
      keyForm.hidden = true;
      keyStatus.hidden = false;
      keyMasked.textContent = ApiKeyManager.maskKey(key);
    } else {
      keyForm.hidden = false;
      keyStatus.hidden = true;
      if (status === 'expired') {
        keyError.textContent = 'API Key가 만료되었습니다. 다시 입력해 주세요.';
        keyError.hidden = false;
      }
    }
  };

  updateKeyUI();

  keyForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const { ok, error } = ApiKeyManager.save(keyInput.value, 'gemini');
    if (ok) {
      keyInput.value = '';
      keyError.hidden = true;
      updateKeyUI();
    } else {
      keyError.textContent = error;
      keyError.hidden = false;
    }
  });

  keyDeleteBtn.addEventListener('click', () => {
    ApiKeyManager.clearKey();
    keyError.hidden = true;
    updateKeyUI();
  });

  // 모델 로드 및 변경 감지
  const savedModel = localStorage.getItem('selected_ai_model');
  if (savedModel) {
    modelSelect.value = savedModel;
  }
  modelSelect.addEventListener('change', (e) => {
    GeminiClient.setSelectedModel(e.target.value);
  });

  // --- 5. 보이스 엔진(SpeechEngine) 상호작용 바인딩 ---
  
  // 마이크 버튼 클릭 시 음성 인식 시작
  micBtn.addEventListener('click', () => {
    SpeechEngine.stopAll(); // 기존 재생 오디오 중단
    SpeechEngine.startListening();
    micBtn.classList.add('active');
  });

  // TTS 오디오 재생 중단 버튼
  if (stopTtsBtn) {
    stopTtsBtn.addEventListener('click', () => {
      SpeechEngine.stopTTS();
    });
  }

  // 음성 엔진 콜백 정의
  SpeechEngine.on('onSTTEnd', () => {
    micBtn.classList.remove('active');
  });

  SpeechEngine.on('onSpeechResult', (text) => {
    chatInput.value = text;
    chatForm.dispatchEvent(new Event('submit')); // 자동 폼 전송
  });

  SpeechEngine.on('onTTSStart', () => {
    if (window.setBotState) window.setBotState(2); // SPEAKING 상태
    micBtn.classList.add('shift-left');
    if (stopTtsBtn) stopTtsBtn.classList.add('show');
  });

  SpeechEngine.on('onTTSEnd', () => {
    if (window.setBotState) window.setBotState(0); // IDLE 상태
    micBtn.classList.remove('shift-left');
    if (stopTtsBtn) stopTtsBtn.classList.remove('show');
  });

  // --- 6. 메세지 돔(DOM) 동적 주입 및 렌더링 ---
  const addMessage = (text, sender) => {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message');
    
    if (sender === 'user') {
      msgDiv.classList.add('user-message');
    } else if (sender === 'function') {
      msgDiv.classList.add('function-message');
    } else {
      msgDiv.classList.add('ai-message');
    }
    
    // Markdown을 HTML로 파싱하고 DOMPurify를 사용한 강력한 XSS 방어 처리
    const rawHtml = marked.parse(text);
    const safeHtml = DOMPurify.sanitize(rawHtml, {
      ALLOWED_TAGS: ['p', 'ul', 'ol', 'li', 'strong', 'em', 'code', 'pre', 'br', 'a', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote'],
      ALLOWED_ATTR: ['href', 'target', 'class'],
    });

    msgDiv.innerHTML = safeHtml;
    chatMessages.appendChild(msgDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  };

  // 토스트 경고 알림 노출 (채팅창이 닫혀 있을 때 화면 구석 통지용)
  const showToast = (htmlContent) => {
    let toastContainer = document.getElementById('toast-container');
    if (!toastContainer) {
      toastContainer = document.createElement('div');
      toastContainer.id = 'toast-container';
      toastContainer.className = 'toast-container';
      document.body.appendChild(toastContainer);
    }
    
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = htmlContent;
    
    toastContainer.appendChild(toast);
    
    requestAnimationFrame(() => {
      toast.classList.add('show');
    });
    
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 5000);
  };

  // 친근한 사용자 예외 메시지 정렬
  const getFriendlyErrorMessage = (error) => {
    const msg = error.message ? error.message.toLowerCase() : '';
    const status = error.status;

    if (status === 429 || msg.includes('quota') || msg.includes('rate limit')) {
      return `⚠️ **API 호출 제한 초과 (Rate Limit)**\n\n무료 사용량 한도를 초과했습니다. 약 1분 뒤에 다시 시도해 주세요.`;
    }
    
    if (status === 400 || status === 403 || msg.includes('key') || msg.includes('invalid')) {
      return `🔑 **API 키 오류**\n\n입력된 Gemini API Key가 올바르지 않거나 활성화되지 않았습니다. 우측 하단의 **'API 설정'** 버튼을 클릭하여 키를 다시 확인하고 입력해 주세요.`;
    }
    
    if (status === 404 || msg.includes('model') || msg.includes('not found')) {
      return `🤖 **모델 오류**\n\n선택하신 AI 모델을 호출할 수 없거나 존재하지 않는 모델입니다. 'API 설정'에서 모델이 올바르게 지정되었는지 확인해 주세요.`;
    }
    
    if (msg.includes('fetch') || msg.includes('network') || msg.includes('failed to fetch')) {
      return `🌐 **네트워크 연결 오류**\n\n인터넷 연결이 원활하지 않거나 Google API 서버에 접속할 수 없습니다. 네트워크 상태를 확인해 주세요.`;
    }
    
    return `❌ **오류가 발생했습니다**\n\n문제가 지속되면 새로고침을 하거나 API 설정을 확인해 주세요.\n*(상세 정보: ${error.message || error})*`;
  };

  // --- 7. 채팅 폼 서브밋 및 오케스트레이션 루프 전개 ---
  chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isResponding) return;

    // 대화 도중 오디오가 실행 중이면 즉각 중지
    SpeechEngine.stopTTS();

    const text = chatInput.value.trim();
    if (!text) return;

    isResponding = true;
    chatInput.disabled = true;
    if (sendBtn) sendBtn.disabled = true;

    // 봇 비주얼 상태 ➔ WAITING (생각 중)
    if (window.setBotState) window.setBotState(1);

    addMessage(text, 'user');
    chatInput.value = '';

    // 생각 중 로딩 닷 노출
    const loadingDiv = document.createElement('div');
    loadingDiv.classList.add('message', 'ai-message');
    loadingDiv.innerHTML = '<p><em>생각 중</em><span class="loading-dots"><span class="dot">.</span><span class="dot">.</span><span class="dot">.</span></span></p>';
    chatMessages.appendChild(loadingDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    // 히스토리 적재
    chatHistory.push({
      role: 'user',
      parts: [{ text: text }]
    });

    try {
      // Function Call 발생 콜백 정의 (화면에 실행 함수명 렌더링)
      const onFunctionTriggered = (name, args) => {
        let argsString = '';
        if (args && Object.keys(args).length > 0) {
          argsString = Object.entries(args)
            .map(([k, v]) => `${k}: ${v}`)
            .join(', ');
        }
        addMessage(`\`${name}(${argsString})\``, 'function');
      };

      // 대화 루프 실행
      const finalResponse = await GeminiClient.processConversation(chatHistory, onFunctionTriggered);

      // 생각 중 로딩 제거
      if (chatMessages.contains(loadingDiv)) {
        chatMessages.removeChild(loadingDiv);
      }

      // 최종 텍스트 답변 출력
      addMessage(finalResponse, 'ai');

      // 마크다운 문자를 발음하기 쉽도록 태그 소거 후 TTS 재생 요청
      const textStripper = document.createElement('div');
      textStripper.innerHTML = marked.parse(finalResponse);
      const speechReadyText = textStripper.textContent || textStripper.innerText || "";
      
      SpeechEngine.speak(speechReadyText);

    } catch (error) {
      console.error(error);
      if (chatMessages.contains(loadingDiv)) {
        chatMessages.removeChild(loadingDiv);
      }
      
      const friendlyMsg = getFriendlyErrorMessage(error);
      addMessage(friendlyMsg, 'ai');

      // 채팅 패널이 꺼져있을 땐 토스트 경고 알림 노출
      if (!chatSection.classList.contains('open')) {
        const rawHtml = marked.parse(friendlyMsg);
        const safeHtml = DOMPurify.sanitize(rawHtml, {
          ALLOWED_TAGS: ['p', 'strong', 'em', 'br'],
        });
        showToast(safeHtml);
      }

      // 비상 오류 복귀 ➔ IDLE 상태
      if (window.setBotState) window.setBotState(0);
    } finally {
      isResponding = false;
      chatInput.disabled = false;
      if (sendBtn) sendBtn.disabled = false;
      
      if (chatSection.classList.contains('open')) {
        chatInput.focus();
      }
    }
  });

});
