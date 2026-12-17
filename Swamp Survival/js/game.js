const canvas = document.getElementById("game-canvas");
const context = canvas.getContext("2d");
const staminaBar = document.getElementById("stamina-bar");
const staminaFill = document.getElementById("stamina-fill");
const staminaValue = document.getElementById("stamina-value");
const currentLevelValue = document.getElementById("current-level");
const scoreValue = document.getElementById("score-value");
const survivalTimer = document.getElementById("survival-timer");
const resourceValue = document.getElementById("resource-value");
const hazardWarning = document.getElementById("hazard-warning");
const levelOverlay = document.getElementById("level-overlay");
const levelTitle = document.getElementById("level-title");
const levelInstructions = document.getElementById("level-instructions");
const levelStartButton = document.getElementById("level-start");

const world = {
  width: 0,
  height: 0,
  scale: 1
};

const level = {
  number: 1,
  title: "Swamp Beginning",
  start: [0.08, 0.9],
  exit: [0.93, 0.15]
};

let gameState = "intro";
let streamSegments = [];
let score = 0;
let survivalTime = 0;
let collectedResources = 0;
let displayedTime = "";
let collectionEffects = [];
let displayedHazardWarning = "";

const player = {
  x: 0,
  y: 0,
  radius: 20,
  speed: 220,
  stamina: 100,
  maxStamina: 100
};

const waterPlants = [
  [0.08, 0.37, 0.8], [0.19, 0.54, 0.65], [0.34, 0.28, 0.72],
  [0.74, 0.32, 0.8], [0.88, 0.58, 0.7], [0.91, 0.23, 0.75],
  [0.13, 0.88, 0.6], [0.8, 0.82, 0.85], [0.68, 0.16, 0.6]
];

const trees = [
  [0.08, 0.2, 0.75], [0.28, 0.57, 0.65],
  [0.72, 0.8, 0.68], [0.96, 0.4, 0.72]
];

const grassPatches = [
  [0.12, 0.3], [0.25, 0.42], [0.36, 0.61], [0.18, 0.67],
  [0.36, 0.88], [0.67, 0.76], [0.79, 0.64], [0.9, 0.46],
  [0.64, 0.28], [0.43, 0.28], [0.91, 0.91], [0.05, 0.54]
];

const stones = [
  [0.23, 0.67, 0.8], [0.36, 0.36, 0.8], [0.76, 0.57, 0.8]
];

const banks = [
  [0.12, 0.4, 0.07, 0.07], [0.85, 0.85, 0.07, 0.07]
];

const bridges = [
  [0.52, 0.52, 1]
];

const resources = [
  { type: "food", label: "Food", x: 0.22, y: 0.82, points: 100, collected: false },
  { type: "water", label: "Water", x: 0.4, y: 0.68, points: 100, collected: false },
  { type: "energy", label: "Energy", x: 0.73, y: 0.2, points: 150, collected: false },
  { type: "food", label: "Food", x: 0.58, y: 0.78, points: 100, collected: false },
  { type: "water", label: "Water", x: 0.88, y: 0.7, points: 100, collected: false },
  { type: "energy", label: "Energy", x: 0.55, y: 0.34, points: 150, collected: false }
];

const resourceColors = {
  food: "#f18e61",
  water: "#63d7e8",
  energy: "#f4d45d"
};

const hazards = [
  { type: "deep-water", label: "DEEP WATER", warning: "Deep water drains stamina and slows you", x: 0.14, y: 0.65, radiusX: 34, radiusY: 23, staminaDrain: 22, speedMultiplier: 0.72 },
  { type: "deep-water", label: "DEEP WATER", warning: "Deep water drains stamina and slows you", x: 0.62, y: 0.9, radiusX: 32, radiusY: 22, staminaDrain: 22, speedMultiplier: 0.72 },
  { type: "mud", label: "SLIPPERY MUD", warning: "Slippery mud drains stamina and slows you", x: 0.36, y: 0.76, radiusX: 38, radiusY: 25, staminaDrain: 14, speedMultiplier: 0.55 },
  { type: "mud", label: "SLIPPERY MUD", warning: "Slippery mud drains stamina and slows you", x: 0.65, y: 0.34, radiusX: 34, radiusY: 22, staminaDrain: 14, speedMultiplier: 0.55 },
  { type: "poison", label: "POISON PLANTS", warning: "Poison plants drain stamina", x: 0.83, y: 0.29, radiusX: 31, radiusY: 27, staminaDrain: 24, speedMultiplier: 1 }
];

