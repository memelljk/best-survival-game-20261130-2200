// The wolves of EMBERFALL: they prowl in at nightfall, circle a campfire's
// light instead of charging through it, and hunt the player in the dark.
import { clamp, distance, mulberry32, randomInt } from './random.js';
import { WORLD_WIDTH, WORLD_HEIGHT, isWalkable, nearestCampfire } from './world.js';
import { hurtPlayer, giveItem, SLOT_MEAT } from './player.js';
import { addFloater } from './world.js';

export const WOLF_RADIUS = 18;
export const WOLF_SPEED = 132;
export const WOLF_DAMAGE = 9;
export const WOLF_ATTACK_COOLDOWN = 0.9;
export const CAMPFIRE_SAFE_RADIUS = 150;

export function createWolfPack() {
  return { wolves: [], spawnTimer: 0, growled: false };
}

/** Spawn `count` wolves at the map edge, away from the player. */
export function spawnWolves(pack, player, count, seed) {
  const random = mulberry32(seed);
  for (let i = 0; i < count; i += 1) {
    const side = randomInt(random, 0, 3);
    let x;
    let y;
    if (side === 0) { x = randomInt(random, 60, WORLD_WIDTH - 60); y = 60; }
    else if (side === 1) { x = randomInt(random, 60, WORLD_WIDTH - 60); y = WORLD_HEIGHT - 60; }
    else if (side === 2) { x = 60; y = randomInt(random, 60, WORLD_HEIGHT - 60); }
    else { x = WORLD_WIDTH - 60; y = randomInt(random, 60, WORLD_HEIGHT - 60); }
    // Never drop a wolf on top of the player.
    if (distance(x, y, player.x, player.y) < 420) {
      x = clamp(player.x + (x < player.x ? -520 : 520), 60, WORLD_WIDTH - 60);
      y = clamp(player.y + (y < player.y ? -420 : 420), 60, WORLD_HEIGHT - 60);
    }
    pack.wolves.push({
      x,
      y,
      health: 100,
      maxHealth: 100,
      attackCooldown: 0,
      flash: 0,
      state: 'hunt',
      circleDir: random() < 0.5 ? -1 : 1,
      circleAngle: random() * Math.PI * 2,
      animPhase: random() * Math.PI * 2,
    });
  }
}

/**
 * Move every wolf: chase the player, but circle the campfire's glow instead of
 * walking through it; bite when close. Returns true when the player dies.
 */
export function updateWolves(pack, player, world, dt, audio, isNight) {
  let playerDied = false;
  for (let i = pack.wolves.length - 1; i >= 0; i -= 1) {
    const wolf = pack.wolves[i];
    if (wolf.health <= 0) {
      giveItem(player, SLOT_MEAT, 2);
      player.kills += 1;
      addFloater(world, wolf.x, wolf.y - 30, '+2 RAW MEAT', '#e89a8a');
      audio.wolfDie();
      pack.wolves.splice(i, 1);
      continue;
    }
    if (wolf.flash > 0) wolf.flash -= dt * 3;
    if (wolf.attackCooldown > 0) wolf.attackCooldown -= dt;
    wolf.animPhase += dt * 9;
    const d = distance(wolf.x, wolf.y, player.x, player.y);
    const fire = nearestCampfire(world, wolf.x, wolf.y, CAMPFIRE_SAFE_RADIUS + 40);
    const playerNearFire = fire && distance(player.x, player.y, fire.x, fire.y) < CAMPFIRE_SAFE_RADIUS;
    let tx = player.x;
    let ty = player.y;
    if (playerNearFire && d < CAMPFIRE_SAFE_RADIUS + 60) {
      // Circle the firelight, snarling, instead of charging through the flames.
      wolf.state = 'circle';
      wolf.circleAngle += wolf.circleDir * dt * 0.9;
      tx = fire.x + Math.cos(wolf.circleAngle) * (CAMPFIRE_SAFE_RADIUS + 24);
      ty = fire.y + Math.sin(wolf.circleAngle) * (CAMPFIRE_SAFE_RADIUS + 24);
    } else {
      wolf.state = 'hunt';
    }
    const dx = tx - wolf.x;
    const dy = ty - wolf.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = wolf.state === 'circle' ? WOLF_SPEED * 0.7 : WOLF_SPEED;
    const nx = wolf.x + (dx / len) * speed * dt;
    const ny = wolf.y + (dy / len) * speed * dt;
    if (isWalkable(world, nx, wolf.y)) wolf.x = clamp(nx, 20, WORLD_WIDTH - 20);
    if (isWalkable(world, wolf.x, ny)) wolf.y = clamp(ny, 20, WORLD_HEIGHT - 20);
    if (d < 34 && wolf.attackCooldown <= 0) {
      wolf.attackCooldown = WOLF_ATTACK_COOLDOWN;
      if (hurtPlayer(player, WOLF_DAMAGE, audio)) playerDied = true;
    }
  }
  // Daybreak scatters the pack: surviving wolves flee to the treeline.
  if (!isNight && pack.wolves.length > 0) {
    for (const wolf of pack.wolves) {
      wolf.state = 'flee';
    }
  }
  return playerDied;
}
