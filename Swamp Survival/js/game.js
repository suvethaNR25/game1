const canvas = document.getElementById("game-canvas");
const context = canvas.getContext("2d");

const player = {
  x: canvas.width / 2,
  y: canvas.height / 2,
  radius: 16,
  speed: 220
};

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
    event.preventDefault();
    pressedKeys.add(key);
  }
});

window.addEventListener("keyup", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  pressedKeys.delete(key);
});

window.addEventListener("blur", () => pressedKeys.clear());

function update(deltaTime) {
  let horizontal = 0;
  let vertical = 0;

  if (pressedKeys.has("ArrowLeft") || pressedKeys.has("a")) horizontal -= 1;
  if (pressedKeys.has("ArrowRight") || pressedKeys.has("d")) horizontal += 1;
  if (pressedKeys.has("ArrowUp") || pressedKeys.has("w")) vertical -= 1;
  if (pressedKeys.has("ArrowDown") || pressedKeys.has("s")) vertical += 1;

  const length = Math.hypot(horizontal, vertical) || 1;
  player.x += (horizontal / length) * player.speed * deltaTime;
  player.y += (vertical / length) * player.speed * deltaTime;

  player.x = Math.max(player.radius, Math.min(canvas.width - player.radius, player.x));
  player.y = Math.max(player.radius, Math.min(canvas.height - player.radius, player.y));
}

function draw() {
  context.fillStyle = "#244b3a";
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = "#315b43";
  context.beginPath();
  context.ellipse(175, 150, 125, 62, -0.3, 0, Math.PI * 2);
  context.ellipse(740, 350, 155, 74, 0.25, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#54865a";
  for (const [x, y] of [[125, 150], [720, 340], [790, 360]]) {
    context.beginPath();
    context.ellipse(x, y, 25, 11, -0.2, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = "#d7ed9b";
  context.beginPath();
  context.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#102a2a";
  context.beginPath();
  context.arc(player.x + 5, player.y - 3, 3, 0, Math.PI * 2);
  context.fill();
}

let previousTime = 0;

function gameLoop(time) {
  const deltaTime = Math.min((time - previousTime) / 1000, 0.05);
  previousTime = time;

  update(deltaTime);
  draw();
  window.requestAnimationFrame(gameLoop);
}

draw();
window.requestAnimationFrame(gameLoop);
