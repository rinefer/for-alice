/* ============================================================
   script.js  —  Свет в окнах + Custom Music + Pixel Radio
   ============================================================ */

(function () {
  'use strict';

  /* ============================================================
     RADIO MINI-GAME (PIXEL EDITION + CUSTOM MUSIC)
  ============================================================ */

  const RADIO_MIN_FREQ  = 87.5;
  const RADIO_MAX_FREQ  = 108.0;
  const TARGET_FREQ     = 99.3;
  const LOCK_TOLERANCE  = 0.6;
  const LOCK_ZONE       = 0.18;
  const LOCK_DURATION   = 2400;
  const DIAL_TOTAL_PX   = 1200;

  const radioScreen    = document.getElementById('radioScreen');
  const tuningSlider   = document.getElementById('tuningSlider');
  const dialTape       = document.getElementById('dialTape');
  const knob           = document.getElementById('knob');
  const statusDot      = document.getElementById('statusDot');
  const statusText     = document.getElementById('statusText');
  const statusFreq     = document.getElementById('statusFreq');
  const lockBarWrap    = document.getElementById('lockBarWrap');
  const lockBarFill    = document.getElementById('lockBarFill');
  const magicEyeL      = document.getElementById('magicEyeL');
  const magicEyeR      = document.getElementById('magicEyeR');
  const radioHint      = document.getElementById('radioHint');

  // Подключаем твой файл muzika.mp4
  const customMusic    = document.getElementById('customMusic');
  customMusic.volume   = 0; // Начинаем с нуля

  let rAudioCtx       = null;
  let noiseGainNode   = null;
  let radioStarted    = false;

  function initRadioAudio () {
    if (radioStarted) return;
    radioStarted = true;

    // Пытаемся запустить музыку (браузеры требуют первого клика)
    customMusic.play().catch(e => console.log("Ждем взаимодействия пользователя для запуска аудио"));

    try {
      rAudioCtx = new (window.AudioContext || window.webkitAudioContext)();

      // Генератор белого шума (помехи)
      const bufSize   = rAudioCtx.sampleRate * 3;
      const noiseBuf  = rAudioCtx.createBuffer(1, bufSize, rAudioCtx.sampleRate);
      const noiseData = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) noiseData[i] = Math.random() * 2 - 1;

      const noiseSource = rAudioCtx.createBufferSource();
      noiseSource.buffer = noiseBuf;
      noiseSource.loop   = true;

      const noiseBPF = rAudioCtx.createBiquadFilter();
      noiseBPF.type            = 'bandpass';
      noiseBPF.frequency.value = 2200;
      noiseBPF.Q.value         = 0.6;

      noiseGainNode = rAudioCtx.createGain();
      noiseGainNode.gain.value = 0.22;

      noiseSource.connect(noiseBPF);
      noiseBPF.connect(noiseGainNode);
      noiseGainNode.connect(rAudioCtx.destination);
      noiseSource.start();

    } catch (e) {}
  }

  function updateRadioAudio (proximity) {
    // proximity: 0 = далеко, 1 = точное попадание
    if (rAudioCtx && noiseGainNode) {
      const t = rAudioCtx.currentTime;
      const noiseVol = 0.22 * (1 - proximity * 0.95);
      noiseGainNode.gain.linearRampToValueAtTime(noiseVol, t + 0.08);
    }

    // Управляем громкостью твоего файла
    if (!customMusic.paused || proximity > 0) {
      if (customMusic.paused) customMusic.play();
      customMusic.volume = proximity; // Чем ближе, тем громче
    }
  }

  function stopRadioNoise () {
    if (!rAudioCtx) return;
    try {
      const t = rAudioCtx.currentTime;
      if (noiseGainNode) noiseGainNode.gain.linearRampToValueAtTime(0, t + 0.8);
    } catch (e) {}
  }

  function buildDialTape () {
    const startMHz = 88;
    const endMHz   = 108;
    const range    = endMHz - startMHz;
    const pxPerMHz = DIAL_TOTAL_PX / range;

    dialTape.style.width = DIAL_TOTAL_PX + 'px';

    for (let mhz = startMHz; mhz <= endMHz; mhz += 0.2) {
      const rounded = Math.round(mhz * 10) / 10;
      const mark    = document.createElement('div');
      mark.className = 'dial-mark';
      mark.style.width = (pxPerMHz * 0.2) + 'px';

      const line = document.createElement('div');
      line.className = 'dial-mark-line';

      if (Number.isInteger(Math.round(rounded))) {
        line.classList.add('dial-mark-line--major');
      } else {
        line.classList.add('dial-mark-line--minor');
      }
      mark.appendChild(line);
      dialTape.appendChild(mark);
    }
  }

  let lockTimer      = null;
  let lockProgress   = 0;
  let radioComplete  = false;

  function sliderToFreq (val) {
    return RADIO_MIN_FREQ + (val / 1000) * (RADIO_MAX_FREQ - RADIO_MIN_FREQ);
  }

  function getProximity (freq) {
    const dist = Math.abs(freq - TARGET_FREQ);
    if (dist >= LOCK_TOLERANCE) return 0;
    return 1 - (dist / LOCK_TOLERANCE);
  }

  function onTuningChange () {
    if (radioComplete) return;
    initRadioAudio();

    const val      = parseInt(tuningSlider.value, 10);
    const freq     = sliderToFreq(val);
    const dist     = Math.abs(freq - TARGET_FREQ);
    const proximity = getProximity(freq);
    const inLockZone = dist <= LOCK_ZONE;

    statusFreq.textContent = freq.toFixed(1) + ' МГц';

    const angle = (val / 1000) * 320 - 160;
    knob.style.transform = `rotate(${angle}deg)`;

    const currentPx = ((freq - 88) / (108 - 88)) * DIAL_TOTAL_PX;
    dialTape.style.transform = `translateX(${-currentPx}px)`;

    if (magicEyeL && magicEyeR) {
      const hPct = 10 + (proximity * 40);
      magicEyeL.style.height = hPct + '%';
      magicEyeR.style.height = hPct + '%';
      
      const opacity = 0.3 + (proximity * 0.7);
      magicEyeL.style.opacity = opacity;
      magicEyeR.style.opacity = opacity;
    }

    if (proximity > 0.7) {
      statusDot.classList.add('active');
      statusText.classList.add('locked');
      statusText.textContent = 'СИГНАЛ НАЙДЕН';
    } else if (proximity > 0.3) {
      statusDot.classList.add('active');
      statusText.classList.remove('locked');
      statusText.textContent = 'ПОМЕХИ...';
    } else {
      statusDot.classList.remove('active');
      statusText.classList.remove('locked');
      statusText.textContent = 'ПОИСК...';
    }

    updateRadioAudio(proximity);

    if (inLockZone) {
      lockBarWrap.classList.add('visible');
      if (!lockTimer) {
        const lockStart = Date.now();
        lockTimer = setInterval(() => {
          lockProgress = Math.min(1, (Date.now() - lockStart) / LOCK_DURATION);
          lockBarFill.style.width = (lockProgress * 100) + '%';
          if (lockProgress >= 1) {
            clearInterval(lockTimer);
            lockTimer = null;
            onRadioLocked();
          }
        }, 50);
      }
    } else {
      if (lockTimer) {
        clearInterval(lockTimer);
        lockTimer = null;
      }
      lockProgress = Math.max(0, lockProgress - 0.015);
      lockBarFill.style.width = (lockProgress * 100) + '%';
      if (lockProgress === 0) lockBarWrap.classList.remove('visible');
    }
  }

  function onRadioLocked () {
  if (radioComplete) return;
  radioComplete = true;

  statusText.textContent = 'УСТАНОВЛЕНО ✓';
  statusDot.classList.add('active');
  lockBarFill.style.width = '100%';

  customMusic.volume = 1;

  if (magicEyeL && magicEyeR) {
    magicEyeL.style.height = '50%';
    magicEyeR.style.height = '50%';
    magicEyeL.style.opacity = '1';
    magicEyeR.style.opacity = '1';
  }

  setTimeout(() => {
    stopRadioNoise();
    radioScreen.classList.add('fade-out');
    setTimeout(() => {
      radioScreen.style.display = 'none';
      
      // ВАЖНО: Мы убрали startMainGame()
      // Вместо этого даем фокус игре-ходилке, чтобы она сразу слушала кнопки
      const iframe = document.getElementById('game2-iframe');
      if (iframe) {
        iframe.contentWindow.focus();
      }
    }, 950);
  }, 700);
}

  tuningSlider.addEventListener('input', onTuningChange);
  tuningSlider.addEventListener('mousedown', initRadioAudio);
  tuningSlider.addEventListener('touchstart', initRadioAudio, { passive: true });

  tuningSlider.addEventListener('input', () => {
    if(radioHint) {
      radioHint.style.opacity = '0';
      radioHint.style.transition = 'opacity 0.3s ease';
    }
  }, { once: true });

  buildDialTape();
  const initFreq  = sliderToFreq(parseInt(tuningSlider.value, 10));
  const initPx    = ((initFreq - 88) / (108 - 88)) * DIAL_TOTAL_PX;
  dialTape.style.transform = `translateX(${-initPx}px)`;


  /* ============================================================
     MAIN GAME
  ============================================================ */
  const FLOORS             = 5;
  const WINDOWS_PER_FLOOR  = 5;
  const GOAL               = 10;
  const LIT_DURATION       = 1800;
  const SPAWN_INTERVAL     = 1400;
  const FINALE_PULSE       = 2500;
  const FINALE_TEXT        = 'Станешь ли ты\nмоей любимой?';

  let score      = 0;
  let gameActive = false;
  let spawnTimer = null;
  let allWindows = [];
  let litTimers  = new Map();

  const floorsEl   = document.getElementById('floors');
  const countEl    = document.getElementById('count');
  const hudEl      = document.getElementById('hud');
  const finaleEl   = document.getElementById('finale');
  const finaleText = document.getElementById('finaleText');
  const starsEl    = document.getElementById('stars');

  let audioCtx = null;

  // Список фраз (мыслей)
  const thoughts = [
    "Опять не спится...",
    "Интересно, она сейчас тоже смотрит в окно?",
    "Не могу её забыть.",
    "Холодно без неё.",
    "Каждое окно напоминает о той ночи...",
    "Может, стоит ей написать?",
    "Мир замер без её смеха.",
    "Слишком много мыслей о ней.",
    "Где она сейчас?",
    "В этом городе слишком пусто."
  ];

  function showThought(x, y, customText = null) {
    const thought = document.createElement('div');
    thought.className = 'thought-bubble';
    
    // Если customText передан (от телефона или блокнота), берем его. 
    // Если нет (от клика по окну) — берем случайную фразу.
    thought.textContent = customText ? customText : thoughts[Math.floor(Math.random() * thoughts.length)];
    
    thought.style.left = (x + (Math.random() * 40 - 20)) + 'px';
    thought.style.top = (y - 20) + 'px';
    document.body.appendChild(thought);
    
    setTimeout(() => {
      thought.remove();
    }, 3000);
  }

  function onWindowClick (win) {
    // 1. Проверки
    if (!gameActive || !win.classList.contains('lit')) return;

    // 2. ЗАПУСК МУЗЫКИ (если вдруг она не стартовала раньше)
    if (customMusic.paused) {
        customMusic.play().catch(e => console.log("Ошибка воспроизведения"));
    }
    customMusic.volume = 1; // Устанавливаем полную громкость при игре

    // 3. МЫСЛИ (Шанс 25%)
    if (Math.random() < 0.25) {
      const rect = win.getBoundingClientRect();
      showThought(rect.left + rect.width / 2, rect.top);
    }

    // 4. Эффекты и очки
    playClickSound();
    extinguishWindow(win, true);
    score++;
    
    if (countEl) countEl.textContent = score;
    if (score >= GOAL) triggerFinale();
  }

  // Звук клика по окну
  function playClickSound () {
    try {
      if (!audioCtx) audioCtx = rAudioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const osc  = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(220, audioCtx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.22);
    } catch (e) {}
  }

  // Финальный звук
  function playFinaleSound () {
    try {
      if (!audioCtx) audioCtx = rAudioCtx || new (window.AudioContext || window.webkitAudioContext)();
      [220, 277, 330, 440].forEach((freq, i) => {
        const osc  = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime + i * 0.12);
        gain.gain.setValueAtTime(0, audioCtx.currentTime + i * 0.12);
        gain.gain.linearRampToValueAtTime(0.06, audioCtx.currentTime + i * 0.12 + 0.3);
        gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + i * 0.12 + 2.2);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + i * 0.12);
        osc.stop(audioCtx.currentTime + i * 0.12 + 2.5);
      });
    } catch (e) {}
  }

  function buildStars () {
    for (let i = 0; i < 80; i++) {
      const star = document.createElement('div');
      star.className = 'star';
      const size = Math.random() < 0.8 ? 1 : 2;
      star.style.cssText = `
        width:${size}px; height:${size}px;
        top:${Math.random()*65}%;
        left:${Math.random()*100}%;
        --dur:${(2.5+Math.random()*4).toFixed(1)}s;
        --delay:${(Math.random()*5).toFixed(1)}s;
        opacity:${(0.3+Math.random()*0.5).toFixed(2)};
      `;
      starsEl.appendChild(star);
    }
  }

  function buildFloors () {
    allWindows = [];
    for (let f = 0; f < FLOORS; f++) {
      const floorEl = document.createElement('div');
      floorEl.className = 'floor';
      for (let w = 0; w < WINDOWS_PER_FLOOR; w++) {
        const wrap = document.createElement('div');
        wrap.className = 'window-wrap';
        const win = document.createElement('div');
        win.className = 'window';
        win.addEventListener('click', () => onWindowClick(win));
        wrap.appendChild(win);
        floorEl.appendChild(wrap);
        allWindows.push(win);
      }
      floorsEl.appendChild(floorEl);
    }
  }

  function getRandomDarkWindow () {
    const dark = allWindows.filter(w =>
      !w.classList.contains('lit') && !w.classList.contains('lit-finale')
    );
    if (!dark.length) return null;
    return dark[Math.floor(Math.random() * dark.length)];
  }

  function lightWindow (win) {
    win.classList.add('lit');
    const timer = setTimeout(() => {
      if (win.classList.contains('lit')) extinguishWindow(win, false);
    }, LIT_DURATION);
    litTimers.set(win, timer);
  }

  function extinguishWindow (win, clicked) {
    clearTimeout(litTimers.get(win));
    litTimers.delete(win);
    win.classList.remove('lit');
    if (clicked) {
      win.classList.add('fade-out');
      setTimeout(() => win.classList.remove('fade-out'), 500);
    }
  }

  function spawnLoop () {
    if (!gameActive) return;
    const win = getRandomDarkWindow();
    if (win) lightWindow(win);
    spawnTimer = setTimeout(spawnLoop, SPAWN_INTERVAL);
  }

  function triggerFinale () {
    gameActive = false;
    clearTimeout(spawnTimer);
    litTimers.forEach(t => clearTimeout(t));
    litTimers.clear();
    allWindows.forEach(w => { w.classList.remove('lit', 'fade-out'); });

    playFinaleSound();

    const heartIndices = [2, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 23];
    allWindows.forEach((w, i) => {
      if (heartIndices.includes(i)) w.classList.add('lit-finale');
    });

    setTimeout(blackout, FINALE_PULSE);
  }

  function blackout () {
    const building = document.getElementById('building');
    const sky      = document.getElementById('gameSky');

    building.style.transition = 'opacity 0.4s ease';
    sky.style.transition      = 'opacity 0.4s ease';
    hudEl.style.opacity       = '0';
    building.style.opacity    = '0';
    sky.style.opacity         = '0';

    setTimeout(() => {
      building.style.display = 'none';
      sky.style.display      = 'none';
      finaleEl.classList.add('visible');
      showFinaleText();
    }, 450);
  }
  
  function createSnow() {
  setInterval(() => {
    const flake = document.createElement('div');
    flake.className = 'snow-flake';
    
    const size = Math.random() * 3 + 1 + 'px';
    flake.style.width = size;
    flake.style.height = size;
    
    flake.style.left = Math.random() * 100 + 'vw';
    flake.style.opacity = Math.random() * 0.5 + 0.3;
    
    const duration = Math.random() * 3 + 4 + 's';
    flake.style.animationDuration = duration;
    
    document.body.appendChild(flake);
    
    // Удаляем снежинку после падения
    setTimeout(() => flake.remove(), parseFloat(duration) * 1000);
  }, 150);
}

  function showFinaleText () {
    finaleText.innerHTML  = '';
    finaleText.style.width = 'auto'; 
    finaleText.style.overflow = 'visible';
    finaleText.style.whiteSpace = 'normal'; 
    finaleText.style.borderRight = 'none'; 
    finaleText.style.display = 'inline-block'; 
    finaleText.style.opacity     = '0';
    finaleText.style.transition  = 'opacity 0.6s ease';

    setTimeout(() => { finaleText.style.opacity = '1'; }, 100);

    let i = 0;
    let html = '';
    const msPerChar = (3800) / FINALE_TEXT.length;
     
    const iv = setInterval(() => {
      html += FINALE_TEXT[i] === '\n' ? '<br>' : FINALE_TEXT[i];
      finaleText.innerHTML = html +
        '<span id="cursor" style="border-right:2px solid rgba(255,255,255,0.7);margin-left:2px;"></span>';
      i++;
      if (i >= FINALE_TEXT.length) {
        clearInterval(iv);
        setTimeout(() => {
          const cur = document.getElementById('cursor');
          if (cur) cur.style.borderColor = 'transparent';
        }, 3000);
      }
    }, msPerChar);
  }

