'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#90caf9', // J - pale blue
  '#ffb74d', // L - orange
  '#9e9e9e', // N - tuerca (gris metálico)
];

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
  const linesBefore = lines;
  clearLines();
  trackCombo(lines > linesBefore);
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
  const color = COLORS[colorIndex];
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  // highlight
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  context.globalAlpha = 1;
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

// ---- Tabla de records (localStorage) ----
const RECORDS_KEY = 'tetris-records';
const BEST_STATS_KEY = 'tetris-best-stats';
const MAX_RECORDS = 5;
const NAME_MAX = 12;
const DEFAULT_NAME = 'Jugador';
const RESET_CONFIRM_MS = 3000;

const startScreen = document.getElementById('start-screen');
const startRecordsEl = document.getElementById('start-records');
const playBtn = document.getElementById('play-btn');
const resetRecordsBtn = document.getElementById('reset-records-btn');
const newRecordMsg = document.getElementById('new-record-msg');
const recordForm = document.getElementById('record-form');
const recordNameInput = document.getElementById('record-name');
const overlayRecordsEl = document.getElementById('overlay-records');

let combo = 0;
let bestCombo = 0;
let pendingRecord = null;
let resetTimer = null;

function readStoredJSON(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch (e) {
    return null;
  }
}

function writeStoredJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}

function toCount(v) {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
}

function sortRecords(list) {
  // sort estable: ante empate queda primero el record más antiguo
  return list.sort((a, b) => b.score - a.score).slice(0, MAX_RECORDS);
}

function loadRecords() {
  const raw = readStoredJSON(RECORDS_KEY);
  if (!Array.isArray(raw)) return [];
  const valid = [];
  for (const rec of raw) {
    if (!rec || typeof rec !== 'object') continue;
    const recScore = toCount(rec.score);
    if (recScore <= 0) continue;
    const name = typeof rec.name === 'string' ? rec.name.trim().slice(0, NAME_MAX) : '';
    valid.push({
      name: name || DEFAULT_NAME,
      score: recScore,
      lines: toCount(rec.lines),
      level: toCount(rec.level),
      date: typeof rec.date === 'string' ? rec.date : '',
    });
  }
  return sortRecords(valid);
}

function loadBestStats() {
  const raw = readStoredJSON(BEST_STATS_KEY);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { combo: 0, lines: 0 };
  return { combo: toCount(raw.combo), lines: toCount(raw.lines) };
}

function updateBestStats() {
  const stored = loadBestStats();
  const stats = {
    combo: Math.max(stored.combo, bestCombo),
    lines: Math.max(stored.lines, lines),
  };
  if (stats.combo !== stored.combo || stats.lines !== stored.lines) {
    writeStoredJSON(BEST_STATS_KEY, stats);
  }
  return stats;
}

function qualifiesForTop(points, records) {
  return points > 0 &&
    (records.length < MAX_RECORDS || points > records[records.length - 1].score);
}

function trackCombo(cleared) {
  combo = cleared ? combo + 1 : 0;
  if (combo > bestCombo) bestCombo = combo;
}

function addCell(row, text, className) {
  const cell = row.insertCell();
  cell.textContent = text;
  if (className) cell.className = className;
}

function renderRecordsPanel(container, records, stats, highlight) {
  container.textContent = '';

  const heading = document.createElement('h2');
  heading.className = 'records-heading';
  heading.textContent = 'MEJORES PUNTUACIONES';
  container.appendChild(heading);

  if (records.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'records-empty';
    empty.textContent = 'Sin records todavía';
    container.appendChild(empty);
  } else {
    const table = document.createElement('table');
    table.className = 'records-table';
    const headRow = table.createTHead().insertRow();
    [['#', 'col-rank'], ['Nombre', 'col-name'], ['Puntos', 'col-num'], ['Líneas', 'col-num']]
      .forEach(([text, cls]) => {
        const th = document.createElement('th');
        th.textContent = text;
        th.className = cls;
        headRow.appendChild(th);
      });
    const tbody = table.createTBody();
    records.forEach((rec, i) => {
      const row = tbody.insertRow();
      if (rec === highlight) row.className = 'record-new';
      addCell(row, String(i + 1), 'col-rank');
      addCell(row, rec.name, 'col-name');
      addCell(row, rec.score.toLocaleString(), 'col-num');
      addCell(row, String(rec.lines), 'col-num');
    });
    container.appendChild(table);
  }

  const statsEl = document.createElement('p');
  statsEl.className = 'records-stats';
  statsEl.textContent = `Mejor combo: ${stats.combo} · Líneas máx: ${stats.lines}`;
  container.appendChild(statsEl);
}

