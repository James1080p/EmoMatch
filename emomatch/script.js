// ---------------------------------------------------------------
// EmoMatch — cabine de expressões
// Detecta a expressão facial via câmera (face-api.js) e compara
// com o emoji-alvo de cada um dos 10 níveis, dentro de 60 segundos.
// ---------------------------------------------------------------

const MODEL_URL = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model";
const GAME_DURATION = 60; // segundos para completar os 10 níveis
const MATCH_THRESHOLD = 0.55; // confiança mínima para considerar "acerto"
const LOCK_DURATION = 700; // ms de pausa após um acerto, antes do próximo emoji

// Cada nível mostra um emoji diferente, mapeado para uma das 7
// expressões que o face-api.js consegue reconhecer.
const LEVELS = [
  { emoji: "😀", expr: "happy",     label: "feliz" },
  { emoji: "😲", expr: "surprised", label: "surpreso" },
  { emoji: "😢", expr: "sad",       label: "triste" },
  { emoji: "😠", expr: "angry",     label: "bravo" },
  { emoji: "😨", expr: "fearful",   label: "com medo" },
  { emoji: "😆", expr: "happy",     label: "feliz" },
  { emoji: "😡", expr: "angry",     label: "bravo" },
  { emoji: "😭", expr: "sad",       label: "triste" },
  { emoji: "🤢", expr: "disgusted", label: "nojo" },   // penúltimo
  { emoji: "😐", expr: "neutral",   label: "neutro" },
];

const EXPR_PT = {
  neutral: "neutro",
  happy: "feliz",
  sad: "triste",
  angry: "bravo",
  fearful: "com medo",
  disgusted: "nojo",
  surprised: "surpreso",
};

// ---------------------------------------------------------------
// referências de elementos
// ---------------------------------------------------------------
const playBtn = document.getElementById("btn-play");
const exitBtn = document.getElementById("btn-exit");
const loadingNote = document.getElementById("loading-note");

const video = document.getElementById("video");
const targetEl = document.getElementById("target-emoji");
const targetBadge = document.getElementById("target-badge");
const levelEl = document.getElementById("hud-level");
const timerEl = document.getElementById("hud-timer");
const detectLabel = document.getElementById("detect-label");
const detectFill = document.getElementById("detect-fill");
const flashEl = document.getElementById("flash-correct");
const liveRegion = document.getElementById("live-region");

const loseLevelEl = document.getElementById("lose-level");
const exitOverlay = document.getElementById("exit-overlay");

const fwCanvas = document.getElementById("fireworks");

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------------------------------------------------------------
// estado do jogo
// ---------------------------------------------------------------
const state = {
  level: 0,
  timeLeft: GAME_DURATION,
  running: false,
  locked: false,
  stream: null,
  gameTimerId: null,
  detectTimerId: null,
  modelsReady: false,
};

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");
}

// ---------------------------------------------------------------
// carregamento dos modelos de IA (uma vez, ao abrir a página)
// ---------------------------------------------------------------
async function loadModels() {
  await Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
    faceapi.nets.faceLandmark68TinyNet.loadFromUri(MODEL_URL),
    faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL),
  ]);
}

loadingNote.textContent = "Carregando modelos de IA...";
playBtn.disabled = true;

loadModels()
  .then(() => {
    state.modelsReady = true;
    playBtn.disabled = false;
    loadingNote.textContent = "Tudo pronto! Permita o acesso à câmera para jogar.";
  })
  .catch((err) => {
    console.error(err);
    loadingNote.textContent = "Não foi possível carregar a IA. Verifique sua conexão e recarregue a página.";
  });

// ---------------------------------------------------------------
// fluxo principal
// ---------------------------------------------------------------
playBtn.addEventListener("click", startGame);

async function startGame() {
  if (!state.modelsReady) return;

  try {
    state.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user" },
      audio: false,
    });
  } catch (err) {
    console.error(err);
    loadingNote.textContent = "Não foi possível acessar a câmera. Permita o acesso e tente novamente.";
    return;
  }

  video.srcObject = state.stream;

  state.level = 0;
  state.timeLeft = GAME_DURATION;
  state.running = true;
  state.locked = false;

  timerEl.classList.remove("urgent");
  updateHUD();
  setTargetEmoji();
  showScreen("screen-game");
  announce("Jogo iniciado. Nível 1 de 10.");

  state.gameTimerId = setInterval(tickTimer, 1000);
  state.detectTimerId = setInterval(detectExpression, 350);
}

function tickTimer() {
  state.timeLeft -= 1;
  timerEl.textContent = String(Math.max(state.timeLeft, 0)).padStart(2, "0");
  if (state.timeLeft <= 10) timerEl.classList.add("urgent");
  if (state.timeLeft <= 0) endGame("lose");
}

function updateHUD() {
  levelEl.textContent = String(state.level + 1).padStart(2, "0");
  timerEl.textContent = String(state.timeLeft).padStart(2, "0");
}

function setTargetEmoji() {
  targetEl.textContent = LEVELS[state.level].emoji;
}

