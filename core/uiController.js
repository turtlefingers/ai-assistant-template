// uiController.js — UI 컴포넌트 렌더링 제어 및 애플리케이션 라이프사이클 오케스트레이터

import { ApiKeyManager } from './apiKeyManager.js';
import { SpeechEngine } from './speechEngine.js';
import { GeminiClient } from './geminiClient.js';

document.addEventListener('DOMContentLoaded', () => {
  // --- 1. 대시보드 토글러 및 섹션 엘리먼트 ---
  const toggleCanvas = document.getElementById('toggle-canvas');
  const toggleChat = document.getElementById('toggle-chat');
  const toggleVoice = document.getElementById('toggle-voice');
  
  const canvasSection = document.getElementById('canvas-section');
  const chatSection = document.getElementById('chat-section');
  const micBtn = document.getElementById('mic-btn');
  const stopTtsBtn = document.getElementById('stop-tts-btn');

  // --- 2. 기본 UI 엘리먼트 ---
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

  // --- 3. 인터페이스 동적 토글 및 보이게/숨기기 기능 (모듈화 제어) ---
  
  // (1) Canvas 그래픽 UI 토글
  const applyCanvasVisibility = () => {
    if (toggleCanvas.checked) {
      canvasSection.classList.remove('hidden-module');
    } else {
      canvasSection.classList.add('hidden-module');
    }
    // 창 크기 조절 트리거를 강제 전송하여 p5.js 캔버스 리사이즈 유도
    window.dispatchEvent(new Event('resize'));
  };

  // (2) Chat 인터페이스 토글
  const applyChatVisibility = () => {
    if (toggleChat.checked) {
      chatSection.classList.remove('hidden-module');
    } else {
      chatSection.classList.add('hidden-module');
    }
  };

  // (3) 보이스 컨트롤러 인터페이스 토글 (floating 버튼들을 켜고 끔)
  const applyVoiceVisibility = () => {
    if (toggleVoice.checked) {
      micBtn.style.display = 'flex';
      if (stopTtsBtn) stopTtsBtn.style.display = 'flex';
    } else {
      micBtn.style.display = 'none';
      if (stopTtsBtn) stopTtsBtn.style.display = 'none';
    }
  };

  // 이벤트 연결
  toggleCanvas.addEventListener('change', applyCanvasVisibility);
  toggleChat.addEventListener('change', applyChatVisibility);
  toggleVoice.addEventListener('change', applyVoiceVisibility);

  // 초기 상태 로드 및 동기화
  applyCanvasVisibility();
  applyChatVisibility();
  applyVoiceVisibility();

  // --- 4. 설정 모달 (API 키 설정창) 관리 ---
  const openModal = () => settingsModal.classList.remove('hidden');
  const closeModal = () => settingsModal.classList.add('hidden');

  settingsBtn.addEventListener('click', openModal);
  closeModalBtn.addEventListener('click', closeModal);
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) closeModal();
  });

  // --- 5. API Key 및 모델 연동 동기화 ---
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
        keyError.textContent = '보안 만료기간(30일)이 초과되어 키를 안전하게 자동 삭제했습니다. 다시 입력해 주세요.';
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
      showToast("🔑 Gemini API Key가 로컬에 안전하게 보존되었습니다.");
    } else {
      keyError.textContent = error;
      keyError.hidden = false;
    }
  });

  keyDeleteBtn.addEventListener('click', () => {
    ApiKeyManager.clearKey();
    keyError.hidden = true;
    updateKeyUI();
    showToast("🗑️ 로컬 저장소의 API Key와 타임스탬프 메타데이터를 전면 삭제했습니다.");
  });

  // 모델 로드 및 변경 감지
  modelSelect.value = GeminiClient.getSelectedModel();
  modelSelect.addEventListener('change', (e) => {
    GeminiClient.setSelectedModel(e.target.value);
    showToast(`🤖 활성 모델을 **${e.target.value}**로 전환했습니다.`);
  });

  // --- 6. 보이스 엔진(SpeechEngine) 상호작용 바인딩 ---
  
  // 마이크 버튼 액션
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

  // --- 7. 메세지 돔(DOM) 동적 주입 및 렌더링 ---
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

  // 토스트 경고 알림 노출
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
    toast.innerHTML = marked.parseInline(htmlContent);
    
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
      return `⚠️ **API 호출 할당량 초과 (Rate Limit)**\n\n무료 사용 제한 한도에 도달했습니다. 1분 뒤에 다시 시도해 주세요.`;
    }
    
    if (status === 400 || status === 403 || msg.includes('key') || msg.includes('invalid')) {
      return `🔑 **API Key 설정 오류**\n\n작성하신 Gemini API Key가 잘못되었거나 활성화되지 않았습니다. 우측 하단의 **'API 설정'** 패널에서 키를 확인해 주세요.`;
    }
    
    if (status === 404 || msg.includes('model') || msg.includes('not found')) {
      return `🤖 **호출 모델 매핑 오류**\n\n선택한 AI 모델을 연동할 수 없습니다. 활성 모델 리스트를 재조정해 주세요.`;
    }
    
    if (msg.includes('fetch') || msg.includes('network') || msg.includes('failed to fetch')) {
      return `🌐 **네트워크 통신 불량**\n\n인터넷 망에 연결되어 있지 않거나 구글 서버 도메인 접근이 차단되었습니다.`;
    }
    
    return `❌ **오류가 발생했습니다**\n\n*(정보: ${error.message || error})*`;
  };

  // --- 8. 채팅 폼 서브밋 및 오케스트레이션 루프 전개 ---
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
        addMessage(`⚡ 실행 도구: \`${name}(${argsString})\``, 'function');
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
      if (canvasSection.classList.contains('full-screen') || chatSection.classList.contains('hidden-module')) {
        showToast(friendlyMsg);
      }

      // 비상 오류 복귀 ➔ IDLE 상태
      if (window.setBotState) window.setBotState(0);
    } finally {
      isResponding = false;
      chatInput.disabled = false;
      if (sendBtn) sendBtn.disabled = false;
      
      if (toggleChat.checked) {
        chatInput.focus();
      }
    }
  });

});
