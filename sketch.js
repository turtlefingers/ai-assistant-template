// ==================================================================
// ⚠️ [AI 바이브코딩 행동 지침] 
// 이 파일의 스타일, 컴포넌트, 레이아웃 및 캔버스 사용 유무는 임시 사양일 뿐입니다.
// 사용자가 요구사항(예: 캔버스 제거, p5.js 대신 Three.js 교체, 다른 도형 애니메이션 구성 등)을
// 지시하면 이 파일 구조에 얽매이지 말고 적극적으로 코드를 전면 개조하십시오.
// ==================================================================
// ==================================================================
// 🎨 AI 상태 비주얼 애니메이션 및 실습 캔버스 드로잉 통합 엔진 (p5.js)
// ==================================================================

// --- 1. 상태 및 비주얼 제어 변수 ---
let botState = 0; // 0: 대기 (IDLE) / 듣기 (LISTENING), 1: 생각 중 (WAITING), 2: 말하기 (SPEAKING)
let isListening = false;

// 모핑(Morphing)을 위한 정점(Vertex) 좌표 배열 (120개의 동일 크기 배열로 부드러운 모핑 수행)
let circlePts = [], trianglePts = [], squarePts = [], starPts = [];
let currentPts = []; // 매 프레임 실시간 보간되는 정점 좌표들

let currentColor, targetColor;
let idleColor, listenColor, waitColor, speakColor;
let currentScale = 1.0, targetScale = 1.0;
let rotationAngle = 0;

// 말하기(SPEAKING) 전용 쫀득한 찌그러짐(Squash & Stretch) 바운싱 변수
let bounceTimer = 0;
let isWideState = false;
let startSquashX = 0, startSquashY = 0;
let targetSquashX = 0, targetSquashY = 0;
let currentSquashX = 0, currentSquashY = 0;
let currentDuration = 200; // 랜덤 프레임 속도 (ms)

// --- 2. 실습 드로잉 수집 어레이 (Function Calling 타겟) ---
let drawnFaces = [];

// --- 3. 브라우저 Web Speech 엔진 연동 인스턴스 ---
let speechRec;
let speechTTS;
let mic;

function setup() {
  // 모듈의 유연한 조정을 위해 canvas-container 부모 밑에 캔버스 부착
  let canvas = createCanvas(windowWidth, windowHeight);
  canvas.parent('canvas-container');
  
  // 프리미엄 HSL 기반 다채로운 상태 테마 색상 설정
  idleColor = color('#10b981');   // 초록색 (IDLE)
  listenColor = color('#06b6d4'); // 하늘색 (LISTENING)
  waitColor = color('#f43f5e');   // 핫핑크 (WAITING)
  speakColor = color('#eab308');  // 황금노랑 (SPEAKING)
  
  currentColor = idleColor;
  targetColor = idleColor;
  
  // 모핑 다각형 생성 (반지름 120 단위)
  circlePts = getCirclePoints(120);
  trianglePts = getRadialPolygonPoints(3, 120, -HALF_PI); // 삼각 꼭지 위로 고정
  squarePts = getRadialPolygonPoints(4, 120, -Math.PI * 0.75);
  starPts = getRadialStarPoints(12, 70, 130, -HALF_PI); // 12 꼭지점 부드러운 별 모양
  
  // 기본 정점 세팅
  for (let i = 0; i < 120; i++) {
    currentPts.push(circlePts[i].copy());
  }

  // 마이크 음량 감지
  mic = new p5.AudioIn();
  mic.start();
  
  // STT 설정 (전역 Speech Engine과 상호 통신)
  speechRec = new p5.SpeechRec('ko-KR', gotSpeechResult);
  speechRec.continuous = false;
  speechRec.interimResults = false;
  speechRec.onEnd = () => {
    isListening = false;
    if (typeof window.onSTTEnd === 'function') window.onSTTEnd();
  };
  
  // TTS 설정
  speechTTS = new p5.Speech();
  speechTTS.setLang('ko-KR');
  speechTTS.onStart = () => { if (typeof window.onTTSStart === 'function') window.onTTSStart(); };
  speechTTS.onEnd = () => { if (typeof window.onTTSEnd === 'function') window.onTTSEnd(); };
}

function windowResized() {
  // 브라우저 탭 크기 조절에 상응한 해상도 갱신
  resizeCanvas(windowWidth, windowHeight);
}

