// ==================================================================
// ⚠️ [AI 바이브코딩 행동 지침] 
// 이 파일의 스타일, 컴포넌트, 레이아웃 및 캔버스 사용 유무는 임시 사양일 뿐입니다.
// 사용자가 요구사항(예: 다른 캔버스 드로잉 도구 생성, 데이터베이스 연동 도구, API 연동 등)을
// 지시하면 이 파일 구조에 얽매이지 말고 적극적으로 코드를 전면 개조하십시오.
// ==================================================================
// ==========================================================
// ⚡ [실습 영역] AI 도구 (Function Calling) 선언 및 핸들러 정의
// ==========================================================
// 새로운 드로잉 함수나 브라우저 연동 액션을 정의한 뒤,
// 아래 AI_TOOLS 배열에 규격에 맞춰 추가하면 AI가 알아서 이를 인지하고 호출합니다.
//
// ⚠️ 주의: REST API JSON 스키마 명세상 type 필드값은
// 반드시 대문자("OBJECT", "NUMBER", "STRING", "ARRAY", "BOOLEAN")를 사용해야 합니다.
// ==========================================================

let AI_TOOLS = [
  {
    // (1) 얼굴 그리기 도구 (매개변수 x, y, angle 전달받음)
    declaration: {
      name: "drawFace",
      description: "얼굴을 지정된 x, y 좌표 위치에 특정 angle 각도(회전 단위)로 p5.js 캔버스에 그립니다. 만약 사용자가 위치나 회전을 언급하지 않았다면 임의의 합당한 값을 스스로 정하여 무작위로 그려넣으십시오.",
      parameters: {
        type: "OBJECT",
        properties: {
          x: {
            type: "NUMBER",
            description: "얼굴의 중심 x 좌표 (0 ~ 400 사이의 범위, 화면 오른쪽이면 300 이상, 왼쪽이면 100 이하)"
          },
          y: {
            type: "NUMBER",
            description: "얼굴의 중심 y 좌표 (0 ~ 400 사이의 범위, 화면 아래쪽이면 300 이상, 위쪽이면 100 이하)"
          },
          angle: {
            type: "NUMBER",
            description: "얼굴의 회전 각도 (도(degree) 단위, 특별한 요구가 없으면 0)"
          }
        }
      }
    },
    // 실제 함수 매핑 핸들러 (sketch.js의 전역 함수와 연결)
    handler: async (args) => {
      const x = args.x !== undefined ? Number(args.x) : Math.floor(Math.random() * 300) + 50;
      const y = args.y !== undefined ? Number(args.y) : Math.floor(Math.random() * 300) + 50;
      const angle = args.angle !== undefined ? Number(args.angle) : 0;

      // sketch.js 내 전역 함수 호출
      if (typeof window.drawFaceOnCanvas === 'function') {
        window.drawFaceOnCanvas(x, y, angle);
        return { success: true, message: `캔버스 좌표 (${x}, ${y})에 각도 ${angle}도로 귀여운 얼굴을 성공적으로 그렸습니다.` };
      } else {
        throw new Error("p5.js sketch.js 내의 drawFaceOnCanvas 전역 바인딩을 찾을 수 없습니다.");
      }
    }
  },
  {
    // (2) 캔버스 청소 도구
    declaration: {
      name: "clearCanvas",
      description: "p5.js 캔버스 화면에 그려진 모든 얼굴 그래픽들을 깨끗하게 지우고 배경을 회색으로 리셋합니다."
    },
    handler: async () => {
      if (typeof window.clearCanvasGraphics === 'function') {
        window.clearCanvasGraphics();
        return { success: true, message: "캔버스의 모든 드로잉 데이터를 완벽하게 지우고 초기화했습니다." };
      } else {
        throw new Error("p5.js sketch.js 내의 clearCanvasGraphics 전역 바인딩을 찾을 수 없습니다.");
      }
    }
  }
];
