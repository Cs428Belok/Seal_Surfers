(function() {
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
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now); osc.stop(now + 0.14);
    } else if (type === 'jump') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.18);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.start(now); osc.stop(now + 0.19);
    } else if (type === 'slide') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.15);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now); osc.stop(now + 0.16);
    } else if (type === 'key' || type === 'boost') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(type === 'boost' ? 660 : 880, now);
      osc.frequency.setValueAtTime(type === 'boost' ? 990 : 1320, now + 0.08);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now); osc.stop(now + 0.25);
    } else if (type === 'crash') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.35);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.start(now); osc.stop(now + 0.36);
    }
  };

  // ЕЖЕДНЕВНЫЕ МИССИИ
  const todayKey = new Date().toDateString();
  let missionsData = JSON.parse(localStorage.getItem('seal_missions') || 'null');
  if (!missionsData || missionsData.date !== todayKey) {
    missionsData = {
      date: todayKey,
      items: [
        { id: 'fish', title: '🐟 Собрать 25 рыбок', cur: 0, goal: 25, reward: 100, claimed: false },
        { id: 'jump', title: '⬆️ Сделать 15 прыжков', cur: 0, goal: 15, reward: 100, claimed: false },
        { id: 'slide', title: '⬇️ Сделать 10 подкатов', cur: 0, goal: 10, reward: 120, claimed: false }
      ],
      allClaimed: false
    };
    localStorage.setItem('seal_missions', JSON.stringify(missionsData));
  }

  function addMissionProgress(id, amount = 1) {
    let changed = false;
    missionsData.items.forEach(m => {
      if (m.id === id && m.cur < m.goal) {
        m.cur = Math.min(m.goal, m.cur + amount);
        changed = true;
      }
    });
    if (changed) localStorage.setItem('seal_missions', JSON.stringify(missionsData));
  }

  // КЛАВИАТУРА
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') { toggleSealMenu(); return; }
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
      }
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      if (!player.isJumping) { player.isSliding = true; player.slideTimer = 36; }
      else player.vy = -0.55;
    }
  });

  let shakeAmount = 0;
  window.shakeScreen = function() { shakeAmount = 12; };

  // БУСТЕРЫ НА ТРАССЕ
  const trackBoosters = [];
  let magnetTime = 0, shieldTime = 0, doubleFishTime = 0;
  let boostSpawnTick = 0;

  const sideProps = [];
  for (let i = 0; i < 16; i++) {
    sideProps.push({
      side: i % 2 === 0 ? -1 : 1,
      z: (i / 16) * 80,
      h: 2.0 + (i * 1.7) % 3.2,
      w: 1.3 + (i * 0.9) % 1.6,
      offset: 6.2 + (i * 1.3) % 3.2
    });
  }

  let camTilt = 0;

  function drawEnhanced3D(ctx, c) {
    if (typeof project !== 'function' || typeof LANES === 'undefined' || typeof player === 'undefined') return;

    const theme = (typeof currentRoad !== 'undefined') ? currentRoad : 'ice';
    const paused = (typeof isPaused !== 'undefined' && isPaused);
    const activeRun = (typeof gameOver !== 'undefined' && !gameOver && !paused);
    const moveStep = (activeRun && typeof speed !== 'undefined') ? speed : 0;

    // 3D-скалы по бокам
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

      const alpha = Math.max(0, Math.min(1, (75 - prop.z) / 25));
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;

      ctx.fillStyle = theme === 'neon' ? '#1e3799' : (theme === 'volcano' ? '#2f3640' : '#dff9fb');
      ctx.beginPath();
      ctx.moveTo(top.x, top.y); ctx.lineTo(left.x, left.y); ctx.lineTo(base.x, base.y + 4);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = theme === 'neon' ? '#0c2461' : (theme === 'volcano' ? '#1e272e' : '#82ccdd');
      ctx.beginPath();
      ctx.moveTo(top.x, top.y); ctx.lineTo(right.x, right.y); ctx.lineTo(base.x, base.y + 4);
      ctx.closePath(); ctx.fill();

      if (theme === 'neon' || theme === 'space') {
        ctx.strokeStyle = '#00ffff'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      ctx.restore();
    });

    // Спавн и отрисовка бустеров на трассе
    if (activeRun) {
      boostSpawnTick++;
      if (boostSpawnTick > 340 && Math.random() < 0.03) {
        boostSpawnTick = 0;
        const kinds = ['magnet', 'shield', 'x2'];
        trackBoosters.push({
          lane: Math.floor(Math.random() * 3),
          z: 75,
          kind: kinds[Math.floor(Math.random() * kinds.length)]
        });
      }
    }

    for (let i = trackBoosters.length - 1; i >= 0; i--) {
      const b = trackBoosters[i];
      b.z -= moveStep;
      if (b.z < -2) { trackBoosters.splice(i, 1); continue; }

      const bx = LANES[b.lane];
      const bob = Math.sin(Date.now() * 0.008 + i) * 0.25 + 0.7;
      const p = project(bx, bob, b.z);
      if (p) {
        const r = Math.max(10, p.scale * 0.45);
        ctx.save();
        ctx.fillStyle = b.kind === 'magnet' ? 'rgba(231,76,60,0.9)' : (b.kind === 'shield' ? 'rgba(0,206,201,0.9)' : 'rgba(241,196,15,0.92)');
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.font = `${Math.max(12, Math.round(r * 1.1))}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(b.kind === 'magnet' ? '🧲' : (b.kind === 'shield' ? '🏄' : '✨'), p.x, p.y);
        ctx.restore();
      }

      // Подбор бустера
      if (activeRun && Math.abs(b.z) < 1.8 && Math.abs(bx - player.x) < 1.2) {
        playSealSound('boost');
        if (b.kind === 'magnet') magnetTime = 200;
        else if (b.kind === 'shield') shieldTime = 240;
        else if (b.kind === 'x2') doubleFishTime = 200;
        trackBoosters.splice(i, 1);
      }
    }

    // Визуальный купол щита вокруг тюленя
    if (shieldTime > 0 && activeRun) {
      const sp = project(player.x, player.y + 0.6, 0);
      if (sp) {
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 230, 230, 0.75)';
        ctx.fillStyle = 'rgba(0, 230, 230, 0.14)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.scale * 0.9, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }

    const targetTilt = (LANES[player.lane] - player.x) * -0.03;
    camTilt += (targetTilt - camTilt) * 0.15;
    let sx = 0, sy = 0;
    if (shakeAmount > 0.2) {
      sx = (Math.random() - 0.5) * shakeAmount;
      sy = (Math.random() - 0.5) * shakeAmount;
      shakeAmount *= 0.82;
    }
    c.style.transform = `scale(1.03) rotate(${camTilt}rad) translate(${sx}px, ${sy}px)`;
  }

  let prevScore = 0, prevKeys = 0, prevGameOver = false, prevJumping = false, prevSliding = false;
  let invincibleTimer = 0;

  setInterval(() => {
    const menuBtn = document.getElementById('seal-menu-btn');
    const shopModal = document.getElementById('shop-modal');
    if (menuBtn && shopModal) {
      const shopOpen = getComputedStyle(shopModal).display !== 'none';
      menuBtn.style.display = shopOpen ? 'none' : 'flex';
    }

    const paused = (typeof isPaused !== 'undefined' && isPaused);
    const activeRun = (typeof gameOver !== 'undefined' && !gameOver && !paused);

    // Действие магнита и таймеров бустеров
    if (activeRun) {
      if (magnetTime > 0) {
        magnetTime--;
        if (typeof fishes !== 'undefined' && typeof player !== 'undefined') {
          fishes.forEach(f => {
            if (f.z < 28 && f.z > -1) f.lane = player.lane;
          });
        }
      }
      if (shieldTime > 0) shieldTime--;
      if (doubleFishTime > 0) doubleFishTime--;
    }

    // Обновление плашки активных бустеров
    const boostHud = document.getElementById('seal-boost-hud');
    if (boostHud) {
      const activeTags = [];
      if (magnetTime > 0) activeTags.push(`🧲 ${Math.ceil(magnetTime / 20)}с`);
      if (shieldTime > 0) activeTags.push(`🏄 ${Math.ceil(shieldTime / 20)}с`);
      if (doubleFishTime > 0) activeTags.push(`✨x2 ${Math.ceil(doubleFishTime / 20)}с`);
      boostHud.style.display = (activeTags.length > 0 && activeRun) ? 'flex' : 'none';
      boostHud.textContent = activeTags.join('  |  ');
    }

    if (typeof score !== 'undefined') {
      if (score > prevScore && !gameOver) {
        const diff = score - prevScore;
        if (doubleFishTime > 0) {
          score += diff;
          if (typeof totalPoints !== 'undefined') totalPoints += diff;
          if (typeof updateHUD === 'function') updateHUD();
        }
        playSealSound('fish');
        addMissionProgress('fish', doubleFishTime > 0 ? diff * 2 : diff);
      }
      prevScore = score;
    }
    if (typeof totalKeys !== 'undefined') {
      if (totalKeys > prevKeys) playSealSound('key');
      prevKeys = totalKeys;
    }
    if (typeof player !== 'undefined') {
      if (player.isJumping && !prevJumping) { playSealSound('jump'); addMissionProgress('jump', 1); }
      if (player.isSliding && !prevSliding) { playSealSound('slide'); addMissionProgress('slide', 1); }
      prevJumping = player.isJumping;
      prevSliding = player.isSliding;
    }
    if (typeof gameOver !== 'undefined') {
      if (gameOver && !prevGameOver) {
        if (shieldTime > 0) {
          // Сработал ледяной щит!
          shieldTime = 0;
          invincibleTimer = 35;
          gameOver = false;
          if (typeof obstacles !== 'undefined') obstacles = obstacles.filter(o => o.z > 20);
          const goScreen = document.getElementById('gameover-screen');
          if (goScreen) goScreen.style.display = 'none';
          playSealSound('boost');
        } else if (invincibleTimer > 0) {
          gameOver = false;
          const goScreen = document.getElementById('gameover-screen');
          if (goScreen) goScreen.style.display = 'none';
        } else {
          magnetTime = 0; shieldTime = 0; doubleFishTime = 0;
          trackBoosters.length = 0;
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

  function renderLoop() {
    const c = document.getElementById('game');
    if (c) drawEnhanced3D(c.getContext('2d'), c);
    requestAnimationFrame(renderLoop);
  }
  requestAnimationFrame(renderLoop);

  let menuOpen = false;
  window.toggleSealMenu = function(forceState) {
    const overlay = document.getElementById('seal-menu-overlay');
    if (!overlay) return;
    menuOpen = (typeof forceState === 'boolean') ? forceState : !menuOpen;
    overlay.style.display = menuOpen ? 'flex' : 'none';
    if (typeof isPaused !== 'undefined') isPaused = menuOpen;

    if (menuOpen) {
      const statsEl = document.getElementById('seal-menu-stats');
      if (statsEl) {
        const rec = typeof highScore !== 'undefined' ? highScore : 0;
        const pts = typeof totalPoints !== 'undefined' ? totalPoints : 0;
        const k = typeof totalKeys !== 'undefined' ? totalKeys : 0;
        statsEl.innerHTML = `🏆 Рекорд: <b>${rec}</b> &nbsp;|&nbsp; 🐟 <b>${pts}</b> &nbsp;|&nbsp; 🔑 <b>${k}</b>`;
      }
      renderMissionsInMenu();
    }
  };

  function renderMissionsInMenu() {
    const box = document.getElementById('seal-missions-box');
    if (!box) return;
    box.innerHTML = '';

    missionsData.items.forEach((m, idx) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;background:rgba(255,255,255,0.06);padding:7px 10px;border-radius:10px;font-size:12px;';
      const done = m.cur >= m.goal;

      const label = document.createElement('span');
      label.textContent = `${m.title} (${m.cur}/${m.goal})`;

      const act = document.createElement('button');
      act.style.cssText = 'padding:4px 9px;border-radius:8px;border:none;font-weight:bold;font-size:11px;cursor:pointer;color:#fff;';
      if (m.claimed) {
        act.textContent = '✅';
        act.style.background = 'rgba(255,255,255,0.15)';
      } else if (done) {
        act.textContent = `+${m.reward} 🐟`;
        act.style.background = '#00b894';
        act.onclick = (e) => {
          e.stopPropagation();
          m.claimed = true;
          if (typeof totalPoints !== 'undefined') totalPoints += m.reward;
          if (missionsData.items.every(x => x.claimed) && !missionsData.allClaimed) {
            missionsData.allClaimed = true;
            if (typeof totalKeys !== 'undefined') totalKeys += 1;
          }
          localStorage.setItem('seal_missions', JSON.stringify(missionsData));
          if (typeof updateHUD === 'function') updateHUD();
          if (typeof saveProgress === 'function') saveProgress();
          playSealSound('key');
          toggleSealMenu(true);
        };
      } else {
        act.textContent = 'В процессе';
        act.style.background = 'rgba(255,255,255,0.1)';
      }

      row.appendChild(label);
      row.appendChild(act);
      box.appendChild(row);
    });
  }

  function injectUI() {
    const container = document.getElementById('game-container') || document.body;
    container.style.overflow = 'hidden';
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';

    // Компактная плашка активных бустеров
    const boostHud = document.createElement('div');
    boostHud.id = 'seal-boost-hud';
    boostHud.style.cssText = 'position:absolute;top:64px;left:50%;transform:translateX(-50%);z-index:20;background:rgba(0,0,0,0.55);color:#fff;padding:4px 12px;border-radius:14px;font-size:12px;font-weight:bold;display:none;backdrop-filter:blur(4px);white-space:nowrap;';
    container.appendChild(boostHud);

    // Кнопка меню
    const menuBtn = document.createElement('button');
    menuBtn.id = 'seal-menu-btn';
    menuBtn.textContent = '☰';
    menuBtn.style.cssText = 'position:absolute;top:14px;right:14px;z-index:25;width:40px;height:40px;border-radius:12px;border:none;background:rgba(0,0,0,0.45);color:#fff;font-size:20px;display:flex;align-items:center;justify-content:center;cursor:pointer;backdrop-filter:blur(4px);';
    menuBtn.onclick = (e) => { e.stopPropagation(); toggleSealMenu(true); };
    container.appendChild(menuBtn);

    // Окно меню
    const overlay = document.createElement('div');
    overlay.id = 'seal-menu-overlay';
    overlay.style.cssText = 'position:absolute;inset:0;z-index:100;background:rgba(10,18,32,0.84);backdrop-filter:blur(6px);display:none;flex-direction:column;align-items:center;justify-content:center;padding:16px;color:#fff;font-family:sans-serif;';
    overlay.onclick = (e) => { if (e.target === overlay) toggleSealMenu(false); };

    const card = document.createElement('div');
    card.style.cssText = 'width:100%;max-width:320px;background:linear-gradient(180deg,#1e2a44,#141c2e);border:1px solid rgba(255,255,255,0.12);border-radius:22px;padding:18px;display:flex;flex-direction:column;gap:9px;box-shadow:0 15px 35px rgba(0,0,0,0.5);text-align:center;';

    const title = document.createElement('h3');
    title.textContent = '🦭 Меню игры';
    title.style.cssText = 'margin:0;font-size:19px;';

    const stats = document.createElement('div');
    stats.id = 'seal-menu-stats';
    stats.style.cssText = 'font-size:13px;background:rgba(255,255,255,0.08);padding:7px 10px;border-radius:12px;';

    const mTitle = document.createElement('div');
    mTitle.textContent = '🎯 Задания дня (все 3 = +1 🔑)';
    mTitle.style.cssText = 'font-size:12px;color:#ffeaa7;font-weight:bold;text-align:left;margin-top:2px;';

    const missionsBox = document.createElement('div');
    missionsBox.id = 'seal-missions-box';
    missionsBox.style.cssText = 'display:flex;flex-direction:column;gap:6px;';

    const btnStyle = 'width:100%;padding:11px;border-radius:13px;border:none;color:#fff;font-weight:bold;font-size:14px;cursor:pointer;';

    const resumeBtn = document.createElement('button');
    resumeBtn.textContent = '▶️ Продолжить игру';
    resumeBtn.style.cssText = btnStyle + 'background:linear-gradient(135deg,#00b894,#00cec9);margin-top:2px;';
    resumeBtn.onclick = (e) => { e.stopPropagation(); toggleSealMenu(false); };

    const dailyBtn = document.createElement('button');
    dailyBtn.style.cssText = btnStyle + 'background:linear-gradient(135deg,#f39c12,#e67e22);';
    function checkDaily() {
      const last = Number(localStorage.getItem('seal_daily_time') || 0);
            const ready = Date.now() - last > 24 * 60 * 60 * 1000;
      dailyBtn.style.opacity = ready ? '1' : '0.6';
      dailyBtn.textContent = ready ? '🎁 Бонус дня (+150 🐟)' : '✅ Бонус получен сегодня';
      return ready;
    }
    checkDaily();
    dailyBtn.onclick = (e) => {
      e.stopPropagation();
      if (!checkDaily()) return;
      localStorage.setItem('seal_daily_time', Date.now());
      if (typeof totalPoints !== 'undefined') totalPoints += 150;
      if (typeof totalKeys !== 'undefined') totalKeys += 1;
      if (typeof updateHUD === 'function') updateHUD();
      if (typeof saveProgress === 'function') saveProgress();
      playSealSound('key');
      checkDaily();
      toggleSealMenu(true);
    };

    const soundBtn = document.createElement('button');
    soundBtn.textContent = soundEnabled ? '🔊 Звук: ВКЛ' : '🔇 Звук: ВЫКЛ';
    soundBtn.style.cssText = btnStyle + 'background:rgba(255,255,255,0.14);';
    soundBtn.onclick = (e) => {
      e.stopPropagation();
      soundEnabled = !soundEnabled;
      localStorage.setItem('seal_sound', soundEnabled ? 'on' : 'off');
      soundBtn.textContent = soundEnabled ? '🔊 Звук: ВКЛ' : '🔇 Звук: ВЫКЛ';
      if (soundEnabled) playSealSound('fish');
    };

    const shopMenuBtn = document.createElement('button');
    shopMenuBtn.textContent = '🛍 Открыть Магазин 3D';
    shopMenuBtn.style.cssText = btnStyle + 'background:linear-gradient(135deg,#6c5ce7,#a29bfe);';
    shopMenuBtn.onclick = (e) => {
      e.stopPropagation();
      toggleSealMenu(false);
      const origShopBtn = document.getElementById('shop-btn');
      if (origShopBtn) origShopBtn.click();
    };

    card.appendChild(title);
    card.appendChild(stats);
    card.appendChild(mTitle);
    card.appendChild(missionsBox);
    card.appendChild(resumeBtn);
    card.appendChild(dailyBtn);
    card.appendChild(soundBtn);
    card.appendChild(shopMenuBtn);
    overlay.appendChild(card);
    container.appendChild(overlay);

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
          if (typeof obstacles !== 'undefined') obstacles.length = 0;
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
      btn.textContent = `💖 Продолжить за 1 🔑 (есть: ${keysCount})`;
    } else {
      btn.style.display = 'none';
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectUI);
  else injectUI();
})();