function showGameOverRecords() {
  const stats = updateBestStats();
  const records = loadRecords();
  if (qualifiesForTop(score, records)) {
    // vista previa: la fila nueva aparece resaltada hasta que se guarde con nombre
    pendingRecord = { name: '—', score, lines, level, date: '' };
    renderRecordsPanel(overlayRecordsEl, sortRecords([...records, pendingRecord]), stats, pendingRecord);
    newRecordMsg.classList.remove('hidden');
    recordForm.classList.remove('hidden');
    recordNameInput.value = '';
    recordNameInput.maxLength = NAME_MAX;
    newRecordMsg.textContent = '¡Nuevo récord!';
    // foco diferido: evita que teclas mantenidas del juego (ej. espacio) caigan en el nombre
    setTimeout(() => {
      if (gameOver && pendingRecord) recordNameInput.focus();
    }, 250);
  } else {
    renderRecordsPanel(overlayRecordsEl, records, stats, null);
  }
}

function saveRecord() {
  if (!pendingRecord) return;
  const name = recordNameInput.value.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) || DEFAULT_NAME;
  const entry = {
    name,
    score: pendingRecord.score,
    lines: pendingRecord.lines,
    level: pendingRecord.level,
    date: new Date().toISOString(),
  };
  const records = sortRecords([...loadRecords(), entry]);
  if (!writeStoredJSON(RECORDS_KEY, records)) {
    // almacenamiento lleno o bloqueado: se mantiene el formulario y se avisa
    newRecordMsg.textContent = 'No se pudo guardar el récord';
    newRecordMsg.classList.remove('hidden');
    return;
  }
  pendingRecord = null;
  recordForm.classList.add('hidden');
  newRecordMsg.textContent = '¡Nuevo récord!';
  newRecordMsg.classList.toggle('hidden', !records.includes(entry));
  renderRecordsPanel(overlayRecordsEl, records, loadBestStats(), entry);
  recordNameInput.blur();
}

function resetGameOverPanel() {
  pendingRecord = null;
  recordForm.classList.add('hidden');
  newRecordMsg.classList.add('hidden');
  recordNameInput.value = '';
  recordNameInput.blur();
  overlayRecordsEl.textContent = '';
}

function showStartScreen() {
  draw();
  cancelAnimationFrame(animId);
  gameOver = true; // bloquea inputs y pausa; no se llama a endGame(): no se guarda nada
  renderRecordsPanel(startRecordsEl, loadRecords(), loadBestStats(), null);
  startScreen.classList.remove('hidden');
  playBtn.focus();
}

function cancelResetConfirm() {
  clearTimeout(resetTimer);
  resetTimer = null;
  resetRecordsBtn.textContent = 'Resetear records';
  resetRecordsBtn.classList.remove('confirming');
}

recordForm.addEventListener('submit', e => {
  e.preventDefault();
  saveRecord();
});

playBtn.addEventListener('click', () => {
  cancelResetConfirm();
  startScreen.classList.add('hidden');
  init();
});

resetRecordsBtn.addEventListener('click', () => {
  if (resetTimer === null) {
    resetRecordsBtn.textContent = '¿Seguro?';
    resetRecordsBtn.classList.add('confirming');
    resetTimer = setTimeout(cancelResetConfirm, RESET_CONFIRM_MS);
    return;
  }
  cancelResetConfirm();
  try {
    localStorage.removeItem(RECORDS_KEY);
    localStorage.removeItem(BEST_STATS_KEY);
  } catch (e) { /* storage no disponible */ }
  renderRecordsPanel(startRecordsEl, loadRecords(), loadBestStats(), null);
});

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  showGameOverRecords();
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
  combo = 0;
  bestCombo = 0;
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
  resetGameOverPanel();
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

init();
showStartScreen();
