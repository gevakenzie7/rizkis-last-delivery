import { LEVELS, levelAt } from "./levels.js";
import { TILE, generateMaze, isPassable, solvePath, tileKey } from "./maze.js";
import { boardGeometry, drawBoard, drawMinimap } from "./render.js";
import { bindInput } from "./input.js";
import {
  playBell,
  playBump,
  playDelivered,
  playGate,
  playHint,
  playKey,
  playSplash,
  playStep,
  playTip,
  setSoundEnabled,
  soundEnabled,
} from "./audio.js";

// Rizki's Last Delivery: five maze deliveries through kampung alleys.
// Wrong turns are not free — the customer's rating drops for every bump,
// every flood waded through, and every local asked for directions.
const canvas = document.getElementById("board");
const minimap = document.getElementById("minimap");
const boardCtx = canvas.getContext("2d");
const minimapCtx = minimap.getContext("2d");
const els = {
  level: document.getElementById("hud-level"),
  time: document.getElementById("hud-time"),
  steps: document.getElementById("hud-steps"),
  map: document.getElementById("hud-map"),
  rating: document.getElementById("hud-rating"),
  tips: document.getElementById("hud-tips"),
  message: document.getElementById("message"),
  hintCount: document.getElementById("hint-count"),
  route: document.getElementById("route-list"),
  overlay: document.getElementById("overlay"),
  overlayKicker: document.getElementById("overlay-kicker"),
  overlayTitle: document.getElementById("overlay-title"),
  overlayText: document.getElementById("overlay-text"),
  overlayStars: document.getElementById("overlay-stars"),
  overlayButton: document.getElementById("overlay-button"),
};

const params = new URLSearchParams(window.location.search);
const runSeed = Number(params.get("seed") || 9);

const state = {
  screen: "intro",
  levelIndex: 0,
  level: levelAt(0),
  maze: null,
  player: { x: 1, y: 1, px: 1, py: 1, dir: { x: 1, y: 0 } },
  queue: [],
  explored: new Set(),
  trail: [],
  tipsTaken: new Set(),
  hasKey: false,
  hintsLeft: 3,
  hintPath: null,
  hintUntil: 0,
  steps: 0,
  bumps: 0,
  floodsWaded: 0,
  hintsUsed: 0,
  tipsCollected: 0,
  startedAt: null,
  finishedSeconds: 0,
  completed: [],
  totalTips: 0,
  totalSteps: 0,
  totalSeconds: 0,
  lastFrame: performance.now(),
};

function formatTime(seconds) {
  const whole = Math.floor(seconds);
  return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
}

function elapsedSeconds(now) {
  if (state.screen === "delivered" || state.screen === "finished") return state.finishedSeconds;
  if (!state.startedAt) return 0;
  return (now - state.startedAt) / 1000;
}

function currentRating(now) {
  const overPar = Math.max(0, elapsedSeconds(now) - state.level.parSeconds);
  const rating =
    5 -
    state.bumps * 0.1 -
    state.floodsWaded * 0.05 -
    state.hintsUsed * 0.2 -
    Math.floor(overPar / 10) * 0.1;
  return Math.max(1, Math.min(5, rating));
}

function starsFor(rating) {
  const full = Math.max(1, Math.min(5, Math.round(rating)));
  return "★".repeat(full) + "☆".repeat(5 - full);
}

function revealAround(x, y) {
  for (let dy = -2; dy <= 2; dy += 1) {
    for (let dx = -2; dx <= 2; dx += 1) {
      if (Math.abs(dx) + Math.abs(dy) > 3) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= state.maze.width || ny >= state.maze.height) continue;
      state.explored.add(tileKey(nx, ny));
    }
  }
}

function mapPercent() {
  let passable = 0;
  let seen = 0;
  for (let y = 0; y < state.maze.height; y += 1) {
    for (let x = 0; x < state.maze.width; x += 1) {
      if (state.maze.tiles[y][x] === TILE.WALL) continue;
      passable += 1;
      if (state.explored.has(tileKey(x, y))) seen += 1;
    }
  }
  return passable === 0 ? 0 : Math.round((seen / passable) * 100);
}

function say(text) {
  els.message.textContent = text;
}

function renderRoute() {
  els.route.innerHTML = "";
  LEVELS.forEach((level, index) => {
    const item = document.createElement("li");
    const done = state.completed[index];
    item.className = done ? "done" : index === state.levelIndex ? "current" : "todo";
    item.textContent = done
      ? `${level.customer} — delivered ${starsFor(done.rating)}`
      : `${level.customer} · ${level.name}`;
    els.route.appendChild(item);
  });
}

