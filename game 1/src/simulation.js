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

  const CANDIDATE_TARGETS = [
    { x: 745, y: 185 },
    { x: 760, y: 455 },
    { x: 640, y: 150 },
    { x: 650, y: 490 },
    { x: 815, y: 320 }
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
      title: 'Calibration Complete — Target Locked',
      desc: 'Single hidden emitter located with zero EMP interference. Press R to practice a new position.'
    }
  };

  class SensorSimulation {
    constructor() {
      this.worldWidth = WORLD_WIDTH;
      this.worldHeight = WORLD_HEIGHT;
      this.props = LAB_PROPS;
      this.candidateIndex = 0;
      this.started = false;
      this.reset(false);
    }

    reset(randomizeTarget) {
      if (randomizeTarget) {
        this.candidateIndex = (this.candidateIndex + 1) % CANDIDATE_TARGETS.length;
      } else {
        this.candidateIndex = 0;
      }

      const targetPos = CANDIDATE_TARGETS[this.candidateIndex];

      this.rig = {
        x: 230,
        y: 320,
        vx: 0,
        vy: 0,
        radius: 22,
        angle: 0.35, // Slight downward angle so initial aim doesn't start directly on target
        beamHalfAngle: 0.48,
        beamRange: 640,
        moveSpeed: 185,
        rotSpeed: 2.1
      };

      this.target = {
        x: targetPos.x,
        y: targetPos.y,
        radius: 20,
        emitterTempK: 428,
        locked: false,
        revealAlpha: 0
      };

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
    }

    start() {
      this.started = true;
    }

    triggerLockAttempt() {
      if (!this.started || this.target.locked) return { hit: false, completed: false };

      this.pingEffects.push({
        x: this.rig.x,
        y: this.rig.y,
        angle: this.rig.angle,
        life: 0,
        maxLife: 0.65,
        strong: this.sensor.smoothedSignal >= LOCK_SIGNAL_THRESHOLD * 0.9
      });

      if (this.sensor.smoothedSignal >= LOCK_SIGNAL_THRESHOLD * 0.9) {
        this.lockProgress = Math.max(this.lockProgress + 0.55, 0.55);
        if (this.lockProgress >= 1) {
          this.completeLock();
          return { hit: true, completed: true };
        }
        return { hit: true, completed: false };
      }

      this.statusHint = 'Aim toward stronger tungsten glow before locking.';
      this.statusHintTimer = 2.0;
      return { hit: false, completed: false };
    }

    completeLock() {
      this.lockProgress = 1;
      this.target.locked = true;
      this.target.revealAlpha = 1;
      this.step = 'complete';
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

      if (!this.started) {
        this.updateTrace(clampedDt, 0.01);
        return;
      }

      if (!this.target.locked) {
        this.elapsedSeconds += clampedDt;
      }

      const precisionFactor = input.precision ? 0.38 : 1.0;

      // 1. Movement (WASD / Arrow Up-Down or full Arrow movement)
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

      // 2. Aiming (Mouse pointer or Q/E / ArrowLeft-ArrowRight keyboard rotation)
      if (input.rotateDir !== 0) {
        this.rig.angle = normalizeAngle(
          this.rig.angle + input.rotateDir * this.rig.rotSpeed * precisionFactor * clampedDt
        );
      } else if (input.mouseActive && input.mouseWorld) {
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

      // 3. Bolometer IR Flux & Tungsten Filament Physics
      const toTargetX = this.target.x - this.rig.x;
      const toTargetY = this.target.y - this.rig.y;
      const dist = Math.max(24, Math.hypot(toTargetX, toTargetY));
      const targetAngle = Math.atan2(toTargetY, toTargetX);
      const angErr = Math.abs(normalizeAngle(targetAngle - this.rig.angle));

      // Angular sensitivity lobe: narrow incandescent sweet spot + gentle wide skirt
      const sigmaCore = 0.165; // ~9.5 deg core focus
      const sigmaSkirt = 0.44; // ~25 deg peripheral sensitivity
      const coreResponse = Math.exp(-0.5 * Math.pow(angErr / sigmaCore, 2));
      const skirtResponse = 0.25 * Math.exp(-0.5 * Math.pow(angErr / sigmaSkirt, 2));
      const angularGain = clamp(coreResponse * 0.86 + skirtResponse, 0, 1);

      // Distance attenuation: strong enough to lock across the calm lab, brighter up close
      const distFactor = clamp(1.18 - dist / 1450, 0.68, 1.0);
      const rawSignal = clamp(angularGain * distFactor, 0, 1);

      this.sensor.instantSignal = rawSignal;
      this.sensor.angularErrorRad = angErr;
      this.sensor.distance = dist;

      // Smooth thermal inertia of the tungsten micro-filament
      const tau = rawSignal > this.sensor.smoothedSignal ? 0.16 : 0.24;
      const alpha = 1 - Math.exp(-clampedDt / tau);
      this.sensor.smoothedSignal += (rawSignal - this.sensor.smoothedSignal) * alpha;

      const s = this.sensor.smoothedSignal;
      this.sensor.glow = Math.pow(s, 1.15);
      this.sensor.filamentTempK = AMBIENT_TEMP_K + this.sensor.glow * (MAX_FILAMENT_TEMP_K - AMBIENT_TEMP_K);
      this.sensor.resistanceOhm =
        BASE_RESISTANCE_OHM * (1 + TUNGSTEN_ALPHA * (this.sensor.filamentTempK - AMBIENT_TEMP_K));
      this.sensor.fluxMw = s * 14.8;

      if (this.sensor.filamentTempK > this.sensor.peakTempObservedK) {
        this.sensor.peakTempObservedK = this.sensor.filamentTempK;
      }
      if (s > this.sensor.bestSignalObserved) {
        this.sensor.bestSignalObserved = s;
      }

      // Subtle thermal ghost reveal when beam warms right onto hidden source
      const ghostTarget = this.target.locked
        ? 1.0
        : clamp((s - 0.56) / 0.36, 0, 0.72);
      this.target.revealAlpha += (ghostTarget - this.target.revealAlpha) * (1 - Math.exp(-8 * clampedDt));

      // 4. Lock progression & Tutorial Steps
      if (!this.target.locked) {
        if (s >= LOCK_SIGNAL_THRESHOLD) {
          this.lockProgress = clamp(this.lockProgress + clampedDt / LOCK_HOLD_SECONDS, 0, 1);
          if (this.lockProgress >= 1) {
            this.completeLock();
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

      // Calm noise-free bolometer trace (no EMP spikes!)
      const calmMicroRipple = Math.sin(this.elapsedSeconds * 5.2) * 0.008;
      this.updateTrace(clampedDt, clamp(s + calmMicroRipple, 0, 1));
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
      return TRAINING_STEPS[this.step];
    }

    getAlignmentPercent() {
      const degErr = (this.sensor.angularErrorRad * 180) / Math.PI;
      return Math.round(clamp(100 - degErr * 1.4, 0, 100));
    }
  }

  global.BolometerGame = global.BolometerGame || {};
  global.BolometerGame.SensorSimulation = SensorSimulation;
  global.BolometerGame.LOCK_SIGNAL_THRESHOLD = LOCK_SIGNAL_THRESHOLD;
})(window);