function rebuildStreamSegments() {
  const curves = [[[-0.08, 0.52], [0.25, 0.48], [0.75, 0.56], [1.08, 0.52]]];
  streamSegments = [];

  for (const curve of curves) {
    let previous = point(curve[0][0], curve[0][1]);
    for (let step = 1; step <= 24; step += 1) {
      const t = step / 24;
      const inverse = 1 - t;
      const x = inverse ** 3 * curve[0][0]
        + 3 * inverse ** 2 * t * curve[1][0]
        + 3 * inverse * t ** 2 * curve[2][0]
        + t ** 3 * curve[3][0];
      const y = inverse ** 3 * curve[0][1]
        + 3 * inverse ** 2 * t * curve[1][1]
        + 3 * inverse * t ** 2 * curve[2][1]
        + t ** 3 * curve[3][1];
      const next = point(x, y);
      streamSegments.push([previous[0], previous[1], next[0], next[1]]);
      previous = next;
    }
  }
}

function resizeCanvas() {
  const previousWidth = world.width;
  const previousHeight = world.height;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  if (!width || !height) return;

  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  world.width = width;
  world.height = height;
  world.scale = Math.min(width, height) / 540;

  if (previousWidth && previousHeight) {
    player.x *= width / previousWidth;
    player.y *= height / previousHeight;
  } else {
    player.x = width * 0.3;
    player.y = height * 0.76;
  }

  player.radius = 20 * world.scale;
  player.speed = 220 * world.scale;
  rebuildStreamSegments();
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

const pressedKeys = new Set();
const movementKeys = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "w",
  "a",
  "s",
  "d"
]);

window.addEventListener("keydown", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (movementKeys.has(key)) {
    if (gameState !== "playing") return;
    event.preventDefault();
    pressedKeys.add(key);
  }
});

window.addEventListener("keyup", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  pressedKeys.delete(key);
});

window.addEventListener("blur", () => pressedKeys.clear());

function startLevel() {
  player.x = level.start[0] * world.width;
  player.y = level.start[1] * world.height;
  player.stamina = player.maxStamina;
  score = 0;
  survivalTime = 0;
  collectedResources = 0;
  displayedTime = "";
  collectionEffects = [];
  for (const resource of resources) resource.collected = false;
  displayedHazardWarning = "";
  hazardWarning.hidden = true;
  pressedKeys.clear();
  levelTitle.textContent = level.title;
  levelInstructions.textContent = "Move with WASD or arrows. Follow the trail over the bridge to EXIT and collect supplies. Blue water, amber mud, and purple poison drain stamina. Water and mud slow you; rest to recover.";
  levelStartButton.textContent = "Start level";
  gameState = "playing";
  levelOverlay.hidden = true;
  updateStaminaDisplay();
  updateHUD();
  canvas.focus();
}

function completeLevel() {
  if (gameState !== "playing") return;

  gameState = "complete";
  score += 250;
  pressedKeys.clear();
  hazardWarning.hidden = true;
  levelTitle.textContent = "Level complete!";
  levelInstructions.textContent = "You found the exit. Great work following the trail and saving your stamina.";
  levelStartButton.textContent = "Play again";
  levelOverlay.hidden = false;
  updateHUD();
  levelStartButton.focus();
}

levelStartButton.addEventListener("click", startLevel);

function update(deltaTime) {
  if (gameState !== "playing") return;

  survivalTime += deltaTime;
  updateCollectionEffects(deltaTime);
  collectResources();
  const activeHazards = getActiveHazards(player.x, player.y);
  updateHazardWarning(activeHazards);
  const hazardDrain = activeHazards.reduce((total, hazard) => total + hazard.staminaDrain, 0);

  let horizontal = 0;
  let vertical = 0;

  if (pressedKeys.has("ArrowLeft") || pressedKeys.has("a")) horizontal -= 1;
  if (pressedKeys.has("ArrowRight") || pressedKeys.has("d")) horizontal += 1;
  if (pressedKeys.has("ArrowUp") || pressedKeys.has("w")) vertical -= 1;
  if (pressedKeys.has("ArrowDown") || pressedKeys.has("s")) vertical += 1;

  if (!horizontal && !vertical) {
    player.stamina = Math.max(0, Math.min(
      player.maxStamina,
      player.stamina + (12 - hazardDrain) * deltaTime
    ));
    updateStaminaDisplay();
    updateHUD();
    return;
  }

  const length = Math.hypot(horizontal, vertical) || 1;
  const startX = player.x;
  const startY = player.y;
  const exhaustedSpeed = player.stamina === 0 ? 0.35 : 1;
  const hazardSpeed = activeHazards.reduce(
    (multiplier, hazard) => Math.min(multiplier, hazard.speedMultiplier),
    1
  );
  const movement = player.speed * exhaustedSpeed * hazardSpeed * deltaTime;
  moveAxis((horizontal / length) * movement, "x");
  moveAxis((vertical / length) * movement, "y");

  const movementDrain = player.x !== startX || player.y !== startY ? 20 : 0;
  player.stamina = Math.max(0, player.stamina - (movementDrain + hazardDrain) * deltaTime);
  collectResources();
  updateStaminaDisplay();
  updateHUD();

  const [exitX, exitY] = point(level.exit[0], level.exit[1]);
  if (Math.hypot(player.x - exitX, player.y - exitY) <= player.radius + 22 * world.scale) {
    completeLevel();
  }
}

