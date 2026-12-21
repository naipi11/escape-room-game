// data.js — pure game data and deterministic puzzle generation for
// "24 Rooms, 96 Locks, 1 Life Out".
//
// The numbers in the title are literal and countable here: ROOMS has 24
// entries, every room generates exactly LOCKS_PER_ROOM = 4 locks on its exit
// door (24 x 4 = 96 locks in the whole house), and the player has 1 life.
// This module has no DOM access so the logic test can import it in Node.

export const ROOM_COUNT = 24;
export const LOCKS_PER_ROOM = 4;
export const TOTAL_LOCKS = ROOM_COUNT * LOCKS_PER_ROOM; // 96
export const LIVES = 1;
export const TIME_LIMIT_SECONDS = 30 * 60; // generous: 30 minutes for 96 locks
export const ALARM_LIMIT = 5; // five loud mistakes and the house wakes up

export const LOCK_TYPES = ['keypad', 'dial', 'key', 'symbols', 'levers', 'tool'];

export const LOCK_LABELS = {
  keypad: 'KEYPAD',
  dial: 'DIALS',
  key: 'BRASS KEY',
  symbols: 'SYMBOLS',
  levers: 'LEVERS',
  tool: 'MECHANISM',
};

export const SYMBOLS = ['sun', 'moon', 'star', 'diamond', 'wave', 'eye'];
export const SYMBOL_GLYPHS = { sun: '☀', moon: '☾', star: '★', diamond: '◆', wave: '≈', eye: '◉' };
export const LEVER_COLORS = [
  { id: 'red', name: 'RED', hex: '#e5484d' },
  { id: 'blue', name: 'BLUE', hex: '#3e8ef7' },
  { id: 'green', name: 'GREEN', hex: '#46a758' },
  { id: 'gold', name: 'GOLD', hex: '#f5b83d' },
];
export const TOOLS = [
  { id: 'screwdriver', name: 'Screwdriver', verb: 'unscrew the plate' },
  { id: 'oilcan', name: 'Oil Can', verb: 'oil the rusted bolt' },
  { id: 'fuse', name: 'Spare Fuse', verb: 'seat the fuse' },
  { id: 'crank', name: 'Iron Crank', verb: 'crank the winch' },
  { id: 'pliers', name: 'Pliers', verb: 'snip the chain link' },
  { id: 'magnet', name: 'Magnet', verb: 'lift the inner pin' },
];

