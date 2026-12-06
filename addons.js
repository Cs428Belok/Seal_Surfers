// === SEAL SURFERS 3D: ЗВУК, ВТОРОЕ ДЫХАНИЕ, БОНУСЫ И УЛУЧШЕННОЕ 3D ===
(function() {
  // 1. ЗВУКОВОЙ ДВИЖОК (Web Audio API)
  let soundEnabled = localStorage.getItem('seal_sound') !== 'off';
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let audioCtx = null;

  function initAudio() {
    if (!audioCtx && AudioCtx) audioCtx = new AudioCtx();
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  }

  let fishCombo = 0, lastFishTime = 0;

  window.playSealSound = function(type) {
    if (!soundEnabled) return;
    initAudio();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'fish') {
      fishCombo = (Date.now() - lastFishTime < 1200) ? Math.min(fishCombo + 1, 15) : 0;
      lastFishTime = Date.now();
      const freq = 520 + fishCombo * 45;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.12);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now); osc.stop(now + 0.14);
    } else if (type === 'jump') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.18);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.start(now); osc.stop(now + 0.19);
    } else if (type === 'slide') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.15);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now); osc.stop(now + 0.16);
    } else if (type === 'key') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1320, now + 0.08);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now); osc.stop(now + 0.25);
    } else if (type === 'crash') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.35);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.start(now); osc.stop(now + 0.36);
    }
  };

  // 2. КЛАВИАТУРА (ПК)
  window.addEventListener('keydown', (e) => {
    if (typeof isPaused !== 'undefined' && isPaused) return;
    if (typeof gameOver !== 'undefined' && gameOver) {
      if ((e.code === 'Space' || e.code === 'Enter') && typeof resetGame === 'function') resetGame();
      return;
    }
    if (typeof player === 'undefined') return;
    if ((e.code === 'ArrowLeft' || e.code === 'KeyA') && player.lane > 0) player.lane--;
    else if ((e.code === 'ArrowRight' || e.code === 'KeyD') && player.lane < 2) player.lane++;
    else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
      if (!player.isJumping) {
        player.isJumping = true; player.isSliding = false;
        player.vy = (typeof jumpBoostTime !== 'undefined' && jumpBoostTime > 0) ? 0.53 : 0.42;
        playSealSound('jump');
      }
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      if (!player.isJumping) { player.isSliding = true; player.slideTimer = 36; playSealSound('slide'); }
      else player.vy = -0.55;
    }
  });

  // 3. ЧАСТИЦЫ И ТРЯСКА
  const particles = [];
  window.spawnParticles = function(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 7,
        vy: (Math.random() - 0.8) * 6,
        size: Math.random() * 4 + 2,
        color, life: 1.0
      });
    }
  };

  let shakeAmount = 0;
  window.shakeScreen = function() { shakeAmount = 14; };

  // 4. УЛУЧШЕНИЕ 3D-ГРАФИКИ (3D-ОБЪЕКТЫ ПО БОКАМ, ТУМАН ГОРИЗОНТА, НАКЛОН КАМЕРЫ)
  const sideProps = [];
  for (let i = 0; i < 18; i++) {
    sideProps.push({
      side: i % 2 === 0 ? -1 : 1,
      z: (i / 18) * 80,
      h: 2.2 + (i * 1.7) % 3.5,
      w: 1.4 + (i * 0.9) % 1.8,
      offset: 5.8 + (i * 1.3) % 3.5
    });
  }

  let camTilt = 0;

  function drawEnhanced3D(ctx, c) {
    if (typeof project !== 'function' || typeof LANES === 'undefined' || typeof player === 'undefined') return;

    const theme = (typeof currentRoad !== 'undefined') ? currentRoad : 'ice';
    const roadColors = (typeof getRoadColors === 'function') ? getRoadColors() : { sky2: '#dff9fb', wall: '#82ccdd', line: '#74b9ff' };

    // А) 3D-декорации по бокам трассы (айсберги, скалы, неоновые башни)
    const moveStep = (typeof gameOver !== 'undefined' && !gameOver && typeof speed !== 'undefined') ? speed : 0;
    sideProps.sort((a, b) => b.z - a.z);

    sideProps.forEach(prop => {
      prop.z -= moveStep;
      if (prop.z < -2) prop.z += 82;

      const x = prop.side * prop.offset;
      const base = project(x, 0, prop.z);
      const top = project(x, prop.h, prop.z);
      const left = project(x - prop.w, 0, prop.z);
      const right = project(x + prop.w, 0, prop.z);
      if (!base || !top || !left || !right) return;

      const alpha = Math.max(0, Math.min(1, (80 - prop.z) / 25));
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;

      // Левая грань 3D-пирамиды/скалы
      ctx.fillStyle = theme === 'neon' ? '#1e3799' : (theme === 'volcano' ? '#2f3640' : '#dff9fb');
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(left.x, left.y);
      ctx.lineTo(base.x, base.y + 4);
      ctx.closePath();
      ctx.fill();

      // Правая (теневая) грань 3D-пирамиды/скалы
      ctx.fillStyle = theme === 'neon' ? '#0c2461' : (theme === 'volcano' ? '#1e272e' : '#82ccdd');
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(right.x, right.y);
      ctx.lineTo(base.x, base.y + 4);
      ctx.closePath();
      ctx.fill();

      if (theme === 'neon' || theme === 'space') {
        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    });

    // Б) Атмосферная дымка (3D-туман на горизонте)
    const hy = (project(0, 0, 80) || { y: c.height * 0.42 }).y;
    const fog = ctx.createLinearGradient(0, hy - 18, 0, hy + 45);
    fog.addColorStop(0, 'rgba(255,255,255,0)');
    fog.addColorStop(0.45, roadColors.sky2 || 'rgba(223,249,251,0.85)');
    fog.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fog;
    ctx.fillRect(0, hy - 18, c.width, 65);

    // В) Линии скорости по краям экрана при разгоне
    if (typeof speed !== 'undefined' && speed > 0.65 && typeof gameOver !== 'undefined' && !gameOver) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const sideX = (i % 2 === 0) ? 12 + i * 5 : c.width - 12 - i * 5;
        const y1 = ((Date.now() * 0.8 + i * 130) % c.height);
        ctx.beginPath();
        ctx.moveTo(sideX, y1);
        ctx.lineTo(sideX, y1 + 45);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Г) Плавный 3D-наклон камеры при смене полосы + тряска
    const targetTilt = (LANES[player.lane] - player.x) * -0.035;
    camTilt += (targetTilt - camTilt) * 0.15;
    let sx = 0, sy = 0;
    if (shakeAmount > 0.2) {
      sx = (Math.random() - 0.5) * shakeAmount;
      sy = (Math.random() - 0.5) * shakeAmount;
      shakeAmount *= 0.82;
    }
    c.style.transform = `scale(1.04) rotate(${camTilt}rad) translate(${sx}px, ${sy}px)`;
  }

  // Отслеживание событий игры
  let prevScore = 0, prevKeys = 0, prevGameOver = false, prevJumping = false, prevSliding = false;
  let invincibleTimer = 0;

  setInterval(() => {
    if (typeof score !== 'undefined') {
      if (score > prevScore && !gameOver) {
        playSealSound('fish');
        const c = document.getElementById('game');
        if (c) spawnParticles(c.width / 2, c.height * 0.65, '#f1c40f', 10);
      }
      prevScore = score;
    }
    if (typeof totalKeys !== 'undefined') {
      if (totalKeys > prevKeys) playSealSound('key');
      prevKeys = totalKeys;
    }
    if (typeof player !== 'undefined') {
      if (player.isJumping && !prevJumping) playSealSound('jump');
      if (player.isSliding && !prevSliding) playSealSound('slide');
      prevJumping = player.isJumping;
      prevSliding = player.isSliding;

      if (player.isSliding && !gameOver) {
        const c = document.getElementById('game');
        if (c) spawnParticles(c.width / 2, c.height * 0.72, '#ffffff', 2);
      }
    }
    if (typeof gameOver !== 'undefined') {
      if (gameOver && !prevGameOver) {
        if (invincibleTimer > 0) {
          gameOver = false;
          const goScreen = document.getElementById('gameover-screen');
          if (goScreen) goScreen.style.display = 'none';
        } else {
          playSealSound('crash');
          shakeScreen();
          updateReviveButton();
        }
      }
      prevGameOver = gameOver;
    }
    if (invincibleTimer > 0) {
      invincibleTimer--;
      if (typeof obstacles !== 'undefined') obstacles = obstacles.filter(o => o.z > 25);
    }
  }, 50);

  // Главный цикл отрисовки 3D-слоёв и частиц
  function renderLoop() {
    const c = document.getElementById('game');
    if (c) {
      const ctx = c.getContext('2d');
      drawEnhanced3D(ctx, c);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx; p.y += p.vy; p.vy += 0.25; p.life -= 0.04;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
}
}
requestAnimationFrame(renderLoop);
}
requestAnimationFrame(renderLoop);
// 5. ИНТЕРФЕЙС: ЗВУК, ЕЖЕДНЕВНЫЙ ПОДАРОК И ВТОРОЕ ДЫХАНИЕ
function injectUI() {
const container = document.getElementById('game-container') || document.body;
container.style.overflow = 'hidden';
if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
const bar = document.createElement('div');
bar.style.cssText = 'position:absolute;top:12px;right:12px;z-index:50;display:flex;gap:8px;';
const soundBtn = document.createElement('button');
soundBtn.textContent = soundEnabled ? '🔊' : '🔇';
soundBtn.style.cssText = 'width:38px;height:38px;border-radius:50%;border:none;background:rgba(0,0,0,0.45);color:#fff;font-size:18px;cursor:pointer;backdrop-filter:blur(4px);';
soundBtn.onclick = (e) => {
e.stopPropagation();
soundEnabled = !soundEnabled;
localStorage.setItem('seal_sound', soundEnabled ? 'on' : 'off');
soundBtn.textContent = soundEnabled ? '🔊' : '🔇';
if (soundEnabled) playSealSound('fish');
};
const dailyBtn = document.createElement('button');
dailyBtn.style.cssText = 'height:38px;padding:0 12px;border-radius:19px;border:none;background:linear-gradient(135deg,#f39c12,#e67e22);color:#fff;font-weight:bold;font-size:13px;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,0.25);';
function checkDaily() {
const last = Number(localStorage.getItem('seal_daily_time') || 0);
const ready = Date.now() - last > 24 * 60 * 60 * 1000;
dailyBtn.style.opacity = ready ? '1' : '0.6';
dailyBtn.textContent = ready ? '🎁 Бонус!' : '✅ Взято';
return ready;
}
checkDaily();
dailyBtn.onclick = (e) => {
e.stopPropagation();
if (!checkDaily()) { alert('Ежедневный подарок уже получен! Возвращайся завтра 🦭'); return; }
localStorage.setItem('seal_daily_time', Date.now());
if (typeof totalPoints !== 'undefined') totalPoints += 150;
if (typeof totalKeys !== 'undefined') totalKeys += 1;
if (typeof updateHUD === 'function') updateHUD();
if (typeof saveProgress === 'function') saveProgress();
playSealSound('key');
checkDaily();
alert('🎉 Ежедневная награда: +150 🐟 и +1 🔑!');
};
  bar.appendChild(dailyBtn);
bar.appendChild(soundBtn);
container.appendChild(bar);
const goScreen = document.getElementById('gameover-screen');
if (goScreen) {
const reviveBtn = document.createElement('button');
reviveBtn.id = 'revive-key-btn';
reviveBtn.style.cssText = 'margin-top:14px;padding:12px 22px;border-radius:14px;border:none;background:linear-gradient(135deg,#00b894,#00cec9);color:#fff;font-weight:bold;font-size:16px;cursor:pointer;box-shadow:0 4px 15px rgba(0,206,201,0.4);display:none;';
reviveBtn.onclick = (e) => {
e.stopPropagation();
if (typeof totalKeys !== 'undefined' && totalKeys >= 1) {
totalKeys -= 1;
gameOver = false;
invincibleTimer = 60;
if (typeof obstacles !== 'undefined') obstacles = [];
if (typeof updateHUD === 'function') updateHUD();
if (typeof saveProgress === 'function') saveProgress();
goScreen.style.display = 'none';
playSealSound('key');
}
};
goScreen.appendChild(reviveBtn);
}
}
window.updateReviveButton = function() {
const btn = document.getElementById('revive-key-btn');
if (!btn) return;
const keysCount = typeof totalKeys !== 'undefined' ? totalKeys : 0;
if (keysCount >= 1) {
btn.style.display = 'inline-block';
btn.textContent = 💖 Продолжить за 1 🔑 (есть: ${keysCount});
} else {
btn.style.display = 'none';
}
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectUI);
else injectUI();
})();
