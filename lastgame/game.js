(() => {
  "use strict";

  const WIDTH = 1000;
  const HEIGHT = 600;
  const TAU = Math.PI * 2;
  const PHASES_PER_LEVEL = 4;
  const TOTAL_PHASES = 20;
  const canvas = document.querySelector("#game-canvas");
  const ctx = canvas.getContext("2d");
  const overlay = document.querySelector("#overlay");
  const ui = {
    title: document.querySelector("#level-title"),
    levelNumber: document.querySelector("#level-number"),
    phase: document.querySelector("#phase-label"),
    objective: document.querySelector("#objective-copy"),
    score: document.querySelector("#score-value"),
    timer: document.querySelector("#timer-value"),
    progress: document.querySelector("#progress-fill"),
    alignment: document.querySelector("#alignment-count"),
    alignmentBar: document.querySelector("#alignment-fill"),
    selectedNode: document.querySelector("#selected-node-label"),
    selectedAngle: document.querySelector("#selected-angle"),
    sextantHint: document.querySelector("#sextant-hint"),
    awareness: document.querySelector("#awareness-fill"),
    awarenessLabel: document.querySelector("#awareness-label"),
    hazard: document.querySelector("#hazard-copy"),
    weather: document.querySelector("#weather-label"),
    status: document.querySelector("#status-message"),
    pause: document.querySelector("#pause-label"),
    soundIcon: document.querySelector("#sound-icon"),
    volume: document.querySelector("#volume-input")
  };

  const levels = [
    {
      name: "First Resonance",
      subtitle: "A measured beginning",
      objective: "Tune two bronze mirrors, then walk the revealed lane to the beacon.",
      nodes: [{ x: 350, y: 205, target: 45 }, { x: 585, y: 365, target: 135 }],
      shoals: [{ x: 510, y: 285, rx: 66, ry: 28, axis: "y", range: 74, speed: .62, phase: 0 }],
      dampeners: [], sentries: [], time: 160, targetTime: 105, playerSpeed: 175
    },
    {
      name: "Echoes of the Shoals",
      subtitle: "Read the moving water",
      objective: "Set three connected pitches and time your crossing between two drifting shoals.",
      nodes: [{ x: 305, y: 185, target: 30 }, { x: 505, y: 300, target: 150 }, { x: 685, y: 195, target: 75 }],
      shoals: [
        { x: 475, y: 235, rx: 78, ry: 30, axis: "y", range: 85, speed: .83, phase: .8 },
        { x: 655, y: 380, rx: 52, ry: 38, axis: "x", range: 84, speed: .67, phase: 2.3 }
      ],
      dampeners: [], sentries: [], time: 145, targetTime: 95, playerSpeed: 172
    },
    {
      name: "Acoustic Labyrinth",
      subtitle: "Wait for the quiet beat",
      objective: "Align four mirrors. Cross the pulsing hush field only while its ring is dim.",
      nodes: [{ x: 295, y: 175, target: 45 }, { x: 455, y: 275, target: 120 }, { x: 630, y: 180, target: 60 }, { x: 690, y: 390, target: 150 }],
      shoals: [
        { x: 455, y: 380, rx: 68, ry: 28, axis: "x", range: 72, speed: .81, phase: 1.4 },
        { x: 700, y: 280, rx: 56, ry: 35, axis: "y", range: 85, speed: .72, phase: 3.2 },
        { x: 355, y: 350, rx: 42, ry: 30, axis: "y", range: 45, speed: .96, phase: 4.5 }
      ],
      dampeners: [{ x: 560, y: 315, r: 82, period: 7, on: 3.2, phase: 0 }],
      sentries: [{ x: 745, y: 120, min: 620, max: 840, speed: 54, phase: 0 }],
      time: 140, targetTime: 92, playerSpeed: 168
    },
    {
      name: "Symphony of Moving Tides",
      subtitle: "Keep the whole orchestra quiet",
      objective: "Five pitches, two dampener rhythms, and sentries sharing the central walkway.",
      nodes: [{ x: 270, y: 165, target: 30 }, { x: 415, y: 250, target: 105 }, { x: 570, y: 175, target: 135 }, { x: 690, y: 315, target: 60 }, { x: 500, y: 430, target: 150 }],
      shoals: [
        { x: 385, y: 335, rx: 73, ry: 29, axis: "y", range: 80, speed: .94, phase: .3 },
        { x: 565, y: 300, rx: 56, ry: 39, axis: "x", range: 90, speed: .78, phase: 1.9 },
        { x: 740, y: 425, rx: 66, ry: 27, axis: "y", range: 90, speed: .86, phase: 3.6 },
        { x: 820, y: 220, rx: 35, ry: 49, axis: "y", range: 48, speed: .72, phase: 5.2 }
      ],
      dampeners: [
        { x: 500, y: 295, r: 78, period: 6.5, on: 3.1, phase: 1.1 },
        { x: 745, y: 335, r: 70, period: 8, on: 3.4, phase: 4.1 }
      ],
      sentries: [
        { x: 605, y: 115, min: 510, max: 775, speed: 62, phase: 0 },
        { x: 580, y: 505, min: 460, max: 790, speed: 51, phase: 2 }
      ],
      time: 135, targetTime: 90, playerSpeed: 163
    },
    {
      name: "Grand Marimba Finale",
      subtitle: "Every note, one safe passage",
      objective: "Six mirrors, three off-beat fields, and a final passage watched by the whole crew.",
      nodes: [{ x: 250, y: 155, target: 45 }, { x: 385, y: 240, target: 120 }, { x: 510, y: 145, target: 60 }, { x: 640, y: 245, target: 150 }, { x: 740, y: 380, target: 75 }, { x: 480, y: 420, target: 135 }],
      shoals: [
        { x: 350, y: 335, rx: 75, ry: 29, axis: "x", range: 82, speed: 1.12, phase: .2 },
        { x: 500, y: 315, rx: 60, ry: 40, axis: "y", range: 84, speed: .93, phase: 1.6 },
        { x: 650, y: 335, rx: 60, ry: 31, axis: "x", range: 78, speed: .98, phase: 3.1 },
        { x: 815, y: 270, rx: 38, ry: 55, axis: "y", range: 58, speed: .81, phase: 4.4 },
        { x: 740, y: 165, rx: 47, ry: 27, axis: "x", range: 66, speed: .92, phase: 5.4 }
      ],
      dampeners: [
        { x: 420, y: 320, r: 72, period: 6.2, on: 3.2, phase: 0 },
        { x: 620, y: 300, r: 74, period: 7.4, on: 3.5, phase: 2.7 },
        { x: 785, y: 390, r: 65, period: 8, on: 3.7, phase: 5.1 }
      ],
      sentries: [
        { x: 540, y: 110, min: 430, max: 720, speed: 66, phase: 0 },
        { x: 700, y: 500, min: 460, max: 850, speed: 57, phase: 1.5 },
        { x: 820, y: 150, min: 730, max: 900, speed: 49, phase: 3 }
      ],
      time: 155, targetTime: 105, playerSpeed: 158
    }
  ];

  const game = {
    mode: "menu",
    levelIndex: 0,
    phaseIndex: 0,
    level: null,
    player: { x: 86, y: 300, r: 12, vx: 0, vy: 0 },
    nodes: [],
    shoals: [],
    dampeners: [],
    sentries: [],
    selectedNode: 0,
    score: 0,
    awareness: 0,
    elapsed: 0,
    remaining: 0,
    mistakes: 0,
    alignedAwarded: new Set(),
    routeReady: false,
    soundOn: true,
    volume: .35,
    lastFrame: 0,
    clock: 0,
    keys: new Set(),
    pointer: null,
    particles: [],
    stars: Array.from({ length: 95 }, (_, i) => ({
      x: (i * 197 + 31) % WIDTH,
      y: (i * 113 + 17) % HEIGHT,
      size: .4 + ((i * 13) % 10) / 10,
      phase: (i * 7) % TAU
    })),
    unlocked: 0,
    completed: [],
    audio: null
  };

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const radians = degrees => degrees * Math.PI / 180;
  const normalizeDegrees = degrees => ((degrees % 360) + 360) % 360;
  const angleDifference = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

  const phaseConfigs = levels.flatMap((level, levelIndex) =>
    Array.from({ length: PHASES_PER_LEVEL }, (_, phaseInLevel) => {
      const phaseIndex = levelIndex * PHASES_PER_LEVEL + phaseInLevel;
      const phaseShift = phaseInLevel * 15;
      let dampeners = level.dampeners.map((item, index) => ({
        ...item,
        phase: item.phase + phaseInLevel * .73 + index * .21
      }));
      let sentries = level.sentries.map((item, index) => ({
        ...item,
        phase: item.phase + phaseInLevel * .57 + index * .31
      }));
      let shoals = level.shoals.map((item, index) => ({
        ...item,
        phase: item.phase + phaseInLevel * .81 + index * .38,
        speed: item.speed * (1 + phaseInLevel * .055)
      }));

      if (levelIndex === 0 && phaseInLevel < 2) shoals = [];
      if (levelIndex === 2 && phaseInLevel === 0) sentries = [];
      if (levelIndex === 3 && phaseInLevel === 0) dampeners = [];
      if (levelIndex === 4 && phaseInLevel === 0) {
        dampeners = [];
        sentries = [];
        shoals = shoals.slice(0, 2);
      }
      if (levelIndex === 4 && phaseInLevel === 1) sentries = [];
      if (levelIndex === 4 && phaseInLevel === 2) dampeners = dampeners.slice(0, 2);

      const phaseObjectives = [
        level.objective,
        `The chart shifts by a new pitch. Retune the array and read the changed current.`,
        `The shoals have shifted their rhythm. Find a clear moment and hold your course.`,
        `Final passage for this chart: align every mirror and reach the beacon before the tide.`
      ];

      return {
        ...level,
        nodes: level.nodes.map(node => ({ ...node, target: normalizeDegrees(node.target + phaseShift) })),
        shoals,
        dampeners,
        sentries,
        time: Math.max(72, level.time - phaseInLevel * 7),
        targetTime: Math.max(55, level.targetTime - phaseInLevel * 4),
        objective: phaseObjectives[phaseInLevel],
        phaseIndex,
        phaseInLevel,
        levelIndex
      };
    })
  );

  function circleCircle(a, b) {
    return distance(a, b) <= a.r + b.r;
  }

  function rectCircle(rect, circle) {
    const closestX = clamp(circle.x, rect.x, rect.x + rect.w);
    const closestY = clamp(circle.y, rect.y, rect.y + rect.h);
    return Math.hypot(circle.x - closestX, circle.y - closestY) <= circle.r;
  }

  function segmentCircle(a, b, circle) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    const t = lengthSq === 0 ? 0 : clamp(((circle.x - a.x) * dx + (circle.y - a.y) * dy) / lengthSq, 0, 1);
    const closest = { x: a.x + t * dx, y: a.y + t * dy };
    return distance(closest, circle) <= circle.r;
  }

  function loadProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem("marimba-sextant-progress") || "{}");
      game.unlocked = clamp(Number(saved.unlocked) || 0, 0, levels.length - 1);
      game.completed = Array.isArray(saved.completed)
        ? saved.completed.filter(index => Number.isInteger(index) && index >= 0 && index < TOTAL_PHASES)
        : [];
      game.score = Math.max(0, Number(saved.score) || 0);
    } catch (error) {
      console.warn("Progress could not be loaded from local storage.", error);
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem("marimba-sextant-progress", JSON.stringify({
        unlocked: game.unlocked,
        completed: game.completed,
        score: game.score
      }));
    } catch (error) {
      console.warn("Progress could not be saved to local storage.", error);
      setStatus("Progress could not be saved on this browser.");
    }
  }

  function setStatus(message) {
    ui.status.textContent = message;
  }

  function showOverlay(markup) {
    overlay.innerHTML = markup;
    overlay.hidden = false;
  }

  function hideOverlay() {
    overlay.hidden = true;
    overlay.innerHTML = "";
  }

  function addScore(amount) {
    game.score += amount;
    ui.score.textContent = String(game.score).padStart(5, "0");
    saveProgress();
  }

  function initPhase(index) {
    if (index < 0 || index >= TOTAL_PHASES || Math.floor(index / PHASES_PER_LEVEL) > game.unlocked) return;
    game.phaseIndex = index;
    game.levelIndex = Math.floor(index / PHASES_PER_LEVEL);
    game.level = phaseConfigs[index];
    game.player = { x: 82, y: 300, r: 12, vx: 0, vy: 0 };
    game.nodes = game.level.nodes.map((node, i) => ({
      ...node,
      angle: normalizeDegrees(node.target + [45, -60, 90, -45, 120, -90][i % 6]),
      r: 20,
      index: i
    }));
    game.shoals = game.level.shoals.map(shoal => ({ ...shoal, baseX: shoal.x, baseY: shoal.y, t: 0 }));
    game.dampeners = game.level.dampeners.map(item => ({ ...item, t: item.phase }));
    game.sentries = game.level.sentries.map(item => ({
      ...item, baseX: item.x, x: item.x, t: item.phase, direction: 1
    }));
    game.selectedNode = 0;
    game.awareness = 0;
    game.elapsed = 0;
    game.remaining = game.level.time;
    game.mistakes = 0;
    game.alignedAwarded = new Set();
    game.routeReady = false;
    game.particles = [];
    game.mode = "playing";
    hideOverlay();
    updateHud();
    setStatus("Tune the array. Keep an eye on the water.");
    ui.pause.textContent = "Pause";
    canvas.focus({ preventScroll: true });
  }

  function isAligned(node) {
    return angleDifference(node.angle, node.target) <= 7.6;
  }

  function alignedCount() {
    return game.nodes.filter(isAligned).length;
  }

  function updateHud() {
    if (!game.level) return;
    ui.title.textContent = game.level.name;
    ui.levelNumber.textContent = `0${game.levelIndex + 1} / 05`;
    ui.phase.textContent = `PHASE ${game.phaseIndex + 1} / ${TOTAL_PHASES}`;
    ui.objective.textContent = game.level.objective;
    ui.score.textContent = String(game.score).padStart(5, "0");
    ui.timer.textContent = formatTime(game.remaining);
    ui.progress.style.width = `${game.phaseIndex / (TOTAL_PHASES - 1) * 100}%`;
    ui.alignment.textContent = `${alignedCount()} / ${game.nodes.length}`;
    ui.alignmentBar.style.width = `${game.nodes.length ? alignedCount() / game.nodes.length * 100 : 0}%`;
    ui.selectedNode.textContent = `NODE ${String(game.selectedNode + 1).padStart(2, "0")}`;
    ui.selectedAngle.textContent = `${Math.round(game.nodes[game.selectedNode]?.angle ?? 0)}°`;
    ui.sextantHint.textContent = game.routeReady
      ? "Array aligned. Follow the cyan lane to the beacon."
      : "← / → tune. ↑ / ↓ select a mirror.";
    ui.hazard.textContent = hazardDescription();
    ui.weather.textContent = `${game.level.shoals.length ? "SWELL" : "CALM"} / ${String(2 + game.levelIndex * 3).padStart(2, "0")} KTS`;
    const pct = clamp(game.awareness, 0, 100);
    ui.awareness.style.width = `${pct}%`;
    ui.awareness.classList.toggle("warn", pct >= 45 && pct < 75);
    ui.awareness.classList.toggle("danger", pct >= 75);
    ui.awarenessLabel.textContent = pct >= 75 ? "DANGER" : pct >= 45 ? "ALERT" : "QUIET";
  }

  function hazardDescription() {
    const count = game.level.dampeners.length;
    const sentries = game.level.sentries.length;
    if (!count && !sentries) return "No sentries or acoustic fields.";
    const parts = [];
    if (count) parts.push(`${count} acoustic field${count > 1 ? "s" : ""}`);
    if (sentries) parts.push(`${sentries} patrolling sentr${sentries > 1 ? "ies" : "y"}`);
    return parts.join(" · ") + ".";
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds)) return "—:—";
    const s = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  function dampenerIsActive(dampener) {
    return (dampener.t % dampener.period) < dampener.on;
  }

  function tuneNode(direction) {
    if (game.mode !== "playing" || !game.nodes.length) return;
    const node = game.nodes[game.selectedNode];
    node.angle = normalizeDegrees(node.angle + direction * 15);
    const activeField = game.dampeners.find(field =>
      dampenerIsActive(field) && distance(game.player, field) < field.r + 10
    );
    if (activeField) {
      game.awareness = clamp(game.awareness + 7, 0, 100);
      game.mistakes += 1;
      setStatus("A sharp note carries through the active hush field!");
      emitSound(155, .09, "square");
      burst(game.player.x, game.player.y, "#e39c63", 7);
    } else {
      emitSound(isAligned(node) ? 660 : 350, .07, "sine");
      setStatus(isAligned(node) ? `Node ${game.selectedNode + 1} is in tune.` : `Node ${game.selectedNode + 1} turned.`);
    }
    reconcileAlignment();
    updateHud();
  }

  function reconcileAlignment() {
    game.nodes.forEach((current, i) => {
      if (isAligned(current) && !game.alignedAwarded.has(i)) {
        game.alignedAwarded.add(i);
        addScore(100);
        burst(current.x, current.y, "#f2d78a", 16);
        emitSound(520 + i * 70, .12, "sine");
      }
    });
    if (alignedCount() === game.nodes.length && !game.routeReady) {
      game.routeReady = true;
      setStatus("All mirrors aligned. The safe lane is charted.");
      emitSound(840, .23, "sine");
      burst(878, 300, "#78d8ce", 32);
    } else if (alignedCount() < game.nodes.length && game.routeReady) {
      game.routeReady = false;
      setStatus("A mirror slipped out of tune. Restore the whole array.");
    }
  }

  function update(dt) {
    game.clock += dt;
    if (game.mode !== "playing") {
      updateParticles(dt);
      return;
    }
    game.elapsed += dt;
    game.remaining -= dt;
    if (game.remaining <= 0) {
      game.remaining = 0;
      updateHud();
      fail("The tide turned before the passage was complete.", "timer");
      return;
    }

    updatePlayer(dt);
    for (const shoal of game.shoals) {
      shoal.t += dt * shoal.speed;
      const offset = Math.sin(shoal.t + shoal.phase) * shoal.range;
      shoal.x = shoal.baseX + (shoal.axis === "x" ? offset : 0);
      shoal.y = shoal.baseY + (shoal.axis === "y" ? offset : 0);
      if (rectCircle({ x: shoal.x - shoal.rx, y: shoal.y - shoal.ry, w: shoal.rx * 2, h: shoal.ry * 2 }, game.player)) {
        fail("A drifting shoal closed over your vessel.", "shoal");
        return;
      }
    }

    let fieldExposure = false;
    for (const field of game.dampeners) {
      field.t += dt;
      if (dampenerIsActive(field) && distance(game.player, field) < field.r) {
        fieldExposure = true;
        game.awareness += dt * 13;
      }
    }

    let sentryExposure = false;
    for (const sentry of game.sentries) {
      sentry.t += dt * sentry.speed / 75;
      sentry.x = (sentry.min + sentry.max) / 2 + Math.sin(sentry.t + sentry.phase) * (sentry.max - sentry.min) / 2;
      if (distance(game.player, { x: sentry.x, y: sentry.y }) < 84) {
        sentryExposure = true;
        game.awareness += dt * (game.player.vx || game.player.vy ? 20 : 10);
      }
    }
    if (!fieldExposure && !sentryExposure) game.awareness = Math.max(0, game.awareness - dt * 11);
    if (game.awareness >= 100) {
      game.awareness = 100;
      updateHud();
      fail("The sentries heard your passage and raised the alarm.", "sentry");
      return;
    }

    if (game.routeReady && distance(game.player, { x: 910, y: 300 }) < 31) {
      completeLevel();
      return;
    }
    updateParticles(dt);
    updateHud();
  }

  function updatePlayer(dt) {
    let dx = 0;
    let dy = 0;
    if (game.keys.has("w") || game.keys.has("arrowup")) dy -= 1;
    if (game.keys.has("s") || game.keys.has("arrowdown")) dy += 1;
    if (game.keys.has("a")) dx -= 1;
    if (game.keys.has("d")) dx += 1;
    const magnitude = Math.hypot(dx, dy) || 1;
    const speed = game.level.playerSpeed;
    game.player.vx = dx / magnitude * speed;
    game.player.vy = dy / magnitude * speed;

    const next = {
      x: clamp(game.player.x + game.player.vx * dt, game.player.r + 10, WIDTH - game.player.r - 10),
      y: clamp(game.player.y + game.player.vy * dt, game.player.r + 54, HEIGHT - game.player.r - 40),
      r: game.player.r
    };
    const blocked = game.shoals.some(shoal => rectCircle({
      x: shoal.x - shoal.rx, y: shoal.y - shoal.ry, w: shoal.rx * 2, h: shoal.ry * 2
    }, next));
    if (!blocked) {
      game.player.x = next.x;
      game.player.y = next.y;
    } else {
      game.player.vx = 0;
      game.player.vy = 0;
    }
    if ((dx || dy) && Math.random() < dt * 4) {
      game.particles.push({ x: game.player.x, y: game.player.y + 7, vx: -dx * 8, vy: 8 + Math.random() * 8, life: .45, max: .45, color: "#77aeb0", size: 2 });
    }
  }

  function updateParticles(dt) {
    game.particles = game.particles.filter(particle => {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      return particle.life > 0;
    });
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * TAU;
      const speed = 18 + Math.random() * 78;
      game.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: .35 + Math.random() * .65, max: 1, color, size: 1.3 + Math.random() * 2.3
      });
    }
  }

  function fail(message, reason) {
    if (game.mode !== "playing") return;
    game.mode = "failed";
    game.keys.clear();
    game.mistakes += 1;
    emitSound(110, .35, "sawtooth");
    setStatus("Voyage interrupted. Adjust your approach and try again.");
    const title = reason === "timer" ? "The tide has turned" : reason === "shoal" ? "Shoal collision" : "The alarm was raised";
    showOverlay(`
      <section class="overlay-card">
        <p class="eyebrow">VOYAGE INTERRUPTED · LEVEL 0${game.levelIndex + 1}</p>
        <h2>${title}</h2>
        <p class="overlay-card__copy">${message} Your chart remains saved; restart this level and try another rhythm.</p>
        <div class="overlay-actions">
          <button class="primary-button" type="button" data-action="restart">Retry voyage</button>
          <button class="secondary-button" type="button" data-action="home">Main menu</button>
        </div>
      </section>`);
  }

  function completeLevel() {
    if (game.mode !== "playing") return;
    game.mode = "won";
    game.keys.clear();
    addScore(500);
    if (game.mistakes === 0) addScore(250);
    if (game.elapsed <= game.level.targetTime) addScore(150);
    if (!game.completed.includes(game.levelIndex)) game.completed.push(game.levelIndex);
    game.unlocked = Math.max(game.unlocked, Math.min(game.levelIndex + 1, levels.length - 1));
    saveProgress();
    burst(910, 300, "#f4d786", 52);
    emitSound(880, .28, "sine");
    setStatus("Safe harbor reached. Voyage logged.");

    const final = game.levelIndex === levels.length - 1;
    showOverlay(`
      <section class="overlay-card">
        <p class="eyebrow">${final ? "ARCHIVE G1561 · FINAL PASSAGE" : `VOYAGE 0${game.levelIndex + 1} · CHART LOGGED`}</p>
        <h2>${final ? "The sea is listening." : "A safe harbor."}</h2>
        <p class="overlay-card__copy">${final
          ? "Every mirror found its note. The Grand Marimba has fallen quiet, and the whole sea lane is yours."
          : `${game.level.subtitle} is complete. ${game.levelIndex < levels.length - 1 ? "The next chart is now unlocked." : ""}`}</p>
        <p class="eyebrow">VOYAGE SCORE&nbsp; ${String(game.score).padStart(5, "0")}</p>
        <div class="overlay-actions">
          ${final
            ? '<button class="primary-button" type="button" data-action="levels">Replay charts</button>'
            : '<button class="primary-button" type="button" data-action="next">Next voyage</button>'}
          <button class="secondary-button" type="button" data-action="home">Main menu</button>
        </div>
      </section>`);
  }

  function pauseGame() {
    if (game.mode === "playing") {
      game.mode = "paused";
      game.keys.clear();
      ui.pause.textContent = "Resume";
      showOverlay(`
        <section class="overlay-card">
          <p class="eyebrow">CHARTS HELD · LEVEL 0${game.levelIndex + 1}</p>
          <h2>Listen to the water.</h2>
          <p class="overlay-card__copy">The tide is paused. Review the controls and return when you are ready.</p>
          ${controlGuide()}
          <div class="overlay-actions">
            <button class="primary-button" type="button" data-action="resume">Resume voyage</button>
            <button class="secondary-button" type="button" data-action="restart">Restart</button>
          </div>
        </section>`);
    } else if (game.mode === "paused") {
      game.mode = "playing";
      ui.pause.textContent = "Pause";
      hideOverlay();
      setStatus("Voyage resumed.");
    }
  }

  function controlGuide() {
    return `<div class="key-guide">
      <div><span class="key">W A S D</span><span>Move vessel</span></div>
      <div><span class="key">← →</span><span>Turn selected mirror</span></div>
      <div><span class="key">↑ ↓</span><span>Select mirror</span></div>
      <div><span class="key">P / ESC</span><span>Pause voyage</span></div>
      <div><span class="key">R</span><span>Restart level</span></div>
      <div><span class="key">M</span><span>Toggle sound</span></div>
    </div>`;
  }

  function mainMenu() {
    game.mode = "menu";
    game.keys.clear();
    ui.pause.textContent = "Pause";
    setStatus("Awaiting your signal");
    showOverlay(`
      <section class="overlay-card">
        <p class="eyebrow">FIELD ARCHIVE · ATLANTIC 56° N</p>
        <h2>G1561: Marimba Sextant</h2>
        <p class="overlay-card__copy">A quiet sea has a pitch of its own. Tune the bronze array, read the shifting shoals, and chart a passage without waking the watch.</p>
        ${controlGuide()}
        <div class="overlay-actions">
          <button class="primary-button" type="button" data-action="play">Begin voyage</button>
          <button class="secondary-button" type="button" data-action="levels">Choose a chart</button>
          <button class="secondary-button" type="button" data-action="instructions">Field guide</button>
        </div>
        <p class="eyebrow" style="margin-top:17px">FIVE CHARTS · ONE SAFE PASSAGE</p>
      </section>`);
    updatePanelForMenu();
  }

  function updatePanelForMenu() {
    ui.title.textContent = "A quiet sea awaits.";
    ui.levelNumber.textContent = "—";
    ui.phase.textContent = "PHASE — / 20";
    ui.objective.textContent = "Choose a voyage and tune the sextant to reveal a safe lane.";
    ui.timer.textContent = "—:—";
    ui.alignment.textContent = "0 / 0";
    ui.alignmentBar.style.width = "0%";
    ui.selectedNode.textContent = "NO NODE SELECTED";
    ui.selectedAngle.textContent = "—°";
    ui.sextantHint.textContent = "Tune every node to its marked pitch.";
    ui.awareness.style.width = "0%";
    ui.awarenessLabel.textContent = "QUIET";
    ui.hazard.textContent = "No sentries on this route.";
    ui.progress.style.width = `${game.unlocked / (levels.length - 1) * 100}%`;
    ui.score.textContent = String(game.score).padStart(5, "0");
    ui.weather.textContent = "CALM / 02 KTS";
  }

  function showLevels() {
    game.mode = "levels";
    const cards = levels.map((level, index) => {
      const unlocked = index <= game.unlocked;
      const completed = game.completed.includes(index);
      return `<button type="button" class="level-card ${unlocked ? "unlocked" : ""} ${completed ? "completed" : ""}" data-action="level" data-level="${index}" ${unlocked ? "" : "disabled"}>
        <span>${unlocked ? (completed ? "CHARTED" : "OPEN") : "LOCKED"}</span><strong>0${index + 1}</strong>
      </button>`;
    }).join("");
    showOverlay(`
      <section class="overlay-card">
        <p class="eyebrow">VOYAGE CHART · ${game.unlocked + 1} OF 5 UNLOCKED</p>
        <h2>Choose your passage.</h2>
        <p class="overlay-card__copy">Complete each chart to open the next waters. Charted routes can be replayed.</p>
        <div class="level-grid">${cards}</div>
        <p class="overlay-card__copy" id="level-preview">Select an open chart to begin.</p>
        <div class="overlay-actions">
          <button class="secondary-button" type="button" data-action="home">Main menu</button>
        </div>
      </section>`);
    ui.title.textContent = "Choose a passage.";
    ui.levelNumber.textContent = `${game.completed.length} / 05`;
    ui.objective.textContent = "Select an unlocked chart. New waters open after each safe harbor.";
  }

  function showInstructions() {
    game.mode = "instructions";
    showOverlay(`
      <section class="overlay-card">
        <p class="eyebrow">FIELD GUIDE · OPERATOR NOTES</p>
        <h2>Read the room.</h2>
        <p class="overlay-card__copy">Select bronze mirror nodes and turn them until their indicators meet the small target tick. Each aligned node rings a clear note. Align the whole array to draw the cyan sea lane.</p>
        ${controlGuide()}
        <p class="overlay-card__copy">Then walk the vessel to the glowing beacon. Shoals collide with the hull; active dampener rings and nearby moving sentries raise awareness. Step out of danger to let the meter fall.</p>
        <div class="overlay-actions">
          <button class="primary-button" type="button" data-action="play">Begin voyage</button>
          <button class="secondary-button" type="button" data-action="home">Main menu</button>
        </div>
      </section>`);
  }

  function toggleSound() {
    game.soundOn = !game.soundOn;
    ui.soundIcon.textContent = game.soundOn ? "♫" : "∅";
    setStatus(game.soundOn ? "Sound enabled." : "Sound muted.");
    if (game.soundOn) emitSound(540, .09, "sine");
  }

  function emitSound(frequency, duration, type) {
    if (!game.soundOn || game.volume <= 0) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      if (!game.audio) game.audio = new AudioContext();
      if (game.audio.state === "suspended") game.audio.resume();
      const oscillator = game.audio.createOscillator();
      const gain = game.audio.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, game.audio.currentTime);
      gain.gain.setValueAtTime(Math.max(.001, game.volume * .08), game.audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, game.audio.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(game.audio.destination);
      oscillator.start();
      oscillator.stop(game.audio.currentTime + duration);
    } catch (error) {
      console.warn("Audio feedback is unavailable.", error);
    }
  }

  function draw() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    drawBackground();
    if (game.level) {
      drawWalkway();
      drawRoute();
      drawBeacon();
      drawDampeners();
      drawShoals();
      drawSentries();
      drawSextant();
      drawParticles();
      drawPlayer();
      drawCompass();
    } else {
      drawMenuIllustration();
    }
    requestAnimationFrame(draw);
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, "#102839");
    sky.addColorStop(.58, "#0b2433");
    sky.addColorStop(1, "#071722");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const glow = ctx.createRadialGradient(510, 250, 12, 510, 250, 480);
    glow.addColorStop(0, "rgba(70, 127, 133, .2)");
    glow.addColorStop(1, "rgba(7, 23, 34, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    for (const star of game.stars) {
      const opacity = .25 + (Math.sin(game.clock * .9 + star.phase) + 1) * .17;
      ctx.fillStyle = `rgba(218, 220, 199, ${opacity})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, TAU);
      ctx.fill();
    }

    ctx.save();
    ctx.strokeStyle = "rgba(115, 171, 177, .08)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 7; i += 1) {
      const y = 110 + i * 74 + Math.sin(game.clock * .5 + i) * 4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(240, y - 10, 390, y + 14, 620, y);
      ctx.bezierCurveTo(780, y - 10, 900, y + 9, WIDTH, y - 3);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = "rgba(11, 18, 30, .58)";
    ctx.beginPath();
    ctx.moveTo(0, 94);
    ctx.lineTo(0, 58);
    ctx.lineTo(28, 58);
    ctx.lineTo(28, 43);
    ctx.lineTo(52, 43);
    ctx.lineTo(52, 70);
    ctx.lineTo(74, 70);
    ctx.lineTo(74, 32);
    ctx.lineTo(102, 32);
    ctx.lineTo(102, 54);
    ctx.lineTo(126, 54);
    ctx.lineTo(126, 25);
    ctx.lineTo(158, 25);
    ctx.lineTo(158, 78);
    ctx.lineTo(192, 78);
    ctx.lineTo(192, 48);
    ctx.lineTo(218, 48);
    ctx.lineTo(218, 92);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(740, 78);
    ctx.lineTo(740, 44);
    ctx.lineTo(770, 44);
    ctx.lineTo(770, 66);
    ctx.lineTo(800, 66);
    ctx.lineTo(800, 30);
    ctx.lineTo(832, 30);
    ctx.lineTo(832, 70);
    ctx.lineTo(862, 70);
    ctx.lineTo(862, 43);
    ctx.lineTo(892, 43);
    ctx.lineTo(892, 65);
    ctx.lineTo(922, 65);
    ctx.lineTo(922, 38);
    ctx.lineTo(955, 38);
    ctx.lineTo(955, 77);
    ctx.lineTo(1000, 77);
    ctx.lineTo(1000, 94);
    ctx.closePath();
    ctx.fill();
  }

  function drawWalkway() {
    ctx.save();
    ctx.strokeStyle = "rgba(202, 169, 102, .16)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 9]);
    ctx.beginPath();
    ctx.moveTo(215, 83);
    ctx.lineTo(215, 518);
    ctx.moveTo(785, 83);
    ctx.lineTo(785, 518);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 9; i += 1) {
      const x = 225 + i * 68;
      ctx.fillStyle = "rgba(180, 139, 77, .12)";
      ctx.fillRect(x, 82, 2, 8);
      ctx.fillRect(x, 510, 2, 8);
    }
    ctx.restore();
  }

  function drawRoute() {
    if (!game.routeReady) {
      ctx.save();
      ctx.strokeStyle = "rgba(208, 185, 128, .18)";
      ctx.setLineDash([3, 10]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(83, 300);
      ctx.lineTo(910, 300);
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.shadowColor = "#62dbd0";
    ctx.shadowBlur = 17;
    ctx.strokeStyle = "rgba(105, 228, 213, .78)";
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]);
    ctx.lineDashOffset = -game.clock * 20;
    ctx.beginPath();
    ctx.moveTo(83, 300);
    ctx.bezierCurveTo(220, 300, 235, 380, 360, 370);
    ctx.bezierCurveTo(480, 360, 470, 235, 600, 245);
    ctx.bezierCurveTo(735, 258, 745, 320, 910, 300);
    ctx.stroke();
    ctx.restore();

    if (game.nodes.length > 1) {
      ctx.save();
      ctx.strokeStyle = "rgba(94, 219, 211, .13)";
      ctx.lineWidth = 1;
      for (let i = 0; i < game.nodes.length - 1; i += 1) {
        const a = game.nodes[i];
        const b = game.nodes[i + 1];
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawBeacon() {
    const x = 910;
    const y = 300;
    const pulse = 1 + Math.sin(game.clock * 2.5) * .08;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = game.routeReady ? "#84e6ce" : "#b79b63";
    ctx.shadowBlur = game.routeReady ? 28 : 12;
    ctx.strokeStyle = game.routeReady ? "rgba(124, 234, 213, .9)" : "rgba(197, 165, 99, .6)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = game.routeReady ? "rgba(124, 234, 213, .85)" : "rgba(197, 165, 99, .55)";
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(207, 220, 205, .65)";
    ctx.font = "8px 'DM Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText("BEACON", x, y + 34);
  }

  function drawDampeners() {
    for (const field of game.dampeners) {
      const active = dampenerIsActive(field);
      const phase = (field.t % field.period) / field.period;
      ctx.save();
      ctx.translate(field.x, field.y);
      ctx.fillStyle = active ? "rgba(205, 124, 92, .08)" : "rgba(95, 190, 185, .035)";
      ctx.beginPath();
      ctx.arc(0, 0, field.r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = active ? "rgba(228, 147, 103, .56)" : "rgba(114, 204, 194, .24)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash(active ? [] : [3, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, field.r, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let ring = 0; ring < 3; ring += 1) {
        const radius = 15 + ((phase + ring / 3) % 1) * (field.r - 12);
        ctx.globalAlpha = active ? .26 : .1;
        ctx.strokeStyle = active ? "#e9a47e" : "#83d1c7";
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = active ? "#e7a176" : "#81bcb5";
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = active ? "rgba(233, 172, 132, .8)" : "rgba(154, 203, 195, .56)";
      ctx.font = "7px 'DM Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(active ? "ACTIVE HUSH" : "QUIET WINDOW", field.x, field.y - field.r - 8);
    }
  }

  function drawShoals() {
    for (const shoal of game.shoals) {
      ctx.save();
      ctx.translate(shoal.x, shoal.y);
      ctx.fillStyle = "rgba(93, 118, 120, .73)";
      ctx.strokeStyle = "rgba(165, 179, 154, .48)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, shoal.rx, shoal.ry, Math.sin(game.clock + shoal.phase) * .05, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(188, 186, 146, .34)";
      ctx.beginPath();
      ctx.ellipse(-shoal.rx * .2, -shoal.ry * .45, shoal.rx * .34, shoal.ry * .25, -.18, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(216, 225, 203, .3)";
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 16, -shoal.ry * .6);
        ctx.lineTo(i * 12 + 5, -shoal.ry * 1.3);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawSentries() {
    for (const sentry of game.sentries) {
      ctx.save();
      ctx.fillStyle = "rgba(224, 119, 105, .055)";
      ctx.beginPath();
      ctx.arc(sentry.x, sentry.y, 84, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(213, 133, 111, .14)";
      ctx.setLineDash([3, 7]);
      ctx.beginPath();
      ctx.arc(sentry.x, sentry.y, 84, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#b56e61";
      ctx.beginPath();
      ctx.arc(sentry.x, sentry.y, 8, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#f3ca93";
      ctx.beginPath();
      ctx.arc(sentry.x + 2, sentry.y - 1, 2, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawSextant() {
    for (let i = 0; i < game.nodes.length; i += 1) {
      const node = game.nodes[i];
      const selected = i === game.selectedNode && game.mode === "playing";
      const aligned = isAligned(node);
      const color = aligned ? "#e9d489" : "#ba9560";
      const target = radians(node.target);
      const direction = radians(node.angle);

      ctx.save();
      ctx.strokeStyle = "rgba(212, 181, 111, .14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(node.x, node.y, 34, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = aligned ? "rgba(233, 212, 137, .65)" : "rgba(199, 161, 98, .5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(node.x + Math.cos(target) * 25, node.y + Math.sin(target) * 25);
      ctx.lineTo(node.x + Math.cos(target) * 35, node.y + Math.sin(target) * 35);
      ctx.stroke();
      ctx.shadowColor = aligned ? "#f0d88d" : "#bc9863";
      ctx.shadowBlur = selected ? 22 : 11;
      ctx.fillStyle = selected ? "rgba(194, 154, 85, .3)" : "rgba(139, 109, 67, .28)";
      ctx.strokeStyle = color;
      ctx.lineWidth = selected ? 1.8 : 1.2;
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.r, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(node.x, node.y);
      ctx.lineTo(node.x + Math.cos(direction) * 24, node.y + Math.sin(direction) * 24);
      ctx.stroke();
      ctx.fillStyle = "#ecd79f";
      ctx.beginPath();
      ctx.arc(node.x + Math.cos(direction) * 24, node.y + Math.sin(direction) * 24, 3, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "rgba(232, 223, 199, .77)";
      ctx.font = "8px 'DM Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(`N${i + 1}`, node.x, node.y + 49);
      if (aligned) {
        ctx.fillStyle = "#a9dfbf";
        ctx.font = "7px 'DM Mono', monospace";
        ctx.fillText("IN TUNE", node.x, node.y - 39);
      }
      ctx.restore();
    }
  }

  function drawPlayer() {
    const player = game.player;
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(Math.atan2(player.vy || 0, player.vx || 1));
    ctx.shadowColor = "#70d6d1";
    ctx.shadowBlur = 15;
    ctx.fillStyle = "#b1ddd0";
    ctx.strokeStyle = "#f2dfaf";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-9, -8);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-9, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawParticles() {
    for (const particle of game.particles) {
      ctx.globalAlpha = clamp(particle.life / particle.max, 0, 1);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawCompass() {
    ctx.save();
    ctx.translate(51, 536);
    ctx.strokeStyle = "rgba(214, 190, 133, .34)";
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = "#cbb275";
    ctx.font = "8px 'DM Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText("N", 0, -20);
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(-3, 2);
    ctx.lineTo(0, 0);
    ctx.lineTo(3, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawMenuIllustration() {
    ctx.save();
    ctx.globalAlpha = .68;
    ctx.strokeStyle = "rgba(212, 183, 117, .55)";
    ctx.lineWidth = 2;
    const nodes = [{ x: 360, y: 230 }, { x: 520, y: 330 }, { x: 680, y: 220 }, { x: 725, y: 405 }];
    ctx.beginPath();
    ctx.moveTo(80, 320);
    for (const node of nodes) ctx.lineTo(node.x, node.y);
    ctx.lineTo(900, 300);
    ctx.stroke();
    for (const node of nodes) {
      ctx.shadowColor = "#dbbf7a";
      ctx.shadowBlur = 13;
      ctx.beginPath();
      ctx.arc(node.x, node.y, 15, 0, TAU);
      ctx.fillStyle = "rgba(190, 151, 81, .25)";
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * WIDTH / rect.width,
      y: (event.clientY - rect.top) * HEIGHT / rect.height
    };
  }

  function handleCanvasPointerDown(event) {
    if (game.mode !== "playing") return;
    const point = canvasPoint(event);
    const clickedNode = game.nodes.findIndex(node => distance(point, node) < 33);
    if (clickedNode >= 0) {
      game.selectedNode = clickedNode;
      game.pointer = { node: clickedNode, dragging: true };
      canvas.setPointerCapture(event.pointerId);
      updateHud();
      return;
    }
    if (game.routeReady && distance(point, { x: 910, y: 300 }) < 34 && distance(game.player, { x: 910, y: 300 }) < 56) {
      completeLevel();
      return;
    }
    updateHud();
  }

  function handleCanvasPointerMove(event) {
    if (!game.pointer || game.mode !== "playing") return;
    const node = game.nodes[game.pointer.node];
    const point = canvasPoint(event);
    const degrees = normalizeDegrees(Math.round(Math.atan2(point.y - node.y, point.x - node.x) * 180 / Math.PI / 15) * 15);
    node.angle = degrees;
    reconcileAlignment();
    updateHud();
  }

  function handleAction(event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    if (action === "play") initLevel(0);
    else if (action === "home") mainMenu();
    else if (action === "levels") showLevels();
    else if (action === "instructions") showInstructions();
    else if (action === "pause") pauseGame();
    else if (action === "resume") pauseGame();
    else if (action === "restart" && game.level && ["playing", "paused", "failed", "won"].includes(game.mode)) initLevel(game.levelIndex);
    else if (action === "next") initLevel(Math.min(game.levelIndex + 1, levels.length - 1));
    else if (action === "level") {
      const index = Number(button.dataset.level);
      if (Number.isInteger(index) && index <= game.unlocked) initLevel(index);
    }
  }

  function handleKeyDown(event) {
    const key = event.key.toLowerCase();
    const handled = ["arrowleft", "arrowright", "arrowup", "arrowdown", " ", "escape", "enter", "r", "p", "m", "w", "a", "s", "d"];
    if (handled.includes(key)) event.preventDefault();
    if (event.repeat && ["arrowleft", "arrowright", "arrowup", "arrowdown", " ", "escape", "enter", "r", "p", "m"].includes(key)) return;
    if (key === "m") { toggleSound(); return; }
    if (key === "escape" || key === "p") {
      if (game.mode === "playing" || game.mode === "paused") pauseGame();
      else if (game.mode !== "menu") mainMenu();
      return;
    }
    if (key === "r" && game.level) { initLevel(game.levelIndex); return; }
    if (key === "enter" && game.mode === "menu") { initLevel(0); return; }
    if (key === "enter" && game.mode === "paused") { pauseGame(); return; }
    if (game.mode !== "playing") return;
    if (key === "arrowleft" || key === "a" && event.altKey) { tuneNode(-1); return; }
    if (key === "arrowright" || key === "d" && event.altKey) { tuneNode(1); return; }
    if (key === "arrowup") { game.selectedNode = (game.selectedNode + game.nodes.length - 1) % game.nodes.length; updateHud(); return; }
    if (key === "arrowdown") { game.selectedNode = (game.selectedNode + 1) % game.nodes.length; updateHud(); return; }
    if (key === " ") { tuneNode(1); return; }
    if (key === "enter" && game.routeReady) {
      if (distance(game.player, { x: 910, y: 300 }) < 56) completeLevel();
      else setStatus("The beacon is ready. Sail to its light.");
      return;
    }
    if (["w", "a", "s", "d"].includes(key)) game.keys.add(key);
  }

  function handleKeyUp(event) {
    game.keys.delete(event.key.toLowerCase());
  }

  function handleVisibilityChange() {
    if (document.hidden && game.mode === "playing") pauseGame();
  }

  function startLoop(time) {
    if (!game.lastFrame) game.lastFrame = time;
    const dt = Math.min((time - game.lastFrame) / 1000, .05);
    game.lastFrame = time;
    update(dt);
    requestAnimationFrame(startLoop);
  }

  function setInitialMenu() {
    loadProgress();
    ui.volume.value = String(Math.round(game.volume * 100));
    mainMenu();
    draw();
    requestAnimationFrame(startLoop);
  }

  document.addEventListener("click", event => {
    if (event.target instanceof Element && event.target.closest("[data-action]")) handleAction(event);
  });
  document.addEventListener("keydown", handleKeyDown);
  document.addEventListener("keyup", handleKeyUp);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  canvas.addEventListener("pointerdown", handleCanvasPointerDown);
  canvas.addEventListener("pointermove", handleCanvasPointerMove);
  canvas.addEventListener("pointerup", () => { game.pointer = null; });
  canvas.addEventListener("pointercancel", () => { game.pointer = null; });
  ui.volume.addEventListener("input", event => {
    game.volume = Number(event.target.value) / 100;
  });

  setInitialMenu();
})();
