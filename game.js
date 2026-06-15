const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const ui = {
  health: document.querySelector('#health'),
  ammo: document.querySelector('#ammo'),
  enemies: document.querySelector('#enemies'),
  zone: document.querySelector('#zone'),
  score: document.querySelector('#score'),
  overlay: document.querySelector('#overlay'),
  start: document.querySelector('#start'),
};

const keys = new Set();
const mouse = { x: canvas.width / 2, y: canvas.height / 2, down: false };
let state;
let animationId;

const rand = (min, max) => Math.random() * (max - min) + min;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function resetGame() {
  state = {
    running: true,
    lastTime: performance.now(),
    score: 0,
    player: { x: 480, y: 300, r: 14, health: 100, ammo: 30, cooldown: 0 },
    bullets: [],
    enemies: Array.from({ length: 10 }, spawnEnemy),
    loot: Array.from({ length: 18 }, spawnLoot),
    zone: { x: 480, y: 300, radius: 420, minRadius: 95, shrink: 3.8 },
    message: '',
  };
  ui.overlay.classList.add('hidden');
  cancelAnimationFrame(animationId);
  animationId = requestAnimationFrame(loop);
}

function spawnEnemy() {
  const edge = Math.floor(rand(0, 4));
  const margin = 50;
  return {
    x: edge === 0 ? margin : edge === 1 ? canvas.width - margin : rand(margin, canvas.width - margin),
    y: edge === 2 ? margin : edge === 3 ? canvas.height - margin : rand(margin, canvas.height - margin),
    r: 13,
    speed: rand(48, 82),
    health: 45,
  };
}

function spawnLoot() {
  return {
    x: rand(70, canvas.width - 70),
    y: rand(70, canvas.height - 70),
    r: 10,
    type: Math.random() > 0.55 ? 'ammo' : 'med',
  };
}

function shoot() {
  const p = state.player;
  if (p.cooldown > 0 || p.ammo <= 0) return;
  const angle = Math.atan2(mouse.y - p.y, mouse.x - p.x);
  state.bullets.push({ x: p.x, y: p.y, vx: Math.cos(angle) * 520, vy: Math.sin(angle) * 520, life: 0.9, r: 4 });
  p.ammo -= 1;
  p.cooldown = 0.16;
}