function updateStaminaDisplay() {
  const percentage = (player.stamina / player.maxStamina) * 100;
  staminaFill.style.width = `${percentage}%`;
  staminaBar.setAttribute("aria-valuenow", String(Math.round(player.stamina)));
  staminaBar.classList.toggle("game__stamina-bar--low", percentage <= 25);
  staminaValue.textContent = `${Math.ceil(player.stamina)}%`;
}

function updateHUD() {
  const levelLabel = `${level.number} · ${level.title}`;
  const scoreLabel = String(score);
  const resourceLabel = `${collectedResources} / ${resources.length}`;
  if (currentLevelValue.textContent !== levelLabel) currentLevelValue.textContent = levelLabel;
  if (scoreValue.textContent !== scoreLabel) scoreValue.textContent = scoreLabel;
  if (resourceValue.textContent !== resourceLabel) resourceValue.textContent = resourceLabel;

  const totalSeconds = Math.floor(survivalTime);
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  const formattedTime = `${minutes}:${seconds}`;
  if (displayedTime !== formattedTime) {
    survivalTimer.textContent = formattedTime;
    displayedTime = formattedTime;
  }
}

function collectResources() {
  for (const resource of resources) {
    if (resource.collected) continue;

    const [resourceX, resourceY] = point(resource.x, resource.y);
    if (Math.hypot(player.x - resourceX, player.y - resourceY) > player.radius + 14 * world.scale) {
      continue;
    }

    resource.collected = true;
    collectedResources += 1;
    score += resource.points;
    collectionEffects.push({
      type: resource.type,
      label: resource.label,
      points: resource.points,
      x: player.x,
      y: player.y,
      age: 0
    });
  }
}

function getActiveHazards(x, y) {
  return hazards.filter((hazard) => {
    const [hazardX, hazardY] = point(hazard.x, hazard.y);
    const radiusX = hazard.radiusX * world.scale + player.radius;
    const radiusY = hazard.radiusY * world.scale + player.radius;
    return ((x - hazardX) / radiusX) ** 2 + ((y - hazardY) / radiusY) ** 2 <= 1;
  });
}

function updateHazardWarning(activeHazards) {
  const warning = activeHazards.length
    ? `UNSAFE — ${[...new Set(activeHazards.map((hazard) => hazard.warning))].join(" · ")}`
    : "";
  if (warning === displayedHazardWarning) return;

  displayedHazardWarning = warning;
  hazardWarning.textContent = warning;
  hazardWarning.hidden = !warning;
}

function updateCollectionEffects(deltaTime) {
  for (const effect of collectionEffects) effect.age += deltaTime;
  collectionEffects = collectionEffects.filter((effect) => effect.age < 0.8);
}

function isInsideBridge(x, y) {
  return bridges.some(([xRatio, yRatio, size]) => (
    Math.abs(x - xRatio * world.width) <= 25 * world.scale * size
    && Math.abs(y - yRatio * world.height) <= 78 * world.scale * size
  ));
}

function distanceToSegmentSquared(x, y, segment) {
  const [startX, startY, endX, endY] = segment;
  const deltaX = endX - startX;
  const deltaY = endY - startY;
  const lengthSquared = deltaX * deltaX + deltaY * deltaY;
  const projection = lengthSquared
    ? Math.max(0, Math.min(1, ((x - startX) * deltaX + (y - startY) * deltaY) / lengthSquared))
    : 0;
  const offsetX = x - (startX + projection * deltaX);
  const offsetY = y - (startY + projection * deltaY);
  return offsetX * offsetX + offsetY * offsetY;
}

