'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

// Skins visuales: cada una trae su paleta (indices 1-8, ver PIECES) y su drawBlock.
// El drawBlock global delega en la skin activa (currentSkin).
let currentSkin = 'retro';

// Trazo de rectangulo con esquinas redondeadas (arcTo, sin depender de roundRect).
function roundedRectPath(context, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

const SKINS = {
  // Bloques cuadrados, colores planos (estilo original).
  retro: {
    label: 'Retro',
    colors: [
      null,
      '#4dd0e1', // I - cyan
      '#ffd54f', // O - yellow
      '#ba68c8', // T - purple
      '#81c784', // S - green
      '#e57373', // Z - red
      '#90caf9', // J - pale blue
      '#ffb74d', // L - orange
      '#9e9e9e', // N - tuerca (gris metálico)
    ],
    drawBlock(context, x, y, colorIndex, size, alpha) {
      context.globalAlpha = alpha ?? 1;
      context.fillStyle = SKINS.retro.colors[colorIndex];
      context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
      // highlight
      context.fillStyle = 'rgba(255,255,255,0.12)';
      context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
      context.globalAlpha = 1;
    },
  },

  // Fondo negro (ver style.css), colores brillantes y glow con shadowBlur.
  neon: {
    label: 'Neon',
    colors: [
      null,
      '#00f0ff', // I - cyan
      '#fff200', // O - yellow
      '#d046ff', // T - purple
      '#39ff14', // S - green
      '#ff2d55', // Z - red
      '#3d7bff', // J - blue
      '#ff8a00', // L - orange
      '#cfd8dc', // N - tuerca (gris metálico brillante)
    ],
    drawBlock(context, x, y, colorIndex, size, alpha) {
      const color = SKINS.neon.colors[colorIndex];
      const a = alpha ?? 1;
      const px = x * size + 2;
      const py = y * size + 2;
      const s = size - 4;
      // relleno tenue, sin sombra
      context.globalAlpha = a * 0.35;
      context.fillStyle = color;
      context.fillRect(px, py, s, s);
      // contorno brillante con glow
      context.globalAlpha = a;
      context.shadowColor = color;
      context.shadowBlur = Math.round(size * 0.4);
      context.strokeStyle = color;
      context.lineWidth = Math.max(1, Math.round(size / 15));
      context.strokeRect(px, py, s, s);
      // resetear para no contaminar el resto del dibujo
      context.shadowBlur = 0;
      context.shadowColor = 'rgba(0,0,0,0)';
      context.globalAlpha = 1;
    },
  },

  // Colores suaves y esquinas redondeadas simuladas con path.
  pastel: {
    label: 'Pastel',
    colors: [
      null,
      '#a8e6ef', // I - cyan
      '#fff1a8', // O - yellow
      '#d7b8f0', // T - purple
      '#b5ead7', // S - green
      '#ffb3ba', // Z - red
      '#b5d0ff', // J - blue
      '#ffd6a5', // L - orange
      '#b8c4cc', // N - tuerca (gris perla)
    ],
    drawBlock(context, x, y, colorIndex, size, alpha) {
      const a = alpha ?? 1;
      const px = x * size + 1;
      const py = y * size + 1;
      const s = size - 2;
      const r = Math.round(size * 0.27);
      context.globalAlpha = a;
      roundedRectPath(context, px, py, s, s, r);
      context.fillStyle = SKINS.pastel.colors[colorIndex];
      context.fill();
      // brillo suave arriba a la izquierda
      const hx = size * 0.17;
      const hh = Math.max(1, size * 0.13);
      roundedRectPath(context, px + hx, py + hh, s - 2 * hx, hh, hh / 2);
      context.fillStyle = 'rgba(255,255,255,0.5)';
      context.fill();
      // borde sutil para que se lea tambien sobre el fondo claro (y el fantasma, que
      // con alpha 0.2 se perderia sobre el fondo claro, queda marcado por el contorno)
      context.globalAlpha = Math.min(1, a * 2.5);
      context.strokeStyle = 'rgba(70,70,110,0.35)';
      context.lineWidth = 1;
      roundedRectPath(context, px + 0.5, py + 0.5, s - 1, s - 1, r - 0.5);
      context.stroke();
      context.globalAlpha = 1;
    },
  },

  // Textura de "pixeles" sobre cada bloque: bisel claro/oscuro + dither + borde de 1px.
  pixel: {
    label: 'Pixel art',
    colors: [
      null,
      '#1fb8d4', // I - cyan
      '#f2c200', // O - yellow
      '#a040c0', // T - purple
      '#3cae3c', // S - green
      '#d83a3a', // Z - red
      '#3d78d8', // J - blue
      '#e8800c', // L - orange
      '#8a8f98', // N - tuerca (gris metálico)
    ],
    drawBlock(context, x, y, colorIndex, size, alpha) {
      const area = size - 2;
      const n = Math.min(7, area);                 // grilla de n x n "pixeles"
      const u = Math.max(1, Math.floor(area / n)); // lado de cada pixel
      const off = Math.floor((area - u * n) / 2);  // centrar si no divide justo
      const px = x * size + 1;
      const py = y * size + 1;
      context.globalAlpha = alpha ?? 1;
      context.fillStyle = SKINS.pixel.colors[colorIndex];
      context.fillRect(px, py, area, area);
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          let shade;
          if (i === 0 || j === 0) shade = 'rgba(255,255,255,0.38)';          // bisel claro
          else if (i === n - 1 || j === n - 1) shade = 'rgba(0,0,0,0.32)';   // bisel oscuro
          else if ((i + j) % 2 === 0) shade = 'rgba(255,255,255,0.13)';      // dither claro
          else shade = 'rgba(0,0,0,0.10)';                                    // dither oscuro
          context.fillStyle = shade;
          context.fillRect(px + off + i * u, py + off + j * u, u, u);
        }
      }
      // borde oscuro de 1px
      context.strokeStyle = 'rgba(0,0,0,0.75)';
      context.lineWidth = 1;
      context.strokeRect(px + 0.5, py + 0.5, area - 1, area - 1);
      context.globalAlpha = 1;
    },
  },
};

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
  [[8,8,8],[8,0,8],[8,8,8]],                  // N (tuerca)
];

