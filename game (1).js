const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function resize() {
  const box = document.getElementById('game-container');
  canvas.width = box.clientWidth || Math.min(window.innerWidth, 440);
  canvas.height = box.clientHeight || Math.min(window.innerHeight, 760);
}
resize();
window.addEventListener('resize', resize);

const CAM = { y: 4.5, z: -6.5, fov: 380 };
const LANES = [-2.3, 0, 2.3];

function project(x, y, z) {
  const dz = z - CAM.z;
  if (dz <= 0.2) return null;
  const scale = CAM.fov / dz;
  return {
    x: canvas.width / 2 + x * scale,
    y: canvas.height * 0.44 - (y - CAM.y) * scale,
    scale: scale
  };
}

let score = 0, speed = 0.55, gameOver = false, runTime = 0, spawnTimer = 0, keyTimer = 0;
const player = { lane: 1, x: 0, y: 0, vy: 0, isJumping: false, isSliding: false, slideTimer: 0 };
let obstacles = [], fishes = [], keys = [], boosts = [];
let boostTimer = 0, x2Time = 0, jumpBoostTime = 0;


window.updateHUD = function() {
  document.getElementById('score-val').textContent = score;
  document.getElementById('bank-val').textContent = totalPoints;
  document.getElementById('keys-val').textContent = totalKeys;
  document.getElementById('record-val').textContent = highScore;
};
updateHUD();
function getRoadColors() {
  const themes = {
    ice:     { sky1: '#74b9ff', sky2: '#dff9fb', road: '#eaf6f6', wall: '#82ccdd', line: '#74b9ff', stripe: 'rgba(116,185,255,0.45)' },
    aurora:  { sky1: '#0c2461', sky2: '#1e3799', road: '#2c3e50', wall: '#0a3d62', line: '#55efc4', stripe: 'rgba(85,239,196,0.3)' },
    beach:   { sky1: '#00cec9', sky2: '#81ecec', road: '#ffeaa7', wall: '#f6b93b', line: '#e17055', stripe: 'rgba(225,112,85,0.3)' },
    volcano: { sky1: '#2d3436', sky2: '#b33939', road: '#1e272e', wall: '#4b4b4b', line: '#ff5252', stripe: 'rgba(255,82,82,0.4)' },
    neon:    { sky1: '#090a1a', sky2: '#30336b', road: '#130f40', wall: '#4834d4', line: '#ff00ff', stripe: 'rgba(0,255,255,0.35)' },
    space:   { sky1: '#000000', sky2: '#190a36', road: '#0f0826', wall: '#6c5ce7', line: '#a29bfe', stripe: 'rgba(162,155,254,0.35)' }
  };
  return themes[currentRoad] || themes.ice;
}

let sx = 0, sy = 0;
canvas.addEventListener('touchstart', e => {
  if (isPaused) return;
  sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  if (gameOver) resetGame();
});
canvas.addEventListener('touchend', e => {
  if (gameOver || isPaused) return;
  const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
  if (Math.abs(dx) > Math.abs(dy)) {
    if (dx > 25 && player.lane < 2) player.lane++;
    else if (dx < -25 && player.lane > 0) player.lane--;
  } else {
            if (dy < -25 && !player.isJumping) { player.isJumping = true; player.isSliding = false; player.vy = jumpBoostTime > 0 ? 0.53 : 0.42; }


    else if (dy > 25) { if (!player.isJumping) { player.isSliding = true; player.slideTimer = 36; } else player.vy = -0.55; }
  }
});
document.getElementById('gameover-screen').addEventListener('click', () => { if (gameOver) resetGame(); });

function spawnEntity() {
  const lane = Math.floor(Math.random() * 3);
  if (Math.random() < 0.7) {
    const types = ['low', 'iceberg', 'geyser', 'arch'];
    const kind = types[Math.floor(Math.random() * types.length)];
    obstacles.push({ lane, z: 75, kind });
  } else {
    fishes.push({ lane, z: 75 });
  }
}