// 음성 수집 완료 이벤트 분배
function gotSpeechResult() {
  if (speechRec.resultValue) {
    let text = speechRec.resultString;
    if (typeof window.onSpeechResult === 'function') window.onSpeechResult(text);
  }
}

// ==================================================================
// 🔄 메인 렌더링 루프
// ==================================================================
function draw() {
  clear(); // 뒷배경 투명화 처리
  
  // 1. 실습 영역: Function Calling을 통해 수집된 얼굴 목록 먼저 드로잉
  for (let i = 0; i < drawnFaces.length; i++) {
    let f = drawnFaces[i];
    drawSingleFace(f.x, f.y, f.angle);
  }

  // 2. 비주얼 상태 기계 파라미터 보간 연산
  updateStateLogic();
  
  // 3. 상태 기계 봇 형태 모핑 렌더링
  drawMorphingShape();
}

// ==================================================================
// 🧩 상태 제어 및 이징(Easing) 수식
// ==================================================================
function updateStateLogic() {
  let targetPts = circlePts;
  
  if (botState === 0) {
    // [IDLE 및 LISTENING]
    targetPts = circlePts;
    
    if (isListening) {
      targetPts = starPts; // 파동 반응형 별 모양
      targetColor = listenColor;
      let vol = mic.getLevel();
      // 오디오 볼륨에 연동하여 0.6에서 최대 1.3배까지 크기 조절
      targetScale = constrain(0.6 + vol * 15.0, 0.6, 1.3);
    } else {
      targetColor = idleColor;
      targetScale = 0.7; // 대기 기본 축소 크기
    }
    rotationAngle = 0;
    
  } else if (botState === 1) {
    // [WAITING - 생각 중 회전 삼각형]
    targetPts = trianglePts;
    targetColor = waitColor;
    rotationAngle += 0.025; 
    targetScale = 0.7;
    
  } else if (botState === 2) {
    // [SPEAKING - 쫀득하게 바운싱하는 둥근 사각형]
    targetPts = squarePts;
    targetColor = speakColor;
    rotationAngle = 0;
    targetScale = 0.7;
    
    updateSpeakingAnimation(); 
  }
  
  // 대기나 생각 중일 때는 찌그러짐 소거
  if (botState !== 2) {
    currentSquashX = lerp(currentSquashX, 0, 0.15);
    currentSquashY = lerp(currentSquashY, 0, 0.15);
  }
  
  // 색상 및 크기 보간
  currentColor = lerpColor(currentColor, targetColor, 0.08);
  currentScale = lerp(currentScale, targetScale, 0.12);
  
  // 정점 보간
  for (let i = 0; i < 120; i++) {
    currentPts[i].lerp(targetPts[i], 0.08);
  }
}

// 말하기 바운싱 루프
function updateSpeakingAnimation() {
  bounceTimer += deltaTime;
  
  if (bounceTimer > currentDuration) {
    bounceTimer = 0;
    currentDuration = random(160, 280); // 가변 이징
    isWideState = !isWideState;
    
    startSquashX = targetSquashX;
    startSquashY = targetSquashY;
    
    if (isWideState) {
      targetSquashX = random(0.25, 0.45);
      targetSquashY = random(-0.4, -0.2);
    } else {
      targetSquashX = random(-0.4, -0.2);
      targetSquashY = random(0.25, 0.45);
    }
  }
  
  let t = constrain(bounceTimer / currentDuration, 0, 1);
  let easedT = easeInOutCubic(t);
  currentSquashX = lerp(startSquashX, targetSquashX, easedT);
  currentSquashY = lerp(startSquashY, targetSquashY, easedT);
}

// 모핑 도형 실제 캔버스 드로잉
function drawMorphingShape() {
  push();
  // 캔버스 중앙보다 살짝 위쪽에 봇 캐릭터 위치 고정 (드로잉 영역 확보)
  translate(width / 2, height / 2 - 40); 
  rotate(rotationAngle);
  scale(currentScale);
  
  fill(currentColor);
  noStroke();
  
  beginShape();
  for (let i = 0; i < 120; i++) {
    let v = currentPts[i].copy();
    v.x *= (1.0 + currentSquashX);
    v.y *= (1.0 + currentSquashY);
    vertex(v.x, v.y);
  }
  endShape(CLOSE);
  pop();
}