const LINE_SCORES = [0, 100, 300, 500, 800];

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * 8) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    updateHUD();
  }
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  merge();
  clearLines();
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  SKINS[currentSkin].drawBlock(context, x, y, colorIndex, size, alpha);
}

function drawGrid() {
  ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue('--grid-line').trim();
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // tras GAME OVER la pieza nueva se solapa con el tablero: no dibujarla
  if (gameOver) return;

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    overlayTitle.textContent = 'PAUSA';
    overlayScore.textContent = '';
    overlay.classList.remove('hidden');
  }
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  if (gameOver) return;
  draw();
  animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP') { togglePause(); return; }
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);

const themeToggle = document.getElementById('theme-toggle');
const toggleIcon = themeToggle.querySelector('.toggle-icon');
const toggleLabel = themeToggle.querySelector('.toggle-label');

function applyTheme(isLight) {
  if (isLight) {
    document.body.classList.add('light-mode');
    toggleIcon.textContent = '☀';
    toggleLabel.textContent = 'DARK';
  } else {
    document.body.classList.remove('light-mode');
    toggleIcon.textContent = '☾';
    toggleLabel.textContent = 'LIGHT';
  }
}

const savedTheme = localStorage.getItem('tetris-theme');
applyTheme(savedTheme === 'light');

themeToggle.addEventListener('click', () => {
  const isLight = !document.body.classList.contains('light-mode');
  applyTheme(isLight);
  localStorage.setItem('tetris-theme', isLight ? 'light' : 'dark');
});

// ---- Skins ----
const skinSelect = document.getElementById('skin-select');

function applySkin(name) {
  const skin = Object.prototype.hasOwnProperty.call(SKINS, name) ? name : 'retro';
  currentSkin = skin;
  document.body.dataset.skin = skin;
  skinSelect.value = skin;
  try {
    localStorage.setItem('tetris-skin', skin);
  } catch (e) {
    // sin almacenamiento disponible: seguimos sin persistir
  }
  // con el loop detenido (pausa, game over, pantalla de inicio) hay que redibujar a mano
  if (current && next) {
    draw();
    drawNext();
  }
}

for (const key of Object.keys(SKINS)) {
  const option = document.createElement('option');
  option.value = key;
  option.textContent = SKINS[key].label;
  skinSelect.appendChild(option);
}

skinSelect.addEventListener('change', () => {
  applySkin(skinSelect.value);
  skinSelect.blur(); // para que las flechas vuelvan a mover la pieza y no el select
});

// si el select conserva el foco (p. ej. se cerro el desplegable sin elegir), las teclas del
// juego van al juego y no al select (ni flechas ni autocompletado por letra): se le quita
// el foco y el evento sigue su camino hasta el handler global
const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyX', 'KeyP', 'Escape'];
skinSelect.addEventListener('keydown', e => {
  if (GAME_KEYS.includes(e.code)) {
    e.preventDefault();
    skinSelect.blur();
  }
});

let savedSkin = null;
try {
  savedSkin = localStorage.getItem('tetris-skin');
} catch (e) {
  // sin almacenamiento disponible: usamos la skin por defecto
}
applySkin(savedSkin);

init();