function update(dt) {
  const p = state.player;
  const speed = 190;
  const xAxis = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
  const yAxis = (keys.has('ArrowDown') || keys.has('s') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('w') ? 1 : 0);
  const len = Math.hypot(xAxis, yAxis) || 1;
  p.x = clamp(p.x + (xAxis / len) * speed * dt, p.r, canvas.width - p.r);
  p.y = clamp(p.y + (yAxis / len) * speed * dt, p.r, canvas.height - p.r);
  p.cooldown = Math.max(0, p.cooldown - dt);
  if (mouse.down || keys.has(' ')) shoot();

  state.zone.radius = Math.max(state.zone.minRadius, state.zone.radius - state.zone.shrink * dt);
  if (distance(p, state.zone) > state.zone.radius) p.health -= 12 * dt;

  state.bullets.forEach((bullet) => {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
  });
  state.bullets = state.bullets.filter((bullet) => bullet.life > 0);

  state.enemies.forEach((enemy) => {
    const angle = Math.atan2(p.y - enemy.y, p.x - enemy.x);
    enemy.x += Math.cos(angle) * enemy.speed * dt;
    enemy.y += Math.sin(angle) * enemy.speed * dt;
    if (distance(enemy, p) < enemy.r + p.r) p.health -= 26 * dt;
  });

  for (const bullet of state.bullets) {
    for (const enemy of state.enemies) {
      if (distance(bullet, enemy) < bullet.r + enemy.r) {
        bullet.life = 0;
        enemy.health -= 30;
      }
    }
  }

  const defeated = state.enemies.filter((enemy) => enemy.health <= 0).length;
  if (defeated) state.score += defeated * 100;
  state.enemies = state.enemies.filter((enemy) => enemy.health > 0);
  if (state.enemies.length < 14 && Math.random() < 0.01) state.enemies.push(spawnEnemy());

  state.loot = state.loot.filter((item) => {
    if (distance(item, p) > item.r + p.r) return true;
    if (item.type === 'ammo') p.ammo += 15;
    if (item.type === 'med') p.health = Math.min(100, p.health + 28);
    state.score += 25;
    return false;
  });
  if (state.loot.length < 14 && Math.random() < 0.015) state.loot.push(spawnLoot());

  if (p.health <= 0) endGame('You were eliminated. Press R to redeploy.');
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawTerrain();
  ctx.save();
  ctx.beginPath();
  ctx.arc(state.zone.x, state.zone.y, state.zone.radius, 0, Math.PI * 2);
  ctx.strokeStyle = '#55d6ff';
  ctx.lineWidth = 5;
  ctx.shadowColor = '#55d6ff';
  ctx.shadowBlur = 16;
  ctx.stroke();
  ctx.restore();

  state.loot.forEach((item) => circle(item.x, item.y, item.r, item.type === 'ammo' ? '#50a7ff' : '#52e388'));
  state.bullets.forEach((bullet) => circle(bullet.x, bullet.y, bullet.r, '#ffd166'));
  state.enemies.forEach((enemy) => {
    circle(enemy.x, enemy.y, enemy.r, '#ff4d5e');
    circle(enemy.x - 4, enemy.y - 3, 2, '#39070c');
    circle(enemy.x + 4, enemy.y - 3, 2, '#39070c');
  });

  const p = state.player;
  const angle = Math.atan2(mouse.y - p.y, mouse.x - p.x);
  circle(p.x, p.y, p.r, '#f5f7fb');
  ctx.strokeStyle = '#ffb84d';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(angle) * 26, p.y + Math.sin(angle) * 26);
  ctx.stroke();

  ui.health.textContent = Math.ceil(Math.max(0, p.health));
  ui.ammo.textContent = p.ammo;
  ui.enemies.textContent = state.enemies.length;
  ui.zone.textContent = `${Math.round((state.zone.radius / 420) * 100)}%`;
  ui.score.textContent = state.score;
}

function drawTerrain() {
  ctx.fillStyle = '#13271a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let x = 0; x < canvas.width; x += 80) {
    for (let y = 0; y < canvas.height; y += 80) {
      ctx.fillStyle = (x + y) % 160 === 0 ? '#17301e' : '#102216';
      ctx.fillRect(x, y, 80, 80);
    }
  }
  ctx.fillStyle = '#31422c';
  [[130, 110, 90, 42], [690, 420, 130, 46], [440, 170, 110, 54], [250, 430, 86, 92]].forEach(([x, y, w, h]) => {
    ctx.fillRect(x, y, w, h);
  });
}

function circle(x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function endGame(message) {
  state.running = false;
  ui.overlay.classList.remove('hidden');
  ui.overlay.querySelector('h2').textContent = 'Match Over';
  ui.overlay.querySelector('p').textContent = `${message} Final score: ${state.score}`;
  ui.start.textContent = 'Play Again';
}

function loop(now) {
  if (!state?.running) return;
  const dt = Math.min((now - state.lastTime) / 1000, 0.033);
  state.lastTime = now;
  update(dt);
  draw();
  animationId = requestAnimationFrame(loop);
}

window.addEventListener('keydown', (event) => {
  keys.add(event.key.toLowerCase());
  if (event.key.toLowerCase() === 'r') resetGame();
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
canvas.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
  mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
});
canvas.addEventListener('pointerdown', () => { mouse.down = true; });
window.addEventListener('pointerup', () => { mouse.down = false; });
ui.start.addEventListener('click', resetGame);
drawTerrain();
