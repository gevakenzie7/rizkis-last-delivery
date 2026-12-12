import { TILE, tileKey } from "./maze.js";

// All drawing lives here: the kampung from above (rooftops for walls,
// sandy alleys between them), the rider, and the map that fills in.
export function boardGeometry(canvas, maze) {
  const tile = Math.floor(Math.min(canvas.width / maze.width, canvas.height / maze.height));
  return {
    tile,
    offsetX: Math.floor((canvas.width - tile * maze.width) / 2),
    offsetY: Math.floor((canvas.height - tile * maze.height) / 2),
  };
}

function roofShade(x, y, palette) {
  const hash = (x * 31 + y * 17) % 5;
  const shades = [palette.roof, palette.roof, palette.roofEdge, palette.roof, "#a05a36"];
  return shades[hash];
}

function drawRoof(ctx, px, py, tile, x, y, palette) {
  ctx.fillStyle = roofShade(x, y, palette);
  ctx.fillRect(px, py, tile, tile);
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  const rows = 3;
  for (let i = 1; i < rows; i += 1) {
    ctx.fillRect(px + 2, py + (tile / rows) * i, tile - 4, 2);
  }
  ctx.fillStyle = "rgba(255,255,255,0.13)";
  ctx.fillRect(px + 2, py + 2, tile - 4, 3);
}

function drawAlley(ctx, px, py, tile, seen, palette) {
  ctx.fillStyle = seen ? palette.alleySeen : palette.alley;
  ctx.fillRect(px, py, tile, tile);
  if (!seen) {
    ctx.fillStyle = "rgba(20,33,61,0.42)";
    ctx.fillRect(px, py, tile, tile);
  }
  ctx.fillStyle = "rgba(120,84,40,0.18)";
  ctx.fillRect(px + tile * 0.46, py + tile * 0.46, Math.max(2, tile * 0.08), Math.max(2, tile * 0.08));
}