function resetGame() {
  score = 0; speed = 0.55; gameOver = false; keyTimer = 0;
  document.getElementById('gameover-screen').style.display = 'none';
    obstacles = []; fishes = []; keys = []; boosts = [];
  boostTimer = 0; x2Time = 0; jumpBoostTime = 0;


  player.lane = 1; player.x = 0; player.y = 0; player.vy = 0;
  player.isJumping = false; player.isSliding = false;
  updateHUD();
}
function draw3DRoad() {
  const t = getRoadColors();
  const hy = (project(0, 0, 80) || { y: canvas.height * 0.42 }).y;

  const grad = ctx.createLinearGradient(0, 0, 0, hy);
  grad.addColorStop(0, t.sky1); grad.addColorStop(1, t.sky2);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, hy + 2);

  if (currentRoad === 'space') {
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 25; i++) ctx.fillRect((i * 73) % canvas.width, (i * 41) % Math.max(40, hy - 10), 2, 2);
  }

  const pFL = project(-3.8, 0, -2), pFR = project(3.8, 0, -2), pBL = project(-3.8, 0, 80), pBR = project(3.8, 0, 80);
  ctx.fillStyle = t.road;
  ctx.beginPath(); ctx.moveTo(pFL.x, pFL.y); ctx.lineTo(pFR.x, pFR.y); ctx.lineTo(pBR.x, pBR.y); ctx.lineTo(pBL.x, pBL.y); ctx.fill();

  const wFL = project(-4.4, 0.6, -2), wBL = project(-4.4, 0.6, 80), wFR = project(4.4, 0.6, -2), wBR = project(4.4, 0.6, 80);
  ctx.fillStyle = t.wall;
  ctx.beginPath(); ctx.moveTo(pFL.x, pFL.y); ctx.lineTo(wFL.x, wFL.y); ctx.lineTo(wBL.x, wBL.y); ctx.lineTo(pBL.x, pBL.y); ctx.fill();
  ctx.beginPath(); ctx.moveTo(pFR.x, pFR.y); ctx.lineTo(wFR.x, wFR.y); ctx.lineTo(wBR.x, wBR.y); ctx.lineTo(pBR.x, pBR.y); ctx.fill();

  ctx.strokeStyle = t.line; ctx.lineWidth = 3;
  [-1.15, 1.15].forEach(lx => {
    const a = project(lx, 0.02, -2), b = project(lx, 0.02, 80);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  });

  ctx.strokeStyle = t.stripe; ctx.lineWidth = 2;
  const shift = (runTime * 4) % 5;
  for (let z = 0; z < 80; z += 5) {
    const rz = z - shift;
    if (rz < -1) continue;
    const a = project(-3.7, 0.02, rz), b = project(3.7, 0.02, rz);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
}

