// The survivor: movement, stamina, hunger, health and the 5-slot hotbar.
// Inventory is a small fixed array so the HUD always shows the same five slots.
import { clamp, distance } from './random.js';
import { WORLD_WIDTH, WORLD_HEIGHT, isWalkable, nearestNode, nearestCampfire, addFloater, NODE_TREE, NODE_ROCK, NODE_BERRY } from './world.js';

export const SLOT_WOOD = 'wood';
export const SLOT_STONE = 'stone';
export const SLOT_BERRY = 'berry';
export const SLOT_MEAT = 'meat';
export const SLOT_COOKED = 'cooked';

export const SLOT_DEFS = [
  { id: SLOT_WOOD, name: 'Wood', color: '#b07a3e' },
  { id: SLOT_STONE, name: 'Stone', color: '#9aa3ad' },
  { id: SLOT_BERRY, name: 'Berry', color: '#e5484d' },
  { id: SLOT_MEAT, name: 'Raw meat', color: '#d97b6c' },
  { id: SLOT_COOKED, name: 'Cooked meat', color: '#f2a541' },
];

export const PLAYER_RADIUS = 16;
export const ATTACK_RANGE = 62;
export const ATTACK_COOLDOWN = 0.38;

export function createPlayer(world) {
  return {
    x: world.spawn.x,
    y: world.spawn.y,
    vx: 0,
    vy: 0,
    facing: 1,
    moving: false,
    health: 100,
    maxHealth: 100,
    hunger: 100,
    maxHunger: 100,
    stamina: 100,
    maxStamina: 100,
    attackCooldown: 0,
    swing: 0,
    hurtFlash: 0,
    inventory: [
      { id: SLOT_WOOD, count: 0 },
      { id: SLOT_STONE, count: 0 },
      { id: SLOT_BERRY, count: 0 },
      { id: SLOT_MEAT, count: 0 },
      { id: SLOT_COOKED, count: 0 },
    ],
    selectedSlot: 0,
    daysSurvived: 1,
    kills: 0,
    gathered: 0,
  };
}

/** How many of `slotId` the player carries. */
export function countOf(player, slotId) {
  const slot = player.inventory.find((s) => s.id === slotId);
  return slot ? slot.count : 0;
}

/** Add `amount` of `slotId` to the hotbar. */
export function giveItem(player, slotId, amount) {
  const slot = player.inventory.find((s) => s.id === slotId);
  if (slot) slot.count += amount;
}

/** Remove `amount` of `slotId`; returns false when the player cannot afford it. */
export function takeItem(player, slotId, amount) {
  const slot = player.inventory.find((s) => s.id === slotId);
  if (!slot || slot.count < amount) return false;
  slot.count -= amount;
  return true;
}

/** Eat the selected food slot (berry or cooked meat); returns a message or null. */
export function eatSelected(player) {
  const slot = player.inventory[player.selectedSlot];
  if (!slot) return null;
  if (slot.id === SLOT_BERRY && slot.count > 0) {
    slot.count -= 1;
    player.hunger = clamp(player.hunger + 14, 0, player.maxHunger);
    player.health = clamp(player.health + 3, 0, player.maxHealth);
    return 'Ate a berry  +14 hunger';
  }
  if (slot.id === SLOT_COOKED && slot.count > 0) {
    slot.count -= 1;
    player.hunger = clamp(player.hunger + 38, 0, player.maxHunger);
    player.health = clamp(player.health + 10, 0, player.maxHealth);
    return 'Ate cooked meat  +38 hunger';
  }
  if (slot.id === SLOT_MEAT && slot.count > 0) {
    slot.count -= 1;
    player.hunger = clamp(player.hunger + 8, 0, player.maxHunger);
    player.health = clamp(player.health - 4, 0, player.maxHealth);
    return 'Ate raw meat... -4 health';
  }
  return null;
}

/**
 * Move the player with WASD, drain stamina while sprinting, drain hunger over
 * time, and slowly heal while well fed. Returns nothing; the loop reads input.
 */