// 24 uniquely named, uniquely coloured rooms. `props` picks seven searchable
// pieces of furniture per room from the renderer's prop catalogue; `flavor`
// is the one-line mood shown when the room is entered.
export const ROOMS = [
  { name: 'Flooded Boiler Room', wall: '#274b52', wallDark: '#173038', floor: '#3a2e26', accent: '#ffb454', trim: '#0f2229', props: ['pipes', 'painting', 'clock', 'window', 'desk', 'crate', 'plant'], flavor: 'Ankle-deep water. Something drips in perfect time.' },
  { name: 'Moth Conservatory', wall: '#2e5233', wallDark: '#1b3520', floor: '#43331f', accent: '#cdeac0', trim: '#12240f', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'plant', 'crate'], flavor: 'A hundred pale moths turn toward your lantern.' },
  { name: 'Clock Vault', wall: '#4a3a5e', wallDark: '#2e2340', floor: '#33241d', accent: '#ffd166', trim: '#1d1530', props: ['shelf', 'painting', 'clock', 'window', 'safe', 'crate', 'statue'], flavor: 'Every clock shows a different hour. One of them is honest.' },
  { name: 'Velvet Library', wall: '#5e2430', wallDark: '#3c1620', floor: '#3d2817', accent: '#f2c14e', trim: '#2a0e16', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'plant', 'crate'], flavor: 'The books are shelved by the colour of their secrets.' },
  { name: 'Sunken Observatory', wall: '#1f3a5f', wallDark: '#12253f', floor: '#2b2b33', accent: '#9fd8ff', trim: '#0b1828', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'safe', 'crate'], flavor: 'The telescope points down, at something under the floor.' },
  { name: 'Brass Kitchen', wall: '#6b4a1f', wallDark: '#46300f', floor: '#4a3421', accent: '#ffe29a', trim: '#2e1e08', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'crate', 'plant'], flavor: 'Pots hang like bells that must never ring.' },
  { name: 'Paper Aquarium', wall: '#175263', wallDark: '#0e3542', floor: '#2e3b33', accent: '#7fe7dc', trim: '#08222b', props: ['aquarium', 'painting', 'clock', 'window', 'desk', 'plant', 'crate'], flavor: 'Origami fish drift behind real glass. One is watching.' },
  { name: 'Marble Bathhouse', wall: '#5b6b73', wallDark: '#3a464d', floor: '#4d4a42', accent: '#bfe3ea', trim: '#273138', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'plant', 'statue'], flavor: 'Steam curls from a bath nobody filled.' },
  { name: 'Candle Chapel', wall: '#4d3b2a', wallDark: '#30241a', floor: '#38281a', accent: '#ffc46b', trim: '#1f150d', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'statue', 'crate'], flavor: 'Nine hundred candles, all lit, none melting.' },
  { name: 'Gear Workshop', wall: '#3f4a3a', wallDark: '#28301f', floor: '#3a2f22', accent: '#f0a35e', trim: '#1a2113', props: ['pipes', 'painting', 'clock', 'window', 'desk', 'safe', 'crate'], flavor: 'A machine in the corner is slowly unscrewing itself.' },
  { name: 'Frozen Pantry', wall: '#33566b', wallDark: '#1f3949', floor: '#3c4148', accent: '#cfeeff', trim: '#14242f', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'crate', 'plant'], flavor: 'Your breath fogs. The jars are labelled with dates in the future.' },
  { name: 'Mirror Gallery', wall: '#513a63', wallDark: '#342447', floor: '#2f2438', accent: '#e6c8ff', trim: '#20142e', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'statue', 'plant'], flavor: 'Your reflection is a half-second late, and smiling.' },
  { name: 'Dusty Theatre', wall: '#66282e', wallDark: '#42181d', floor: '#402a1a', accent: '#ffd27a', trim: '#2a0f13', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'crate', 'statue'], flavor: 'The curtain breathes. The seats face the wrong way.' },
  { name: 'Radio Den', wall: '#2f4f4a', wallDark: '#1c332f', floor: '#38301f', accent: '#8ef0c8', trim: '#10201d', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'safe', 'crate'], flavor: 'A radio whispers room numbers, counting down to yours.' },
  { name: 'Jade Tea Room', wall: '#1e5c46', wallDark: '#123b2c', floor: '#3d2f1e', accent: '#b8f1cc', trim: '#0a261c', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'plant', 'crate'], flavor: 'Two cups are poured. One is still warm.' },
  { name: 'Iron Nursery', wall: '#565064', wallDark: '#383243', floor: '#3a3230', accent: '#ffc7d9', trim: '#241f2e', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'crate', 'plant'], flavor: 'A mobile of tiny keys turns above an empty crib.' },
  { name: 'Coral Cellar', wall: '#6e3a4a', wallDark: '#47242f', floor: '#33302e', accent: '#ffb3a0', trim: '#2c151d', props: ['aquarium', 'painting', 'clock', 'window', 'desk', 'crate', 'plant'], flavor: 'The walls grew here. They are still growing.' },
  { name: 'Star Map Attic', wall: '#232c52', wallDark: '#151b36', floor: '#322619', accent: '#ffe9a3', trim: '#0d1124', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'safe', 'crate'], flavor: 'Every star is pinned. One pin is missing, and warm.' },
  { name: 'Velvet Casino', wall: '#14532d', wallDark: '#0c3520', floor: '#3d2a18', accent: '#ffd166', trim: '#062315', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'safe', 'statue'], flavor: 'The roulette wheel spins on its own, very slowly.' },
  { name: 'Clockwork Greenhouse', wall: '#3d5a2e', wallDark: '#263b1b', floor: '#40331f', accent: '#d9f99d', trim: '#17250f', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'plant', 'crate'], flavor: 'Brass flowers open when you are not looking.' },
  { name: 'Salt Mine Office', wall: '#6b6257', wallDark: '#453f36', floor: '#4a4038', accent: '#f5e6c8', trim: '#2b261f', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'safe', 'crate'], flavor: 'White crystals creep across the ledger, page by page.' },
  { name: 'Lantern Shrine', wall: '#5c2e1e', wallDark: '#3b1c11', floor: '#38251a', accent: '#ffcf87', trim: '#261007', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'statue', 'plant'], flavor: 'Each lantern holds a name. Yours is the newest.' },
  { name: 'The Upside-Down Study', wall: '#37474f', wallDark: '#222e33', floor: '#2e2a33', accent: '#a5d6f7', trim: '#141c20', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'crate', 'statue'], flavor: 'The furniture is bolted to the ceiling. The rug is not.' },
  { name: 'The Front Door', wall: '#7a4a21', wallDark: '#4f2e12', floor: '#453019', accent: '#ffe6a8', trim: '#331d08', props: ['shelf', 'painting', 'clock', 'window', 'desk', 'plant', 'crate'], flavor: 'Rain on the other side. Real rain. Four locks to freedom.' },
];

// Human names for the searchable furniture, used in clue text.
export const PROP_NAMES = {
  shelf: 'bookshelf',
  painting: 'painting',
  clock: 'grandfather clock',
  window: 'window',
  desk: 'desk',
  safe: 'iron safe',
  plant: 'potted fern',
  crate: 'wooden crate',
  pipes: 'copper pipes',
  statue: 'stone statue',
  aquarium: 'glass aquarium',
};

