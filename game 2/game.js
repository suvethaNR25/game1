(function () {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  const ui = {
    overlay: document.getElementById("overlay"),
    eyebrow: document.getElementById("overlayEyebrow"),
    title: document.getElementById("overlayTitle"),
    text: document.getElementById("overlayText"),
    levels: document.getElementById("menuLevels"),
    primary: document.getElementById("primaryButton"),
    secondary: document.getElementById("secondaryButton"),
    level: document.getElementById("levelValue"),
    phase: document.getElementById("phaseValue"),
    score: document.getElementById("scoreValue"),
    timer: document.getElementById("timerValue"),
    detection: document.getElementById("detectionFill"),
    alignment: document.getElementById("alignmentValue"),
    objective: document.getElementById("objectiveValue"),
    pause: document.getElementById("pauseButton"),
    restart: document.getElementById("restartButton"),
    mute: document.getElementById("muteButton"),
    volume: document.getElementById("volumeSlider")
  };

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const circleHit = (a, b, padding = 0) => distance(a, b) < a.r + b.r + padding;
  const angleDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const randomBetween = (min, max) => min + Math.random() * (max - min);

  let phaseNumber = 1;
  let phaseData = null;
  let player = null;
  let selectedNode = 0;
  let state = "menu";
  let stateBeforePause = "playing";
  let elapsed = 0;
  let phaseTime = 0;
  let detection = 0;
  let score = 0;
  let currentScore = 0;
  let lastTimestamp = 0;
  let particles = [];
  let keys = {};
  let mouse = { x: 0, y: 0, down: false, draggingNode: -1 };
  let unlockedPhase = 1;
  let audioContext = null;
  let masterGain = null;
  let ambientNode = null;
  let muted = false;

  try {
    unlockedPhase = clamp(parseInt(localStorage.getItem("seaLaneUnlocked") || "1", 10), 1, 20);
  } catch (_) {
    unlockedPhase = 1;
  }

  function createPhase(number) {
    const level = Math.ceil(number / 4);
    const within = ((number - 1) % 4) + 1;
    const config = {
      number,
      level,
      within,
      title: "",
      objective: "",
      start: { x: 82, y: 270 },
      beacon: { x: 870, y: 270, r: 23 },
      nodes: [],
      shoals: [],
      dampeners: [],
      sentries: [],
      timer: 0,
      speed: 170,
      intro: false
    };

    const node = (x, y, target, phaseOffset = 0) => ({
      x, y, r: 20, target, angle: target + (phaseOffset || 0),
      current: target + (phaseOffset || 0), selected: false
    });

    const shoal = (x, y, axis, range, speed, r = 25) => ({
      x, y, baseX: x, baseY: y, axis, range, speed, r,
      phase: randomBetween(0, Math.PI * 2)
    });

    const dampener = (x, y, period, active, r = 58) => ({
      x, y, r, period, active, phase: randomBetween(0, period)
    });

    const sentry = (x, y, axis, range, speed, r = 22) => ({
      x, y, baseX: x, baseY: y, axis, range, speed, r,
      phase: randomBetween(0, Math.PI * 2)
    });

    if (level === 1) {
      if (within === 1) {
        config.title = "First Steps";
        config.objective = "Move to the beacon. Learn WASD / arrow controls.";
        config.intro = true;
      } else if (within === 2) {
        config.title = "Mallet-Pitch Control";
        config.objective = "Rotate the mirror with A/D, then reach the beacon.";
        config.nodes = [node(470, 270, 0, 1.15)];
      } else if (within === 3) {
        config.title = "Horizon Alignment";
        config.objective = "Align both mirrors to reveal the safe sea lane.";
        config.nodes = [node(390, 230, 0.15, 1.2), node(570, 310, 2.9, -1.1)];
        config.beacon.y = 270;
      } else {
        config.title = "Slow Shoal Crossing";
        config.objective = "Align the mirrors, then cross between the moving shoals.";
        config.nodes = [node(420, 240, 0.3, 1.1), node(585, 300, 2.8, -1.25)];
        config.shoals = [shoal(500, 180, "y", 70, 0.55), shoal(690, 390, "y", 70, 0.65)];
      }
    } else if (level === 2) {
      config.nodes = [node(400, 230, 0.2, 1.15), node(570, 310, 2.9, -1.05)];
      if (within === 1) {
        config.title = "Twin Shoals";
        config.objective = "Align the mirrors and weave through two moving shoals.";
        config.shoals = [shoal(460, 185, "y", 80, 0.8), shoal(670, 355, "y", 90, 0.95)];
      } else if (within === 2) {
        config.title = "Narrow Sea Lane";
        config.objective = "Use the narrow lane; shoals close around the route.";
        config.nodes = [node(380, 270, 0.1, 1.15), node(585, 270, 3.0, -1.1)];
        config.shoals = [shoal(475, 165, "y", 55, 1.15), shoal(645, 375, "y", 55, 1.25)];
      } else if (within === 3) {
        config.title = "Dynamic Alignment";
        config.objective = "Keep adjusting while the shoals move across the route.";
        config.nodes = [node(330, 220, 0.2, 1.1), node(510, 320, 2.85, -1.2), node(680, 220, 0.1, 1.3)];
        config.shoals = [shoal(430, 200, "x", 65, 1), shoal(620, 350, "x", 75, 1.1)];
      } else {
        config.title = "Timed Crossing";
        config.objective = "Align, then cross before the 28-second timer expires.";
        config.timer = 28;
        config.nodes = [node(380, 225, 0.15, 1.2), node(570, 320, 2.95, -1.15)];
        config.shoals = [shoal(470, 175, "y", 75, 1.35), shoal(670, 365, "y", 90, 1.45)];
      }
    } else if (level === 3) {
      config.nodes = [node(390, 235, 0.15, 1.15), node(575, 305, 2.9, -1.05)];
      if (within === 1) {
        config.title = "Stationary Dampeners";
        config.objective = "Avoid active dampener rings while aligning the sextant.";
        config.dampeners = [dampener(520, 270, 4.8, 2.1, 65)];
      } else if (within === 2) {
        config.title = "Off-Beat Rhythm";
        config.objective = "Learn the rhythm. Move only during quiet intervals.";
        config.dampeners = [dampener(470, 220, 5.2, 2.2, 62), dampener(650, 330, 5.2, 2.2, 62)];
        config.dampeners[1].phase = 2.6;
      } else if (within === 3) {
        config.title = "Switching Conditions";
        config.objective = "Cross while dampeners switch on and off.";
        config.dampeners = [dampener(430, 180, 4.4, 1.8, 55), dampener(590, 360, 4.4, 1.8, 55)];
        config.shoals = [shoal(720, 230, "y", 60, 1.05)];
      } else {
        config.title = "Timed Dampener Window";
        config.objective = "Align inside quiet windows and reach the beacon in 32 seconds.";
        config.timer = 32;
        config.nodes = [node(330, 220, 0.2, 1.1), node(520, 320, 2.9, -1.2), node(700, 220, 0.1, 1.35)];
        config.dampeners = [dampener(450, 270, 4.8, 2.0, 58), dampener(650, 270, 4.8, 2.0, 58)];
        config.dampeners[1].phase = 2.4;
      }
    } else if (level === 4) {
      config.nodes = [node(360, 225, 0.2, 1.1), node(535, 320, 2.9, -1.15), node(700, 225, 0.1, 1.25)];
      if (within === 1) {
        config.title = "Central Walkway";
        config.objective = "Avoid the sentry patrol on the central walkway.";
        config.sentries = [sentry(520, 270, "y", 155, 1.15, 24)];
      } else if (within === 2) {
        config.title = "Silent Approach";
        config.objective = "Read the patrol route and move through its quiet gap.";
        config.sentries = [sentry(465, 270, "y", 170, 1.35, 24), sentry(670, 270, "y", 150, 1.25, 24)];
      } else if (within === 3) {
        config.title = "Shoals and Sentries";
        config.objective = "Avoid both moving shoals and patrol detection.";
        config.sentries = [sentry(560, 270, "y", 145, 1.45, 24)];
        config.shoals = [shoal(380, 170, "y", 70, 1.15), shoal(720, 370, "y", 75, 1.25)];
      } else {
        config.title = "Dampener Patrol";
        config.objective = "Time quiet intervals while crossing the patrol zone.";
        config.timer = 35;
        config.sentries = [sentry(545, 270, "y", 150, 1.5, 24), sentry(735, 270, "y", 145, 1.35, 24)];
        config.dampeners = [dampener(460, 270, 5.0, 2.1, 60), dampener(650, 270, 5.0, 2.1, 60)];
        config.dampeners[1].phase = 2.5;
      }
    } else {
      config.nodes = [node(320, 220, 0.15, 1.1), node(480, 320, 2.9, -1.15), node(635, 220, 0.1, 1.2), node(760, 325, 3.1, -1.3)];
      if (within === 1) {
        config.title = "Four-Node Network";
        config.objective = "Align the four-node sextant network.";
        config.shoals = [shoal(520, 180, "y", 65, 1.1), shoal(690, 360, "y", 65, 1.15)];
      } else if (within === 2) {
        config.title = "Grand Current";
        config.objective = "Align all nodes while crossing moving shoals and dampeners.";
        config.dampeners = [dampener(455, 270, 4.7, 1.9, 58), dampener(675, 270, 4.7, 1.9, 58)];
        config.dampeners[1].phase = 2.35;
        config.shoals = [shoal(540, 175, "y", 62, 1.25), shoal(750, 365, "y", 70, 1.35)];
      } else if (within === 3) {
        config.title = "Coordinated Patrol";
        config.objective = "Navigate coordinated sentries and shifting shoals.";
        config.timer = 38;
        config.sentries = [sentry(420, 270, "y", 160, 1.55, 24), sentry(610, 270, "y", 160, 1.55, 24), sentry(785, 270, "y", 140, 1.45, 24)];
        config.sentries[1].phase = Math.PI;
        config.sentries[2].phase = Math.PI * 0.5;
        config.shoals = [shoal(525, 170, "y", 60, 1.35), shoal(700, 370, "y", 65, 1.45)];
      } else {
        config.title = "Master Amphitheater";
        config.objective = "Align every node. Master the currents, dampeners, and patrols.";
        config.timer = 42;
        config.dampeners = [dampener(405, 270, 4.5, 1.8, 57), dampener(570, 270, 4.5, 1.8, 57), dampener(735, 270, 4.5, 1.8, 57)];
        config.dampeners[1].phase = 1.5;
        config.dampeners[2].phase = 3;
        config.sentries = [sentry(490, 270, "y", 155, 1.7, 24), sentry(680, 270, "y", 150, 1.65, 24)];
        config.sentries[1].phase = Math.PI;
        config.shoals = [shoal(535, 175, "y", 58, 1.5), shoal(755, 365, "y", 64, 1.55)];
      }
    }

    config.nodes.forEach((n, i) => {
      n.target = normalizeAngle(n.target);
      n.angle = normalizeAngle(n.angle);
      n.current = n.angle;
      n.index = i;
    });
    return config;
  }

  function normalizeAngle(angle) {
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    return angle;
  }

  function loadPhase(number) {
    phaseNumber = number;
    phaseData = createPhase(number);
    player = { x: phaseData.start.x, y: phaseData.start.y, r: 13, vx: 0, vy: 0 };
    selectedNode = 0;
    elapsed = 0;
    phaseTime = 0;
    detection = 0;
    currentScore = 0;
    particles = [];
    state = "playing";
    ui.overlay.classList.add("hidden");
    updateHud();
    playTone(260, 0.12, "sine", 0.12);
  }

  function startLevel(level) {
    const first = (level - 1) * 4 + 1;
    loadPhase(first);
  }

  function aligned() {
    if (!phaseData.nodes.length) return true;
    return phaseData.nodes.every(n => angleDiff(n.angle, n.target) < 0.105);
  }

  function alignmentPercent() {
    if (!phaseData.nodes.length) return 100;
    const total = phaseData.nodes.reduce((sum, n) => sum + Math.max(0, 1 - angleDiff(n.angle, n.target) / 0.48), 0);
    return Math.round(total / phaseData.nodes.length * 100);
  }

  function updateHud() {
    if (!phaseData) return;
    ui.level.textContent = phaseData.level;
    ui.phase.textContent = `${phaseNumber}/20`;
    ui.score.textContent = score + currentScore;
    ui.timer.textContent = phaseData.timer ? Math.max(0, Math.ceil(phaseData.timer - phaseTime)) + "s" : "--";
    ui.detection.style.width = detection + "%";
    ui.alignment.textContent = phaseData.nodes.length ? alignmentPercent() + "%" : "Not required";
    ui.objective.textContent = phaseData.objective;
  }

  function showMenu() {
    state = "menu";
    ui.overlay.classList.remove("hidden");
    ui.eyebrow.textContent = "Percussion Amphitheater";
    ui.title.textContent = "Sea Lane Navigator";
    ui.text.textContent = "Select an unlocked level. Complete four phases to unlock the next.";
    ui.primary.textContent = "Enter Amphitheater";
    ui.primary.onclick = () => loadPhase(unlockedPhase);
    ui.secondary.hidden = true;
    buildLevelMenu();
  }

  function buildLevelMenu() {
    ui.levels.innerHTML = "";
    for (let level = 1; level <= 5; level++) {
      const unlocked = level === 1 || (level - 1) * 4 + 1 <= unlockedPhase;
      const button = document.createElement("button");
      button.type = "button";
      button.className = unlocked ? "" : "locked";
      button.innerHTML = `Level ${level}<small>${unlocked ? "4 phases" : "Locked"}</small>`;
      button.disabled = !unlocked;
      button.addEventListener("click", () => startLevel(level));
      ui.levels.appendChild(button);
    }
  }

  function showPause() {
    stateBeforePause = state === "playing" ? "playing" : state;
    state = "paused";
    ui.overlay.classList.remove("hidden");
    ui.eyebrow.textContent = "Amphitheater paused";
    ui.title.textContent = "Game Paused";
    ui.text.textContent = "Your route is held. Resume when ready.";
    ui.primary.textContent = "Resume";
    ui.primary.onclick = resume;
    ui.secondary.textContent = "Restart Phase";
    ui.secondary.hidden = false;
    ui.secondary.onclick = () => loadPhase(phaseNumber);
  }

  function resume() {
    state = "playing";
    ui.overlay.classList.add("hidden");
    lastTimestamp = performance.now();
  }

  function fail(reason) {
    if (state !== "playing") return;
    state = "failed";
    playTone(95, 0.45, "sawtooth", 0.18);
    ui.overlay.classList.remove("hidden");
    ui.eyebrow.textContent = "Phase failed";
    ui.title.textContent = "Route Lost";
    ui.text.textContent = reason;
    ui.primary.textContent = "Retry Phase";
    ui.primary.onclick = () => loadPhase(phaseNumber);
    ui.secondary.textContent = "Back to Menu";
    ui.secondary.hidden = false;
    ui.secondary.onclick = showMenu;
  }

  function completePhase() {
    if (state !== "playing") return;
    state = "complete";
    currentScore = Math.max(100, Math.round(900 + 200 * (phaseData.timer ? (phaseData.timer - phaseTime) / phaseData.timer : 1) - detection * 3));
    score += currentScore;
    const next = phaseNumber + 1;
    if (next > unlockedPhase && next <= 20) {
      unlockedPhase = next;
      try { localStorage.setItem("seaLaneUnlocked", String(unlockedPhase)); } catch (_) {}
    }
    playTone(520, 0.18, "sine", 0.13);
    setTimeout(() => playTone(720, 0.22, "sine", 0.12), 130);
    ui.overlay.classList.remove("hidden");
    ui.eyebrow.textContent = phaseNumber === 20 ? "Final victory" : "Phase complete";
    ui.title.textContent = phaseNumber === 20 ? "Master Navigator" : "Safe Lane Charted";
    ui.text.textContent = phaseNumber === 20
      ? "You have mastered every amphitheater current, dampener, and patrol."
      : phaseNumber % 4 === 0
        ? `Level ${phaseData.level} complete. Phase ${phaseNumber} complete. Score +${currentScore}.`
        : `Phase ${phaseNumber} complete. Score +${currentScore}.`;
    ui.primary.textContent = phaseNumber === 20 ? "Play Again" : "Continue";
    ui.primary.onclick = () => phaseNumber === 20 ? loadPhase(1) : loadPhase(phaseNumber + 1);
    ui.secondary.textContent = "Back to Menu";
    ui.secondary.hidden = false;
    ui.secondary.onclick = showMenu;
    updateHud();
  }

  function update(dt) {
    if (state !== "playing") return;
    elapsed += dt;
    phaseTime += dt;
    const speed = phaseData.speed;
    let dx = 0;
    let dy = 0;
    if (keys.ArrowLeft || keys.a) dx -= 1;
    if (keys.ArrowRight || keys.d) dx += 1;
    if (keys.ArrowUp || keys.w) dy -= 1;
    if (keys.ArrowDown || keys.s) dy += 1;
    if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }
    player.x = clamp(player.x + dx * speed * dt, 22, W - 22);
    player.y = clamp(player.y + dy * speed * dt, 22, H - 22);
    player.vx = dx * speed;
    player.vy = dy * speed;

    phaseData.shoals.forEach(s => {
      const offset = Math.sin(elapsed * s.speed + s.phase) * s.range;
      if (s.axis === "x") s.x = s.baseX + offset;
      else s.y = s.baseY + offset;
      if (circleHit(player, s, 2)) fail("A moving shoal struck your vessel.");
    });

    phaseData.dampeners.forEach(d => {
      const cycle = (elapsed + d.phase) % d.period;
      d.active = cycle < d.active;
      if (d.active && distance(player, d) < d.r + player.r) {
        detection = clamp(detection + dt * 14, 0, 100);
        spawnParticle(player.x, player.y, "#61d5e9", 1);
      }
    });

    phaseData.sentries.forEach(s => {
      const offset = Math.sin(elapsed * s.speed + s.phase) * s.range;
      if (s.axis === "x") s.x = s.baseX + offset;
      else s.y = s.baseY + offset;
      if (distance(player, s) < s.r + 55) {
        detection = clamp(detection + dt * 27, 0, 100);
      }
    });

    if (detection >= 100) fail("The sentries detected your route.");
    if (phaseData.timer && phaseTime >= phaseData.timer) fail("The navigation timer expired.");

    if (aligned() && distance(player, phaseData.beacon) < phaseData.beacon.r + player.r + 8) {
      completePhase();
    }

    particles.forEach(p => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    });
    particles = particles.filter(p => p.life > 0);
    updateHud();
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    drawOcean();
    if (!phaseData || !player) return;
    drawSafeLane();
    drawBeacon();
    drawDampeners();
    drawShoals();
    drawSentries();
    drawNodes();
    drawPlayer();
    drawParticles();
    if (state === "playing" && phaseData.nodes.length) drawAlignmentHint();
  }

  function drawOcean() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, "#07182c");
    gradient.addColorStop(1, "#020915");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(75,164,191,.09)";
    ctx.lineWidth = 1;
    for (let y = 35; y < H; y += 36) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 12) {
        const wave = Math.sin(x * 0.025 + elapsed * 0.7 + y) * 4;
        if (x === 0) ctx.moveTo(x, y + wave);
        else ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(224,173,80,.14)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 210, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 285, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawSafeLane() {
    if (!phaseData || !aligned()) return;
    ctx.save();
    ctx.setLineDash([13, 10]);
    ctx.lineDashOffset = -elapsed * 35;
    ctx.strokeStyle = "rgba(97,213,233,.72)";
    ctx.lineWidth = 3;
    ctx.shadowBlur = 16;
    ctx.shadowColor = "#61d5e9";
    ctx.beginPath();
    ctx.moveTo(phaseData.start.x, phaseData.start.y);
    ctx.bezierCurveTo(300, phaseData.start.y, 650, phaseData.beacon.y, phaseData.beacon.x, phaseData.beacon.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawBeacon() {
    const b = phaseData.beacon;
    const ready = aligned();
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.shadowBlur = ready ? 28 : 8;
    ctx.shadowColor = ready ? "#ffd979" : "#607b8c";
    ctx.fillStyle = ready ? "#ffd979" : "#526778";
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#173451";
    ctx.beginPath();
    ctx.arc(0, 0, b.r * .45, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ready ? "#fff5ba" : "#7f95a5";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, b.r + 8 + Math.sin(elapsed * 4) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawNodes() {
    phaseData.nodes.forEach((n, i) => {
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.fillStyle = i === selectedNode ? "#ffd979" : "#bf7f29";
      ctx.shadowBlur = i === selectedNode ? 18 : 8;
      ctx.shadowColor = "#e0ad50";
      ctx.beginPath();
      ctx.arc(0, 0, n.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(n.angle);
      ctx.fillStyle = "#fff1b0";
      ctx.fillRect(-4, -28, 8, 56);
      ctx.fillStyle = "#2c6f83";
      ctx.fillRect(-12, -5, 24, 10);
      ctx.restore();

      ctx.fillStyle = i === selectedNode ? "#fff" : "#95aec2";
      ctx.font = "12px Segui UI";
      ctx.textAlign = "center";
      ctx.fillText(`N${i + 1}`, n.x, n.y + 37);
    });
  }

  function drawShoals() {
    phaseData.shoals.forEach(s => {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.fillStyle = "#173c50";
      ctx.strokeStyle = "#70a9b5";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-s.r, 0);
      ctx.quadraticCurveTo(-4, -s.r * .8, s.r, 0);
      ctx.quadraticCurveTo(-4, s.r * .75, -s.r, 0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawDampeners() {
    phaseData.dampeners.forEach(d => {
      const active = d.active;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.strokeStyle = active ? "rgba(97,213,233,.9)" : "rgba(97,213,233,.18)";
      ctx.lineWidth = active ? 3 : 1;
      ctx.shadowBlur = active ? 22 : 0;
      ctx.shadowColor = "#61d5e9";
      ctx.beginPath();
      ctx.arc(0, 0, d.r + (active ? Math.sin(elapsed * 6) * 4 : 0), 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawSentries() {
    phaseData.sentries.forEach(s => {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.fillStyle = "#ff6b6b";
      ctx.shadowBlur = 12;
      ctx.shadowColor = "#ff6b6b";
      ctx.beginPath();
      ctx.arc(0, 0, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,107,107,.22)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawPlayer() {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.shadowBlur = 18;
    ctx.shadowColor = "#ffd979";
    ctx.fillStyle = "#ffd979";
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-11, -10);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-11, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawAlignmentHint() {
    const n = phaseData.nodes[selectedNode];
    if (!n) return;
    ctx.save();
    ctx.strokeStyle = "rgba(255,217,121,.5)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(n.x, n.y, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawParticles() {
    particles.forEach(p => {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function spawnParticle(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const life = randomBetween(.25, .65);
      particles.push({
        x, y, color, life, maxLife: life,
        vx: randomBetween(-25, 25), vy: randomBetween(-25, 25),
        size: randomBetween(1.5, 3.5)
      });
    }
  }

  function rotateSelected(amount) {
    if (!phaseData || !phaseData.nodes.length || state !== "playing") return;
    const n = phaseData.nodes[selectedNode];
    n.angle = normalizeAngle(n.angle + amount);
    n.current = n.angle;
    playTone(300 + selectedNode * 50, 0.04, "sine", 0.035);
    if (angleDiff(n.angle, n.target) < 0.105) {
      spawnParticle(n.x, n.y, "#ffd979", 7);
      playTone(620, 0.08, "sine", 0.07);
    }
  }

  function interact() {
    if (state !== "playing" || !phaseData.nodes.length) return;
    selectedNode = (selectedNode + 1) % phaseData.nodes.length;
    playTone(230 + selectedNode * 70, 0.06, "triangle", 0.06);
  }

  function gameLoop(timestamp) {
    const dt = Math.min((timestamp - lastTimestamp) / 1000 || 0, 0.033);
    lastTimestamp = timestamp;
    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  function keyDown(event) {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " ", "a", "d", "w", "s"].includes(key)) event.preventDefault();
    keys[key] = true;
    if (event.repeat) return;
    if (key === "Escape") {
      if (state === "playing") showPause();
      else if (state === "paused") resume();
    } else if (key === "r") {
      if (phaseData) loadPhase(phaseNumber);
    } else if (key === " ") {
      interact();
    } else if (key === "Enter") {
      if (state === "menu") loadPhase(unlockedPhase);
      else if (state === "paused") resume();
      else if (state === "complete" || state === "failed") ui.primary.click();
    } else if (key === "a") {
      rotateSelected(-0.12);
    } else if (key === "d") {
      rotateSelected(0.12);
    }
  }

  function keyUp(event) {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    keys[key] = false;
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (W / rect.width),
      y: (event.clientY - rect.top) * (H / rect.height)
    };
  }

  function pointerDown(event) {
    if (state !== "playing") return;
    const point = canvasPoint(event);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.down = true;
    for (let i = phaseData.nodes.length - 1; i >= 0; i--) {
      const n = phaseData.nodes[i];
      if (distance(point, n) < n.r + 14) {
        selectedNode = i;
        mouse.draggingNode = i;
        n.angle = normalizeAngle(Math.atan2(point.y - n.y, point.x - n.x));
        n.current = n.angle;
        return;
      }
    }
    if (distance(point, phaseData.beacon) < phaseData.beacon.r + 15 && aligned()) {
      completePhase();
    }
  }

  function pointerMove(event) {
    const point = canvasPoint(event);
    mouse.x = point.x;
    mouse.y = point.y;
    if (mouse.down && mouse.draggingNode >= 0 && state === "playing") {
      const n = phaseData.nodes[mouse.draggingNode];
      const angle = Math.atan2(point.y - n.y, point.x - n.x);
      n.angle = normalizeAngle(angle);
      n.current = n.angle;
      if (angleDiff(n.angle, n.target) < 0.105) {
        spawnParticle(n.x, n.y, "#ffd979", 2);
      }
    }
  }

  function pointerUp() {
    mouse.down = false;
    mouse.draggingNode = -1;
  }

  function initAudio() {
    if (audioContext) return;
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioContext.createGain();
    masterGain.gain.value = muted ? 0 : Number(ui.volume.value) / 100 * 0.28;
    masterGain.connect(audioContext.destination);
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 48;
    gain.gain.value = 0.025;
    oscillator.connect(gain);
    gain.connect(masterGain);
    oscillator.start();
    ambientNode = oscillator;
  }

  function playTone(frequency, duration, type, volume) {
    if (muted) return;
    initAudio();
    if (audioContext.state === "suspended") audioContext.resume();
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, audioContext.currentTime);
    gain.gain.setValueAtTime(volume, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    osc.stop(audioContext.currentTime + duration);
  }

  function toggleMute() {
    muted = !muted;
    ui.mute.textContent = muted ? "🔇" : "🔊";
    ui.mute.setAttribute("aria-label", muted ? "Unmute audio" : "Mute audio");
    if (masterGain) masterGain.gain.value = muted ? 0 : Number(ui.volume.value) / 100 * 0.28;
  }

  function bindEvents() {
    window.addEventListener("keydown", keyDown, { passive: false });
    window.addEventListener("keyup", keyUp);
    canvas.addEventListener("pointerdown", pointerDown);
    canvas.addEventListener("pointermove", pointerMove);
    canvas.addEventListener("pointerup", pointerUp);
    canvas.addEventListener("pointerleave", pointerUp);
    ui.pause.addEventListener("click", () => state === "playing" ? showPause() : state === "paused" ? resume() : null);
    ui.restart.addEventListener("click", () => phaseData && loadPhase(phaseNumber));
    ui.mute.addEventListener("click", toggleMute);
    ui.volume.addEventListener("input", () => {
      if (masterGain) masterGain.gain.value = muted ? 0 : Number(ui.volume.value) / 100 * 0.28;
    });
  }

  bindEvents();
  showMenu();
  lastTimestamp = performance.now();
  requestAnimationFrame(gameLoop);
})();