export function updatePlayer(player, input, world, dt, audio) {
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(mx, my);
  if (len > 0) { mx /= len; my /= len; }
  const sprinting = input.sprint && player.stamina > 1 && len > 0;
  const speed = sprinting ? 235 : 150;
  const nx = player.x + mx * speed * dt;
  const ny = player.y + my * speed * dt;
  if (isWalkable(world, nx, player.y)) player.x = clamp(nx, 20, WORLD_WIDTH - 20);
  if (isWalkable(world, player.x, ny)) player.y = clamp(ny, 20, WORLD_HEIGHT - 20);
  player.moving = len > 0;
  if (mx !== 0) player.facing = mx > 0 ? 1 : -1;
  if (sprinting) player.stamina = Math.max(0, player.stamina - 26 * dt);
  else player.stamina = Math.min(player.maxStamina, player.stamina + 13 * dt);
  player.hunger = Math.max(0, player.hunger - 0.55 * dt);
  if (player.hunger <= 0) player.health = Math.max(0, player.health - 2.2 * dt);
  else if (player.hunger > 55 && player.health < player.maxHealth) {
    player.health = Math.min(player.maxHealth, player.health + 1.6 * dt);
  }
  if (player.attackCooldown > 0) player.attackCooldown -= dt;
  if (player.swing > 0) player.swing -= dt * 3.2;
  if (player.hurtFlash > 0) player.hurtFlash -= dt * 2.5;
  if (input.wheelDelta !== 0) {
    const dir = input.wheelDelta > 0 ? 1 : -1;
    player.selectedSlot = (player.selectedSlot + dir + player.inventory.length) % player.inventory.length;
  }
  return sprinting;
}

/**
 * Swing the axe at the mouse: hit the nearest node in range for wood, stone or
 * berries, or strike a wolf. Returns the node hit (or null) for sound/feedback.
 */
export function playerAttack(player, world, wolves, mouseWorldX, mouseWorldY, audio) {
  if (player.attackCooldown > 0) return null;
  player.attackCooldown = ATTACK_COOLDOWN;
  player.swing = 1;
  const aimX = mouseWorldX - player.x;
  const aimY = mouseWorldY - player.y;
  const aimLen = Math.hypot(aimX, aimY) || 1;
  const targetX = player.x + (aimX / aimLen) * 40;
  const targetY = player.y + (aimY / aimLen) * 40;
  const node = nearestNode(world, targetX, targetY, ATTACK_RANGE);
  if (node) {
    node.hitsLeft -= 1;
    node.shake = 1;
    audio.chop();
    if (node.hitsLeft <= 0) {
      const index = world.nodes.indexOf(node);
      if (index !== -1) world.nodes.splice(index, 1);
      if (node.kind === NODE_TREE) {
        giveItem(player, SLOT_WOOD, 3);
        player.gathered += 3;
        addFloater(world, node.x, node.y - 30, '+3 WOOD', '#e8b06a');
      } else if (node.kind === NODE_ROCK) {
        giveItem(player, SLOT_STONE, 3);
        player.gathered += 3;
        addFloater(world, node.x, node.y - 30, '+3 STONE', '#cfd6dd');
      } else {
        giveItem(player, SLOT_BERRY, 2);
        player.gathered += 2;
        addFloater(world, node.x, node.y - 30, '+2 BERRY', '#ff7a7a');
      }
      audio.pickup();
    } else {
      addFloater(world, node.x, node.y - 30, node.kind === NODE_TREE ? 'CHOP!' : node.kind === NODE_ROCK ? 'CRACK!' : 'PICK!', '#ffffff');
    }
    return node;
  }
  // No node in range: swing at a wolf instead.
  let hitWolf = null;
  let bestDist = ATTACK_RANGE + 18;
  for (const wolf of wolves) {
    const d = distance(player.x, player.y, wolf.x, wolf.y);
    if (d < bestDist) { hitWolf = wolf; bestDist = d; }
  }
  if (hitWolf) {
    hitWolf.health -= 34;
    hitWolf.flash = 1;
    hitWolf.x += ((hitWolf.x - player.x) / (bestDist || 1)) * 14;
    hitWolf.y += ((hitWolf.y - player.y) / (bestDist || 1)) * 14;
    audio.chop();
    addFloater(world, hitWolf.x, hitWolf.y - 26, 'HIT!', '#ffd166');
    return hitWolf;
  }
  return null;
}

/** Damage the player; returns true when this blow kills them. */
export function hurtPlayer(player, amount, audio) {
  player.health = Math.max(0, player.health - amount);
  player.hurtFlash = 1;
  if (audio) audio.hurt();
  return player.health <= 0;
}

/** True when the player stands close enough to a campfire to cook or feel safe. */
export function nearCampfire(world, player) {
  return nearestCampfire(world, player.x, player.y, 110) !== null;
}