// Логика для телефона и блокнота
  document.addEventListener('DOMContentLoaded', () => {
    const phone = document.getElementById('pixelPhone');
    const notebook = document.getElementById('pixelNotebook');

    if (phone) {
      phone.style.pointerEvents = 'all'; // Гарантируем кликабельность
      phone.addEventListener('click', (e) => {
        e.stopPropagation(); // Чтобы клик не ушел на стол
        showThought(e.clientX, e.clientY, "Никто не ответил. Очевидно.");
      });
    }

    if (notebook) {
      notebook.style.pointerEvents = 'all';
      notebook.addEventListener('click', (e) => {
        e.stopPropagation();
        showThought(e.clientX, e.clientY, "её номер.. 5542");
      });
    }
  });
 window.addEventListener('message', (event) => {
  if (event.data === 'game2_finished') {
    // 1. Скрываем ходилку
    const iframe = document.getElementById('game2-iframe');
    if (iframe) iframe.style.display = 'none';

    // 2. Показываем все скрытые элементы окон (из Шага 2)
    document.getElementById('gameSky').style.display = 'block';
    document.getElementById('gameScene').style.display = 'flex';
    document.getElementById('hud').style.display = 'flex';

    // 3. Запускаем основную игру с окнами
    startMainGame();
  }
});
  

  function startMainGame () {
    createSnow();
    buildStars();
    buildFloors();
    gameActive = true;
    spawnLoop();
  }

})();