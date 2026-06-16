// ==================================================================
// ⚠️ [AI 바이브코딩 행동 지침] 
// 이 파일의 스타일, 컴포넌트, 레이아웃 및 캔버스 사용 유무는 임시 사양일 뿐입니다.
// 사용자가 요구사항(예: 다른 LLM 연동, generationConfig 파라미터 전면 수정, 시스템 지침 구조 변경 등)을
// 지시하면 이 파일 구조에 얽매이지 말고 적극적으로 코드를 전면 개조하십시오.
// ==================================================================
// geminiClient.js — Gemini API HTTP 비동기 연동 및 Function Call 멀티 루프 통신 모듈
// reference-gemini-api-client.md 표준 규격에 따라 설계됨

import { ApiKeyManager } from './apiKeyManager.js';

export const GeminiClient = (() => {
  const MODEL_STORAGE_KEY = 'selected_ai_model';
  const DEFAULT_MODEL = 'gemini-3.5-flash';

  // 동적 시스템 지침(System Instruction) 캐시
  let _systemInstruction = `
    당신은 사용자에게 편리한 도움을 제공하는 인터랙티브 AI 어시스턴트입니다.
    - 친근하고 정중하며 유연한 말투를 사용합니다.
    - 마크다운 스타일을 적절히 활용하여 응답의 가독성을 극대화합니다.
  `.trim();

  /**
   * 시스템 지침(System Instruction) 동적 설정
   * @param {string} text - 새로운 시스템 지침 평문
   */
  const setSystemInstruction = (text) => {
    _systemInstruction = text ? text.trim() : '';
  };

  /**
   * 시스템 지침(System Instruction) 반환
   */
  const getSystemInstruction = () => _systemInstruction;

  /**
   * 현재 사용되도록 선택된 AI 모델명 획득
   */
  const getSelectedModel = () => {
    return localStorage.getItem(MODEL_STORAGE_KEY) || DEFAULT_MODEL;
  };

  /**
   * 사용할 AI 모델 변경 및 로컬 저장소 캐싱
   * @param {string} modelName - 모델 식별자 (예: 'gemini-3.5-flash')
   */
  const setSelectedModel = (modelName) => {
    localStorage.setItem(MODEL_STORAGE_KEY, modelName);
  };

  /**
   * Gemini API에 다이렉트 fetch 통신 요청 수행
   * @param {Array} contents - 시스템을 포함한 전체 대화 내역 (history)
   * @returns {Promise<Object>} API 응답 JSON 객체
   */
  const _fetchGenerateContent = async (contents) => {
    const selectedModel = getSelectedModel();
    const { key } = ApiKeyManager.load('gemini');
    
    if (!key) {
      throw new Error("⚠️ Gemini API Key가 설정되지 않았습니다.\n\n설정 모달을 열어 키를 올바르게 작성하고 저장해 주세요.");
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${key}`;

    // aiTools.js에서 선언된 전역 도구 명세(declaration) 리스트 수집
    const declarations = (typeof AI_TOOLS !== 'undefined' ? AI_TOOLS : [])
      .map(tool => tool.declaration)
      .filter(dec => dec !== undefined);

    const payload = {
      contents: contents,
    };

    // System Instruction이 존재할 경우 최상위 파라미터로 매핑
    if (_systemInstruction) {
      payload.systemInstruction = {
        parts: [{ text: _systemInstruction }]
      };
    }

    // 선언된 Function Calling 도구들이 있다면 tools 배열로 전달
    if (declarations.length > 0) {
      payload.tools = [{ functionDeclarations: declarations }];
    }

    // 창의성 및 포맷 최적화를 위한 generationConfig 설정 기본 포함
    payload.generationConfig = {
      temperature: 1.0, // Gemini 3 최적 기본값
      maxOutputTokens: 2048,
    };

    console.log(">> [Gemini API Request Payload]", { model: selectedModel, payload });

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error(">> [Gemini API Response Error Data]", errorData);
      const errorMessage = errorData.error?.message || "API 호출 도중 오류가 발생했습니다.";
      const err = new Error(errorMessage);
      err.status = response.status;
      throw err;
    }

    const data = await response.json();
    console.log("<< [Gemini API Response Data]", data);
    return data;
  };

  /**
   * 대화 이력을 받아 최종 답변을 도출할 때까지 Function Call 루프를 순회하는 메인 호출 프로세스
   * @param {Array} chatHistory - 전체 대화 이력 배열
   * @param {Function} onFunctionCallTrigger - 함수 호출 발생 시 화면에 로깅 등을 하기 위한 콜백 (name, args) => void
   * @returns {Promise<string>} 최종 텍스트 결과
   */
  const processConversation = async (chatHistory, onFunctionCallTrigger) => {
    let keepLooping = true;
    let loopCount = 0;
    const maxLoops = 5; // 루핑 한도 차단막 (무한 루프 방어)

    while (keepLooping && loopCount < maxLoops) {
      loopCount++;
      console.log(`-- [Function Calling Loop #${loopCount}] 통신을 개시합니다 --`);
      
      const result = await _fetchGenerateContent(chatHistory);
      const candidate = result.candidates?.[0];
      
      if (!candidate) {
        throw new Error("모델로부터 후보(candidates) 응답을 전달받지 못했습니다.");
      }

      const modelContent = candidate.content;
      if (!modelContent || !modelContent.parts) {
        console.warn("모델 응답 내에 parts 구성 요소가 누락되었습니다. 루프를 종료합니다.", candidate);
        break;
      }

      // 1. 모델이 내놓은 응답(중간 단계 포함)을 대화 이력 히스토리에 무조건 누적
      chatHistory.push(modelContent);

      // 2. 모델이 실행을 지시한 함수 호출(functionCall) 파트들을 필터링
      const functionCalls = modelContent.parts.filter(part => part.functionCall);

      if (functionCalls.length > 0) {
        const functionResponseParts = [];

        for (const callPart of functionCalls) {
          const call = callPart.functionCall;
          const functionName = call.name;
          const args = call.args;

          console.log(`⚡ [Gemini Function Call 요청 수신]: 함수 = ${functionName}`, { args });

          // 화면 로깅용 콜백 전달
          if (typeof onFunctionCallTrigger === 'function') {
            onFunctionCallTrigger(functionName, args);
          }

          let functionResult = {};

          try {
            // aiTools.js 전역 목록에서 이름이 매칭되는 핸들러 탐색 및 구동
            const matchedTool = (typeof AI_TOOLS !== 'undefined' ? AI_TOOLS : [])
              .find(t => t.declaration.name === functionName);

            if (matchedTool && typeof matchedTool.handler === 'function') {
              // 실제 로컬 함수 실행 실행
              functionResult = await matchedTool.handler(args);
            } else {
              throw new Error(`로컬 캔버스/도구 목록에 '${functionName}' 대응 핸들러 함수가 정의되어 있지 않습니다.`);
            }
          } catch (err) {
            console.error(`❌ [로컬 함수 런타임 에러]`, err);
            functionResult = { success: false, error: err.message };
          }

          console.log(`✅ [로컬 함수 실행 완료 결과]:`, functionResult);

          // 실행 결과를 REST JSON schema 형태에 맞춰 parts에 임베딩
          functionResponseParts.push({
            functionResponse: {
              name: functionName,
              response: functionResult
            }
          });
        }

        // 3. 함수 실행 결과는 반드시 role: 'user'로 매핑하여 대화 이력에 푸시
        chatHistory.push({
          role: 'user',
          parts: functionResponseParts
        });

        // keepLooping은 계속 true를 유지하여, 함수 실행 결과를 바탕으로 다음 턴을 호출
      } else {
        // 더 이상 모델이 함수 호출을 지시하지 않으면 대화 루프 최종 종결
        keepLooping = false;
        console.log(`-- [최종 응답 수신 완료] 루프를 원활하게 종료합니다 --`);

        const textPart = modelContent.parts.find(part => part.text);
        if (textPart) {
          return textPart.text;
        }
        
        return "요청하신 처리를 안전하게 수행했습니다.";
      }
    }

    throw new Error("⚠️ Function Calling 최대 호출 횟수(5회)를 초과하여 통신이 강제 종료되었습니다.");
  };

  return {
    setSystemInstruction,
    getSystemInstruction,
    getSelectedModel,
    setSelectedModel,
    processConversation,
  };
})();