function drawFlood(ctx, px, py, tile, now) {
  ctx.fillStyle = "#3a86ff";
  ctx.fillRect(px, py, tile, tile);
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 2;
  const bob = Math.sin(now / 320 + px * 0.05) * 2;
  ctx.beginPath();
  ctx.arc(px + tile * 0.32, py + tile * 0.42 + bob, tile * 0.16, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px + tile * 0.68, py + tile * 0.66 - bob, tile * 0.16, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
}

function drawPortal(ctx, px, py, tile, unlocked) {
  ctx.fillStyle = unlocked ? "#ffd9a0" : "#fb8500";
  ctx.fillRect(px, py, tile, tile);
  ctx.fillStyle = "#7a3c00";
  for (let i = 0; i < 3; i += 1) {
    ctx.fillRect(px + 3, py + tile * (0.18 + i * 0.3), tile - 6, Math.max(3, tile * 0.12));
  }
  if (!unlocked) {
    ctx.fillStyle = "#3b2a12";
    const cx = px + tile / 2;
    const cy = py + tile / 2;
    ctx.beginPath();
    ctx.arc(cx, cy - tile * 0.08, tile * 0.17, Math.PI, 0);
    ctx.lineWidth = Math.max(3, tile * 0.09);
    ctx.strokeStyle = "#3b2a12";
    ctx.stroke();
    ctx.fillRect(cx - tile * 0.2, cy - tile * 0.06, tile * 0.4, tile * 0.34);
    ctx.fillStyle = "#ffd60a";
    ctx.beginPath();
    ctx.arc(cx, cy + tile * 0.1, tile * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCustomerHouse(ctx, cx, cy, tile, now, customer) {
  const pulse = 1 + Math.sin(now / 260) * 0.12;
  ctx.strokeStyle = "rgba(255,214,10,0.9)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, tile * 0.62 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  const w = tile * 1.15;
  const h = tile * 0.95;
  ctx.fillStyle = "#fff3d6";
  ctx.fillRect(cx - w / 2, cy - h / 2 + tile * 0.12, w, h);
  ctx.fillStyle = "#c0392b";
  ctx.beginPath();
  ctx.moveTo(cx - w / 2 - 4, cy - h / 2 + tile * 0.14);
  ctx.lineTo(cx, cy - h / 2 - tile * 0.42);
  ctx.lineTo(cx + w / 2 + 4, cy - h / 2 + tile * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffb703";
  ctx.fillRect(cx - tile * 0.16, cy + tile * 0.02, tile * 0.32, tile * 0.52);
  ctx.fillStyle = "#22304a";
  ctx.beginPath();
  ctx.arc(cx + tile * 0.08, cy + tile * 0.28, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#22304a";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx + w / 2 - 3, cy - h / 2 - tile * 0.3);
  ctx.lineTo(cx + w / 2 - 3, cy - h / 2 + tile * 0.1);
  ctx.stroke();
  ctx.fillStyle = "#2a9d5c";
  ctx.beginPath();
  ctx.moveTo(cx + w / 2 - 3, cy - h / 2 - tile * 0.3);
  ctx.lineTo(cx + w / 2 + tile * 0.42, cy - h / 2 - tile * 0.18);
  ctx.lineTo(cx + w / 2 - 3, cy - h / 2 - tile * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.font = `700 ${Math.max(11, tile * 0.42)}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = "center";
  const label = customer.toUpperCase();
  const labelWidth = ctx.measureText(label).width + 14;
  ctx.fillStyle = "rgba(20,33,61,0.88)";
  ctx.beginPath();
  ctx.roundRect(cx - labelWidth / 2, cy - tile * 1.28, labelWidth, tile * 0.58, 8);
  ctx.fill();
  ctx.fillStyle = "#ffd60a";
  ctx.fillText(label, cx, cy - tile * 0.88);
}

function drawKey(ctx, cx, cy, tile, now) {
  const bob = Math.sin(now / 240) * tile * 0.06;
  ctx.strokeStyle = "#b8860b";
  ctx.lineWidth = Math.max(3, tile * 0.13);
  ctx.beginPath();
  ctx.arc(cx - tile * 0.16, cy + bob, tile * 0.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy + bob);
  ctx.lineTo(cx + tile * 0.38, cy + bob);
  ctx.moveTo(cx + tile * 0.26, cy + bob);
  ctx.lineTo(cx + tile * 0.26, cy + bob + tile * 0.2);
  ctx.moveTo(cx + tile * 0.4, cy + bob);
  ctx.lineTo(cx + tile * 0.4, cy + bob + tile * 0.24);
  ctx.stroke();
  ctx.fillStyle = "#ffd60a";
  ctx.beginPath();
  ctx.arc(cx - tile * 0.16, cy + bob, tile * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawTip(ctx, cx, cy, tile, now) {
  const bob = Math.sin(now / 300 + cx) * tile * 0.05;
  ctx.fillStyle = "#ff8fab";
  ctx.beginPath();
  ctx.arc(cx, cy + bob, tile * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 ${Math.max(10, tile * 0.42)}px Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Rp", cx, cy + bob + 1);
  ctx.textBaseline = "alphabetic";
}

function drawRider(ctx, cx, cy, tile, dir, now) {
  const bounce = Math.abs(Math.sin(now / 130)) * tile * 0.04;
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + tile * 0.36, tile * 0.34, tile * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Delivery box on his back, opposite the way he faces.
  const bx = cx - dir.x * tile * 0.34;
  const by = cy - dir.y * tile * 0.34 - bounce;
  ctx.fillStyle = "#2a9d5c";
  ctx.beginPath();
  ctx.roundRect(bx - tile * 0.3, by - tile * 0.3, tile * 0.6, tile * 0.6, 6);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 ${Math.max(9, tile * 0.34)}px Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("HOT", bx, by + 1);
  ctx.textBaseline = "alphabetic";
  // Helmet and face.
  ctx.fillStyle = "#1f8a4c";
  ctx.beginPath();
  ctx.arc(cx, cy - bounce, tile * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f2c29b";
  ctx.beginPath();
  ctx.arc(cx + dir.x * tile * 0.12, cy - bounce + dir.y * tile * 0.12, tile * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#22304a";
  const eyeSpread = tile * 0.1;
  const perp = { x: -dir.y, y: dir.x };
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(
      cx + dir.x * tile * 0.2 + perp.x * eyeSpread * side,
      cy - bounce + dir.y * tile * 0.2 + perp.y * eyeSpread * side,
      Math.max(2, tile * 0.045),
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = Math.max(2, tile * 0.07);
  ctx.beginPath();
  ctx.arc(cx, cy - bounce, tile * 0.36, Math.PI * 1.08, Math.PI * 1.55);
  ctx.stroke();
}

export function drawBoard(ctx, canvas, state, now) {
  const { maze, level } = state;
  const geo = boardGeometry(canvas, maze);
  const { tile, offsetX, offsetY } = geo;
  ctx.fillStyle = "#0d1730";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < maze.height; y += 1) {
    for (let x = 0; x < maze.width; x += 1) {
      const px = offsetX + x * tile;
      const py = offsetY + y * tile;
      const kind = maze.tiles[y][x];
      const seen = state.explored.has(tileKey(x, y));
      if (kind === TILE.WALL) drawRoof(ctx, px, py, tile, x, y, level.palette);
      else if (kind === TILE.FLOOD) drawFlood(ctx, px, py, tile, now);
      else if (kind === TILE.PORTAL) drawPortal(ctx, px, py, tile, state.hasKey);
      else drawAlley(ctx, px, py, tile, seen, level.palette);
    }
  }
  // The route Rizki has actually ridden, dotted into the alleys.
  ctx.fillStyle = "rgba(42,157,92,0.55)";
  for (const spot of state.trail) {
    ctx.beginPath();
    ctx.arc(offsetX + (spot.x + 0.5) * tile, offsetY + (spot.y + 0.5) * tile, Math.max(2.5, tile * 0.1), 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.hintPath && now < state.hintUntil) {
    ctx.strokeStyle = "#fb8500";
    ctx.lineWidth = Math.max(3, tile * 0.16);
    ctx.setLineDash([tile * 0.32, tile * 0.24]);
    ctx.lineDashOffset = -now / 40;
    ctx.beginPath();
    state.hintPath.forEach((spot, index) => {
      const px = offsetX + (spot.x + 0.5) * tile;
      const py = offsetY + (spot.y + 0.5) * tile;
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const tip of maze.tips) {
    if (state.tipsTaken.has(tileKey(tip.x, tip.y))) continue;
    drawTip(ctx, offsetX + (tip.x + 0.5) * tile, offsetY + (tip.y + 0.5) * tile, tile, now);
  }
  if (maze.key && !state.hasKey) {
    drawKey(ctx, offsetX + (maze.key.x + 0.5) * tile, offsetY + (maze.key.y + 0.5) * tile, tile, now);
  }
  drawCustomerHouse(
    ctx,
    offsetX + (maze.exit.x + 0.5) * tile,
    offsetY + (maze.exit.y + 0.5) * tile,
    tile,
    now,
    level.customer,
  );
  drawRider(
    ctx,
    offsetX + (state.player.px + 0.5) * tile,
    offsetY + (state.player.py + 0.5) * tile,
    tile,
    state.player.dir,
    now,
  );
  return geo;
}

export function drawMinimap(ctx, canvas, state, now) {
  const { maze } = state;
  ctx.fillStyle = "#0d1730";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const tile = Math.min(canvas.width / maze.width, canvas.height / maze.height);
  const offsetX = (canvas.width - tile * maze.width) / 2;
  const offsetY = (canvas.height - tile * maze.height) / 2;
  for (let y = 0; y < maze.height; y += 1) {
    for (let x = 0; x < maze.width; x += 1) {
      if (!state.explored.has(tileKey(x, y))) continue;
      const kind = maze.tiles[y][x];
      ctx.fillStyle =
        kind === TILE.WALL ? "#46587a" : kind === TILE.FLOOD ? "#3a86ff" : kind === TILE.PORTAL ? "#fb8500" : "#fff3d6";
      ctx.fillRect(offsetX + x * tile, offsetY + y * tile, Math.ceil(tile), Math.ceil(tile));
    }
  }
  ctx.fillStyle = "#ffd60a";
  ctx.beginPath();
  ctx.arc(offsetX + (maze.exit.x + 0.5) * tile, offsetY + (maze.exit.y + 0.5) * tile, Math.max(4, tile * 0.55), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#22304a";
  ctx.font = `700 ${Math.max(8, tile * 0.8)}px Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("★", offsetX + (maze.exit.x + 0.5) * tile, offsetY + (maze.exit.y + 0.5) * tile + 1);
  ctx.textBaseline = "alphabetic";
  const pulse = 1 + Math.sin(now / 200) * 0.25;
  ctx.fillStyle = "#2a9d5c";
  ctx.beginPath();
  ctx.arc(
    offsetX + (state.player.px + 0.5) * tile,
    offsetY + (state.player.py + 0.5) * tile,
    Math.max(4, tile * 0.5) * pulse,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.stroke();
}
