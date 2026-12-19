'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreDisplay = document.getElementById('score');
const waveDisplay = document.getElementById('wave');
const livesDisplay = document.getElementById('lives');
const highScoreDisplay = document.getElementById('high-score');
const overlay = document.getElementById('overlay');
const overlayKicker = document.getElementById('overlay-kicker');
const overlayTitle = document.getElementById('overlay-title');
const overlayMessage = document.getElementById('overlay-message');
const startButton = document.getElementById('start-button');
const announcer = document.getElementById('announcer');
const width = canvas.width;
const height = canvas.height;
const keys = { left: false, right: false };
const stars = Array.from({ length: 75 }, () => ({
  x: Math.random() * width, y: Math.random() * height,
  size: Math.random() * 1.6 + 0.4, speed: Math.random() * 24 + 8,
  alpha: Math.random() * 0.55 + 0.2
}));

let highScore = 0;
try { highScore = Number(localStorage.getItem('star-defender-high-score')) || 0; } catch (_) { /* Storage is optional. */ }
let state = 'ready';
let player, bullets, enemies, enemyBullets, particles, score, lives, wave, spawnTimer, shotTimer, elapsed, invulnerable;
let lastTime = 0;

function formatScore(value) { return String(value).padStart(6, '0'); }
function updateHud() {
  scoreDisplay.textContent = formatScore(score || 0);
  waveDisplay.textContent = String(wave || 1).padStart(2, '0');
  livesDisplay.textContent = Array.from({ length: Math.max(0, lives ?? 3) }, () => '♥').join(' ') || '—';
  highScoreDisplay.textContent = formatScore(highScore);
}
function resetGame() {
  player = { x: width / 2, y: height - 72, radius: 17 };
  bullets = []; enemies = []; enemyBullets = []; particles = [];
  score = 0; lives = 3; wave = 1; spawnTimer = 0.6; shotTimer = 0; elapsed = 0; invulnerable = 0;
  keys.left = false; keys.right = false;
  updateHud();
}
function startGame() {
  if (state !== 'paused') resetGame();
  state = 'playing';
  lastTime = 0;
  overlay.hidden = true;
  announcer.textContent = 'ゲーム開始';
}
function pauseGame() {
  if (state !== 'playing') return;
  state = 'paused';
  keys.left = false; keys.right = false;
  overlayKicker.textContent = 'TAKE A BREATH';
  overlayTitle.textContent = 'PAUSED';
  overlayMessage.textContent = 'ひと休み。準備ができたら再開しよう。';
  startButton.firstChild.textContent = 'ゲームを再開 ';
  overlay.hidden = false;
  announcer.textContent = '一時停止中';
}
function endGame() {
  state = 'over';
  if (score > highScore) {
    highScore = score;
    try { localStorage.setItem('star-defender-high-score', String(highScore)); } catch (_) { /* The game works without storage. */ }
  }
  updateHud();
  overlayKicker.textContent = 'MISSION COMPLETE';
  overlayTitle.textContent = 'GAME OVER';
  overlayMessage.textContent = `スコア ${formatScore(score)}　・　もう一度挑戦しよう！`;
  startButton.firstChild.textContent = 'もう一度プレイ ';
  overlay.hidden = false;
  announcer.textContent = `ゲーム終了。スコア ${score} 点`;
  startButton.focus();
}
function burst(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 150;
    particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: .3 + Math.random() * .4, color });
  }
}
function damagePlayer() {
  if (invulnerable > 0) return;
  lives--;
  invulnerable = 1.4;
  burst(player.x, player.y, '#ff88a3', 16);
  updateHud();
  if (lives <= 0) endGame();
}
function collide(a, b, distance) { return Math.hypot(a.x - b.x, a.y - b.y) < distance; }
function update(dt) {
  elapsed += dt;
  wave = Math.floor(elapsed / 25) + 1;
  invulnerable = Math.max(0, invulnerable - dt);
  player.x = Math.max(24, Math.min(width - 24, player.x + ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * 310 * dt));
  shotTimer -= dt;
  if (shotTimer <= 0) {
    bullets.push({ x: player.x, y: player.y - 23 });
    shotTimer = .24;
  }
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    const x = 35 + Math.random() * (width - 70);
    enemies.push({ x, y: -25, phase: Math.random() * Math.PI * 2, speed: 65 + Math.min(wave * 8, 90) + Math.random() * 20, fire: 1.5 + Math.random() * 2 });
    spawnTimer = Math.max(.35, 1.05 - wave * .06) + Math.random() * .3;
  }
  for (const bullet of bullets) bullet.y -= 480 * dt;
  for (const enemy of enemies) {
    enemy.y += enemy.speed * dt;
    enemy.x = Math.max(20, Math.min(width - 20, enemy.x + Math.sin(elapsed * 2 + enemy.phase) * 28 * dt));
    enemy.fire -= dt;
    if (enemy.fire <= 0 && enemy.y < height - 100) {
      enemyBullets.push({ x: enemy.x, y: enemy.y + 16 });
      enemy.fire = 2 + Math.random() * 2;
    }
  }
  for (const bullet of enemyBullets) bullet.y += 190 * dt;
  for (const particle of particles) { particle.x += particle.vx * dt; particle.y += particle.vy * dt; particle.life -= dt; }
  for (const bullet of bullets) {
    if (bullet.hit) continue;
    for (const enemy of enemies) {
      if (!enemy.hit && collide(bullet, enemy, 24)) {
        bullet.hit = true; enemy.hit = true; score += 100;
        burst(enemy.x, enemy.y, '#80f9e7');
        break;
      }
    }
  }
  for (const enemy of enemies) {
    if (enemy.hit) continue;
    if (collide(enemy, player, 28)) { enemy.hit = true; burst(enemy.x, enemy.y, '#ffb994'); damagePlayer(); }
    else if (enemy.y > height + 25) { enemy.hit = true; damagePlayer(); }
  }
  for (const bullet of enemyBullets) {
    if (collide(bullet, player, 19)) { bullet.hit = true; damagePlayer(); }
  }
  bullets = bullets.filter(bullet => !bullet.hit && bullet.y > -20);
  enemies = enemies.filter(enemy => !enemy.hit);
  enemyBullets = enemyBullets.filter(bullet => !bullet.hit && bullet.y < height + 20);
  particles = particles.filter(particle => particle.life > 0);
  updateHud();
}
function drawBackground(dt) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#101c3d'); gradient.addColorStop(.55, '#0a122a'); gradient.addColorStop(1, '#101b35');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(width * .5, height * .55, 0, width * .5, height * .55, width * .6);
  glow.addColorStop(0, 'rgba(42,100,132,.19)'); glow.addColorStop(1, 'rgba(7,14,30,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, width, height);
  for (const star of stars) {
    if (state === 'playing') { star.y += star.speed * dt; if (star.y > height) star.y = 0; }
    ctx.fillStyle = `rgba(198,231,255,${star.alpha})`;
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.strokeStyle = 'rgba(112,158,190,.06)'; ctx.lineWidth = 1;
  for (let y = 110; y < height; y += 100) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
}
function drawShip(x, y) {
  ctx.save(); ctx.translate(x, y);
  if (state === 'playing' && invulnerable > 0 && Math.floor(invulnerable * 10) % 2 === 0) ctx.globalAlpha = .35;
  ctx.shadowColor = '#71f8ea'; ctx.shadowBlur = 18;
  ctx.fillStyle = '#67e9e3'; ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(20, 18); ctx.lineTo(0, 12); ctx.lineTo(-20, 18); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = '#d5fffc'; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(6, 6); ctx.lineTo(0, 10); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffbb78'; ctx.beginPath(); ctx.moveTo(-5, 16); ctx.lineTo(0, 27 + Math.random() * 6); ctx.lineTo(5, 16); ctx.fill(); ctx.restore();
}
function drawEnemy(enemy) {
  ctx.save(); ctx.translate(enemy.x, enemy.y); ctx.shadowColor = '#ff718e'; ctx.shadowBlur = 14;
  ctx.fillStyle = '#fb789b'; ctx.beginPath(); ctx.moveTo(-21, -12); ctx.lineTo(-14, 10); ctx.lineTo(0, 18); ctx.lineTo(14, 10); ctx.lineTo(21, -12); ctx.lineTo(9, -6); ctx.lineTo(0, -14); ctx.lineTo(-9, -6); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = '#ffe0e7'; ctx.fillRect(-4, -5, 8, 8); ctx.restore();
}
function draw() {
  for (const bullet of bullets) { ctx.fillStyle = '#c8fffa'; ctx.shadowColor = '#79fff2'; ctx.shadowBlur = 12; ctx.fillRect(bullet.x - 2, bullet.y - 10, 4, 16); }
  ctx.shadowBlur = 0;
  for (const enemy of enemies) drawEnemy(enemy);
  for (const bullet of enemyBullets) { ctx.fillStyle = '#ff91aa'; ctx.beginPath(); ctx.arc(bullet.x, bullet.y, 5, 0, Math.PI * 2); ctx.fill(); }
  for (const particle of particles) { ctx.globalAlpha = Math.min(1, particle.life * 2); ctx.fillStyle = particle.color; ctx.fillRect(particle.x, particle.y, 3, 3); }
  ctx.globalAlpha = 1;
  drawShip(player.x, player.y);
}
function frame(time) {
  const dt = lastTime ? Math.min((time - lastTime) / 1000, .05) : 0;
  lastTime = time;
  drawBackground(dt);
  if (state === 'playing') update(dt);
  draw();
  requestAnimationFrame(frame);
}
startButton.addEventListener('click', startGame);
window.addEventListener('keydown', event => {
  const key = event.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'a', 'd'].includes(key)) {
    if (state === 'playing') event.preventDefault();
    if (key === 'arrowleft' || key === 'a') keys.left = true;
    if (key === 'arrowright' || key === 'd') keys.right = true;
  }
  if (key === 'p' && !event.repeat) {
    if (state === 'playing') pauseGame();
    else if (state === 'paused') startGame();
  }
});
window.addEventListener('keyup', event => {
  const key = event.key.toLowerCase();
  if (key === 'arrowleft' || key === 'a') keys.left = false;
  if (key === 'arrowright' || key === 'd') keys.right = false;
});
window.addEventListener('blur', pauseGame);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
for (const [id, direction] of [['left-button', 'left'], ['right-button', 'right']]) {
  const button = document.getElementById(id);
  button.addEventListener('pointerdown', event => { event.preventDefault(); button.setPointerCapture(event.pointerId); keys[direction] = true; });
  for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(eventName, () => { keys[direction] = false; });
}
resetGame();
requestAnimationFrame(frame);