function updateHud(now) {
  els.level.textContent = `${state.levelIndex + 1} · ${state.level.name}`;
  els.time.textContent = formatTime(elapsedSeconds(now));
  els.steps.textContent = String(state.steps);
  els.map.textContent = mapPercent() + "%";
  els.rating.textContent = starsFor(currentRating(now));
  els.tips.textContent = String(state.totalTips + state.tipsCollected);
  els.hintCount.textContent = String(state.hintsLeft);
}

function showOverlay(kicker, title, text, stars, button) {
  els.overlayKicker.textContent = kicker;
  els.overlayTitle.textContent = title;
  els.overlayText.textContent = text;
  els.overlayStars.textContent = stars;
  els.overlayButton.textContent = button;
  els.overlay.hidden = false;
}

function hideOverlay() {
  els.overlay.hidden = true;
}

function startLevel(index) {
  state.levelIndex = index;
  state.level = levelAt(index);
  state.maze = generateMaze(state.level, runSeed + index * 977);
  state.player = {
    x: state.maze.start.x,
    y: state.maze.start.y,
    px: state.maze.start.x,
    py: state.maze.start.y,
    dir: { x: 1, y: 0 },
  };
  state.queue = [];
  state.explored = new Set();
  state.trail = [{ ...state.maze.start }];
  state.tipsTaken = new Set();
  state.hasKey = false;
  state.hintsLeft = state.level.hints;
  state.hintPath = null;
  state.steps = 0;
  state.bumps = 0;
  state.floodsWaded = 0;
  state.hintsUsed = 0;
  state.tipsCollected = 0;
  state.startedAt = null;
  state.finishedSeconds = 0;
  state.screen = "intro";
  revealAround(state.player.x, state.player.y);
  say(`Order for ${state.level.customer}: ${state.level.order}. Find the glowing house.`);
  showOverlay(
    `Delivery ${index + 1} of ${LEVELS.length} · ${state.level.name}`,
    `For ${state.level.customer}: ${state.level.order}.`,
    state.level.intro,
    "",
    "Start delivery",
  );
  renderRoute();
  updateHud(performance.now());
}

function beginRiding() {
  if (state.screen !== "intro") return;
  state.screen = "playing";
  state.startedAt = performance.now();
  hideOverlay();
  playBell();
  say("The food is hot and the clock is running. Five stars need a clean, quick route.");
}

function finishLevel(now) {
  state.finishedSeconds = elapsedSeconds(now);
  state.screen = "delivered";
  const rating = currentRating(now);
  state.completed[state.levelIndex] = { rating, seconds: state.finishedSeconds, steps: state.steps };
  state.totalTips += state.tipsCollected;
  state.tipsCollected = 0;
  state.totalSteps += state.steps;
  state.totalSeconds += state.finishedSeconds;
  playDelivered();
  const last = state.levelIndex >= LEVELS.length - 1;
  if (last) {
    const average = state.completed.reduce((sum, entry) => sum + entry.rating, 0) / LEVELS.length;
    state.screen = "finished";
    showOverlay(
      "Route complete",
      "Nenek Lastri got her bubur, still warm.",
      `Five deliveries in ${formatTime(state.totalSeconds)}, ${state.totalSteps} alleys ridden, ${state.totalTips} tips collected. Average rating ${average.toFixed(1)} of 5. Rizki can finally go home.`,
      starsFor(average),
      "Ride the route again",
    );
    say("Last delivery done. The kampung can sleep now.");
  } else {
    showOverlay(
      `${state.level.customer} says thank you`,
      `Delivered in ${formatTime(state.finishedSeconds)} · ${state.steps} steps`,
      `Rating ${rating.toFixed(1)} of 5 after ${state.bumps} wall bumps, ${state.floodsWaded} floods waded and ${state.hintsUsed} locals asked. Map filled to ${mapPercent()}%. Next order is already waiting.`,
      starsFor(rating),
      "Next delivery",
    );
    say(`${state.level.customer} rated the run ${rating.toFixed(1)} stars.`);
  }
  renderRoute();
  updateHud(now);
}

