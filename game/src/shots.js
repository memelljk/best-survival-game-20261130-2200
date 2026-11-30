// The screenshot scenes behind ?shot=day|craft|night|dawn. Each one stages the
// real game — same world seed, same rules — into a fixed moment, then lets the
// normal loop draw it: a tree mid-chop at noon, the craft menu at dusk, wolves
// circling the campfire at night, and a rainy dawn on day two.
import { WORLD_SEED, createWorld, addFloater } from './world.js';
import { createPlayer, giveItem, SLOT_WOOD, SLOT_STONE, SLOT_BERRY, SLOT_MEAT, SLOT_COOKED } from './player.js';
import { createWolfPack } from './enemies.js';
import { createCrafting } from './crafting.js';
import { SCREEN_PLAY } from './render.js';

/** Place the player at a clearing and return the fresh game pieces. */
function freshPieces() {
  const world = createWorld(WORLD_SEED);
  const player = createPlayer(world);
  return { world, player, pack: createWolfPack(), crafting: createCrafting() };
}

/** Put a gatherable tree right in front of the player, already half-chopped. */
function stageTreeInReach(game) {
  const { world, player } = game;
  const tree = world.nodes.find((n) => n.kind === 'tree');
  if (!tree) return;
  tree.x = player.x + 52;
  tree.y = player.y - 10;
  tree.hitsLeft = 2;
  tree.maxHits = 3;
}

/** Build a campfire just ahead of the player and light the scene around it. */
function stageCampfire(game) {
  const { world, player } = game;
  world.campfires.push({ x: player.x + 70, y: player.y + 46, flame: 0 });
}

/** Drop wolves at fixed offsets from the player, circling the firelight. */
function stageWolves(game, offsets) {
  for (const [dx, dy] of offsets) {
    game.pack.wolves.push({
      x: game.player.x + dx,
      y: game.player.y + dy,
      health: 100,
      maxHealth: 100,
      attackCooldown: 0,
      flash: 0,
      state: 'hunt',
      circleDir: dx > 0 ? -1 : 1,
      circleAngle: Math.atan2(dy, dx),
      animPhase: 1.2,
    });
  }
}

/**
 * Stage `game` into the named scene and return it. The loop then draws the
 * frame the screenshot takes; nothing here draws anything itself.
 */
export function stageShot(name, game) {
  const pieces = freshPieces();
  game.world = pieces.world;
  game.player = pieces.player;
  game.pack = pieces.pack;
  game.crafting = pieces.crafting;
  game.screen = SCREEN_PLAY;
  game.raining = false;
  game.banner = '';
  game.bannerLife = 0;
  game.message = '';
  const player = game.player;

  if (name === 'craft') {
    game.cycleT = 0.56;
    game.day = 1;
    giveItem(player, SLOT_WOOD, 6);
    giveItem(player, SLOT_STONE, 4);
    giveItem(player, SLOT_BERRY, 5);
    player.hunger = 74;
    player.health = 92;
    stageCampfire(game);
    stageTreeInReach(game);
    game.crafting.menuOpen = true;
    game.message = 'Dusk — build before dark!';
    return game;
  }
  if (name === 'night') {
    game.cycleT = 0.78;
    game.day = 1;
    giveItem(player, SLOT_WOOD, 8);
    giveItem(player, SLOT_STONE, 5);
    giveItem(player, SLOT_BERRY, 4);
    giveItem(player, SLOT_MEAT, 2);
    player.health = 71;
    player.hunger = 58;
    player.stamina = 82;
    game.crafting.torchLit = true;
    stageCampfire(game);
    stageWolves(game, [[-160, -95], [175, -55], [130, 145]]);
    game.banner = 'NIGHT 1 — THE WOLVES HUNT';
    game.bannerLife = 3;
    game.message = 'Stay in the firelight!';
    addFloater(game.world, player.x, player.y - 44, 'HOLD THE LIGHT!', '#ffb347');
    return game;
  }
  if (name === 'dawn') {
    game.cycleT = 0.02;
    game.day = 2;
    giveItem(player, SLOT_WOOD, 11);
    giveItem(player, SLOT_STONE, 7);
    giveItem(player, SLOT_BERRY, 6);
    giveItem(player, SLOT_MEAT, 2);
    giveItem(player, SLOT_COOKED, 1);
    player.health = 88;
    player.hunger = 66;
    player.kills = 2;
    player.gathered = 19;
    game.raining = true;
    stageCampfire(game);
    stageWolves(game, [[-320, -180], [340, -140]]);
    game.pack.wolves[0].state = 'flee';
    game.pack.wolves[1].state = 'flee';
    game.pack.wolves[0].health = 32;
    game.banner = 'DAY 2 — YOU SURVIVED THE NIGHT';
    game.bannerLife = 3;
    game.message = 'Rain at dawn — cook the meat, rebuild, gather';
    addFloater(game.world, player.x + 70, player.y - 10, '+2 RAW MEAT', '#e89a8a');
    return game;
  }
  // Default: 'day' — bright noon, mid-chop, HUD and hotbar full of the morning's work.
  game.cycleT = 0.3;
  game.day = 1;
  giveItem(player, SLOT_WOOD, 4);
  giveItem(player, SLOT_STONE, 2);
  giveItem(player, SLOT_BERRY, 3);
  player.hunger = 86;
  stageTreeInReach(game);
  addFloater(game.world, player.x + 52, player.y - 78, '+1 WOOD', '#e8b06a');
  game.message = 'Chop the pine — wood for a campfire';
  return game;
}