function isBlocked(x, y) {
  if (
    x < player.radius
    || x > world.width - player.radius
    || y < player.radius
    || y > world.height - player.radius
  ) {
    return true;
  }

  for (const [xRatio, yRatio, size] of trees) {
    const [treeX, treeY] = point(xRatio, yRatio);
    const collisionRadius = player.radius + 35 * world.scale * size;
    if ((x - treeX) ** 2 + (y - treeY) ** 2 < collisionRadius ** 2) return true;
  }

  for (const [xRatio, yRatio, size] of stones) {
    const [stoneX, stoneY] = point(xRatio, yRatio);
    const collisionRadius = player.radius + 11 * world.scale * size;
    if ((x - stoneX) ** 2 + (y - stoneY) ** 2 < collisionRadius ** 2) return true;
  }

  for (const [xRatio, yRatio, widthRatio, heightRatio] of banks) {
    const bankX = xRatio * world.width;
    const bankY = yRatio * world.height;
    const radiusX = widthRatio * world.width + player.radius;
    const radiusY = heightRatio * world.height + player.radius;
    if (((x - bankX) / radiusX) ** 2 + ((y - bankY) / radiusY) ** 2 < 1) return true;
  }

  if (!isInsideBridge(x, y)) {
    const streamRadius = 44 * world.scale + player.radius;
    const streamRadiusSquared = streamRadius * streamRadius;
    for (const segment of streamSegments) {
      if (distanceToSegmentSquared(x, y, segment) < streamRadiusSquared) return true;
    }
  }

  return false;
}

function moveAxis(distance, axis) {
  if (!distance) return;

  const start = player[axis];
  const target = start + distance;
  const candidateX = axis === "x" ? target : player.x;
  const candidateY = axis === "y" ? target : player.y;

  if (!isBlocked(candidateX, candidateY)) {
    player[axis] = target;
    return;
  }

  let allowed = 0;
  let blocked = 1;
  for (let iteration = 0; iteration < 8; iteration += 1) {
    const fraction = (allowed + blocked) / 2;
    const candidate = start + distance * fraction;
    const testX = axis === "x" ? candidate : player.x;
    const testY = axis === "y" ? candidate : player.y;
    if (isBlocked(testX, testY)) {
      blocked = fraction;
    } else {
      allowed = fraction;
    }
  }
  player[axis] = start + distance * allowed;
}

function point(x, y) {
  return [x * world.width, y * world.height];
}

function drawWater(time) {
  const gradient = context.createLinearGradient(0, 0, world.width, world.height);
  gradient.addColorStop(0, "#36776a");
  gradient.addColorStop(0.48, "#28675e");
  gradient.addColorStop(1, "#194b4a");
  context.fillStyle = gradient;
  context.fillRect(0, 0, world.width, world.height);

  context.lineWidth = 1.5 * world.scale;
  for (let i = 0; i < 22; i += 1) {
    const x = ((i * 137 + 40) % 1000) / 1000 * world.width;
    const y = ((i * 83 + 25) % 1000) / 1000 * world.height;
    const drift = Math.sin(time / 1600 + i) * 4 * world.scale;
    context.strokeStyle = i % 2 ? "rgb(149 195 139 / 18%)" : "rgb(11 57 53 / 20%)";
    context.beginPath();
    context.ellipse(x + drift, y, (8 + (i % 4) * 3) * world.scale, 2 * world.scale, -0.12, 0, Math.PI * 2);
    context.stroke();
  }

  for (const [xRatio, yRatio, size] of waterPlants) {
    const [x, y] = point(xRatio, yRatio);
    const radius = 13 * world.scale * size;
    context.fillStyle = "#78a95e";
    context.beginPath();
    context.ellipse(x, y, radius, radius * 0.42, -0.25, 0.25, Math.PI * 1.85);
    context.lineTo(x, y);
    context.fill();
    context.strokeStyle = "#c5d985";
    context.lineWidth = 1.2 * world.scale;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + radius * 0.78, y - radius * 0.2);
    context.stroke();
  }
}