function enterTile(x, y, now) {
  state.steps += 1;
  state.trail.push({ x, y });
  revealAround(x, y);
  const kind = state.maze.tiles[y][x];
  if (kind === TILE.FLOOD) {
    state.floodsWaded += 1;
    playSplash();
    say("Flood water over the footrests. Slower, and the customer can smell it in the rating.");
  } else if (kind === TILE.PORTAL) {
    playGate();
    say("The satpam's portal swings open. Shortcut taken.");
  } else {
    playStep();
  }
  if (state.maze.key && !state.hasKey && x === state.maze.key.x && y === state.maze.key.y) {
    state.hasKey = true;
    playKey();
    say("Satpam's key found. The orange portal will open now — ring the bell on your way through.");
  }
  for (const tip of state.maze.tips) {
    if (tip.x === x && tip.y === y && !state.tipsTaken.has(tileKey(x, y))) {
      state.tipsTaken.add(tileKey(x, y));
      state.tipsCollected += 1;
      playTip();
      say("A tip left on a doorstep. Small money, honest money.");
    }
  }
  if (x === state.maze.exit.x && y === state.maze.exit.y) {
    finishLevel(now);
  }
}

function queueStep(dir) {
  if (state.screen === "intro") {
    beginRiding();
    return;
  }
  if (state.screen !== "playing") return;
  const anchor = state.queue.length > 0 ? state.queue[state.queue.length - 1] : state.player;
  const nx = anchor.x + dir.x;
  const ny = anchor.y + dir.y;
  state.player.dir = dir;
  if (!isPassable(state.maze, nx, ny, state.hasKey)) {
    state.queue = [];
    state.bumps += 1;
    playBump();
    if (state.maze.tiles[ny] && state.maze.tiles[ny][nx] === TILE.PORTAL) {
      say("Locked. The satpam keeps the key somewhere in these alleys — a gold key on your map's edge.");
    } else {
      say("That is somebody's house, Rizki. Rating down a notch.");
    }
    updateHud(performance.now());
    return;
  }
  if (state.queue.length < 3) state.queue.push({ x: nx, y: ny });
}

function rideToTile(x, y) {
  if (state.screen === "intro") {
    beginRiding();
    return;
  }
  if (state.screen !== "playing") return;
  if (!isPassable(state.maze, x, y, state.hasKey)) {
    say("No alley there. Click a sandy lane and Rizki will ride the route he knows.");
    return;
  }
  // Clicking rides only alleys already on Rizki's map — it is for
  // backtracking through known streets, never a shortcut through walls
  // he has not seen yet.
  if (!state.explored.has(tileKey(x, y))) {
    say("That alley is not on your map yet. Ride there the honest way first, then clicking will remember it.");
    return;
  }
  const knownMaze = {
    ...state.maze,
    tiles: state.maze.tiles.map((row, ty) =>
      row.map((kind, tx) => (state.explored.has(tileKey(tx, ty)) ? kind : TILE.WALL)),
    ),
  };
  const path = solvePath(knownMaze, { x: state.player.x, y: state.player.y }, { x, y }, state.hasKey);
  if (!path || path.length < 2) {
    say(state.maze.portal && !state.hasKey ? "No open route there yet — the portal is locked and its key is still out there." : "No mapped route there from here.");
    return;
  }
  state.queue = path.slice(1);
}

function askLocal() {
  if (state.screen !== "playing") return;
  if (state.hintsLeft <= 0) {
    say("No locals left awake on this street. You are on your own, Rizki.");
    return;
  }
  const needsKey = state.maze.portal && !state.hasKey;
  const goal = needsKey ? state.maze.key : state.maze.exit;
  const path = solvePath(state.maze, { x: state.player.x, y: state.player.y }, goal, state.hasKey);
  if (!path) {
    say("The old man scratches his head. Even he cannot see a way through.");
    return;
  }
  state.hintsLeft -= 1;
  state.hintsUsed += 1;
  state.hintPath = path;
  state.hintUntil = performance.now() + 6000;
  playHint();
  say(
    needsKey
      ? "\"Portal's locked, nak. Satpam left his key that way — follow the orange dashes.\""
      : "\"Straight through, nak — follow the orange dashes to the glowing house.\"",
  );
  updateHud(performance.now());
}

function advancePlayer(now, dtSeconds) {
  if (state.screen !== "playing" || state.queue.length === 0) return;
  const target = state.queue[0];
  const onFlood = state.maze.tiles[state.player.y][state.player.x] === TILE.FLOOD;
  const speed = onFlood ? 3.6 : 9;
  const dx = target.x - state.player.px;
  const dy = target.y - state.player.py;
  const distance = Math.hypot(dx, dy);
  const travel = speed * dtSeconds;
  state.player.dir = { x: Math.sign(dx), y: Math.sign(dy) };
  if (distance <= travel) {
    state.player.px = target.x;
    state.player.py = target.y;
    state.player.x = target.x;
    state.player.y = target.y;
    state.queue.shift();
    enterTile(target.x, target.y, now);
  } else {
    state.player.px += (dx / distance) * travel;
    state.player.py += (dy / distance) * travel;
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - state.lastFrame) / 1000);
  state.lastFrame = now;
  advancePlayer(now, dt);
  drawBoard(boardCtx, canvas, state, now);
  drawMinimap(minimapCtx, minimap, state, now);
  if (state.screen === "playing") updateHud(now);
  requestAnimationFrame(frame);
}

