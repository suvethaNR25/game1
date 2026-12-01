(function (global) {
  'use strict';

  const WORLD_WIDTH = 1000;
  const WORLD_HEIGHT = 640;

  const AMBIENT_TEMP_K = 293;
  const MAX_FILAMENT_TEMP_K = 2350;
  const BASE_RESISTANCE_OHM = 100.0;
  const TUNGSTEN_ALPHA = 0.0045;
  const LOCK_SIGNAL_THRESHOLD = 0.72;
  const LOCK_HOLD_SECONDS = 1.35;

  const LAB_PROPS = [
    { x: 46, y: 38, w: 185, h: 46, label: 'CALIBRATION BENCH' },
    { x: 769, y: 38, w: 185, h: 46, label: 'CRYO REGULATOR' },
    { x: 46, y: 556, w: 170, h: 46, label: 'SHIELDED CONSOLE' },
    { x: 784, y: 556, w: 170, h: 46, label: 'THERMAL LOGGING' }
  ];

  const LEVEL_CONFIGS = [
    {
      id: 1,
      phaseLabel: 'PHASE 1 · LEVEL 1',
      title: 'Basic Sensor Training',
      bayLabel: 'LAB BAY 01: CALM',
      emLabel: 'EM FIELD: 0.0 mT · NO EMP',
      empEnabled: false,
      guided: true,
      targetPresets: [
        [{ x: 745, y: 185, tempK: 428 }],
        [{ x: 760, y: 455, tempK: 428 }],
        [{ x: 640, y: 150, tempK: 428 }],
        [{ x: 650, y: 490, tempK: 428 }],
        [{ x: 815, y: 320, tempK: 428 }]
      ]
    },
    {
      id: 2,
      phaseLabel: 'PHASE 1 · LEVEL 2',
      title: 'Dual Emitter Calibration',
      bayLabel: 'LAB BAY 02: CALM',
      emLabel: 'EM FIELD: 0.0 mT · NO EMP',
      empEnabled: false,
      guided: false,
      targetPresets: [
        [
          { x: 740, y: 170, tempK: 428 },
          { x: 760, y: 470, tempK: 475 }
        ],
        [
          { x: 640, y: 155, tempK: 440 },
          { x: 820, y: 390, tempK: 485 }
        ],
        [
          { x: 790, y: 185, tempK: 435 },
          { x: 635, y: 485, tempK: 470 }
        ]
      ]
    },
    {
      id: 3,
      phaseLabel: 'PHASE 2 · LEVEL 1',
      title: 'Pulsed EM Interference',
      bayLabel: 'LAB BAY 03: ACTIVE',
      emLabel: 'EM FIELD: 2.4 mT · EMP PULSES',
      empEnabled: true,
      guided: false,
      targetPresets: [
        [
          { x: 775, y: 165, tempK: 445 },
          { x: 690, y: 475, tempK: 490 }
        ],
        [
          { x: 825, y: 310, tempK: 460 },
          { x: 615, y: 175, tempK: 430 }
        ],
        [
          { x: 635, y: 470, tempK: 455 },
          { x: 800, y: 440, tempK: 485 }
        ]
      ]
    }
  ];

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function normalizeAngle(angle) {
    let a = angle;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  const TRAINING_STEPS = {
    sweep: {
      index: 1,
      total: 4,
      progress: 25,
      title: 'Meet the Tungsten-Glow Bolometer',
      desc: 'Aim with your Mouse (or Q / E) to sweep the aperture cone across the calm lab floor.'
    },
    detect: {
      index: 2,
      total: 4,
      progress: 50,
      title: 'Track the Rising Filament Glow',
      desc: 'Watch the tungsten filament warm up! Sweep toward the heat gradient or move closer with WASD.'
    },
    peak: {
      index: 3,
      total: 4,
      progress: 75,
      title: 'Center on Peak Incandescent Glow',
      desc: 'Hold Shift or Right-Click for fine aim until the bolometer enters LOCK READY (72%+ signal).'
    },
    lock: {
      index: 4,
      total: 4,
      progress: 92,
      title: 'Confirm Thermal Lock',
      desc: 'Hold steady on the target or press Left-Click / Space to lock onto the hidden heat source.'
    },
    complete: {
      index: 4,
      total: 4,
      progress: 100,
      title: 'Calibration Complete — All Targets Locked',
      desc: 'Calibration run complete. Press R to restart or Esc to open the Main Menu.'
    }
  };

  class SensorSimulation {
    constructor() {
      this.worldWidth = WORLD_WIDTH;
      this.worldHeight = WORLD_HEIGHT;
      this.props = LAB_PROPS;
      this.levels = LEVEL_CONFIGS;
      this.currentLevelId = 1;
      this.presetIndices = { 1: 0, 2: 0, 3: 0 };
      this.started = false;
      this.paused = false;
      this.reset(false);
    }

    getLevelConfig(levelId = this.currentLevelId) {
      return this.levels.find((lvl) => lvl.id === levelId) || this.levels[0];
    }

    setLevel(levelId, cyclePreset = false) {
      const cfg = this.getLevelConfig(levelId);
      this.currentLevelId = cfg.id;
      this.started = false;
      this.paused = false;
      this.reset(cyclePreset);
    }

    reset(cyclePreset = false) {
      const cfg = this.getLevelConfig(this.currentLevelId);
      if (cyclePreset) {
        this.presetIndices[cfg.id] =
          (this.presetIndices[cfg.id] + 1) % cfg.targetPresets.length;
      }

      const presetIdx = this.presetIndices[cfg.id] || 0;
      const preset = cfg.targetPresets[presetIdx] || cfg.targetPresets[0];

      this.rig = {
        x: 230,
        y: 320,
        vx: 0,
        vy: 0,
        radius: 22,
        angle: 0.35,
        beamHalfAngle: 0.48,
        beamRange: 640,
        moveSpeed: 185,
        rotSpeed: 2.1
      };

      this.targets = preset.map((p, idx) => ({
        id: idx + 1,
        x: p.x,
        y: p.y,
        radius: 20,
        emitterTempK: p.tempK || 428,
        locked: false,
        revealAlpha: 0
      }));
      this.activeTargetIndex = 0;

      this.sensor = {
        instantSignal: 0,
        smoothedSignal: 0,
        filamentTempK: AMBIENT_TEMP_K,
        glow: 0,
        resistanceOhm: BASE_RESISTANCE_OHM,
        fluxMw: 0,
        angularErrorRad: Math.PI,
        distance: 500,
        peakTempObservedK: AMBIENT_TEMP_K,
        bestSignalObserved: 0
      };

      this.lockProgress = 0;
      this.elapsedSeconds = 0;
      this.sweepAccumulated = 0;
      this.lastAngle = this.rig.angle;
      this.step = 'sweep';
      this.pingEffects = [];
      this.traceHistory = new Array(96).fill(0);
      this.traceTimer = 0;
      this.statusHint = '';
      this.statusHintTimer = 0;

      this.empTimer = cfg.empEnabled ? 5.2 : 0;
      this.empPulseRemaining = 0;
      this.empStrength = 0;
    }

    start() {
      this.started = true;
      this.paused = false;
    }

    pause() {
      if (this.started && !this.allTargetsLocked()) {
        this.paused = true;
      }
    }

    resume() {
      if (this.started) {
        this.paused = false;
      }
    }

    lockedTargetCount() {
      return this.targets.filter((t) => t.locked).length;
    }

    totalTargetCount() {
      return this.targets.length;
    }

    allTargetsLocked() {
      return this.targets.length > 0 && this.targets.every((t) => t.locked);
    }

    getActiveTarget() {
      return this.targets[this.activeTargetIndex] || this.targets[0];
    }

    triggerLockAttempt() {
      if (!this.started || this.paused || this.allTargetsLocked()) {
        return { hit: false, completed: false };
      }

      const strong = this.sensor.smoothedSignal >= LOCK_SIGNAL_THRESHOLD * 0.9;
      this.pingEffects.push({
        x: this.rig.x,
        y: this.rig.y,
        angle: this.rig.angle,
        life: 0,
        maxLife: 0.65,
        strong
      });

      if (strong) {
        this.lockProgress = Math.max(this.lockProgress + 0.55, 0.55);
        if (this.lockProgress >= 1) {
          const allDone = this.lockActiveTarget();
          return { hit: true, completed: allDone };
        }
        return { hit: true, completed: false };
      }

      this.statusHint = 'Aim toward stronger tungsten glow before locking.';
      this.statusHintTimer = 2.0;
      return { hit: false, completed: false };
    }

    lockActiveTarget() {
      const target = this.getActiveTarget();
      if (target && !target.locked) {
        target.locked = true;
        target.revealAlpha = 1;
      }

      if (this.allTargetsLocked()) {
        this.lockProgress = 1;
        this.step = 'complete';
        return true;
      }

      // Reset lock progress for the next unlocked emitter
      this.lockProgress = 0;
      this.statusHint = `Emitter #0${target.id} locked! Locate remaining heat source.`;
      this.statusHintTimer = 2.4;
      return false;
    }

    computeTargetResponse(target) {
      const toTargetX = target.x - this.rig.x;
      const toTargetY = target.y - this.rig.y;
      const dist = Math.max(24, Math.hypot(toTargetX, toTargetY));
      const targetAngle = Math.atan2(toTargetY, toTargetX);
      const angErr = Math.abs(normalizeAngle(targetAngle - this.rig.angle));

      const sigmaCore = 0.165;
      const sigmaSkirt = 0.44;
      const coreResponse = Math.exp(-0.5 * Math.pow(angErr / sigmaCore, 2));
      const skirtResponse = 0.25 * Math.exp(-0.5 * Math.pow(angErr / sigmaSkirt, 2));
      const angularGain = clamp(coreResponse * 0.86 + skirtResponse, 0, 1);

      const distFactor = clamp(1.18 - dist / 1450, 0.68, 1.0);
      const rawSignal = clamp(angularGain * distFactor, 0, 1);
      return { rawSignal, angErr, dist };
    }

    update(dt, input) {
      const clampedDt = Math.min(dt, 0.05);

      if (this.statusHintTimer > 0) {
        this.statusHintTimer = Math.max(0, this.statusHintTimer - clampedDt);
      }

      for (let i = this.pingEffects.length - 1; i >= 0; i--) {
        this.pingEffects[i].life += clampedDt;
        if (this.pingEffects[i].life >= this.pingEffects[i].maxLife) {
          this.pingEffects.splice(i, 1);
        }
      }

      if (!this.started || this.paused) {
        this.updateTrace(clampedDt, 0.01);
        return;
      }

      const allLocked = this.allTargetsLocked();
      if (!allLocked) {
        this.elapsedSeconds += clampedDt;
      }

      // EMP Interference cycle (Level 3)
      const cfg = this.getLevelConfig();
      if (cfg.empEnabled && !allLocked) {
        if (this.empPulseRemaining > 0) {
          this.empPulseRemaining = Math.max(0, this.empPulseRemaining - clampedDt);
          this.empStrength = Math.sin((this.empPulseRemaining / 1.1) * Math.PI);
        } else {
          this.empStrength = 0;
          this.empTimer -= clampedDt;
          if (this.empTimer <= 0) {
            this.empPulseRemaining = 1.1;
            this.empTimer = 6.2;
          }
        }
      } else {
        this.empStrength = 0;
        this.empPulseRemaining = 0;
      }

      const precisionFactor = input.precision ? 0.38 : 1.0;

      // 1. Movement
      let moveX = 0;
      let moveY = 0;
      if (input.up) moveY -= 1;
      if (input.down) moveY += 1;
      if (input.left) moveX -= 1;
      if (input.right) moveX += 1;

      if (moveX !== 0 || moveY !== 0) {
        const len = Math.hypot(moveX, moveY);
        moveX /= len;
        moveY /= len;
      }

      const targetVx = moveX * this.rig.moveSpeed * (input.precision ? 0.55 : 1.0);
      const targetVy = moveY * this.rig.moveSpeed * (input.precision ? 0.55 : 1.0);
      const accel = 1 - Math.exp(-12 * clampedDt);
      this.rig.vx += (targetVx - this.rig.vx) * accel;
      this.rig.vy += (targetVy - this.rig.vy) * accel;

      this.rig.x = clamp(this.rig.x + this.rig.vx * clampedDt, 64, WORLD_WIDTH - 64);
      this.rig.y = clamp(this.rig.y + this.rig.vy * clampedDt, 108, WORLD_HEIGHT - 108);

      // 2. Aiming (Mouse pointer or Keyboard/Wheel rotation without snap-back)
      if (input.wheelDelta !== 0) {
        this.rig.angle = normalizeAngle(
          this.rig.angle + input.wheelDelta * (input.precision ? 0.045 : 0.13)
        );
      } else if (input.rotateDir !== 0) {
        this.rig.angle = normalizeAngle(
          this.rig.angle + input.rotateDir * this.rig.rotSpeed * precisionFactor * clampedDt
        );
      } else if (input.aimMode === 'mouse' && input.mouseActive && input.mouseWorld) {
        const dx = input.mouseWorld.x - this.rig.x;
        const dy = input.mouseWorld.y - this.rig.y;
        if (dx * dx + dy * dy > 16) {
          const desired = Math.atan2(dy, dx);
          const diff = normalizeAngle(desired - this.rig.angle);
          const maxTurn = (input.precision ? 3.5 : 11.0) * clampedDt;
          this.rig.angle = normalizeAngle(this.rig.angle + clamp(diff, -maxTurn, maxTurn));
        }
      }

      const angleDelta = Math.abs(normalizeAngle(this.rig.angle - this.lastAngle));
      this.sweepAccumulated += angleDelta;
      this.lastAngle = this.rig.angle;

      // 3. Bolometer IR Flux & Tungsten Filament Physics across targets
      let bestUnlockedIdx = -1;
      let bestUnlockedResp = { rawSignal: -1, angErr: Math.PI, dist: 500 };
      let bestAnyResp = { rawSignal: 0, angErr: Math.PI, dist: 500 };

      for (let i = 0; i < this.targets.length; i++) {
        const t = this.targets[i];
        const resp = this.computeTargetResponse(t);
        if (resp.rawSignal > bestAnyResp.rawSignal) {
          bestAnyResp = resp;
        }
        if (!t.locked && resp.rawSignal > bestUnlockedResp.rawSignal) {
          bestUnlockedResp = resp;
          bestUnlockedIdx = i;
        }

        const ghostTarget = t.locked
          ? 1.0
          : clamp((resp.rawSignal - 0.56) / 0.36, 0, 0.72);
        t.revealAlpha += (ghostTarget - t.revealAlpha) * (1 - Math.exp(-8 * clampedDt));
      }

      if (bestUnlockedIdx !== -1) {
        this.activeTargetIndex = bestUnlockedIdx;
      }

      const chosenResp = bestUnlockedIdx !== -1 ? bestUnlockedResp : bestAnyResp;
      const empAtten = 1 - 0.35 * this.empStrength;
      const rawSignal = clamp(chosenResp.rawSignal * empAtten, 0, 1);

      this.sensor.instantSignal = rawSignal;
      this.sensor.angularErrorRad = chosenResp.angErr;
      this.sensor.distance = chosenResp.dist;

      const tau = rawSignal > this.sensor.smoothedSignal ? 0.16 : 0.24;
      const alpha = 1 - Math.exp(-clampedDt / tau);
      this.sensor.smoothedSignal += (rawSignal - this.sensor.smoothedSignal) * alpha;

      const s = this.sensor.smoothedSignal;
      this.sensor.glow = Math.pow(s, 1.15);
      this.sensor.filamentTempK =
        AMBIENT_TEMP_K + this.sensor.glow * (MAX_FILAMENT_TEMP_K - AMBIENT_TEMP_K);
      this.sensor.resistanceOhm =
        BASE_RESISTANCE_OHM * (1 + TUNGSTEN_ALPHA * (this.sensor.filamentTempK - AMBIENT_TEMP_K));
      this.sensor.fluxMw = s * 14.8;

      if (this.sensor.filamentTempK > this.sensor.peakTempObservedK) {
        this.sensor.peakTempObservedK = this.sensor.filamentTempK;
      }
      if (s > this.sensor.bestSignalObserved) {
        this.sensor.bestSignalObserved = s;
      }

      // 4. Lock progression & Tutorial Steps
      if (!allLocked) {
        if (s >= LOCK_SIGNAL_THRESHOLD && this.empStrength < 0.4) {
          this.lockProgress = clamp(this.lockProgress + clampedDt / LOCK_HOLD_SECONDS, 0, 1);
          if (this.lockProgress >= 1) {
            this.lockActiveTarget();
          }
        } else {
          this.lockProgress = clamp(this.lockProgress - clampedDt * 0.75, 0, 1);
        }

        if (this.step === 'sweep' && (this.sweepAccumulated > 0.6 || s > 0.16)) {
          this.step = 'detect';
        }
        if (this.step === 'detect' && s >= 0.46) {
          this.step = 'peak';
        }
        if (this.step === 'peak' && s >= LOCK_SIGNAL_THRESHOLD) {
          this.step = 'lock';
        }
      }

      const calmMicroRipple = Math.sin(this.elapsedSeconds * 5.2) * 0.008;
      const empJitter =
        this.empStrength > 0.02 ? Math.sin(this.elapsedSeconds * 52) * 0.14 * this.empStrength : 0;
      this.updateTrace(clampedDt, clamp(s + calmMicroRipple + empJitter, 0, 1));
    }

    updateTrace(dt, sample) {
      this.traceTimer += dt;
      if (this.traceTimer >= 0.03) {
        this.traceTimer = 0;
        this.traceHistory.push(sample);
        if (this.traceHistory.length > 96) {
          this.traceHistory.shift();
        }
      }
    }

    getTrainingStepInfo() {
      const cfg = this.getLevelConfig();
      if (cfg.guided) {
        return TRAINING_STEPS[this.step];
      }

      const locked = this.lockedTargetCount();
      const total = this.totalTargetCount();
      if (this.allTargetsLocked()) {
        return {
          index: total,
          total,
          progress: 100,
          title: `${cfg.title} — All Emitters Locked`,
          desc: 'Calibration complete. Press R to restart this bay or Esc for the Main Menu.'
        };
      }

      const pct = Math.round(((locked + this.lockProgress * 0.8) / total) * 100);
      return {
        index: locked + 1,
        total,
        progress: clamp(pct, 10, 96),
        title: cfg.empEnabled
          ? `Lock Emitter ${locked + 1} of ${total} (Watch EMP Bursts)`
          : `Locate & Lock Emitter ${locked + 1} of ${total}`,
        desc: cfg.empEnabled
          ? 'Track the tungsten glow and hold steady between electromagnetic pulses to confirm lock.'
          : 'Sweep the sensor cone across the chamber until signal reaches 72%+ and confirm thermal lock.'
      };
    }

    getAlignmentPercent() {
      const degErr = (this.sensor.angularErrorRad * 180) / Math.PI;
      return Math.round(clamp(100 - degErr * 1.4, 0, 100));
    }
  }

  global.BolometerGame = global.BolometerGame || {};
  global.BolometerGame.SensorSimulation = SensorSimulation;
  global.BolometerGame.LOCK_SIGNAL_THRESHOLD = LOCK_SIGNAL_THRESHOLD;
  global.BolometerGame.LEVEL_CONFIGS = LEVEL_CONFIGS;
})(window);
