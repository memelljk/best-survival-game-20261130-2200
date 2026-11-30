// The HUD of EMBERFALL: health, hunger and stamina bars, the day/night dial,
// the 5-slot hotbar and the craft menu — all drawn in the same flat wood-and-
// ember art as the world, so a screenshot reads as one game.
import { RECIPES, canAfford } from './crafting.js';
import { SLOT_DEFS } from './player.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

/** A rounded rectangle path, for panels and buttons. */
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** One labelled bar (health / hunger / stamina). */
export function drawBar(ctx, x, y, w, h, ratio, fill, label, text) {
  ctx.fillStyle = 'rgba(12, 10, 8, 0.72)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  const inner = Math.max(0, Math.min(1, ratio)) * (w - 4);
  if (inner > 0) {
    roundRect(ctx, x + 2, y + 2, inner, h - 4, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#fff8ec';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 8, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
}

/** Top-left status: title, day, bars, and the current objective line. */
export function drawStatusPanel(ctx, game) {
  const { player, day, timeOfDay, isNight, message } = game;
  ctx.fillStyle = 'rgba(12, 10, 8, 0.72)';
  roundRect(ctx, 14, 12, 300, 118, 10);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('EMBERFALL', 26, 34);
  ctx.fillStyle = '#fff8ec';
  ctx.font = 'bold 13px monospace';
  const clock = isNight ? 'NIGHT' : 'DAY';
  const hour = Math.floor(6 + timeOfDay * 24) % 24;
  ctx.fillText(`Day ${day}  •  ${clock} ${String(hour).padStart(2, '0')}:00`, 26, 56);
  drawBar(ctx, 26, 66, 276, 16, player.health / player.maxHealth, '#e5484d', 'HP', `${Math.ceil(player.health)}`);
  drawBar(ctx, 26, 86, 276, 16, player.hunger / player.maxHunger, '#f2a541', 'FOOD', `${Math.ceil(player.hunger)}`);
  drawBar(ctx, 26, 106, 276, 14, player.stamina / player.maxStamina, '#7ec850', 'STAMINA', `${Math.ceil(player.stamina)}`);
  if (message) {
    ctx.fillStyle = 'rgba(12, 10, 8, 0.72)';
    const w = ctx.measureText(message).width + 28;
    roundRect(ctx, 14, 138, w, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(message, 28, 152);
  }
}

/** The day/night dial: a small pill at the top centre with a sun/moon and clock. */
export function drawDayDial(ctx, game) {
  const cx = VIEW_W / 2;
  const w = 216;
  const h = 36;
  const x = cx - w / 2;
  const y = 12;
  ctx.fillStyle = 'rgba(12, 10, 8, 0.72)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = game.isNight ? '#8b93b8' : '#ffb347';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();
  const iconX = x + 24;
  const iconY = y + h / 2;
  if (game.isNight) {
    ctx.fillStyle = '#e8ecff';
    ctx.beginPath();
    ctx.arc(iconX, iconY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8b93b8';
    ctx.beginPath();
    ctx.arc(iconX - 3, iconY - 2, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(iconX, iconY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(iconX + Math.cos(a) * 12, iconY + Math.sin(a) * 12);
      ctx.lineTo(iconX + Math.cos(a) * 16, iconY + Math.sin(a) * 16);
      ctx.stroke();
    }
  }
  const hour = Math.floor(6 + game.timeOfDay * 24) % 24;
  ctx.fillStyle = '#fff8ec';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${game.isNight ? 'NIGHT' : 'DAY'} ${String(hour).padStart(2, '0')}:00`, cx + 12, iconY + 1);
  // Thin cycle-progress bar under the label.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x + 44, y + h - 7, w - 56, 3);
  ctx.fillStyle = game.isNight ? '#8b93b8' : '#ffb347';
  ctx.fillRect(x + 44, y + h - 7, (w - 56) * game.timeOfDay, 3);
  ctx.textAlign = 'left';
}

/** Bottom-centre hotbar: five slots, icons drawn from the same shapes as the world. */
export function drawHotbar(ctx, player) {
  const slotSize = 56;
  const gap = 8;
  const total = player.inventory.length * slotSize + (player.inventory.length - 1) * gap;
  const startX = (VIEW_W - total) / 2;
  const y = VIEW_H - slotSize - 32;
  for (let i = 0; i < player.inventory.length; i += 1) {
    const slot = player.inventory[i];
    const def = SLOT_DEFS[i];
    const x = startX + i * (slotSize + gap);
    const selected = i === player.selectedSlot;
    ctx.fillStyle = selected ? 'rgba(255, 179, 71, 0.92)' : 'rgba(12, 10, 8, 0.78)';
    roundRect(ctx, x, y, slotSize, slotSize, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#fff8ec' : '#5a4632';
    ctx.lineWidth = selected ? 3 : 2;
    roundRect(ctx, x, y, slotSize, slotSize, 8);
    ctx.stroke();
    drawSlotIcon(ctx, def.id, x + slotSize / 2, y + 24);
    ctx.fillStyle = selected ? '#1a1208' : '#fff8ec';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(String(slot.count), x + slotSize - 7, y + slotSize - 8);
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${i + 1}`, x + 9, y + 13);
    ctx.fillText(def.name.toUpperCase(), x + slotSize / 2, y + slotSize + 14);
    ctx.textAlign = 'left';
  }
}

/** The little icon for one inventory slot. */
export function drawSlotIcon(ctx, id, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  if (id === 'wood') {
    ctx.fillStyle = '#8a5a28';
    ctx.fillRect(-9, -7, 18, 7);
    ctx.fillStyle = '#b07a3e';
    ctx.fillRect(-9, 0, 18, 7);
    ctx.fillStyle = '#e8b06a';
    ctx.fillRect(7, -7, 3, 14);
  } else if (id === 'stone') {
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath();
    ctx.moveTo(-9, 6);
    ctx.lineTo(-4, -8);
    ctx.lineTo(6, -7);
    ctx.lineTo(10, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c8d0d8';
    ctx.beginPath();
    ctx.moveTo(-4, -8);
    ctx.lineTo(6, -7);
    ctx.lineTo(2, 0);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'berry') {
    ctx.fillStyle = '#e5484d';
    ctx.beginPath();
    ctx.arc(-4, 2, 6, 0, Math.PI * 2);
    ctx.arc(5, -2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9a9a';
    ctx.beginPath();
    ctx.arc(-6, 0, 2, 0, Math.PI * 2);
    ctx.arc(3, -4, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'meat') {
    ctx.fillStyle = '#d97b6c';
    ctx.beginPath();
    ctx.ellipse(0, 1, 10, 6, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f2e8d8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.lineTo(13, -9);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#f2a541';
    ctx.beginPath();
    ctx.ellipse(0, 1, 10, 6, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4a12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -2);
    ctx.lineTo(8, 3);
    ctx.stroke();
  }
  ctx.restore();
}

/** The craft menu panel (right side): recipes, costs, and what you can afford. */
export function drawCraftMenu(ctx, player, crafting) {
  const x = VIEW_W - 330;
  const y = 110;
  const w = 316;
  const h = 34 + RECIPES.length * 74;
  ctx.fillStyle = 'rgba(12, 10, 8, 0.86)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('CRAFT  [C] close', x + 16, y + 24);
  RECIPES.forEach((recipe, i) => {
    const ry = y + 34 + i * 74;
    const afford = canAfford(player, recipe);
    ctx.fillStyle = afford ? 'rgba(255, 179, 71, 0.16)' : 'rgba(255, 255, 255, 0.05)';
    roundRect(ctx, x + 10, ry + 4, w - 20, 64, 8);
    ctx.fill();
    ctx.fillStyle = afford ? '#fff8ec' : '#9a8f80';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`[${recipe.key}] ${recipe.name}`, x + 20, ry + 24);
    ctx.font = '12px monospace';
    ctx.fillStyle = '#d8c9b0';
    ctx.fillText(recipe.desc, x + 20, ry + 42);
    ctx.fillStyle = afford ? '#7ec850' : '#e5484d';
    ctx.font = 'bold 12px monospace';
    const costText = recipe.cost.map((c) => `${c.n} ${c.id}`).join(' + ');
    ctx.fillText(afford ? `✓ ${costText}` : `✗ need ${costText}`, x + 20, ry + 58);
  });
}

/** Bottom-left controls reminder. */
export function drawControlsHint(ctx) {
  ctx.fillStyle = 'rgba(12, 10, 8, 0.6)';
  roundRect(ctx, 14, VIEW_H - 44, 400, 28, 8);
  ctx.fill();
  ctx.fillStyle = '#e8dcc8';
  ctx.font = '12px monospace';
  ctx.fillText('WASD move  •  Click chop & fight  •  C craft  •  F cook', 24, VIEW_H - 26);
}