// ==================================================================
// 🎨 실습용 단일 얼굴 드로잉 함수 (face)
// ==================================================================
function drawSingleFace(x, y, angle) {
  push();
  // 사용자가 전달한 좌표 기준으로 드로잉 오프셋 설정
  translate(x, y);
  scale(0.35); // 적합하게 축소
  rotate(radians(angle));

  // 귀
  fill("#f59e0b"); // 황색 오렌지
  noStroke();
  ellipse(-130, 20, 60, 60);
  ellipse(130, 20, 60, 60);

  // 얼굴 외곽
  fill("#fbbf24"); // 밝은 황색
  ellipse(0, 0, 260, 260);

  // 눈 흰자
  fill("#ffffff");
  ellipse(-50, 0, 80, 80);
  ellipse(50, 0, 80, 80);

  // 눈동자
  fill("#dc2626"); // 붉은 눈동자
  ellipse(-50, 0, 40, 50);
  ellipse(50, 0, 40, 50);

  fill("#ffffff");
  ellipse(-50, 0, 10, 15);
  ellipse(50, 0, 10, 15);

  // 웃는 입 (Arc)
  noFill();
  stroke("#b91c1c");
  strokeWeight(6);
  arc(0, 40, 100, 80, radians(20), radians(160));

  // 코
  noStroke();
  fill("#d97706");
  ellipse(0, 15, 25, 12);

  // 양쪽 눈썹
  stroke("#78350f");
  strokeWeight(10);
  line(-80, -50, -20, -55);
  line(80, -50, 20, -55);

  // 귀여운 뾰족 헤어스타일
  noStroke();
  fill("#d97706");
  triangle(0, -170, -60, -100, 60, -100);
  triangle(-80, -150, -100, -80, 0, -100);
  triangle(80, -150, 100, -80, 0, -100);

  pop();
}

// ==================================================================
// 🛠️ 기하학 및 애니메이션 도구 유틸리티
// ==================================================================
function getCirclePoints(radius) {
  let pts = [];
  for (let i = 0; i < 120; i++) {
    let angle = map(i, 0, 120, 0, TWO_PI) - HALF_PI;
    pts.push(createVector(cos(angle) * radius, sin(angle) * radius));
  }
  return pts;
}

function getRadialPolygonPoints(sides, radius, angleOffset = 0) {
  let pts = [];
  for (let i = 0; i < 120; i++) {
    let theta = map(i, 0, 120, 0, TWO_PI) - HALF_PI;
    let t = theta - angleOffset;
    t = (t % TWO_PI + TWO_PI) % TWO_PI;
    let slice = TWO_PI / sides;
    let p = t % slice;
    let r = (radius * cos(slice / 2)) / cos(p - slice / 2);
    pts.push(createVector(cos(theta) * r, sin(theta) * r));
  }
  return pts;
}

function getRadialStarPoints(points, r1, r2, angleOffset = 0) {
  let pts = [];
  for (let i = 0; i < 120; i++) {
    let theta = map(i, 0, 120, 0, TWO_PI) - HALF_PI;
    let t = theta - angleOffset;
    t = (t % TWO_PI + TWO_PI) % TWO_PI;
    let slice = TWO_PI / (points * 2);
    let p = t % (slice * 2);
    
    if (p > slice) {
      p = slice * 2 - p;
    }
    
    let num = r2 * r1 * sin(slice);
    let den = (r2 - r1 * cos(slice)) * sin(p) + r1 * sin(slice) * cos(p);
    let r = num / den;
    pts.push(createVector(cos(theta) * r, sin(theta) * r));
  }
  return pts;
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

// ==================================================================
// 📡 전역 연동 수신 인터페이스 노출 (API)
// ==================================================================
window.setBotState = function(state) {
  botState = state;
};

window.startSTT = function() {
  if (!isListening) {
    userStartAudio(); // 브라우저 보안 오디오 락 강제 해제
    speechRec.start();
    isListening = true;
  }
};

window.playTTS = function(text) {
  speechTTS.speak(text);
};

window.stopTTS = function() {
  if (speechTTS) {
    speechTTS.stop();
    if (typeof window.onTTSEnd === 'function') {
      window.onTTSEnd();
    }
  }
};

// --- [Function Calling 연동 전역 바인딩] ---
window.drawFaceOnCanvas = function(x, y, angle) {
  drawnFaces.push({ x, y, angle });
};

window.clearCanvasGraphics = function() {
  drawnFaces = [];
};
