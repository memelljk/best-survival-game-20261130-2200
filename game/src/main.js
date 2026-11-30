// EMBERFALL — gather by day, craft a campfire, survive the wolves at night.
// The game loop: input, day/night clock, weather, wolves, crafting, and the
// camera that follows the survivor. A ?shot=day|craft|night|dawn query stages
// one fixed scene for screenshots instead of starting at the title screen.
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { WORLD_SEED, WORLD_WIDTH, WORLD_HEIGHT, createWorld, updateFloaters } from './world.js';
import { createPlayer, updatePlayer, playerAttack, eatSelected, nearCampfire, SLOT_MEAT } from './player.js';
import { createWolfPack, spawnWolves, updateWolves } from './enemies.js';
import { createCrafting, craftRecipe, cookMeat, RECIPES } from './crafting.js';
import { renderGame, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { VIEW_W, VIEW_H } from './hud.js';
import { stageShot } from './shots.js';
import { clamp } from './random.js';

export const DAY_LENGTH = 96;
export const NIGHT_LENGTH = 64;
export const DAY_FRACTION = DAY_LENGTH / (DAY_LENGTH + NIGHT_LENGTH);
export const WOLF_BASE_COUNT = 2;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();

function createGame() {
  const world = createWorld(WORLD_SEED);
  return {
    world,
    player: createPlayer(world),
    pack: createWolfPack(),
    crafting: createCrafting(),
    screen: SCREEN_TITLE,
    time: 0,
    cycleT: 0.22,
    timeOfDay: 0.22,
    day: 1,
    isNight: false,
    wasNight: false,
    raining: false,
    rainTimer: 40,
    rainDrops: [],
    camX: 0,
    camY: 0,
    banner: '',
    bannerLife: 0,
    message: '',
    messageLife: 0,
    shotMode: false,
  };
}

let game = createGame();

// Rain is one shared set of drops, recycled as they fall past the screen.
for (let i = 0; i < 90; i += 1) {
  game.rainDrops.push({ x: Math.random() * VIEW_W, y: Math.random() * VIEW_H });
}

function showBanner(game, text, seconds) {
  game.banner = text;
  game.bannerLife = seconds;
}

function showMessage(game, text, seconds) {
  game.message = text;
  game.messageLife = seconds || 3.5;
}

/** Night falls: the pack arrives. Dawn breaks: the pack scatters. */
function onCycleChange(game) {
  if (game.isNight && !game.wasNight) {
    const count = WOLF_BASE_COUNT + game.day;
    spawnWolves(game.pack, game.player, count, WORLD_SEED + game.day * 101);
    showBanner(game, `NIGHT ${game.day} — THE WOLVES HUNT`, 4);
    audio.nightfall();
    audio.growl();
  } else if (!game.isNight && game.wasNight) {
    game.day += 1;
    game.player.daysSurvived = game.day;
    game.pack.wolves.length = 0;
    showBanner(game, `DAY ${game.day} — YOU SURVIVED THE NIGHT`, 4);
  }
  game.wasNight = game.isNight;
}

function resetGame() {
  game = createGame();
  game.screen = SCREEN_PLAY;
  for (let i = 0; i < 90; i += 1) {
    game.rainDrops.push({ x: Math.random() * VIEW_W, y: Math.random() * VIEW_H });
  }
}

function updateCamera(game) {
  const targetX = clamp(game.player.x - VIEW_W / 2, 0, WORLD_WIDTH - VIEW_W);
  const targetY = clamp(game.player.y - VIEW_H / 2, 0, WORLD_HEIGHT - VIEW_H);
  game.camX += (targetX - game.camX) * 0.12;
  game.camY += (targetY - game.camY) * 0.12;
}

function handleKeys(game) {
  const player = game.player;
  if (input.wasPressed('KeyC')) {
    game.crafting.menuOpen = !game.crafting.menuOpen;
    audio.unlock();
  }
  if (input.wasPressed('KeyF')) {
    const result = cookMeat(player, game.world, audio);
    if (result) showMessage(game, result);
  }
  if (input.wasPressed('KeyE')) {
    const result = eatSelected(player);
    if (result) {
      audio.eat();
      showMessage(game, result);
    }
  }
  if (game.crafting.menuOpen) {
    for (const recipe of RECIPES) {
      if (input.wasPressed(`Digit${recipe.key}`)) {
        const result = craftRecipe(game.crafting, recipe.id, player, game.world, audio);
        if (result) showMessage(game, result);
      }
    }
  } else {
    for (let i = 0; i < 5; i += 1) {
      if (input.wasPressed(`Digit${i + 1}`)) player.selectedSlot = i;
    }
  }
  if (input.wasPressed('KeyM')) {
    audio.muted = !audio.muted;
    showMessage(game, audio.muted ? 'Sound off [M]' : 'Sound on [M]');
  }
}

function step(game, dt) {
  game.time += dt;
  if (game.bannerLife > 0) game.bannerLife -= dt;
  if (game.messageLife > 0) {
    game.messageLife -= dt;
    if (game.messageLife <= 0) game.message = '';
  }
  // The clock: day then night, then the next day.
  const cycleLength = DAY_LENGTH + NIGHT_LENGTH;
  game.cycleT += dt / cycleLength;
  if (game.cycleT >= 1) game.cycleT -= 1;
  game.timeOfDay = game.cycleT;
  game.isNight = game.cycleT >= DAY_FRACTION;
  onCycleChange(game);
  // Weather: rain comes and goes in slow spells.
  game.rainTimer -= dt;
  if (game.rainTimer <= 0) {
    game.raining = !game.raining;
    game.rainTimer = game.raining ? 14 + Math.random() * 10 : 30 + Math.random() * 40;
  }
  updatePlayer(game.player, input, game.world, dt, audio);
  handleKeys(game);
  if (input.attackPressed || input.attackHeld) {
    const mouseWorldX = input.mouseX + game.camX;
    const mouseWorldY = input.mouseY + game.camY;
    playerAttack(game.player, game.world, game.pack.wolves, mouseWorldX, mouseWorldY, audio);
  }
  const died = updateWolves(game.pack, game.player, game.world, dt, audio, game.isNight);
  updateFloaters(game.world, dt);
  updateCamera(game);
  if (died || game.player.health <= 0) {
    game.screen = SCREEN_OVER;
    audio.gameOver();
  }
}

function frame(timestamp) {
  requestAnimationFrame(frame);
  const now = timestamp / 1000;
  if (!frame.last) frame.last = now;
  const dt = clamp(now - frame.last, 0, 0.05);
  frame.last = now;
  if (game.screen === SCREEN_PLAY) step(game, dt);
  else if (game.screen === SCREEN_TITLE) updateCamera(game);
  renderGame(ctx, game);
  if (game.screen === SCREEN_TITLE && (input.mouseClicked || input.wasPressed('Space') || input.wasPressed('Enter'))) {
    audio.unlock();
    game.screen = SCREEN_PLAY;
    showMessage(game, 'Gather wood and stone — build a campfire before night!');
  }
  if (game.screen === SCREEN_OVER && input.wasPressed('KeyR')) resetGame();
  input.endFrame();
  window.__emberfall = game;
  if (!window.__emberfallReady) {
    window.__emberfallReady = true;
  }
}

// Screenshot staging: ?shot=day|craft|night|dawn freezes the clock's story at
// one moment so the shot is the same every run.
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  game.shotMode = true;
  stageShot(shotName, game);
  game.timeOfDay = game.cycleT;
  game.isNight = game.cycleT >= DAY_FRACTION;
  game.wasNight = game.isNight;
  updateCamera(game);
  game.camX = clamp(game.player.x - VIEW_W / 2, 0, WORLD_WIDTH - VIEW_W);
  game.camY = clamp(game.player.y - VIEW_H / 2, 0, WORLD_HEIGHT - VIEW_H);
  // In shot mode the clock and wolves hold still: the frame is the staged one.
  // Only the clock for flicker/rain advances, so popups and banners stay put.
  game.screen = SCREEN_PLAY;
  const frozenStep = step;
  step = () => {
    game.time += 0.016;
  };
  void frozenStep;
}

requestAnimationFrame(frame);
