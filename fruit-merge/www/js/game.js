/**
 * Juicy Drop — Fruit Merge Physics & Game Loop
 */
(function () {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const nextCanvas = document.getElementById('next-canvas');
  const nextCtx = nextCanvas.getContext('2d');

  // HUD elements
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best-score');
  const coinsEl = document.getElementById('coins');
  const coinsHudBtn = document.getElementById('btn-coins-hud');
  const dangerBadge = document.getElementById('danger-badge');
  const dangerTimerEl = document.getElementById('danger-timer');
  const adBreakToast = document.getElementById('ad-break-toast');
  const adBreakSecEl = document.getElementById('ad-break-sec');
  const hammerBanner = document.getElementById('hammer-banner');
  const hammerBtn = document.getElementById('btn-hammer');
  const shakeBtn = document.getElementById('btn-shake');
  const shopBtn = document.getElementById('btn-shop');
  const dailyMiniBadge = document.getElementById('daily-mini-badge');
  const hammerCostEl = document.getElementById('hammer-cost');
  const shakeCostEl = document.getElementById('shake-cost');
  const soundBtn = document.getElementById('btn-sound');
  const restartBtn = document.getElementById('btn-restart');
  const cancelHammerBtn = document.getElementById('btn-cancel-hammer');
  const gameoverModal = document.getElementById('gameover-modal');
  const finalScoreEl = document.getElementById('final-score');
  const finalBestEl = document.getElementById('final-best');
  const newBestPill = document.getElementById('new-best-pill');
  const reviveBtn = document.getElementById('btn-revive');
  const playAgainBtn = document.getElementById('btn-play-again');
  const evoList = document.getElementById('evolution-list');

  // Shop & Rewards Modal elements
  const shopModal = document.getElementById('shop-modal');
  const shopCoinsEl = document.getElementById('shop-coins');
  const closeShopBtn = document.getElementById('btn-close-shop');
  const tabEarnBtn = document.getElementById('tab-earn');
  const tabBuyBtn = document.getElementById('tab-buy');
  const panelEarn = document.getElementById('panel-earn');
  const panelBuy = document.getElementById('panel-buy');
  const dailyProgressText = document.getElementById('daily-progress-text');
  const dailyProgressFill = document.getElementById('daily-progress-fill');
  const watchCoinAdBtn = document.getElementById('btn-watch-coin-ad');
  const adBossBtn = document.getElementById('btn-ad-boss');
  const adPineappleBtn = document.getElementById('btn-ad-pineapple');
  const buyHammerBtn = document.getElementById('btn-buy-hammer');
  const buyShakeBtn = document.getElementById('btn-buy-shake');
  const buyBombBtn = document.getElementById('btn-buy-bomb');
  const buyBossBtn = document.getElementById('btn-buy-boss');
  const buyThemeBtn = document.getElementById('btn-buy-theme');

  // Logical playfield dimensions (scaled smoothly to any screen)
  const W = 360;
  const H = 500;
  const DANGER_Y = 82;
  const DROP_Y = 38;
  const GRAVITY = 0.44;
  const SUBSTEPS = 6;
  const DROP_COOLDOWN_MS = 380;

  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let balls = [];
  let particles = [];
  let floaters = [];

  let score = 0;
  let bestScore = parseInt(localStorage.getItem('jd_best') || '0', 10);
  let coins = parseInt(localStorage.getItem('jd_coins') || '50', 10);
  let pineappleAdCount = 0;
  let spiderThemeOwned = localStorage.getItem('jd_theme_spider') === '1';
  let activeTheme = localStorage.getItem('jd_active_theme') || 'loki';

  // Daily 5-video mission tracker (resets every calendar day)
  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }
  function loadDailyAds() {
    const savedDate = localStorage.getItem('jd_daily_date');
    const today = getTodayKey();
    if (savedDate !== today) {
      localStorage.setItem('jd_daily_date', today);
      localStorage.setItem('jd_daily_ads', '0');
      localStorage.setItem('jd_daily_bonus_claimed', '0');
      return 0;
    }
    return parseInt(localStorage.getItem('jd_daily_ads') || '0', 10);
  }
  let dailyAdsWatched = loadDailyAds();
  let dailyBonusClaimed = localStorage.getItem('jd_daily_bonus_claimed') === '1';

  function saveCoins() {
    localStorage.setItem('jd_coins', String(coins));
  }

  function addCoins(amount, labelText) {
    coins += amount;
    saveCoins();
    if (labelText) {
      floaters.push({ x: W / 2, y: H * 0.28, text: labelText, life: 1.4, big: true });
    }
    updateHUD();
  }

  function recordVideoWatched() {
    dailyAdsWatched = loadDailyAds() + 1;
    localStorage.setItem('jd_daily_ads', String(dailyAdsWatched));
    if (dailyAdsWatched >= 5 && !dailyBonusClaimed) {
      dailyBonusClaimed = true;
      localStorage.setItem('jd_daily_bonus_claimed', '1');
      addCoins(300, '🎉 5/5 DAILY BONUS +300 🪙!');
      window.SoundFX.funnyLaugh();
    }
    updateHUD();
  }

  function applyTheme(theme) {
    activeTheme = theme;
    localStorage.setItem('jd_active_theme', theme);
    document.body.classList.toggle('theme-spider', theme === 'spider');
  }
  applyTheme(activeTheme);
  let currentLevel = 0;
  let nextLevel = 1;
  let aimX = W / 2;
  let canDrop = true;
  let lastDropTime = 0;
  let isGameOver = false;
  let isPaused = false;
  let hammerMode = false;
  let freeHammers = 1;
  let freeShakes = 1;
  let revivedOnce = false;
  let dangerSeconds = 0;
  let screenShake = 0;
  let comboCount = 0;
  let lastMergeTime = 0;
  let nextBallId = 1;
  let isPointerDown = false;

  // Build evolution bar (with user's actual photo in the 6th slot!)
  window.FRUITS.forEach((f, idx) => {
    const span = document.createElement('span');
    span.className = 'evo-dot';
    span.title = f.name;
    if (f.isPhoto) {
      const img = document.createElement('img');
      img.src = f.imgSrc;
      img.alt = f.name;
      img.className = 'evo-face';
      img.style.cursor = 'pointer';
      img.title = 'Tap to hear funny voice!';
      img.addEventListener('click', () => window.SoundFX.funnyLaugh());
      span.appendChild(img);
    } else {
      span.textContent = f.emoji;
    }
    evoList.appendChild(span);
    if (idx < window.FRUITS.length - 1) {
      const arr = document.createElement('span');
      arr.className = 'evo-arrow';
      arr.textContent = '›';
      evoList.appendChild(arr);
    }
  });

  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
  }

  function randomDropLevel() {
    // Only drop tiers 0..4 (Cherry to Lemon) so big fruits must be merged!
    const weights = [32, 28, 20, 13, 7];
    let r = Math.random() * 100;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) return i;
    }
    return 0;
  }

  function drawNextPreview() {
    nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
    const f = window.FRUITS[nextLevel];
    const scale = Math.min(1, 17 / f.radius);
    window.drawFruitGraphic(nextCtx, 22, 22, nextLevel, 0, scale);
  }

  function updateHUD() {
    scoreEl.textContent = score;
    bestEl.textContent = bestScore;
    coinsEl.textContent = coins;
    shopCoinsEl.textContent = coins;
    soundBtn.textContent = window.SoundFX.isMuted() ? '🔇' : '🔊';

    const cappedDaily = Math.min(5, dailyAdsWatched);
    dailyMiniBadge.textContent = dailyBonusClaimed ? 'DONE ✓' : `${cappedDaily}/5 🎬`;
    dailyProgressText.textContent = `${cappedDaily} / 5`;
    dailyProgressFill.style.width = `${(cappedDaily / 5) * 100}%`;
    watchCoinAdBtn.innerHTML = dailyBonusClaimed
      ? '<span>🎬 Watch Video for +50 🪙 (Unlimited)</span>'
      : `<span>🎬 Watch Video (+50 🪙 • ${5 - cappedDaily} left for +300!)</span>`;

    adPineappleBtn.textContent = `🎬 ${pineappleAdCount}/2`;

    buyHammerBtn.disabled = coins < 100;
    buyShakeBtn.disabled = coins < 100;
    buyBombBtn.disabled = coins < 150 || balls.length === 0;
    buyBossBtn.disabled = coins < 180;

    if (spiderThemeOwned) {
      buyThemeBtn.disabled = false;
      buyThemeBtn.textContent = activeTheme === 'spider' ? 'Use Loki' : 'Equip 🕷️';
    } else {
      buyThemeBtn.disabled = coins < 400;
      buyThemeBtn.textContent = '🪙 400';
    }

    if (freeHammers > 0) {
      hammerCostEl.textContent = `FREE (${freeHammers})`;
      hammerCostEl.className = 'p-cost free';
    } else {
      hammerCostEl.textContent = '🎬 AD';
      hammerCostEl.className = 'p-cost ad';
    }

    if (freeShakes > 0) {
      shakeCostEl.textContent = `FREE (${freeShakes})`;
      shakeCostEl.className = 'p-cost free';
    } else {
      shakeCostEl.textContent = '🎬 AD';
      shakeCostEl.className = 'p-cost ad';
    }
  }

  function addScore(pts, x, y, combo = 1) {
    const total = pts * combo;
    score += total;
    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem('jd_best', String(bestScore));
    }
    floaters.push({
      x,
      y,
      text: combo > 1 ? `+${total} (${combo}x!)` : `+${total}`,
      life: 1,
      big: combo > 1
    });
    updateHUD();
  }

  function spawnParticles(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 1.6 + Math.random() * 3.8;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.2,
        r: 2.5 + Math.random() * 3.5,
        color,
        life: 1
      });
    }
  }

  function resetGame() {
    balls = [];
    particles = [];
    floaters = [];
    score = 0;
    currentLevel = randomDropLevel();
    nextLevel = randomDropLevel();
    aimX = W / 2;
    canDrop = true;
    isGameOver = false;
    isPaused = false;
    hammerMode = false;
    freeHammers = 1;
    freeShakes = 1;
    revivedOnce = false;
    dangerSeconds = 0;
    screenShake = 0;
    comboCount = 0;

    gameoverModal.classList.add('hidden');
    dangerBadge.classList.add('hidden');
    hammerBanner.classList.add('hidden');
    hammerBtn.classList.remove('active');
    reviveBtn.classList.remove('hidden');

    drawNextPreview();
    updateHUD();
  }

  function dropFruit() {
    if (!canDrop || isGameOver || isPaused || hammerMode) return;
    const now = performance.now();
    if (now - lastDropTime < DROP_COOLDOWN_MS) return;

    const r = window.FRUITS[currentLevel].radius;
    const x = Math.max(r + 4, Math.min(W - r - 4, aimX));

    balls.push({
      id: nextBallId++,
      x,
      y: DROP_Y,
      vx: (Math.random() - 0.5) * 0.35,
      vy: 0.6,
      angle: 0,
      vAngle: 0,
      level: currentLevel,
      bornAt: now,
      scaleAnim: 1
    });

    window.SoundFX.drop();
    lastDropTime = now;
    currentLevel = nextLevel;
    nextLevel = randomDropLevel();
    drawNextPreview();
  }

  function setHammerMode(on) {
    hammerMode = on;
    hammerBanner.classList.toggle('hidden', !on);
    hammerBtn.classList.toggle('active', on);
  }

  async function handleHammerClick() {
    if (isGameOver || isPaused) return;
    if (hammerMode) {
      setHammerMode(false);
      return;
    }
    if (balls.length === 0) return;

    if (freeHammers > 0) {
      setHammerMode(true);
    } else {
      isPaused = true;
      const ok = await window.AdManager.showRewarded('Unlock 🔨 Hammer Power-Up');
      isPaused = false;
      if (ok) {
        freeHammers = 1;
        recordVideoWatched();
        updateHUD();
        setHammerMode(true);
      }
    }
  }

  async function handleShakeClick() {
    if (isGameOver || isPaused || balls.length === 0) return;

    if (freeShakes > 0) {
      freeShakes--;
      doShake();
      updateHUD();
    } else {
      isPaused = true;
      const ok = await window.AdManager.showRewarded('Unlock 📳 Shake Box Power-Up');
      isPaused = false;
      if (ok) {
        recordVideoWatched();
        doShake();
      }
    }
  }

  function doShake() {
    window.SoundFX.powerup();
    screenShake = 14;
    for (const b of balls) {
      b.vx += (Math.random() - 0.5) * 9;
      b.vy -= 3.5 + Math.random() * 4;
      b.vAngle += (Math.random() - 0.5) * 0.25;
    }
  }

  function triggerGameOver() {
    if (isGameOver) return;
    isGameOver = true;
    setHammerMode(false);
    dangerBadge.classList.add('hidden');
    window.SoundFX.gameOver();

    finalScoreEl.textContent = score;
    finalBestEl.textContent = bestScore;
    newBestPill.classList.toggle('hidden', score === 0 || score < bestScore);
    reviveBtn.classList.toggle('hidden', revivedOnce);
    gameoverModal.classList.remove('hidden');
  }

  async function handleRevive() {
    const ok = await window.AdManager.showRewarded('❤️ Revive & Clear Top Fruits');
    if (!ok) return;

    revivedOnce = true;
    recordVideoWatched();
    // Remove top 40% highest fruits to give breathing room
    balls.sort((a, b) => a.y - b.y);
    const removeCount = Math.max(2, Math.ceil(balls.length * 0.4));
    const removed = balls.splice(0, removeCount);
    removed.forEach((b) => spawnParticles(b.x, b.y, window.FRUITS[b.level].fill, 12));

    window.SoundFX.powerup();
    dangerSeconds = 0;
    isGameOver = false;
    gameoverModal.classList.add('hidden');
  }

  async function handlePlayAgain() {
    gameoverModal.classList.add('hidden');
    await window.AdManager.maybeShowInterstitial();
    resetGame();
  }

  // Coordinate mapping from screen pointer to logical (W x H)
  function getLogicalPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H
    };
  }

  function tryHammerAt(px, py) {
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      const r = window.FRUITS[b.level].radius;
      if (Math.hypot(px - b.x, py - b.y) <= r + 6) {
        spawnParticles(b.x, b.y, window.FRUITS[b.level].fill, 18);
        balls.splice(i, 1);
        freeHammers = Math.max(0, freeHammers - 1);
        window.SoundFX.powerup();
        setHammerMode(false);
        updateHUD();
        return true;
      }
    }
    return false;
  }

  // Pointer controls (works seamlessly for mobile touch & desktop mouse)
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    const pt = getLogicalPoint(e.clientX, e.clientY);
    if (hammerMode) {
      tryHammerAt(pt.x, pt.y);
      return;
    }
    isPointerDown = true;
    aimX = pt.x;
  });

  canvas.addEventListener('pointermove', (e) => {
    const pt = getLogicalPoint(e.clientX, e.clientY);
    if (e.pointerType === 'mouse' || isPointerDown) {
      aimX = pt.x;
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!isPointerDown) return;
    isPointerDown = false;
    const pt = getLogicalPoint(e.clientX, e.clientY);
    aimX = pt.x;
    dropFruit();
  });

  function openShop(tab = 'earn') {
    if (isGameOver) return;
    isPaused = true;
    switchShopTab(tab);
    updateHUD();
    shopModal.classList.remove('hidden');
  }

  function closeShop() {
    shopModal.classList.add('hidden');
    isPaused = false;
  }

  function switchShopTab(tab) {
    const isEarn = tab === 'earn';
    tabEarnBtn.classList.toggle('active', isEarn);
    tabBuyBtn.classList.toggle('active', !isEarn);
    panelEarn.classList.toggle('hidden', !isEarn);
    panelBuy.classList.toggle('hidden', isEarn);
  }

  async function handleWatchCoinAd() {
    const ok = await window.AdManager.showRewarded('Earn +50 🪙 Coins (Daily Mission)');
    if (!ok) return;
    addCoins(50, '+50 🪙 COINS!');
    window.SoundFX.powerup();
    recordVideoWatched();
  }

  async function handleAdBossFruit() {
    const ok = await window.AdManager.showRewarded('Unlock 👑 Boss King (6th Tier) Drop!');
    if (!ok) return;
    currentLevel = 5; // 6th tier (User's Boss Face!)
    recordVideoWatched();
    window.SoundFX.funnyLaugh();
    closeShop();
    floaters.push({ x: W / 2, y: H * 0.25, text: '👑 BOSS READY TO DROP!', life: 1.5, big: true });
  }

  async function handleAdPineappleFruit() {
    const ok = await window.AdManager.showRewarded(`Unlock 🍍 Giant Pineapple (${pineappleAdCount + 1}/2)`);
    if (!ok) return;
    pineappleAdCount++;
    recordVideoWatched();
    window.SoundFX.powerup();
    if (pineappleAdCount >= 2) {
      pineappleAdCount = 0;
      currentLevel = 8; // 9th tier (Giant Pineapple!)
      closeShop();
      floaters.push({ x: W / 2, y: H * 0.25, text: '🍍 GIANT PINEAPPLE READY!', life: 1.5, big: true });
    }
    updateHUD();
  }

  function handleBuyHammer() {
    if (coins < 100) return;
    coins -= 100;
    freeHammers++;
    saveCoins();
    window.SoundFX.powerup();
    updateHUD();
    closeShop();
    setHammerMode(true);
  }

  function handleBuyShake() {
    if (coins < 100) return;
    coins -= 100;
    freeShakes++;
    saveCoins();
    window.SoundFX.powerup();
    updateHUD();
    closeShop();
  }

  function handleBuyBomb() {
    if (coins < 150 || balls.length === 0) return;
    coins -= 150;
    saveCoins();
    // Blast 3 smallest fruits in the jar!
    const sorted = [...balls].sort((a, b) => a.level - b.level);
    const toRemove = new Set(sorted.slice(0, 3).map((b) => b.id));
    balls.forEach((b) => {
      if (toRemove.has(b.id)) spawnParticles(b.x, b.y, window.FRUITS[b.level].fill, 16);
    });
    balls = balls.filter((b) => !toRemove.has(b.id));
    screenShake = 12;
    window.SoundFX.powerup();
    updateHUD();
    closeShop();
  }

  function handleBuyBossDrop() {
    if (coins < 180) return;
    coins -= 180;
    saveCoins();
    currentLevel = 5;
    window.SoundFX.funnyLaugh();
    updateHUD();
    closeShop();
    floaters.push({ x: W / 2, y: H * 0.25, text: '👑 BOSS READY TO DROP!', life: 1.5, big: true });
  }

  function handleBuyOrToggleTheme() {
    if (spiderThemeOwned) {
      applyTheme(activeTheme === 'spider' ? 'loki' : 'spider');
      window.SoundFX.powerup();
      updateHUD();
      return;
    }
    if (coins < 400) return;
    coins -= 400;
    spiderThemeOwned = true;
    localStorage.setItem('jd_theme_spider', '1');
    saveCoins();
    applyTheme('spider');
    window.SoundFX.funnyLaugh();
    updateHUD();
  }

  // UI Listeners
  hammerBtn.addEventListener('click', handleHammerClick);
  shakeBtn.addEventListener('click', handleShakeClick);
  shopBtn.addEventListener('click', () => openShop('earn'));
  coinsHudBtn.addEventListener('click', () => openShop('buy'));
  closeShopBtn.addEventListener('click', closeShop);
  tabEarnBtn.addEventListener('click', () => switchShopTab('earn'));
  tabBuyBtn.addEventListener('click', () => switchShopTab('buy'));
  watchCoinAdBtn.addEventListener('click', handleWatchCoinAd);
  adBossBtn.addEventListener('click', handleAdBossFruit);
  adPineappleBtn.addEventListener('click', handleAdPineappleFruit);
  buyHammerBtn.addEventListener('click', handleBuyHammer);
  buyShakeBtn.addEventListener('click', handleBuyShake);
  buyBombBtn.addEventListener('click', handleBuyBomb);
  buyBossBtn.addEventListener('click', handleBuyBossDrop);
  buyThemeBtn.addEventListener('click', handleBuyOrToggleTheme);
  cancelHammerBtn.addEventListener('click', () => setHammerMode(false));
  reviveBtn.addEventListener('click', handleRevive);
  playAgainBtn.addEventListener('click', handlePlayAgain);
  restartBtn.addEventListener('click', resetGame);
  soundBtn.addEventListener('click', () => {
    window.SoundFX.toggleMute();
    updateHUD();
  });
  window.addEventListener('resize', resizeCanvas);

  // Physics Step
  function stepPhysics(dt) {
    const now = performance.now();
    const subDt = dt / SUBSTEPS;

    for (let s = 0; s < SUBSTEPS; s++) {
      // Integrate velocities & walls
      for (const b of balls) {
        const r = window.FRUITS[b.level].radius;
        b.vy += GRAVITY * subDt;
        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.angle += b.vAngle * subDt;

        // Gentle air damping
        b.vx *= Math.pow(0.996, subDt);
        b.vAngle *= Math.pow(0.98, subDt);

        if (b.x - r < 0) {
          b.x = r;
          b.vx = Math.abs(b.vx) * 0.25;
        } else if (b.x + r > W) {
          b.x = W - r;
          b.vx = -Math.abs(b.vx) * 0.25;
        }
        if (b.y + r > H) {
          b.y = H - r;
          if (Math.abs(b.vy) > 0.4) {
            b.vy = -Math.abs(b.vy) * 0.18;
          } else {
            b.vy = 0;
          }
          b.vx *= 0.94;
          b.vAngle = b.vx / r;
        }
      }

      // Circle-circle collisions & merges
      const mergedIds = new Set();
      const toAdd = [];

      for (let i = 0; i < balls.length; i++) {
        const a = balls[i];
        if (mergedIds.has(a.id)) continue;

        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j];
          if (mergedIds.has(b.id)) continue;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const ra = window.FRUITS[a.level].radius;
          const rb = window.FRUITS[b.level].radius;
          const minDist = ra + rb;

          if (dist < minDist && dist > 0.0001) {
            // Merge same-level fruits!
            if (a.level === b.level && a.level < window.FRUITS.length - 1) {
              mergedIds.add(a.id);
              mergedIds.add(b.id);

              const newLvl = a.level + 1;
              const mx = (a.x + b.x) / 2;
              const my = (a.y + b.y) / 2;

              if (now - lastMergeTime < 900) {
                comboCount++;
              } else {
                comboCount = 1;
              }
              lastMergeTime = now;

              toAdd.push({
                id: nextBallId++,
                x: mx,
                y: my,
                vx: (a.vx + b.vx) * 0.3,
                vy: -1.6,
                angle: 0,
                vAngle: 0,
                level: newLvl,
                bornAt: now - 1000,
                scaleAnim: 0.6
              });

              spawnParticles(mx, my, window.FRUITS[newLvl].fill, 12 + newLvl * 2);
              addScore(window.FRUITS[newLvl].score, mx, my, comboCount);
              if (window.FRUITS[newLvl].isPhoto) {
                window.SoundFX.funnyLaugh();
                floaters.push({ x: mx, y: my - 22, text: '😂 BOSS KING!', life: 1.35, big: true });
                screenShake = 10;
              } else {
                window.SoundFX.merge(newLvl, comboCount);
                if (newLvl >= 6) screenShake = Math.max(screenShake, newLvl * 0.9);
              }
              break;
            }

            // Elastic/inelastic collision resolution weighted by mass (r^2)
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minDist - dist;
            const ma = ra * ra;
            const mb = rb * rb;
            const totalM = ma + mb;

            a.x -= nx * overlap * (mb / totalM);
            a.y -= ny * overlap * (mb / totalM);
            b.x += nx * overlap * (ma / totalM);
            b.y += ny * overlap * (ma / totalM);

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const velAlongNormal = rvx * nx + rvy * ny;

            if (velAlongNormal < 0) {
              const restitution = 0.16;
              const impulse = -(1 + restitution) * velAlongNormal / (1 / ma + 1 / mb);
              a.vx -= (impulse / ma) * nx;
              a.vy -= (impulse / ma) * ny;
              b.vx += (impulse / mb) * nx;
              b.vy += (impulse / mb) * ny;

              // Tangential rolling feel
              const tx = -ny;
              const ty = nx;
              const vt = rvx * tx + rvy * ty;
              a.vAngle += vt * 0.002;
              b.vAngle -= vt * 0.002;
            }
          }
        }
      }

      if (mergedIds.size > 0) {
        balls = balls.filter((b) => !mergedIds.has(b.id));
        balls.push(...toAdd);
      }
    }

    // Pop-in scale animation
    for (const b of balls) {
      if (b.scaleAnim < 1) {
        b.scaleAnim = Math.min(1, b.scaleAnim + 0.12);
      }
    }

    // Danger line check (ignore freshly dropped fruit for 1.2s)
    let inDanger = false;
    for (const b of balls) {
      if (now - b.bornAt < 1200) continue;
      const r = window.FRUITS[b.level].radius;
      if (b.y - r < DANGER_Y) {
        inDanger = true;
        break;
      }
    }

    if (inDanger) {
      dangerSeconds += dt / 60;
      const left = Math.max(0, 2.5 - dangerSeconds);
      dangerTimerEl.textContent = left.toFixed(1);
      dangerBadge.classList.remove('hidden');
      if (dangerSeconds >= 2.5) {
        triggerGameOver();
      }
    } else {
      dangerSeconds = Math.max(0, dangerSeconds - dt / 30);
      if (dangerSeconds === 0) dangerBadge.classList.add('hidden');
    }

    // Update particles & floaters
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.14;
      p.life -= 0.032;
    }
    particles = particles.filter((p) => p.life > 0);

    for (const fl of floaters) {
      fl.y -= 0.9;
      fl.life -= 0.025;
    }
    floaters = floaters.filter((fl) => fl.life > 0);

    if (screenShake > 0) screenShake *= 0.84;
    if (screenShake < 0.2) screenShake = 0;
  }

  function render() {
    const cw = canvas.width;
    const ch = canvas.height;
    const scaleX = cw / W;
    const scaleY = ch / H;

    ctx.save();
    ctx.clearRect(0, 0, cw, ch);
    ctx.scale(scaleX, scaleY);

    if (screenShake > 0) {
      ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
    }

    // Danger line
    ctx.save();
    ctx.strokeStyle = dangerSeconds > 0 ? 'rgba(239, 68, 68, 0.95)' : 'rgba(250, 204, 21, 0.38)';
    ctx.lineWidth = dangerSeconds > 0 ? 2.5 : 1.5;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(0, DANGER_Y);
    ctx.lineTo(W, DANGER_Y);
    ctx.stroke();
    ctx.restore();

    // Aim guide & current fruit at top
    if (!isGameOver && !hammerMode) {
      const r = window.FRUITS[currentLevel].radius;
      const clampedX = Math.max(r + 4, Math.min(W - r - 4, aimX));

      ctx.save();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(clampedX, DROP_Y + r);
      ctx.lineTo(clampedX, H);
      ctx.stroke();
      ctx.restore();

      window.drawFruitGraphic(ctx, clampedX, DROP_Y, currentLevel, 0, 1);
    }

    // Draw all fruits
    for (const b of balls) {
      window.drawFruitGraphic(ctx, b.x, b.y, b.level, b.angle, b.scaleAnim);
    }

    // Draw particles
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw score popups
    for (const fl of floaters) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, fl.life);
      ctx.font = fl.big ? '900 18px sans-serif' : '800 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#022c22';
      ctx.lineWidth = 3.5;
      ctx.strokeText(fl.text, fl.x, fl.y);
      ctx.fillStyle = fl.big ? '#facc15' : '#6ee7b7';
      ctx.fillText(fl.text, fl.x, fl.y);
      ctx.restore();
    }

    ctx.restore();
  }

  let lastFrame = performance.now();
  function loop(now) {
    const dt = Math.min(2, (now - lastFrame) / 16.667);
    lastFrame = now;
    if (!isGameOver && !isPaused) {
      stepPhysics(dt);
    }
    render();
    requestAnimationFrame(loop);
  }

  // 5-Minute Automatic High-eCPM Ad Break (with policy-safe 3s countdown)
  function triggerFiveMinAdBreak() {
    if (isGameOver || isPaused) return;
    let sec = 3;
    adBreakSecEl.textContent = String(sec);
    adBreakToast.classList.remove('hidden');

    const countdown = setInterval(async () => {
      sec--;
      if (sec > 0) {
        adBreakSecEl.textContent = String(sec);
      } else {
        clearInterval(countdown);
        adBreakToast.classList.add('hidden');
        if (isGameOver || isPaused) return;
        isPaused = true;
        const ok = await window.AdManager.showTimedHighEcpmAd();
        isPaused = false;
        if (ok) {
          addScore(50, W / 2, H * 0.35, 1);
          window.SoundFX.powerup();
        }
      }
    }, 1000);
  }

  // Boot
  resizeCanvas();
  window.AdManager.init().catch(() => {});
  window.AdManager.startAutoBreakTimer(triggerFiveMinAdBreak);
  resetGame();
  requestAnimationFrame(loop);
})();