// Screenshot scenes: real game states, dealt from fixed seeds, so the
// pictures in screenshots/ are renders of exactly this code.
function rideAlongRoute(fraction, withKey) {
  const route = solvePath(state.maze, state.maze.start, state.maze.exit, true) || [];
  const stop = Math.max(1, Math.floor(route.length * fraction));
  state.trail = route.slice(0, stop + 1);
  const here = route[stop];
  state.player = { x: here.x, y: here.y, px: here.x, py: here.y, dir: { x: 1, y: 0 } };
  state.steps = stop;
  state.explored = new Set();
  for (const spot of state.trail) revealAround(spot.x, spot.y);
  state.hasKey = withKey;
  state.screen = "playing";
  state.startedAt = performance.now() - state.level.parSeconds * 620;
  hideOverlay();
  return route;
}

function setupShot(name) {
  if (name === "cover") {
    startLevel(2);
    const route = rideAlongRoute(0.42, false);
    state.tipsCollected = 2;
    state.bumps = 1;
    state.hintPath = solvePath(state.maze, { x: state.player.x, y: state.player.y }, state.maze.exit, true);
    state.hintUntil = performance.now() + 600000;
    state.hintsLeft = 1;
    state.hintsUsed = 1;
    say("A local pointed the way: orange dashes to Mbak Diah's glowing house — but the satpam's portal is still locked.");
    void route;
  } else if (name === "flood") {
    startLevel(3);
    rideAlongRoute(0.58, true);
    state.tipsCollected = 3;
    state.floodsWaded = 4;
    state.bumps = 2;
    say("Flood water over the footrests, four martabak boxes on his back, and the map is filling in behind him.");
  } else if (name === "end") {
    for (let i = 0; i < LEVELS.length - 1; i += 1) {
      state.completed[i] = { rating: 4.6, seconds: 70, steps: 90 };
    }
    startLevel(4);
    rideAlongRoute(0.97, true);
    state.player = {
      x: state.maze.exit.x,
      y: state.maze.exit.y,
      px: state.maze.exit.x,
      py: state.maze.exit.y,
      dir: { x: 1, y: 0 },
    };
    state.trail.push({ ...state.maze.exit });
    revealAround(state.maze.exit.x, state.maze.exit.y);
    state.totalTips = 9;
    state.totalSteps = 412;
    state.totalSeconds = 338;
    state.steps = 118;
    state.bumps = 2;
    state.floodsWaded = 3;
    state.startedAt = performance.now() - 118000;
    finishLevel(performance.now());
  } else if (name === "start") {
    // The honest first frame: intro card up, map barely begun.
    startLevel(0);
  }
  renderRoute();
  updateHud(performance.now());
}

els.overlayButton.addEventListener("click", () => {
  if (state.screen === "intro") beginRiding();
  else if (state.screen === "delivered") startLevel(state.levelIndex + 1);
  else if (state.screen === "finished") {
    state.completed = [];
    state.totalTips = 0;
    state.totalSteps = 0;
    state.totalSeconds = 0;
    startLevel(0);
  }
});
document.getElementById("btn-hint").addEventListener("click", askLocal);
document.getElementById("btn-restart").addEventListener("click", () => startLevel(state.levelIndex));
document.getElementById("btn-sound").addEventListener("click", (event) => {
  const next = setSoundEnabled(!soundEnabled());
  event.currentTarget.textContent = next ? "Sound: on" : "Sound: off";
  if (next) playBell();
});

bindInput({
  canvas,
  onMove: queueStep,
  onHint: askLocal,
  onRestart: () => startLevel(state.levelIndex),
  onConfirm: () => els.overlayButton.click(),
  onClickTile: (px, py) => {
    const geo = boardGeometry(canvas, state.maze);
    rideToTile(Math.floor((px - geo.offsetX) / geo.tile), Math.floor((py - geo.offsetY) / geo.tile));
  },
});

startLevel(0);
const shot = params.get("shot");
if (shot) setupShot(shot);
requestAnimationFrame(frame);
