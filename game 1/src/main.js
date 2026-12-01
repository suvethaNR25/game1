(function (global) {
  'use strict';

  const { LabAudio, SensorSimulation, LabRenderer, LOCK_SIGNAL_THRESHOLD } = global.BolometerGame;

  function init() {
    const labCanvas = document.getElementById('labCanvas');
    const filamentCanvas = document.getElementById('filamentCanvas');
    const traceCanvas = document.getElementById('traceCanvas');

    const introOverlay = document.getElementById('introOverlay');
    const completeOverlay = document.getElementById('completeOverlay');
    const startTrainingBtn = document.getElementById('startTrainingBtn');
    const replayBtn = document.getElementById('replayBtn');
    const resetBtn = document.getElementById('resetBtn');
    const audioToggleBtn = document.getElementById('audioToggleBtn');
    const audioIcon = document.getElementById('audioIcon');

    const stepBadge = document.getElementById('stepBadge');
    const trainingTitle = document.getElementById('trainingTitle');
    const trainingDesc = document.getElementById('trainingDesc');
    const trainingProgressFill = document.getElementById('trainingProgressFill');
    const targetCountChip = document.getElementById('targetCountChip');

    const filamentStatePill = document.getElementById('filamentStatePill');
    const signalReadout = document.getElementById('signalReadout');
    const signalBar = document.getElementById('signalBar');
    const tempReadout = document.getElementById('tempReadout');
    const tempSubReadout = document.getElementById('tempSubReadout');
    const resistanceReadout = document.getElementById('resistanceReadout');
    const fluxReadout = document.getElementById('fluxReadout');
    const aimModeReadout = document.getElementById('aimModeReadout');
    const lockReadyTag = document.getElementById('lockReadyTag');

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
      precision: false,
      mouseActive: false,
      mousePrecision: false,
      mouseWorld: null
    };

    let completionShown = false;

    function syncInputState() {
      inputState.up = keys.has('KeyW') || keys.has('ArrowUp');
      inputState.down = keys.has('KeyS') || keys.has('ArrowDown');
      inputState.left = keys.has('KeyA');
      inputState.right = keys.has('KeyD');

      let rot = 0;
      if (keys.has('KeyQ') || keys.has('ArrowLeft')) rot -= 1;
      if (keys.has('KeyE') || keys.has('ArrowRight')) rot += 1;
      inputState.rotateDir = rot;

      inputState.precision =
        keys.has('ShiftLeft') || keys.has('ShiftRight') || inputState.mousePrecision;
    }

    function startCalibration() {
      audio.resume();
      sim.start();
      introOverlay.classList.add('hidden');
      labCanvas.focus();
    }

    function resetCalibration(randomizeTarget) {
      audio.resume();
      sim.reset(randomizeTarget);
      sim.start();
      completionShown = false;
      completeOverlay.classList.add('hidden');
      introOverlay.classList.add('hidden');
      labCanvas.focus();
    }

    function toggleAudio() {
      audio.resume();
      const muted = audio.toggleMute();
      audioIcon.textContent = muted ? '🔇' : '🔊';
    }

    startTrainingBtn.addEventListener('click', startCalibration);
    replayBtn.addEventListener('click', () => resetCalibration(true));
    resetBtn.addEventListener('click', () => resetCalibration(true));
    audioToggleBtn.addEventListener('click', toggleAudio);

    labCanvas.addEventListener('mousemove', (e) => {
      inputState.mouseActive = true;
      inputState.mouseWorld = renderer.screenToWorld(e.clientX, e.clientY);
    });

    labCanvas.addEventListener('mousedown', (e) => {
      audio.resume();
      if (!sim.started) return;

      if (e.button === 2) {
        inputState.mousePrecision = true;
        syncInputState();
        return;
      }

      if (e.button === 0) {
        inputState.mouseActive = true;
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

      if (e.code === 'KeyM') {
        toggleAudio();
        return;
      }

      if (e.code === 'KeyR') {
        resetCalibration(true);
        return;
      }

      if ((e.code === 'Space' || e.code === 'Enter') && !sim.started) {
        startCalibration();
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

      signalReadout.textContent = `${(s.smoothedSignal * 100).toFixed(1)}%`;
      signalBar.style.width = `${pct}%`;

      const tempK = Math.round(s.filamentTempK);
      const tempC = Math.round(s.filamentTempK - 273.15);
      tempReadout.textContent = `${tempK} K`;
      tempSubReadout.textContent = tempK < 330 ? `${tempC} °C Ambient` : `${tempC} °C Active Glow`;

      resistanceReadout.textContent = `${s.resistanceOhm.toFixed(1)} Ω`;
      fluxReadout.textContent = `${s.fluxMw.toFixed(2)} mW`;
      aimModeReadout.textContent = inputState.precision ? 'MODE: FINE PRECISION' : 'MODE: STANDARD';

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

      // Lock tag
      lockReadyTag.className = 'lock-tag';
      if (sim.target.locked) {
        lockReadyTag.textContent = 'LOCKED';
        lockReadyTag.classList.add('locked');
        targetCountChip.textContent = 'TARGETS: 1 / 1 LOCKED';
        targetCountChip.classList.add('locked');
      } else if (s.smoothedSignal >= LOCK_SIGNAL_THRESHOLD) {
        lockReadyTag.textContent = 'LOCK READY';
        lockReadyTag.classList.add('ready');
        targetCountChip.textContent = 'TARGETS: 0 / 1 LOCKED';
        targetCountChip.classList.remove('locked');
      } else {
        lockReadyTag.textContent = 'SEEKING';
        targetCountChip.textContent = 'TARGETS: 0 / 1 LOCKED';
        targetCountChip.classList.remove('locked');
      }

      // Training banner
      const stepInfo = sim.getTrainingStepInfo();
      stepBadge.textContent = `STEP ${stepInfo.index} / ${stepInfo.total}`;
      trainingTitle.textContent = stepInfo.title;
      trainingDesc.textContent = stepInfo.desc;
      trainingProgressFill.style.width = `${stepInfo.progress}%`;

      // Completion modal
      if (sim.target.locked && !completionShown) {
        completionShown = true;
        audio.playLockComplete();
        statTime.textContent = `${sim.elapsedSeconds.toFixed(1)} s`;
        statTemp.textContent = `${Math.round(sim.sensor.peakTempObservedK)} K`;
        statAccuracy.textContent = `${sim.getAlignmentPercent()}%`;
        setTimeout(() => {
          if (sim.target.locked) {
            completeOverlay.classList.remove('hidden');
          }
        }, 700);
      }
    }

    let lastTime = performance.now();
    function frame(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      sim.update(dt, inputState);
      renderer.render(sim, inputState, dt);
      audio.updateSensor(sim.sensor.smoothedSignal, sim.sensor.glow, sim.started && !sim.target.locked);
      updateHud();

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
