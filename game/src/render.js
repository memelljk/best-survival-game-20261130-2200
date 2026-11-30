// Rendering for EMBERFALL: the tile world, the survivor, the wolves, the
// campfire glow that cuts the night, rain, and the title / game-over screens.
// Everything is drawn with plain canvas shapes — no image files to load.
import { TILE, WORLD_COLS, WORLD_ROWS, TERRAIN_GRASS, TERRAIN_FOREST, TERRAIN_WATER, TERRAIN_DIRT, NODE_TREE, NODE_ROCK, NODE_BERRY, terrainAt } from './world.js';
import { VIEW_W, VIEW_H, drawStatusPanel, drawDayDial, drawHotbar, drawCraftMenu, drawControlsHint } from './hud.js';
import { CAMPFIRE_SAFE_RADIUS } from './enemies.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Sky tint by time of day: 0 = dawn, 0.5 = noon, 1 = midnight. */
export function skyTint(timeOfDay, isNight) {
  if (!isNight) {
    const noon = 1 - Math.abs(timeOfDay - 0.5) * 2;
    return { r: 8 + noon * 4, g: 10 + noon * 6, b: 26 - noon * 10, a: 0.12 + (1 - noon) * 0.22 };
  }
  return { r: 4, g: 6, b: 22, a: 0.62 };
}

function drawTerrain(ctx, world, camX, camY, time) {
  const x0 = Math.max(0, Math.floor(camX / TILE));
  const y0 = Math.max(0, Math.floor(camY / TILE));
  const x1 = Math.min(WORLD_COLS - 1, Math.ceil((camX + VIEW_W) / TILE));
  const y1 = Math.min(WORLD_ROWS - 1, Math.ceil((camY + VIEW_H) / TILE));
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      const terrain = world.terrain[ty * WORLD_COLS + tx];
      const px = tx * TILE;
      const py = ty * TILE;
      const checker = ((tx + ty) % 2 === 0) ? 0 : 6;
      if (terrain === TERRAIN_WATER) {
        ctx.fillStyle = '#2b6cb0';
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = '#4299e1';
        const wave = Math.sin(time * 1.6 + tx * 1.3 + ty * 0.7) * 3;
        ctx.fillRect(px + 8, py + 14 + wave, 32, 3);
        ctx.fillRect(px + 6, py + 32 - wave, 26, 3);
      } else if (terrain === TERRAIN_FOREST) {
        ctx.fillStyle = `rgb(${58 - checker}, ${96 - checker}, ${52 - checker})`;
        ctx.fillRect(px, py, TILE, TILE);
      } else if (terrain === TERRAIN_DIRT) {
        ctx.fillStyle = `rgb(${122 - checker}, ${96 - checker}, ${62 - checker})`;
        ctx.fillRect(px, py, TILE, TILE);
      } else {
        ctx.fillStyle = `rgb(${86 - checker}, ${128 - checker}, ${66 - checker})`;
        ctx.fillRect(px, py, TILE, TILE);
      }
      // Specks of grass and pebbles so the ground is not flat colour.
      if (terrain !== TERRAIN_WATER) {
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(px + 10 + ((tx * 7 + ty * 13) % 20), py + 12 + ((tx * 11 + ty * 5) % 18), 3, 3);
        ctx.fillRect(px + 26 + ((tx * 5 + ty * 9) % 12), py + 30 + ((tx * 3 + ty * 17) % 10), 3, 3);
      }
    }
  }
}