function draw3DBlock(x, y, z, w, h, d, cFront, cTop) {
  const f1 = project(x - w / 2, y, z - d / 2), f2 = project(x + w / 2, y, z - d / 2);
  const f3 = project(x + w / 2, y + h, z - d / 2), f4 = project(x - w / 2, y + h, z - d / 2);
  const b3 = project(x + w / 2, y + h, z + d / 2), b4 = project(x - w / 2, y + h, z + d / 2);
  if (!f1 || !b3) return;
  ctx.fillStyle = cTop; ctx.beginPath(); ctx.moveTo(f4.x, f4.y); ctx.lineTo(f3.x, f3.y); ctx.lineTo(b3.x, b3.y); ctx.lineTo(b4.x, b4.y); ctx.fill();
  ctx.fillStyle = cFront; ctx.beginPath(); ctx.moveTo(f1.x, f1.y); ctx.lineTo(f2.x, f2.y); ctx.lineTo(f3.x, f3.y); ctx.lineTo(f4.x, f4.y); ctx.fill();
}
function draw3DSeal() {
  const p = project(player.x, player.y, 0), sh = project(player.x, 0.02, 0);
  if (!p) return;
  const s = p.scale * 0.017;
  const bounce = (!player.isJumping && !player.isSliding) ? Math.abs(Math.sin(runTime * 1.4)) * 14 : 0;
  const waddle = (!player.isJumping && !player.isSliding) ? Math.sin(runTime * 1.4) * 0.14 : 0;

  if (sh) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(sh.x, sh.y, Math.max(12, 42 - player.y * 8), 14, 0, 0, Math.PI * 2); ctx.fill();
  }

  ctx.save();
  ctx.translate(p.x, p.y - bounce);
  ctx.rotate((LANES[player.lane] - player.x) * 0.25 + waddle);
  ctx.scale(s, s * (player.isSliding ? 0.58 : 1));

  const colors = { king: ['#f1c40f','#d4ac0d'], ninja: ['#2f3640','#1e272e'], astronaut: ['#f5f6fa','#dcdde1'], cyber: ['#192a56','#00a8ff'] };
  const [bodyC, darkC] = colors[currentSkin] || ['#7f8fa6', '#636e72'];

  const flap = Math.sin(runTime * 1.4) * 0.45;
  [-1, 1].forEach(dir => {
    ctx.save(); ctx.translate(dir * 36, -15); ctx.rotate(dir * (0.4 - flap));
    ctx.fillStyle = darkC; ctx.beginPath(); ctx.ellipse(dir * 18, 0, 22, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  });

  ctx.fillStyle = bodyC; ctx.beginPath(); ctx.ellipse(0, -34, 38, 44, 0, 0, Math.PI * 2); ctx.fill();

  if (currentSkin === 'cyber') {
    ctx.strokeStyle = '#00ffff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, -34, 32, 38, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (currentSkin === 'monk') {
    ctx.fillStyle = '#6F4E37'; ctx.beginPath(); ctx.ellipse(0, -32, 39, 42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f5f6fa'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-36, -25); ctx.quadraticCurveTo(0, -18, 36, -25); ctx.stroke();
  } else if (currentSkin === 'tourist') {
    ctx.strokeStyle = '#ff6b81'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, -54, 24, 0.2, Math.PI - 0.2); ctx.stroke();
  } else if (currentSkin === 'astronaut') {
    ctx.fillStyle = '#bdc3c7'; ctx.fillRect(-20, -55, 40, 34);
  }

  const tailWag = Math.sin(runTime * 2.8) * 6;
  ctx.fillStyle = darkC;
  ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(-24 + tailWag, 14); ctx.lineTo(0, 6); ctx.lineTo(24 + tailWag, 14); ctx.lineTo(8, -4); ctx.fill();

  ctx.fillStyle = currentSkin === 'monk' ? '#5c4033' : bodyC;
  ctx.beginPath(); ctx.arc(0, -72, 24, 0, Math.PI * 2); ctx.fill();

  if (currentSkin === 'cap') {
    ctx.fillStyle = '#ee5253'; ctx.beginPath(); ctx.arc(0, -76, 23, Math.PI, 0); ctx.fill();
  } else if (currentSkin === 'tourist') {
    ctx.fillStyle = '#feca57'; ctx.beginPath(); ctx.ellipse(0, -82, 32, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-18, -96, 36, 14);
  } else if (currentSkin === 'pirate') {
    ctx.fillStyle = '#1e272e'; ctx.beginPath(); ctx.moveTo(-30, -82); ctx.lineTo(0, -104); ctx.lineTo(30, -82); ctx.fill();
  } else if (currentSkin === 'ninja') {
    ctx.fillStyle = '#ee5253'; ctx.fillRect(-23, -82, 46, 7);
  } else if (currentSkin === 'cool') {
    ctx.strokeStyle = '#1e272e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-23, -74); ctx.lineTo(23, -74); ctx.stroke();
  } else if (currentSkin === 'astronaut') {
    ctx.strokeStyle = '#70a1ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, -72, 30, 0, Math.PI * 2); ctx.stroke();
  } else if (currentSkin === 'cyber') {
    ctx.strokeStyle = '#00ffff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, -72, 25, 0, Math.PI * 2); ctx.stroke();
  } else if (currentSkin === 'king') {
    ctx.fillStyle = '#ffd32a'; ctx.beginPath(); ctx.moveTo(-18, -88); ctx.lineTo(-18, -106); ctx.lineTo(-8, -96); ctx.lineTo(0, -109); ctx.lineTo(8, -96); ctx.lineTo(18, -106); ctx.lineTo(18, -88); ctx.fill();
  }
  ctx.restore();
}
          ctx.restore();

