(function (global) {
  'use strict';

  const { LabAudio, SensorSimulation, LabRenderer, LOCK_SIGNAL_THRESHOLD } = global.BolometerGame;

  function init() {
    const labCanvas = document.getElementById('labCanvas');
    const filamentCanvas = document.getElementById('filamentCanvas');
    const traceCanvas = document.getElementById('traceCanvas');

    const mainMenuOverlay = document.getElementById('mainMenuOverlay');
    const levelSelectOverlay = document.getElementById('levelSelectOverlay');
    const instructionsOverlay = document.getElementById('instructionsOverlay');
    const completeOverlay = document.getElementById('completeOverlay');

    const playBtn = document.getElementById('playBtn');
    const levelSelectBtn = document.getElementById('levelSelectBtn');
    const instructionsBtn = document.getElementById('instructionsBtn');
    const restartMenuBtn = document.getElementById('restartMenuBtn');
    const menuLevelName = document.getElementById('menuLevelName');

    const levelGrid = document.getElementById('levelGrid');
    const levelBackBtn = document.getElementById('levelBackBtn');
    const levelLaunchBtn = document.getElementById('levelLaunchBtn');

    const instructionsBackBtn = document.getElementById('instructionsBackBtn');
    const instructionsPlayBtn = document.getElementById('instructionsPlayBtn');

    const replayBtn = document.getElementById('replayBtn');
    const nextLevelBtn = document.getElementById('nextLevelBtn');
    const completeMenuBtn = document.getElementById('completeMenuBtn');

    const menuBtn = document.getElementById('menuBtn');
    const resetBtn = document.getElementById('resetBtn');
    const audioToggleBtn = document.getElementById('audioToggleBtn');
    const audioIcon = document.getElementById('audioIcon');

    const phasePill = document.getElementById('phasePill');
    const levelTitle = document.getElementById('levelTitle');
    const labBayText = document.getElementById('labBayText');
    const emFieldChip = document.getElementById('emFieldChip');
    const emFieldText = document.getElementById('emFieldText');
    const targetCountChip = document.getElementById('targetCountChip');

    const stepBadge = document.getElementById('stepBadge');
    const trainingTitle = document.getElementById('trainingTitle');
    const trainingDesc = document.getElementById('trainingDesc');
    const trainingProgressFill = document.getElementById('trainingProgressFill');

    const filamentStatePill = document.getElementById('filamentStatePill');
    const signalReadout = document.getElementById('signalReadout');
    const signalBar = document.getElementById('signalBar');
    const tempReadout = document.getElementById('tempReadout');
    const tempSubReadout = document.getElementById('tempSubReadout');
    const resistanceReadout = document.getElementById('resistanceReadout');
    const fluxReadout = document.getElementById('fluxReadout');
    const aimModeReadout = document.getElementById('aimModeReadout');
    const lockReadyTag = document.getElementById('lockReadyTag');

    const completeEyebrow = document.getElementById('completeEyebrow');
    const completeTitle = document.getElementById('completeTitle');
    const completeLead = document.getElementById('completeLead');
    const statTime = document.getElementById('statTime');
    const statTemp = document.getElementById('statTemp');
    const statAccuracy = document.getElementById('statAccuracy');

    const audio = new LabAudio();
    const sim = new SensorSimulation();
    const renderer = new LabRenderer(labCanvas, filamentCanvas, traceCanvas);

    const keys = new Set();
    const inputState = {
      up: false,
      down: false,
      left: false,
      right: false,
      rotateDir: 0,
      wheelDelta: 0,
      aimMode: 'keyboard',
      precision: false,
      fineAimLocked: false,
      mouseActive: false,
      mousePrecision: false,
      mouseWorld: null
    };
    let lastMouseClient = null;

    let completionShown = false;
    let pendingCompleteTimer = null;

    function clearPendingCompletion() {
      if (pendingCompleteTimer !== null) {
        clearTimeout(pendingCompleteTimer);
        pendingCompleteTimer = null;
      }
    }

    function hideAllOverlays() {
      mainMenuOverlay.classList.add('hidden');
      levelSelectOverlay.classList.add('hidden');
      instructionsOverlay.classList.add('hidden');
      completeOverlay.classList.add('hidden');
    }

    function isAnyMenuOverlayOpen() {
      return (
        !mainMenuOverlay.classList.contains('hidden') ||
        !levelSelectOverlay.classList.contains('hidden') ||
        !instructionsOverlay.classList.contains('hidden') ||
        !completeOverlay.classList.contains('hidden')
      );
    }

    function syncLevelMetadataUI() {
      const cfg = sim.getLevelConfig();
      phasePill.textContent = cfg.phaseLabel;
      levelTitle.textContent = cfg.title;
      labBayText.textContent = cfg.bayLabel;
      emFieldText.textContent = cfg.emLabel;
      emFieldChip.classList.toggle('active-emp', Boolean(cfg.empEnabled));
      menuLevelName.textContent = `${cfg.phaseLabel} — ${cfg.title}`;

      const cards = levelGrid.querySelectorAll('.level-card');
      cards.forEach((card) => {
        const id = Number(card.dataset.levelId);
        card.classList.toggle('active', id === sim.currentLevelId);
      });
    }

    function openMainMenu() {
      audio.resume();
      clearPendingCompletion();
      sim.pause();
      keys.clear();
      inputState.mousePrecision = false;
      syncInputState();
      hideAllOverlays();
      syncLevelMetadataUI();
      mainMenuOverlay.classList.remove('hidden');
    }

    function openLevelSelection() {
      audio.resume();
      hideAllOverlays();
      syncLevelMetadataUI();
      levelSelectOverlay.classList.remove('hidden');
    }

    function openInstructions() {
      audio.resume();
      hideAllOverlays();
      instructionsOverlay.classList.remove('hidden');
    }

    function playOrResumeGame() {
      audio.resume();
      clearPendingCompletion();
      if (sim.allTargetsLocked()) {
        sim.reset(true);
        completionShown = false;
      }
      sim.start();
      hideAllOverlays();
      syncLevelMetadataUI();
      labCanvas.focus();
    }

    function restartLevel(cyclePreset) {
      audio.resume();
      clearPendingCompletion();
      sim.reset(cyclePreset);
      sim.start();
      completionShown = false;
      inputState.wheelDelta = 0;
      inputState.aimMode = 'keyboard';
      hideAllOverlays();
      syncLevelMetadataUI();
      labCanvas.focus();
    }

    function selectLevel(levelId, launchImmediately) {
      audio.resume();
      clearPendingCompletion();
      sim.setLevel(levelId, false);
      completionShown = false;
      inputState.wheelDelta = 0;
      inputState.aimMode = 'keyboard';
      syncLevelMetadataUI();
      if (launchImmediately) {
        sim.start();
        hideAllOverlays();
        labCanvas.focus();
      }
    }

    function syncInputState() {
      inputState.up = keys.has('KeyW') || keys.has('ArrowUp');
      inputState.down = keys.has('KeyS') || keys.has('ArrowDown');
      inputState.left = keys.has('KeyA');
      inputState.right = keys.has('KeyD');

      let rot = 0;
      if (keys.has('KeyQ') || keys.has('ArrowLeft') || keys.has('KeyJ')) rot -= 1;
      if (keys.has('KeyE') || keys.has('ArrowRight') || keys.has('KeyL')) rot += 1;
      inputState.rotateDir = rot;

      if (rot !== 0) {
        inputState.aimMode = 'keyboard';
      }

      inputState.precision =
        inputState.fineAimLocked ||
        keys.has('ShiftLeft') ||
        keys.has('ShiftRight') ||
        inputState.mousePrecision;
    }

    function toggleAudio() {
      audio.resume();
      const muted = audio.toggleMute();
      audioIcon.textContent = muted ? '🔇' : '🔊';
    }

    // Main Menu & Sub-menu bindings
    playBtn.addEventListener('click', playOrResumeGame);
    levelSelectBtn.addEventListener('click', openLevelSelection);
    instructionsBtn.addEventListener('click', openInstructions);
    restartMenuBtn.addEventListener('click', () => restartLevel(true));

    levelGrid.addEventListener('click', (e) => {
      const card = e.target.closest('.level-card');
      if (!card) return;
      const levelId = Number(card.dataset.levelId);
      if (levelId) {
        selectLevel(levelId, false);
      }
    });

    levelGrid.addEventListener('dblclick', (e) => {
      const card = e.target.closest('.level-card');
      if (!card) return;
      const levelId = Number(card.dataset.levelId);
      if (levelId) {
        selectLevel(levelId, true);
      }
    });

    levelBackBtn.addEventListener('click', openMainMenu);
    levelLaunchBtn.addEventListener('click', playOrResumeGame);

    instructionsBackBtn.addEventListener('click', openMainMenu);
    instructionsPlayBtn.addEventListener('click', playOrResumeGame);

    // Top bar & Completion bindings
    menuBtn.addEventListener('click', openMainMenu);
    resetBtn.addEventListener('click', () => restartLevel(true));
    audioToggleBtn.addEventListener('click', toggleAudio);

    replayBtn.addEventListener('click', () => restartLevel(true));
    completeMenuBtn.addEventListener('click', openMainMenu);
    nextLevelBtn.addEventListener('click', () => {
      const nextId = sim.currentLevelId + 1;
      if (nextId <= sim.levels.length) {
        selectLevel(nextId, true);
      } else {
        openMainMenu();
      }
    });

    labCanvas.addEventListener('mousemove', (e) => {
      if (
        lastMouseClient &&
        Math.hypot(e.clientX - lastMouseClient.x, e.clientY - lastMouseClient.y) < 1.5
      ) {
        return;
      }
      lastMouseClient = { x: e.clientX, y: e.clientY };
      inputState.mouseActive = true;
      inputState.aimMode = 'mouse';
      inputState.mouseWorld = renderer.screenToWorld(e.clientX, e.clientY);
    });

    labCanvas.addEventListener(
      'wheel',
      (e) => {
        if (!sim.started || sim.paused || isAnyMenuOverlayOpen()) return;
        e.preventDefault();
        audio.resume();
        inputState.aimMode = 'keyboard';
        inputState.wheelDelta += Math.sign(e.deltaY);
      },
      { passive: false }
    );

    labCanvas.addEventListener('mousedown', (e) => {
      audio.resume();
      if (!sim.started || sim.paused || isAnyMenuOverlayOpen()) return;

      if (e.button === 2) {
        inputState.mousePrecision = true;
        syncInputState();
        return;
      }

      if (e.button === 0) {
        inputState.mouseActive = true;
        inputState.aimMode = 'mouse';
        inputState.mouseWorld = renderer.screenToWorld(e.clientX, e.clientY);
        const res = sim.triggerLockAttempt();
        if (!res.completed) {
          audio.playPing(res.hit);
        }
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) {
        inputState.mousePrecision = false;
        syncInputState();
      }
    });

    labCanvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }

      if (e.repeat) return;
      audio.resume();

      if (e.code === 'Escape') {
        if (!mainMenuOverlay.classList.contains('hidden') && sim.started && !sim.allTargetsLocked()) {
          playOrResumeGame();
        } else {
          openMainMenu();
        }
        return;
      }

      if (e.code === 'KeyM') {
        toggleAudio();
        return;
      }

      if (e.code === 'KeyR') {
        restartLevel(true);
        return;
      }

      if (e.code === 'KeyF' && !isAnyMenuOverlayOpen()) {
        inputState.fineAimLocked = !inputState.fineAimLocked;
        syncInputState();
        return;
      }

      if (isAnyMenuOverlayOpen()) {
        if ((e.code === 'Space' || e.code === 'Enter') && !mainMenuOverlay.classList.contains('hidden')) {
          playOrResumeGame();
        }
        return;
      }

      if (e.code === 'Space' || e.code === 'Enter') {
        const res = sim.triggerLockAttempt();
        if (!res.completed) {
          audio.playPing(res.hit);
        }
        return;
      }

      keys.add(e.code);
      syncInputState();
    });

    window.addEventListener('keyup', (e) => {
      keys.delete(e.code);
      syncInputState();
    });

    window.addEventListener('blur', () => {
      keys.clear();
      inputState.mousePrecision = false;
      syncInputState();
    });

    function updateHud() {
      const s = sim.sensor;
      const pct = Math.round(s.smoothedSignal * 100);
      const lockedCount = sim.lockedTargetCount();
      const totalCount = sim.totalTargetCount();
      const allLocked = sim.allTargetsLocked();

      signalReadout.textContent = `${(s.smoothedSignal * 100).toFixed(1)}%`;
      signalBar.style.width = `${pct}%`;

      const tempK = Math.round(s.filamentTempK);
      const tempC = Math.round(s.filamentTempK - 273.15);
      tempReadout.textContent = `${tempK} K`;
      tempSubReadout.textContent = tempK < 330 ? `${tempC} °C Ambient` : `${tempC} °C Active Glow`;

      resistanceReadout.textContent = `${s.resistanceOhm.toFixed(1)} Ω`;
      fluxReadout.textContent = `${s.fluxMw.toFixed(2)} mW`;
      const deg = ((Math.round((sim.rig.angle * 180) / Math.PI) % 360) + 360) % 360;
      const degStr = String(deg).padStart(3, '0');
      const modeTag = inputState.precision
        ? 'FINE'
        : inputState.aimMode === 'mouse'
          ? 'MOUSE'
          : 'ROTATE';
      aimModeReadout.textContent = `${modeTag} · ${degStr}°`;

      // Filament state pill
      filamentStatePill.className = 'filament-state-pill';
      if (s.glow >= 0.65) {
        filamentStatePill.textContent = 'INCANDESCENT PEAK';
        filamentStatePill.classList.add('peak');
      } else if (s.glow >= 0.2) {
        filamentStatePill.textContent = 'WARMING GLOW';
        filamentStatePill.classList.add('warming');
      } else {
        filamentStatePill.textContent = 'COLD BASELINE';
      }

      // Lock tag & target counter
      lockReadyTag.className = 'lock-tag';
      targetCountChip.textContent = `TARGETS: ${lockedCount} / ${totalCount} LOCKED`;
      if (allLocked) {
        lockReadyTag.textContent = 'LOCKED';
        lockReadyTag.classList.add('locked');
        targetCountChip.classList.add('locked');
      } else if (s.smoothedSignal >= LOCK_SIGNAL_THRESHOLD) {
        lockReadyTag.textContent = 'LOCK READY';
        lockReadyTag.classList.add('ready');
        targetCountChip.classList.remove('locked');
      } else {
        lockReadyTag.textContent = 'SEEKING';
        targetCountChip.classList.remove('locked');
      }

      // Training banner
      const stepInfo = sim.getTrainingStepInfo();
      stepBadge.textContent = `STEP ${stepInfo.index} / ${stepInfo.total}`;
      trainingTitle.textContent = stepInfo.title;
      trainingDesc.textContent = stepInfo.desc;
      trainingProgressFill.style.width = `${stepInfo.progress}%`;

      // Completion modal
      if (allLocked && !completionShown) {
        completionShown = true;
        audio.playLockComplete();
        const cfg = sim.getLevelConfig();
        completeEyebrow.textContent = `CALIBRATION COMPLETE · ${cfg.phaseLabel}`;
        completeTitle.textContent = totalCount > 1 ? 'All Thermal Targets Locked' : 'Thermal Target Locked';
        completeLead.textContent = `Completed ${cfg.title}. All ${totalCount} hidden infrared emitter${totalCount > 1 ? 's' : ''} locked cleanly.`;
        nextLevelBtn.classList.toggle('hidden', sim.currentLevelId >= sim.levels.length);

        statTime.textContent = `${sim.elapsedSeconds.toFixed(1)} s`;
        statTemp.textContent = `${Math.round(sim.sensor.peakTempObservedK)} K`;
        statAccuracy.textContent = `${sim.getAlignmentPercent()}%`;
        clearPendingCompletion();
        pendingCompleteTimer = setTimeout(() => {
          pendingCompleteTimer = null;
          if (sim.allTargetsLocked()) {
            completeOverlay.classList.remove('hidden');
          }
        }, 700);
      }
    }

    syncLevelMetadataUI();

    let lastTime = performance.now();
    function frame(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      sim.update(dt, inputState);
      inputState.wheelDelta = 0;
      renderer.render(sim, inputState, dt);
      audio.updateSensor(
        sim.sensor.smoothedSignal,
        sim.sensor.glow,
        sim.started && !sim.paused && !sim.allTargetsLocked()
      );
      updateHud();

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
