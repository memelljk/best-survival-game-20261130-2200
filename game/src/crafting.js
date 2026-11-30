// Crafting for EMBERFALL: gather by day, spend it on the things that keep you
// alive at night. Every recipe is a trade: wood and stone for safety and light.
import { takeItem, countOf, SLOT_WOOD, SLOT_STONE, SLOT_BERRY, SLOT_MEAT, SLOT_COOKED } from './player.js';
import { addFloater } from './world.js';

export const RECIPE_CAMPFIRE = 'campfire';
export const RECIPE_TORCH = 'torch';
export const RECIPE_WALL = 'wall';
export const RECIPE_BANDAGE = 'bandage';

export const RECIPES = [
  { id: RECIPE_CAMPFIRE, name: 'Campfire', desc: 'Light + warmth. Wolves fear it.', cost: [{ id: SLOT_WOOD, n: 5 }, { id: SLOT_STONE, n: 3 }], key: '1' },
  { id: RECIPE_TORCH, name: 'Torch', desc: 'Carry light with you at night.', cost: [{ id: SLOT_WOOD, n: 2 }, { id: SLOT_BERRY, n: 1 }], key: '2' },
  { id: RECIPE_WALL, name: 'Wooden wall', desc: 'Blocks wolves. Place at your feet.', cost: [{ id: SLOT_WOOD, n: 4 }], key: '3' },
  { id: RECIPE_BANDAGE, name: 'Berry bandage', desc: 'Heal 25 health right now.', cost: [{ id: SLOT_BERRY, n: 3 }], key: '4' },
];

export function createCrafting() {
  return { menuOpen: false, torchLit: false, message: '', messageLife: 0 };
}

/** True when the player can afford `recipe` right now. */
export function canAfford(player, recipe) {
  return recipe.cost.every((c) => countOf(player, c.id) >= c.n);
}

/** Spend the cost of `recipe`; false when the player cannot afford it. */
export function payCost(player, recipe) {
  if (!canAfford(player, recipe)) return false;
  for (const c of recipe.cost) takeItem(player, c.id, c.n);
  return true;
}

/**
 * Build `recipe` at the player's feet. Returns a message for the HUD toast.
 * Campfires and walls are placed in the world; the torch is carried; the
 * bandage heals at once.
 */
export function craftRecipe(crafting, recipeId, player, world, audio) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return null;
  if (!payCost(player, recipe)) {
    audio.deny();
    return 'Not enough resources!';
  }
  if (recipeId === RECIPE_CAMPFIRE) {
    const fx = player.x + player.facing * 44;
    const fy = player.y + 30;
    world.campfires.push({ x: fx, y: fy, flame: 0 });
    addFloater(world, fx, fy - 34, 'CAMPFIRE BUILT!', '#ffb347');
    audio.fire();
    return 'Campfire built — its light keeps wolves away';
  }
  if (recipeId === RECIPE_WALL) {
    const wx = player.x + player.facing * 44;
    const wy = player.y + 30;
    world.walls.push({ x: wx, y: wy });
    addFloater(world, wx, wy - 30, 'WALL BUILT!', '#d8c49a');
    audio.craft();
    return 'Wooden wall raised';
  }
  if (recipeId === RECIPE_TORCH) {
    crafting.torchLit = true;
    audio.craft();
    return 'Torch lit — you carry the light now';
  }
  if (recipeId === RECIPE_BANDAGE) {
    player.health = Math.min(player.maxHealth, player.health + 25);
    audio.eat();
    return 'Bandage applied  +25 health';
  }
  return null;
}

/** Cook one raw meat at a nearby campfire into cooked meat. */
export function cookMeat(player, world, audio) {
  if (countOf(player, SLOT_MEAT) < 1) return 'No raw meat to cook';
  let near = false;
  for (const fire of world.campfires) {
    const dx = fire.x - player.x;
    const dy = fire.y - player.y;
    if (dx * dx + dy * dy < 110 * 110) { near = true; break; }
  }
  if (!near) return 'Stand by a campfire to cook';
  takeItem(player, SLOT_MEAT, 1);
  const slot = player.inventory.find((s) => s.id === SLOT_COOKED);
  slot.count += 1;
  audio.cook();
  return 'Cooked meat!  +38 hunger when eaten';
}