export const PROP_FLAVOR = {
  shelf: 'Dust, leather bindings, and one book that is only a box.',
  painting: 'The portrait subject is holding a key she did not have yesterday.',
  clock: 'It ticks in a rhythm almost like breathing.',
  window: 'Outside is only more house, lit windows all the way down.',
  desk: 'A drawer of identical pencils, each sharpened to a point.',
  safe: 'Cold iron. Something inside shifts when you lean close.',
  plant: 'The fern leans toward you, hopeful.',
  crate: 'Stencilled: FRAGILE — DO NOT SHAKE THE HOUSE.',
  pipes: 'Warm pipes. One of them hums a low, patient note.',
  statue: 'Its eyes are closed. You are fairly sure they were open.',
  aquarium: 'Paper fish. One of them has your handwriting on it.',
};

// Deterministic PRNG (mulberry32) so ?seed=N always builds the same house.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(rng, list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const digits = (rng, n) => Array.from({ length: n }, () => Math.floor(rng() * 10));

/**
 * Build one room's four locks plus where every clue and item hides.
 * Lock types rotate through the pool of six, so consecutive rooms differ and
 * every type appears in 16 of the 24 rooms. Each lock records its solution
 * and the prop index that carries its clue (hidden in plain sight); key and
 * tool locks also record the prop that hides the item. Pure and seeded.
 */
export function generateRoom(roomIndex, seed) {
  const room = ROOMS[roomIndex];
  const rng = mulberry32((seed ^ Math.imul(roomIndex + 1, 0x9e3779b1)) >>> 0);
  const start = roomIndex % LOCK_TYPES.length;
  const types = Array.from({ length: LOCKS_PER_ROOM }, (_, k) => LOCK_TYPES[(start + k) % LOCK_TYPES.length]);
  const propOrder = shuffled(rng, room.props.map((_, i) => i));
  const clueProps = propOrder.slice(0, LOCKS_PER_ROOM);
  const spareProps = propOrder.slice(LOCKS_PER_ROOM);
  let spareAt = 0;

  const locks = types.map((type, k) => {
    const lock = {
      id: roomIndex * LOCKS_PER_ROOM + k,
      type,
      label: LOCK_LABELS[type],
      clueProp: clueProps[k],
      itemProp: -1,
      item: null,
      solution: null,
      clueText: '',
      hintText: '',
    };
    const clueName = PROP_NAMES[room.props[lock.clueProp]];
    if (type === 'keypad') {
      lock.solution = digits(rng, 4);
      lock.clueText = `Scratched into the ${clueName}, four brass numerals: ${lock.solution.join(' - ')}`;
      lock.hintText = `The keypad code is ${lock.solution.join('')}.`;
    } else if (type === 'dial') {
      lock.solution = digits(rng, 3);
      lock.clueText = `A note pinned to the ${clueName} reads: "Dials, left to right — ${lock.solution.join(' · ')}"`;
      lock.hintText = `Set the dials to ${lock.solution.join(' · ')}.`;
    } else if (type === 'key') {
      lock.item = { id: `key-${roomIndex}`, kind: 'key', name: 'Brass Key' };
      lock.itemProp = spareProps[spareAt++ % spareProps.length];
      lock.solution = lock.item.id;
      lock.clueText = `A scratch on the ${clueName} points across the room: "the key sleeps in the ${PROP_NAMES[room.props[lock.itemProp]]}."`;
      lock.hintText = `Search the ${PROP_NAMES[room.props[lock.itemProp]]} for the Brass Key.`;
    } else if (type === 'symbols') {
      lock.solution = shuffled(rng, SYMBOLS).slice(0, 4);
      lock.clueText = `Painted in a row on the ${clueName}: ${lock.solution.map((s) => SYMBOL_GLYPHS[s]).join('  ')} — press them in that order.`;
      lock.hintText = `Press ${lock.solution.map((s) => SYMBOL_GLYPHS[s]).join(' then ')}.`;
    } else if (type === 'levers') {
      lock.solution = shuffled(rng, LEVER_COLORS.map((c) => c.id));
      const names = lock.solution.map((id) => LEVER_COLORS.find((c) => c.id === id).name);
      lock.clueText = `Four ribbons are tied to the ${clueName}, top to bottom: ${names.join(', ')}. Pull the levers in that order.`;
      lock.hintText = `Pull the levers: ${names.join(' → ')}.`;
    } else if (type === 'tool') {
      const tool = TOOLS[Math.floor(rng() * TOOLS.length)];
      lock.item = { id: `tool-${roomIndex}`, kind: 'tool', tool: tool.id, name: tool.name, verb: tool.verb };
      lock.itemProp = spareProps[spareAt++ % spareProps.length];
      lock.solution = lock.item.id;
      lock.clueText = `Chalked on the ${clueName}: "this mechanism wants a ${tool.name.toLowerCase()} — check the ${PROP_NAMES[room.props[lock.itemProp]]}."`;
      lock.hintText = `Find the ${tool.name} in the ${PROP_NAMES[room.props[lock.itemProp]]}, then use it on the mechanism lock.`;
    }
    return lock;
  });

  return { index: roomIndex, ...room, locks };
}

/** The whole house for a seed: 24 rooms, 96 locks, every one solvable. */
export function generateHouse(seed) {
  return ROOMS.map((_, i) => generateRoom(i, seed));
}