function updateAndDraw() {


  ctx.clearRect(0, 0, canvas.width, canvas.height);
  draw3DRoad();

  if (!gameOver && !isPaused) {
    runTime += 0.16 + speed * 0.1;
    speed += 0.00015;
    player.x += (LANES[player.lane] - player.x) * 0.22;

    if (player.isJumping) {
      player.y += player.vy; player.vy -= 0.028;
      if (player.y <= 0) { player.y = 0; player.vy = 0; player.isJumping = false; }
    }
    if (player.isSliding && --player.slideTimer <= 0) player.isSliding = false;
    if (++spawnTimer > Math.max(22, Math.floor(48 - speed * 22))) { spawnTimer = 0; spawnEntity(); }
    if (++keyTimer > 950) { keyTimer = 0; keys.push({ lane: Math.floor(Math.random() * 3), z: 78 }); }

    if (x2Time > 0) x2Time--;
    if (jumpBoostTime > 0) jumpBoostTime--;
    if (++boostTimer > 700) {
      boostTimer = 0;
      boosts.push({ lane: Math.floor(Math.random() * 3), z: 78, kind: Math.random() < 0.5 ? 'x2' : 'jump' });
    }
  }

  const queue = [{ type: 'seal', z: 0 }];

  for (let i = obstacles.length - 1; i >= 0; i--) {
    const o = obstacles[i];
    if (!gameOver && !isPaused) {
      o.z -= speed;
            const passedLow = (o.kind === 'low' && player.y > 1.05) || (player.y > 2.6);
      const passedArch = (o.kind === 'arch' && player.isSliding);

      if (o.lane === player.lane && Math.abs(o.z) < 0.9 && !passedLow && !passedArch) {
        gameOver = true; if (score > highScore) highScore = score;
        saveProgress(); updateHUD();
        document.getElementById('end-score').textContent = score;
        document.getElementById('gameover-screen').style.display = 'flex';
      }
      if (o.z < -4) { const pts = x2Time > 0 ? 4 : 2; obstacles.splice(i, 1); score += pts; totalPoints += pts; updateHUD(); continue; }
    }
    queue.push({ type: 'obs', z: o.z, data: o });
  }

  for (let i = fishes.length - 1; i >= 0; i--) {
    const f = fishes[i];
    if (!gameOver && !isPaused) {
      f.z -= speed;
      if (f.lane === player.lane && Math.abs(f.z) < 1.1 && player.y < 1.8) {
        const pts = x2Time > 0 ? 30 : 15; fishes.splice(i, 1); score += pts; totalPoints += pts; updateHUD(); continue;
      }
      if (f.z < -4) { fishes.splice(i, 1); continue; }
    }
    queue.push({ type: 'fish', z: f.z, data: f });
  }

  for (let i = keys.length - 1; i >= 0; i--) {
    const k = keys[i];
    if (!gameOver && !isPaused) {
      k.z -= speed;
      if (k.lane === player.lane && Math.abs(k.z) < 1.2 && player.y < 2.0) {
        keys.splice(i, 1); totalKeys++; saveProgress(); updateHUD(); continue;
      }
      if (k.z < -4) { keys.splice(i, 1); continue; }
    }
    queue.push({ type: 'key', z: k.z, data: k });
  }

  for (let i = boosts.length - 1; i >= 0; i--) {
    const b = boosts[i];
    if (!gameOver && !isPaused) {
      b.z -= speed;
      if (b.lane === player.lane && Math.abs(b.z) < 1.2 && player.y < 2.0) {
        if (b.kind === 'x2') x2Time = 1200;
        else jumpBoostTime = 1200;
        boosts.splice(i, 1); continue;
      }
      if (b.z < -4) { boosts.splice(i, 1); continue; }
    }
    queue.push({ type: 'boost', z: b.z, data: b });
  }

  queue.sort((a, b) => b.z - a.z).forEach(item => {
    if (item.type === 'seal') draw3DSeal();
    else if (item.type === 'obs') {
      const o = item.data, x = LANES[o.lane];
      if (o.kind === 'iceberg') draw3DBlock(x, 0, o.z, 1.7, 2.7, 1.2, '#0097e6', '#7ed6df');
      else if (o.kind === 'geyser') {
        const wave = Math.sin(runTime * 3 + o.z) * 0.25;
        draw3DBlock(x, 0, o.z, 1.1, 3.1 + wave, 1.1, '#00a8ff', '#dff9fb');
        draw3DBlock(x, 3.1 + wave, o.z, 1.6, 0.35, 1.4, '#ffffff', '#ffffff');
      } else if (o.kind === 'arch') {
        draw3DBlock(x - 0.85, 0, o.z, 0.28, 2.5, 0.8, '#0984e3', '#74b9ff');
        draw3DBlock(x + 0.85, 0, o.z, 0.28, 2.5, 0.8, '#0984e3', '#74b9ff');
        draw3DBlock(x, 1.15, o.z, 2.0, 1.35, 0.9, '#00cec9', '#ffffff');
      } else draw3DBlock(x, 0, o.z, 1.8, 0.95, 0.9, '#48dbfb', '#ffffff');
    } else if (item.type === 'fish') {
      const f = item.data, p = project(LANES[f.lane], 0.9 + Math.sin(runTime + f.z) * 0.15, f.z);
      if (p) {
        const s = p.scale * 0.015;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(s, s); ctx.fillStyle = '#ff9f43';
        ctx.beginPath(); ctx.ellipse(0, 0, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(32, -11); ctx.lineTo(32, 11); ctx.fill(); ctx.restore();
      }
    } else if (item.type === 'key') {
      const k = item.data, p = project(LANES[k.lane], 1.15 + Math.sin(runTime * 1.5) * 0.2, k.z);
      if (p) {
        const s = p.scale * 0.018;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(s * Math.cos(runTime * 0.8), s);
        ctx.strokeStyle = '#ffd32a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, -14, 12, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#ffd32a'; ctx.fillRect(-3, -2, 6, 26); ctx.fillRect(3, 12, 9, 5); ctx.fillRect(3, 20, 9, 5);
        ctx.restore();
      }
     } else if (item.type === 'boost') {
      const b = item.data;
      const p = project(LANES[b.lane], 1.1 + Math.sin(runTime * 2) * 0.2, b.z);
      if (p) {
        const s = p.scale * 0.018;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(s, s);
        ctx.fillStyle = b.kind === 'x2' ? '#ff9f43' : '#1dd1a1';
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
                ctx.fillText(b.kind === 'x2' ? 'x2' : '▲', 0, 6);
        ctx.restore();
      }
    }
  });

  ctx.font = 'bold 15px sans-serif';

  let by = 110;
  if (x2Time > 0) {
    ctx.fillStyle = '#feca57';
    ctx.fillText('x2 Очки: ' + Math.ceil(x2Time / 60) + 'с', 16, by);
    by += 22;
  }
  if (jumpBoostTime > 0) {
    ctx.fillStyle = '#1dd1a1';
    ctx.fillText('Супер-ласты: ' + Math.ceil(jumpBoostTime / 60) + 'с', 16, by);
  }

  requestAnimationFrame(updateAndDraw);
}

updateAndDraw();