function drawBanks() {
  for (const [xRatio, yRatio, widthRatio, heightRatio] of banks) {
    const [x, y] = point(xRatio, yRatio);
    context.fillStyle = "#405c3e";
    context.beginPath();
    context.ellipse(x, y, world.width * widthRatio, world.height * heightRatio, 0.1, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#607448";
    context.beginPath();
    context.ellipse(x, y - 2 * world.scale, world.width * widthRatio * 0.9, world.height * heightRatio * 0.72, 0.1, 0, Math.PI * 2);
    context.fill();
  }
}

function traceTrail() {
  context.beginPath();
  context.moveTo(-0.04 * world.width, 1.02 * world.height);
  context.bezierCurveTo(0.23 * world.width, 0.8 * world.height, 0.39 * world.width, 0.73 * world.height, 0.52 * world.width, 0.67 * world.height);
  context.bezierCurveTo(0.52 * world.width, 0.57 * world.height, 0.52 * world.width, 0.47 * world.height, 0.52 * world.width, 0.37 * world.height);
  context.bezierCurveTo(0.68 * world.width, 0.27 * world.height, 0.84 * world.width, 0.17 * world.height, 1.02 * world.width, 0.08 * world.height);
}

function drawMuddyPath() {
  context.save();
  context.lineCap = "round";
  context.lineJoin = "round";
  context.lineWidth = 164 * world.scale;
  context.strokeStyle = "#594532";
  traceTrail();
  context.stroke();

  context.lineWidth = 146 * world.scale;
  context.strokeStyle = "#967047";
  traceTrail();
  context.stroke();

  context.lineWidth = 3 * world.scale;
  context.strokeStyle = "rgb(207 168 106 / 42%)";
  traceTrail();
  context.stroke();
  context.restore();

}

function traceStream() {
  context.beginPath();
  context.moveTo(-0.08 * world.width, 0.52 * world.height);
  context.bezierCurveTo(0.25 * world.width, 0.48 * world.height, 0.75 * world.width, 0.56 * world.height, 1.08 * world.width, 0.52 * world.height);
}

function drawStream() {
  context.save();
  context.lineCap = "round";
  context.lineJoin = "round";
  context.lineWidth = 102 * world.scale;
  context.strokeStyle = "#42543b";
  traceStream();
  context.stroke();

  const streamGradient = context.createLinearGradient(0, 0.4 * world.height, 0, 0.64 * world.height);
  streamGradient.addColorStop(0, "#538c73");
  streamGradient.addColorStop(0.5, "#4e9a80");
  streamGradient.addColorStop(1, "#347966");
  context.lineWidth = 88 * world.scale;
  context.strokeStyle = streamGradient;
  traceStream();
  context.stroke();

  context.lineWidth = 2 * world.scale;
  context.strokeStyle = "rgb(183 214 151 / 38%)";
  traceStream();
  context.stroke();
  context.restore();
}

function drawStone(xRatio, yRatio, size) {
  const [x, y] = point(xRatio, yRatio);
  const radius = size * world.scale;
  context.fillStyle = "rgb(31 47 38 / 35%)";
  context.beginPath();
  context.ellipse(x + 2 * world.scale, y + 5 * world.scale, radius * 1.1, radius * 0.57, -0.18, 0, Math.PI * 2);
  context.fill();

  const stoneGradient = context.createLinearGradient(x, y - radius, x, y + radius);
  stoneGradient.addColorStop(0, "#b2aa87");
  stoneGradient.addColorStop(1, "#706f5a");
  context.fillStyle = stoneGradient;
  context.beginPath();
  context.ellipse(x, y, radius, radius * 0.58, -0.18, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "rgb(239 226 185 / 50%)";
  context.beginPath();
  context.ellipse(x - radius * 0.25, y - radius * 0.16, radius * 0.35, radius * 0.12, -0.2, 0, Math.PI * 2);
  context.fill();
}

function drawBridge(xRatio, yRatio, size = 1) {
  const x = world.width * xRatio;
  const y = world.height * yRatio;
  const scale = world.scale * size;
  context.save();
  context.translate(x, y);

  context.fillStyle = "rgb(25 35 27 / 38%)";
  context.fillRect(-34 * scale, -78 * scale + 6 * scale, 68 * scale, 156 * scale);

  context.fillStyle = "#573e2a";
  context.fillRect(-31 * scale, -79 * scale, 62 * scale, 158 * scale);
  for (let plank = 0; plank < 12; plank += 1) {
    const plankY = -74 * scale + plank * 12.5 * scale;
    context.fillStyle = plank % 2 ? "#bd8950" : "#d09b5c";
    context.fillRect(-25 * scale, plankY, 50 * scale, 10.5 * scale);
    context.fillStyle = "rgb(94 59 34 / 52%)";
    context.fillRect(-25 * scale, plankY + 9 * scale, 50 * scale, 1.5 * scale);
  }

  context.strokeStyle = "#704b30";
  context.lineWidth = 5 * scale;
  context.lineCap = "round";
  for (const side of [-1, 1]) {
    const railX = side * 29 * scale;
    context.beginPath();
    context.moveTo(railX, -78 * scale);
    context.lineTo(railX, 78 * scale);
    context.stroke();
    for (let post = -2; post <= 2; post += 1) {
      context.fillStyle = "#e0b574";
      context.fillRect(railX - 3 * scale, post * 30 * scale - 3 * scale, 6 * scale, 7 * scale);
    }
  }

  context.restore();
}

function drawTree(xRatio, yRatio, size) {
  const [x, y] = point(xRatio, yRatio);
  const radius = 48 * world.scale * size;
  context.fillStyle = "rgb(29 44 31 / 30%)";
  context.beginPath();
  context.ellipse(x, y + radius * 0.57, radius * 1.06, radius * 0.48, 0, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#765238";
  context.beginPath();
  context.moveTo(x - radius * 0.27, y + radius * 0.26);
  context.lineTo(x - radius * 0.17, y + radius * 0.82);
  context.lineTo(x + radius * 0.2, y + radius * 0.82);
  context.lineTo(x + radius * 0.25, y + radius * 0.22);
  context.closePath();
  context.fill();

  const leaves = [
    [-0.38, 0.03, 0.68, "#376b43"],
    [0.22, -0.08, 0.72, "#4b814a"],
    [-0.04, -0.38, 0.66, "#5d9450"],
    [0.43, 0.24, 0.52, "#407443"],
    [-0.49, 0.28, 0.48, "#54864a"]
  ];

  for (const [offsetX, offsetY, leafSize, color] of leaves) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x + radius * offsetX, y + radius * offsetY, radius * leafSize, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = "rgb(183 207 111 / 58%)";
  context.beginPath();
  context.arc(x + radius * 0.12, y - radius * 0.43, radius * 0.18, 0, Math.PI * 2);
  context.fill();
}

function drawGrass(xRatio, yRatio, index) {
  const [x, y] = point(xRatio, yRatio);
  const size = world.scale * (17 + (index % 3) * 3);
  const colors = ["#9ab65d", "#769d51", "#c0c76a"];

  for (let blade = 0; blade < 5; blade += 1) {
    const spread = (blade - 2) * size * 0.23;
    context.strokeStyle = colors[(blade + index) % colors.length];
    context.lineWidth = 2 * world.scale;
    context.beginPath();
    context.moveTo(x + spread * 0.35, y);
    context.quadraticCurveTo(x + spread, y - size * 0.55, x + spread * 1.4, y - size * (0.8 + (blade % 2) * 0.18));
    context.stroke();
  }
}

function drawPlayer() {
  const x = player.x;
  const y = player.y;
  const radius = player.radius;
  context.beginPath();
  context.arc(x, y, radius * 1.32, 0, Math.PI * 2);
  context.fillStyle = "rgb(242 216 108 / 14%)";
  context.fill();
  context.lineWidth = 3.5 * world.scale;
  context.strokeStyle = "#172f27";
  context.stroke();
  context.lineWidth = 2 * world.scale;
  context.strokeStyle = "#f2d86c";
  context.stroke();

  context.fillStyle = "rgb(29 40 31 / 35%)";
  context.beginPath();
  context.ellipse(x, y + radius * 0.85, radius * 1.18, radius * 0.4, 0, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#c75d3e";
  context.beginPath();
  context.ellipse(x, y + radius * 0.35, radius * 0.72, radius * 0.78, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#edc18a";
  context.beginPath();
  context.arc(x, y - radius * 0.2, radius * 0.54, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#597e43";
  context.beginPath();
  context.ellipse(x, y - radius * 0.53, radius * 0.78, radius * 0.26, -0.08, Math.PI, Math.PI * 2);
  context.fill();
  context.fillRect(x - radius * 0.75, y - radius * 0.58, radius * 1.5, radius * 0.16);

  context.fillStyle = "#493c2f";
  context.beginPath();
  context.arc(x + radius * 0.18, y - radius * 0.2, radius * 0.07, 0, Math.PI * 2);
  context.fill();
}

function drawLevelMarkers(time) {
  const [startX, startY] = point(level.start[0], level.start[1]);
  context.fillStyle = "#f3e5a1";
  context.font = `700 ${12 * world.scale}px system-ui, sans-serif`;
  context.textAlign = "center";
  context.fillText("START", startX, startY + 34 * world.scale);

  const [exitX, exitY] = point(level.exit[0], level.exit[1]);
  const pulse = 0.82 + Math.sin(time / 300) * 0.12;
  const glow = context.createRadialGradient(exitX, exitY, 2 * world.scale, exitX, exitY, 48 * world.scale);
  glow.addColorStop(0, "rgb(255 235 135 / 72%)");
  glow.addColorStop(1, "rgb(255 220 100 / 0%)");
  context.fillStyle = glow;
  context.beginPath();
  context.arc(exitX, exitY, 48 * world.scale, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = "#fff1a4";
  context.lineWidth = 3 * world.scale;
  context.beginPath();
  context.arc(exitX, exitY, 18 * world.scale * pulse, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = "#fff1a4";
  context.beginPath();
  context.arc(exitX, exitY, 5 * world.scale, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#fff8d1";
  context.font = `700 ${13 * world.scale}px system-ui, sans-serif`;
  context.fillText("EXIT", exitX, exitY - 29 * world.scale);
}

function drawHazards(time) {
  for (const hazard of hazards) {
    const [x, y] = point(hazard.x, hazard.y);
    const radiusX = hazard.radiusX * world.scale;
    const radiusY = hazard.radiusY * world.scale;

    context.save();
    if (hazard.type === "deep-water") {
      context.fillStyle = "rgb(24 65 79 / 82%)";
      context.strokeStyle = "#69d8e8";
      context.lineWidth = 2 * world.scale;
      context.beginPath();
      context.ellipse(x, y, radiusX, radiusY, -0.12, 0, Math.PI * 2);
      context.fill();
      context.stroke();

      context.strokeStyle = "rgb(163 237 239 / 72%)";
      for (let ripple = -1; ripple <= 1; ripple += 1) {
        context.beginPath();
        context.ellipse(
          x + ripple * 7 * world.scale,
          y + Math.sin(time / 450 + ripple) * 2 * world.scale,
          7 * world.scale,
          2 * world.scale,
          -0.12,
          0,
          Math.PI * 2
        );
        context.stroke();
      }
    } else if (hazard.type === "mud") {
      context.fillStyle = "rgb(67 43 34 / 86%)";
      context.strokeStyle = "#f0b65f";
      context.lineWidth = 2 * world.scale;
      context.setLineDash([5 * world.scale, 3 * world.scale]);
      context.beginPath();
      context.ellipse(x, y, radiusX, radiusY, 0.12, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.setLineDash([]);

      context.strokeStyle = "rgb(232 181 98 / 72%)";
      for (let streak = -1; streak <= 1; streak += 1) {
        context.beginPath();
        context.ellipse(
          x + streak * 8 * world.scale,
          y,
          5 * world.scale,
          2 * world.scale,
          -0.25,
          0,
          Math.PI * 2
        );
        context.stroke();
      }
    } else {
      const glow = context.createRadialGradient(x, y, 1, x, y, radiusX * 1.5);
      glow.addColorStop(0, "rgb(150 70 172 / 38%)");
      glow.addColorStop(1, "rgb(150 70 172 / 0%)");
      context.fillStyle = glow;
      context.beginPath();
      context.arc(x, y, radiusX * 1.5, 0, Math.PI * 2);
      context.fill();

      context.fillStyle = "rgb(66 39 76 / 88%)";
      context.strokeStyle = "#d27ce4";
      context.lineWidth = 2 * world.scale;
      context.beginPath();
      context.ellipse(x, y + 3 * world.scale, radiusX, radiusY * 0.72, 0, 0, Math.PI * 2);
      context.fill();
      context.stroke();

      context.strokeStyle = "#d27ce4";
      context.lineWidth = 2 * world.scale;
      for (let plant = -1; plant <= 1; plant += 1) {
        const plantX = x + plant * 10 * world.scale;
        context.beginPath();
        context.moveTo(plantX, y + 7 * world.scale);
        context.lineTo(plantX + plant * 2 * world.scale, y - (9 + Math.abs(plant) * 2) * world.scale);
        context.stroke();
        context.fillStyle = plant % 2 ? "#b866d3" : "#df91ed";
        context.beginPath();
        context.ellipse(plantX - 3 * world.scale, y - 3 * world.scale, 4 * world.scale, 2 * world.scale, -0.5, 0, Math.PI * 2);
        context.ellipse(plantX + 3 * world.scale, y - 7 * world.scale, 4 * world.scale, 2 * world.scale, 0.5, 0, Math.PI * 2);
        context.fill();
      }
    }

    context.font = `700 ${Math.max(9, 11 * world.scale)}px system-ui, sans-serif`;
    context.textAlign = "center";
    context.lineWidth = 3;
    context.strokeStyle = "rgb(16 35 31 / 90%)";
    context.strokeText(hazard.label, x, y - radiusY - 5 * world.scale);
    context.fillStyle = hazard.type === "deep-water"
      ? "#a5f0f3"
      : hazard.type === "mud" ? "#ffe0a0" : "#f2c4fa";
    context.fillText(hazard.label, x, y - radiusY - 5 * world.scale);
    context.restore();
  }
}

function drawResources(time) {
  for (const resource of resources) {
    if (resource.collected) continue;

    const [x, y] = point(resource.x, resource.y);
    const pulse = 0.85 + Math.sin(time / 240 + x) * 0.12;
    const glow = context.createRadialGradient(x, y, 1, x, y, 23 * world.scale);
    glow.addColorStop(0, `${resourceColors[resource.type]}bb`);
    glow.addColorStop(1, `${resourceColors[resource.type]}00`);
    context.fillStyle = glow;
    context.beginPath();
    context.arc(x, y, 23 * world.scale, 0, Math.PI * 2);
    context.fill();

    context.save();
    context.translate(x, y);
    context.scale(world.scale * pulse, world.scale * pulse);
    context.fillStyle = resourceColors[resource.type];
    context.strokeStyle = "#243b31";
    context.lineWidth = 1.5;
    context.beginPath();

    if (resource.type === "food") {
      context.ellipse(0, 1, 6, 6.5, 0, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.moveTo(0, -4);
      context.lineTo(1, -8);
      context.stroke();
      context.fillStyle = "#c5e17a";
      context.beginPath();
      context.ellipse(3, -6, 3, 1.5, -0.4, 0, Math.PI * 2);
      context.fill();
    } else if (resource.type === "water") {
      context.moveTo(0, -8);
      context.bezierCurveTo(-3, -3, -7, 2, 0, 7);
      context.bezierCurveTo(7, 2, 3, -3, 0, -8);
      context.closePath();
      context.fill();
      context.stroke();
    } else {
      context.moveTo(-2, -8);
      context.lineTo(4, -2);
      context.lineTo(1, -1);
      context.lineTo(3, 8);
      context.lineTo(-4, 1);
      context.lineTo(-1, 0);
      context.closePath();
      context.fill();
      context.stroke();
    }
    context.restore();
  }
}

function drawCollectionEffects() {
  for (const effect of collectionEffects) {
    const progress = effect.age / 0.8;
    const opacity = 1 - progress;
    const color = resourceColors[effect.type];
    const rise = (12 + progress * 24) * world.scale;

    context.save();
    context.globalAlpha = opacity;
    context.strokeStyle = color;
    context.lineWidth = 2 * world.scale;
    context.beginPath();
    context.arc(
      effect.x,
      effect.y,
      (8 + progress * 22) * world.scale,
      0,
      Math.PI * 2
    );
    context.stroke();
    context.fillStyle = "#fff4cc";
    context.font = `700 ${12 * world.scale}px system-ui, sans-serif`;
    context.textAlign = "center";
    context.fillText(`${effect.label} +${effect.points}`, effect.x, effect.y - rise);
    context.restore();
  }
}

function draw(time) {
  if (!world.width || !world.height) return;

  context.clearRect(0, 0, world.width, world.height);
  drawWater(time);
  drawBanks();
  drawMuddyPath();
  drawStream();

  for (const [x, y, size] of stones) drawStone(x, y, 11 * size);
  for (const [x, y, size] of bridges) drawBridge(x, y, size);

  for (let i = 0; i < grassPatches.length; i += 1) {
    drawGrass(grassPatches[i][0], grassPatches[i][1], i);
  }
  for (const [x, y, size] of trees) drawTree(x, y, size);

  drawHazards(time);
  drawLevelMarkers(time);
  drawResources(time);
  drawPlayer();
  drawCollectionEffects();
}

let previousTime = 0;

function gameLoop(time) {
  const deltaTime = Math.min((time - previousTime) / 1000, 0.05);
  previousTime = time;

  update(deltaTime);
  draw(time);
  window.requestAnimationFrame(gameLoop);
}

draw(0);
window.requestAnimationFrame(gameLoop);