// ---------------------------------------------------------------
// detecção de expressão facial
// ---------------------------------------------------------------
async function detectExpression() {
  if (!state.running || state.locked) return;
  if (video.readyState < 2) return;

  let result;
  try {
    result = await faceapi
      .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 }))
      .withFaceLandmarks(true)
      .withFaceExpressions();
  } catch (err) {
    return;
  }

  if (!result) {
    detectLabel.textContent = "rosto não encontrado";
    detectFill.style.width = "0%";
    return;
  }

  const top = result.expressions.asSortedArray()[0];
  detectLabel.textContent = EXPR_PT[top.expression] || top.expression;
  detectFill.style.width = `${Math.round(top.probability * 100)}%`;

  if (top.expression === LEVELS[state.level].expr && top.probability >= MATCH_THRESHOLD) {
    handleCorrect();
  }
}

function handleCorrect() {
  state.locked = true;

  // efeito visual de acerto
  flashEl.classList.remove("show");
  requestAnimationFrame(() => flashEl.classList.add("show"));
  targetBadge.classList.remove("pop");
  requestAnimationFrame(() => targetBadge.classList.add("pop"));

  state.level += 1;

  if (state.level >= LEVELS.length) {
    endGame("win");
    return;
  }

  updateHUD();
  announce(`Acertou! Nível ${state.level + 1} de ${LEVELS.length}.`);

  setTimeout(() => {
    setTargetEmoji();
    state.locked = false;
  }, LOCK_DURATION);
}

// ---------------------------------------------------------------
// fim de jogo
// ---------------------------------------------------------------
function endGame(result) {
  state.running = false;
  clearInterval(state.gameTimerId);
  clearInterval(state.detectTimerId);
  stopCamera();

  if (result === "lose") {
    loseLevelEl.textContent = state.level;
    showScreen("screen-lose");
    announce(`Tempo esgotado. Você completou ${state.level} de ${LEVELS.length} níveis.`);
  } else {
    showScreen("screen-win");
    announce("Parabéns! Você completou todos os níveis.");
    startFireworks();
  }
}

function stopCamera() {
  if (state.stream) {
    state.stream.getTracks().forEach((t) => t.stop());
    state.stream = null;
  }
  video.srcObject = null;
}

function resetToHome() {
  stopFireworks();
  showScreen("screen-home");
}

function announce(msg) {
  liveRegion.textContent = msg;
}

// ---------------------------------------------------------------
// navegação por teclado: espaço volta para a tela inicial
// ---------------------------------------------------------------
window.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    const lose = document.getElementById("screen-lose").classList.contains("active");
    const win = document.getElementById("screen-win").classList.contains("active");
    if (lose || win) {
      e.preventDefault();
      resetToHome();
    }
  }
});

// ---------------------------------------------------------------
// botão sair
// ---------------------------------------------------------------
exitBtn.addEventListener("click", () => {
  window.close();
  // se o navegador não permitir fechar a aba (comportamento padrão
  // para abas que não foram abertas via script), mostra um aviso.
  setTimeout(() => {
    exitOverlay.classList.add("show");
  }, 150);
});

// ---------------------------------------------------------------
// fogos de artifício (tela de vitória)
// ---------------------------------------------------------------
let fwCtx = null;
let fwParticles = [];
let fwAnimId = null;
let fwBurstTimer = null;
let fwActive = false;

function resizeFireworksCanvas() {
  fwCanvas.width = fwCanvas.clientWidth;
  fwCanvas.height = fwCanvas.clientHeight;
}

function startFireworks() {
  resizeFireworksCanvas();
  fwCtx = fwCanvas.getContext("2d");
  fwParticles = [];
  fwActive = true;

  spawnBurst();

  if (!reducedMotion) {
    fwBurstTimer = setInterval(() => {
      if (fwActive) spawnBurst();
    }, 650);
    fwLoop();
  }
}

function spawnBurst() {
  const cx = Math.random() * fwCanvas.width;
  const cy = Math.random() * fwCanvas.height * 0.6;
  const colors = ["#ff5a5f", "#ffd23f", "#3ddc97", "#2b1b4d"];
  const color = colors[Math.floor(Math.random() * colors.length)];
  const count = reducedMotion ? 0 : 28;

  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count;
    const speed = 1.5 + Math.random() * 2.5;
    fwParticles.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 60 + Math.random() * 20,
      color,
    });
  }
}

function fwLoop() {
  if (!fwActive) return;
  fwCtx.clearRect(0, 0, fwCanvas.width, fwCanvas.height);

  fwParticles.forEach((p) => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.04;
    p.life -= 1;
    fwCtx.globalAlpha = Math.max(p.life / 80, 0);
    fwCtx.fillStyle = p.color;
    fwCtx.beginPath();
    fwCtx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    fwCtx.fill();
  });
  fwCtx.globalAlpha = 1;

  fwParticles = fwParticles.filter((p) => p.life > 0);
  fwAnimId = requestAnimationFrame(fwLoop);
}

function stopFireworks() {
  fwActive = false;
  if (fwAnimId) cancelAnimationFrame(fwAnimId);
  if (fwBurstTimer) clearInterval(fwBurstTimer);
  fwAnimId = null;
  fwBurstTimer = null;
  fwParticles = [];
  if (fwCtx) fwCtx.clearRect(0, 0, fwCanvas.width, fwCanvas.height);
}

window.addEventListener("resize", () => {
  if (document.getElementById("screen-win").classList.contains("active")) {
    resizeFireworksCanvas();
  }
});