function drawNode(ctx, node, time) {
  const sway = Math.sin(time * 1.2 + node.swayPhase) * 2;
  const shakeX = node.shake > 0 ? Math.sin(time * 40) * node.shake * 4 : 0;
  const x = node.x + shakeX;
  const y = node.y;
  if (node.kind === NODE_TREE) {
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(x - 5, y - 6, 10, 26);
    ctx.fillStyle = '#2f6b2f';
    ctx.beginPath();
    ctx.arc(x + sway, y - 22, 20, 0, Math.PI * 2);
    ctx.arc(x - 12 + sway, y - 10, 14, 0, Math.PI * 2);
    ctx.arc(x + 12 + sway, y - 10, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f8f3f';
    ctx.beginPath();
    ctx.arc(x - 6 + sway, y - 28, 9, 0, Math.PI * 2);
    ctx.arc(x + 8 + sway, y - 16, 7, 0, Math.PI * 2);
    ctx.fill();
    if (node.hitsLeft < node.maxHits) {
      ctx.fillStyle = '#ffb347';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${node.hitsLeft}/${node.maxHits}`, x, y - 48);
      ctx.textAlign = 'left';
    }
  } else if (node.kind === NODE_ROCK) {
    ctx.fillStyle = '#6b7280';
    ctx.beginPath();
    ctx.moveTo(x - 18, y + 10);
    ctx.lineTo(x - 10, y - 16);
    ctx.lineTo(x + 8, y - 18);
    ctx.lineTo(x + 18, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 16);
    ctx.lineTo(x + 8, y - 18);
    ctx.lineTo(x + 2, y - 2);
    ctx.closePath();
    ctx.fill();
    if (node.hitsLeft < node.maxHits) {
      ctx.fillStyle = '#fff8ec';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${node.hitsLeft}/${node.maxHits}`, x, y - 26);
      ctx.textAlign = 'left';
    }
  } else {
    ctx.fillStyle = '#2f6b2f';
    ctx.beginPath();
    ctx.arc(x - 8, y + 4, 12, 0, Math.PI * 2);
    ctx.arc(x + 8, y + 2, 12, 0, Math.PI * 2);
    ctx.arc(x, y - 8, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e5484d';
    ctx.beginPath();
    ctx.arc(x - 9, y - 2, 3.5, 0, Math.PI * 2);
    ctx.arc(x + 7, y - 6, 3.5, 0, Math.PI * 2);
    ctx.arc(x + 2, y + 6, 3.5, 0, Math.PI * 2);
    ctx.arc(x - 1, y - 10, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCampfire(ctx, fire, time) {
  const flicker = Math.sin(time * 9 + fire.x) * 3 + Math.sin(time * 13) * 2;
  ctx.fillStyle = '#5a4632';
  ctx.beginPath();
  ctx.ellipse(fire.x, fire.y + 8, 24, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(fire.x - 18, fire.y + 4);
  ctx.lineTo(fire.x + 18, fire.y + 12);
  ctx.moveTo(fire.x + 18, fire.y + 4);
  ctx.lineTo(fire.x - 18, fire.y + 12);
  ctx.stroke();
  ctx.fillStyle = '#ff6a1b';
  ctx.beginPath();
  ctx.moveTo(fire.x, fire.y - 26 - flicker);
  ctx.quadraticCurveTo(fire.x + 12, fire.y - 6, fire.x, fire.y + 8);
  ctx.quadraticCurveTo(fire.x - 12, fire.y - 6, fire.x, fire.y - 26 - flicker);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(fire.x, fire.y - 14 - flicker * 0.6);
  ctx.quadraticCurveTo(fire.x + 7, fire.y - 2, fire.x, fire.y + 8);
  ctx.quadraticCurveTo(fire.x - 7, fire.y - 2, fire.x, fire.y - 14 - flicker * 0.6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 200, 120, 0.5)';
  ctx.beginPath();
  ctx.arc(fire.x, fire.y - 30 - flicker, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawWall(ctx, wall) {
  ctx.fillStyle = '#8a5a28';
  ctx.fillRect(wall.x - 22, wall.y - 18, 44, 30);
  ctx.fillStyle = '#b07a3e';
  ctx.fillRect(wall.x - 22, wall.y - 18, 44, 8);
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(wall.x - 3, wall.y - 18, 6, 30);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(wall.x - 22, wall.y + 8, 44, 4);
}

function drawPlayer(ctx, player, time) {
  const bob = player.moving ? Math.sin(time * 10) * 2 : 0;
  const x = player.x;
  const y = player.y + bob * 0.4;
  ctx.save();
  if (player.hurtFlash > 0) ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 30);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 16, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak body.
  ctx.fillStyle = '#c2571b';
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 14);
  ctx.quadraticCurveTo(x - 15, y - 6, x, y - 10);
  ctx.quadraticCurveTo(x + 15, y - 6, x + 13, y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a3d12';
  ctx.fillRect(x - 13, y + 8, 26, 6);
  // Hooded head.
  ctx.fillStyle = '#e8b06a';
  ctx.beginPath();
  ctx.arc(x, y - 14, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c2571b';
  ctx.beginPath();
  ctx.arc(x, y - 16, 10, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#1a1208';
  ctx.beginPath();
  ctx.arc(x - 3 + player.facing * 2, y - 14, 1.6, 0, Math.PI * 2);
  ctx.arc(x + 3 + player.facing * 2, y - 14, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Axe, swinging when attacking.
  const swingAngle = player.swing > 0 ? (1 - player.swing) * -2.2 : -0.5;
  ctx.save();
  ctx.translate(x + player.facing * 10, y + 2);
  ctx.rotate(player.facing * swingAngle);
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(player.facing * 16, -12);
  ctx.stroke();
  ctx.fillStyle = '#c8d0d8';
  ctx.beginPath();
  ctx.moveTo(player.facing * 16, -12);
  ctx.lineTo(player.facing * 26, -18);
  ctx.lineTo(player.facing * 26, -6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawWolf(ctx, wolf, time, isNight) {
  const run = Math.sin(wolf.animPhase) * 3;
  const x = wolf.x;
  const y = wolf.y;
  const dir = wolf.x < 640 ? 1 : -1;
  ctx.save();
  if (wolf.flash > 0) ctx.globalAlpha = 0.6;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = wolf.state === 'flee' ? '#7a7568' : '#5b5f6b';
  ctx.beginPath();
  ctx.ellipse(x, y, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, ears, snout.
  ctx.beginPath();
  ctx.arc(x + dir * 18, y - 4, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + dir * 14, y - 10);
  ctx.lineTo(x + dir * 12, y - 20);
  ctx.lineTo(x + dir * 20, y - 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3d4048';
  ctx.beginPath();
  ctx.ellipse(x + dir * 26, y - 2, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.strokeStyle = '#4a4d57';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 6);
  ctx.lineTo(x - 12 + run, y + 13);
  ctx.moveTo(x + 12, y + 6);
  ctx.lineTo(x + 12 - run, y + 13);
  ctx.stroke();
  // Tail.
  ctx.strokeStyle = '#5b5f6b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x - dir * 18, y - 2);
  ctx.quadraticCurveTo(x - dir * 30, y - 6, x - dir * 28, y + 4);
  ctx.stroke();
  // Eyes: red at night, amber by day.
  ctx.fillStyle = isNight ? '#ff2e2e' : '#ffb347';
  ctx.beginPath();
  ctx.arc(x + dir * 20, y - 6, 2.4, 0, Math.PI * 2);
  ctx.arc(x + dir * 15, y - 7, 2.4, 0, Math.PI * 2);
  ctx.fill();
  // Health pips above a hurt wolf.
  if (wolf.health < wolf.maxHealth) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 18, y - 30, 36, 5);
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(x - 17, y - 29, 34 * (wolf.health / wolf.maxHealth), 3);
  }
  ctx.restore();
}

function drawRain(ctx, drops, time) {
  ctx.strokeStyle = 'rgba(174, 194, 224, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const drop of drops) {
    const y = ((drop.y + time * 620) % (VIEW_H + 40)) - 20;
    ctx.moveTo(drop.x, y);
    ctx.lineTo(drop.x - 6, y + 16);
  }
  ctx.stroke();
}

/** Darkness + light: a full-screen night veil with glowing holes at fires. */
function drawNightLight(ctx, game) {
  const { isNight, timeOfDay, world, player, crafting } = game;
  if (!isNight) return;
  const light = document.createElement('canvas');
  light.width = VIEW_W;
  light.height = VIEW_H;
  const lctx = light.getContext('2d');
  const darkness = 0.62 + 0.2 * Math.sin(timeOfDay * Math.PI);
  lctx.fillStyle = `rgba(6, 8, 28, ${darkness})`;
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'destination-out';
  const camX = game.camX;
  const camY = game.camY;
  const hole = (wx, wy, radius, strength) => {
    const sx = wx - camX;
    const sy = wy - camY;
    const grad = lctx.createRadialGradient(sx, sy, 8, sx, sy, radius);
    grad.addColorStop(0, `rgba(0,0,0,${strength})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = grad;
    lctx.beginPath();
    lctx.arc(sx, sy, radius, 0, Math.PI * 2);
    lctx.fill();
  };
  for (const fire of world.campfires) {
    const flicker = 175 + Math.sin(game.time * 7 + fire.x) * 14;
    hole(fire.x, fire.y, flicker, 0.95);
  }
  if (crafting.torchLit) hole(player.x, player.y, 120, 0.85);
  hole(player.x, player.y, 70, 0.55);
  ctx.drawImage(light, 0, 0);
}

/** The whole frame: world, entities, light, weather, HUD. */
export function renderGame(ctx, game) {
  const { world, player, pack, screen } = game;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#0c0a08';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const camX = game.camX;
  const camY = game.camY;
  ctx.save();
  ctx.translate(-camX, -camY);
  drawTerrain(ctx, world, camX, camY, game.time);
  for (const wall of world.walls) drawWall(ctx, wall);
  for (const fire of world.campfires) drawCampfire(ctx, fire, game.time);
  // Draw nodes and creatures sorted by y so nearer things overlap correctly.
  const drawables = [];
  for (const node of world.nodes) drawables.push({ y: node.y, draw: () => drawNode(ctx, node, game.time) });
  for (const wolf of pack.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(ctx, wolf, game.time, game.isNight) });
  drawables.push({ y: player.y, draw: () => drawPlayer(ctx, player, game.time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.draw();
  // Floating +1 popups.
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  for (const floater of world.floaters) {
    ctx.globalAlpha = Math.max(0, floater.life / floater.maxLife);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, floater.x, floater.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  ctx.restore();

  // Dusk tint, then night darkness with firelight.
  const tint = skyTint(game.timeOfDay, game.isNight);
  ctx.fillStyle = `rgba(${tint.r}, ${tint.g}, ${tint.b}, ${tint.a})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawNightLight(ctx, game);
  drawSafeRing(ctx, game);
  if (game.isNight) drawWolfEyes(ctx, game);
  if (game.raining) drawRain(ctx, game.rainDrops, game.time);

  // Banner (nightfall warning, daybreak, etc).
  if (game.banner && game.bannerLife > 0) {
    ctx.globalAlpha = Math.min(1, game.bannerLife);
    ctx.fillStyle = 'rgba(12, 10, 8, 0.78)';
    const bw = ctx.measureText(game.banner).width + 48;
    ctx.fillRect((VIEW_W - bw) / 2, 96, bw, 40);
    ctx.fillStyle = game.isNight ? '#ff7a7a' : '#ffd166';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(game.banner, VIEW_W / 2, 123);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  drawStatusPanel(ctx, game);
  drawDayDial(ctx, game);
  drawHotbar(ctx, player);
  drawControlsHint(ctx);
  if (game.crafting.menuOpen) drawCraftMenu(ctx, player, game.crafting);
  if (game.crafting.torchLit) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('TORCH LIT', VIEW_W - 120, VIEW_H - 92);
  }
  if (screen === SCREEN_TITLE) drawTitleScreen(ctx, game);
  if (screen === SCREEN_OVER) drawGameOverScreen(ctx, game);
}

/** Title screen over the live world. */
export function drawTitleScreen(ctx, game) {
  ctx.fillStyle = 'rgba(8, 6, 4, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 64px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERFALL', VIEW_W / 2, 220);
  ctx.fillStyle = '#fff8ec';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('Gather by day. Craft a campfire. Survive the wolves at night.', VIEW_W / 2, 268);
  ctx.font = '16px monospace';
  ctx.fillStyle = '#e8dcc8';
  const lines = [
    'WASD / arrows — move    •    SHIFT — sprint',
    'CLICK / SPACE — chop wood, mine stone, pick berries, fight wolves',
    'C — craft campfire, torch, wall, bandage    •    F — cook meat at a fire',
    'E — eat selected food    •    1-5 / wheel — pick a hotbar slot',
    '',
    'Hunger falls. Night falls faster. The fire is your friend.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 330 + i * 28));
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('— CLICK TO BEGIN —', VIEW_W / 2, 560);
  ctx.textAlign = 'left';
}

/** Game over screen: days survived, kills, gathered, restart hint. */
export function drawGameOverScreen(ctx, game) {
  ctx.fillStyle = 'rgba(20, 4, 4, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ff6a5e';
  ctx.font = 'bold 52px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('THE EMBER DIED OUT', VIEW_W / 2, 260);
  ctx.fillStyle = '#fff8ec';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`You survived ${game.player.daysSurvived} day${game.player.daysSurvived === 1 ? '' : 's'}  •  ${game.player.kills} wolves slain  •  ${game.player.gathered} resources gathered`, VIEW_W / 2, 320);
  ctx.font = '16px monospace';
  ctx.fillStyle = '#e8dcc8';
  ctx.fillText('The forest keeps what it takes. Light another fire.', VIEW_W / 2, 360);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('— PRESS R TO TRY AGAIN —', VIEW_W / 2, 430);
  ctx.textAlign = 'left';
}

/** At night, a wolf's red eyes glow through the dark — the threat reads first. */
export function drawWolfEyes(ctx, game) {
  ctx.save();
  ctx.shadowColor = '#ff2e2e';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ff4d4d';
  for (const wolf of game.pack.wolves) {
    const sx = wolf.x - game.camX;
    const sy = wolf.y - game.camY;
    if (sx < -30 || sx > VIEW_W + 30 || sy < -30 || sy > VIEW_H + 30) continue;
    const dir = wolf.x < game.player.x ? 1 : -1;
    ctx.beginPath();
    ctx.arc(sx + dir * 8, sy - 6, 3.2, 0, Math.PI * 2);
    ctx.arc(sx + dir * 3, sy - 7, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The campfire safe radius, drawn faintly at night so the player reads the rule. */
export function drawSafeRing(ctx, game) {
  if (!game.isNight) return;
  for (const fire of game.world.campfires) {
    ctx.strokeStyle = 'rgba(255, 179, 71, 0.25)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(fire.x - game.camX, fire.y - game.camY, CAMPFIRE_SAFE_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}
