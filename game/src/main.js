// main.js — game state, input and the loop for
// "24 Rooms, 96 Locks, 1 Life Out".
//
// You are locked in a house of 24 named rooms. Every exit door carries
// exactly four padlocks (96 in total) drawn from six puzzle types: keypad,
// combination dials, brass key, symbol sequence, coloured levers and a
// tool mechanism. Every clue hides in plain sight on the furniture; search
// it, read it, work the lock. One life, thirty minutes of air, and an alarm
// that wakes the house after five loud mistakes.

import {
  ALARM_LIMIT, LIVES, LOCKS_PER_ROOM, PROP_FLAVOR, PROP_NAMES, ROOM_COUNT,
  TIME_LIMIT_SECONDS, TOTAL_LOCKS, generateHouse,
} from './data.js';
import {
  AGAIN_BUTTON, DOOR, H, HUD_BUTTONS, INV_SLOTS, LOCK_POS, OVERLAY, PROP_SLOTS,
  START_BUTTON, W, draw, overlayButtons,
} from './render.js';
import { ensureAudio, isMuted, sfx, toggleMute } from './audio.js';

const params = new URLSearchParams(location.search);
const fixedSeed = params.has('seed') ? Number(params.get('seed')) >>> 0 : null;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;
const statusEl = document.getElementById('status');

const state = {
  mode: 'title',
  seed: fixedSeed ?? 96060,
  house: [],
  room: null,
  roomsState: [],
  inventory: [],
  selectedItemId: null,
  locksLeft: TOTAL_LOCKS,
  timeLeft: TIME_LIMIT_SECONDS,
  elapsed: 0,
  alarm: 0,
  hintsUsed: 0,
  message: 'Four locks on the door. The clues hide in plain sight.',
  messageKind: 'info',
  overlay: null,
  cluePanel: null,
  hover: null,
  doorOpenT: 0,
  doorTimer: 0,
  flash: 0,
  muted: false,
  bestTime: readBest(),
  loseReason: '',
  runCount: 0,
};

function readBest() {
  try {
    const value = Number(localStorage.getItem('escape-room-best'));
    return value > 0 ? value : null;
  } catch {
    return null;
  }
}

function saveBest(seconds) {
  try {
    localStorage.setItem('escape-room-best', String(Math.round(seconds)));
  } catch { /* private mode: the house forgets */ }
}

function freshRoomsState() {
  return state.house.map((room) => ({
    unlocked: room.locks.map(() => false),
    searched: room.props.map(() => false),
  }));
}

function recountLocks() {
  state.locksLeft = state.roomsState.reduce(
    (sum, rs) => sum + rs.unlocked.filter((u) => !u).length, 0,
  );
}

function setMessage(message, kind = 'info') {
  state.message = message;
  state.messageKind = kind;
  if (statusEl) statusEl.textContent = message;
}

function setupRun(seed) {
  state.seed = seed;
  state.house = generateHouse(seed);
  state.roomsState = freshRoomsState();
  state.inventory = [];
  state.selectedItemId = null;
  state.timeLeft = TIME_LIMIT_SECONDS;
  state.elapsed = 0;
  state.alarm = 0;
  state.hintsUsed = 0;
  state.overlay = null;
  state.cluePanel = null;
  state.doorOpenT = 0;
  state.doorTimer = 0;
  state.flash = 0;
  state.loseReason = '';
  enterRoom(0, true);
  recountLocks();
}

function enterRoom(index, silent = false) {
  state.room = state.house[index];
  state.inventory = state.inventory.filter((item) => !item.used && item.roomIndex === index);
  state.selectedItemId = null;
  state.overlay = null;
  state.cluePanel = null;
  state.doorOpenT = 0;
  state.doorTimer = 0;
  if (!silent) {
    setMessage(`Room ${index + 1}: ${state.room.name}. ${state.room.flavor}`);
  }
}

function startGame() {
  ensureAudio();
  state.runCount += 1;
  const seed = fixedSeed ?? (state.runCount === 1 ? state.seed : (Math.random() * 0xffffffff) >>> 0);
  setupRun(seed);
  state.mode = 'playing';
  setMessage(`Room 1: ${state.room.name}. Search the furniture — clues hide in plain sight.`);
  sfx.door();
}

function lose(reason) {
  state.mode = 'lost';
  state.loseReason = reason;
  state.overlay = null;
  state.cluePanel = null;
  sfx.lose();
}

function win() {
  state.mode = 'won';
  state.overlay = null;
  state.cluePanel = null;
  if (!state.bestTime || state.elapsed < state.bestTime) {
    state.bestTime = state.elapsed;
    saveBest(state.elapsed);
  }
  sfx.win();
}

function raiseAlarm(why) {
  state.alarm += 1;
  state.flash = 1;
  state.timeLeft = Math.max(0, state.timeLeft - 30);
  sfx.wrong();
  if (state.alarm >= ALARM_LIMIT) {
    lose('Five loud mistakes. The house woke up, and it was hungry.');
    return true;
  }
  sfx.alarm();
  setMessage(`${why} Alarm ${state.alarm}/${ALARM_LIMIT} — and 30 seconds of air gone.`, 'bad');
  return false;
}

function unlockLock(lockIndex) {
  const roomState = state.roomsState[state.room.index];
  if (roomState.unlocked[lockIndex]) return;
  roomState.unlocked[lockIndex] = true;
  recountLocks();
  state.overlay = null;
  sfx.unlock();
  const remaining = roomState.unlocked.filter((u) => !u).length;
  if (remaining === 0) {
    state.doorTimer = 1.5;
    sfx.door();
    setMessage(
      state.room.index === ROOM_COUNT - 1
        ? 'The last lock falls. Rain, real rain, on your face—'
        : `All four locks open. ${state.locksLeft} to go. Through the door…`,
      'good',
    );
  } else {
    setMessage(`Lock open! ${remaining} left on this door, ${state.locksLeft} in the house.`, 'good');
  }
}

function searchProp(slotIndex) {
  const room = state.room;
  const roomState = state.roomsState[room.index];
  const kind = room.props[slotIndex];
  const wasSearched = roomState.searched[slotIndex];
  roomState.searched[slotIndex] = true;

  const itemLock = room.locks.find((lock) => lock.itemProp === slotIndex && lock.item
    && !state.inventory.some((item) => item.id === lock.item.id));
  if (itemLock) {
    const item = { ...itemLock.item, roomIndex: room.index, used: false };
    state.inventory.push(item);
    state.selectedItemId = item.id;
    sfx.found();
    setMessage(`Found: ${item.name}, hidden in the ${PROP_NAMES[kind]}. Click its lock on the door.`, 'good');
    return;
  }
  const clueLockIndex = room.locks.findIndex(
    (lock, li) => lock.clueProp === slotIndex && !roomState.unlocked[li],
  );
  if (clueLockIndex >= 0) {
    sfx.clue();
    state.cluePanel = room.locks[clueLockIndex].clueText;
    setMessage(`A clue on the ${PROP_NAMES[kind]} — hidden in plain sight.`);
    return;
  }
  sfx.search();
  setMessage(wasSearched
    ? `The ${PROP_NAMES[kind]} has given up its secrets.`
    : PROP_FLAVOR[kind]);
}

function clickLock(lockIndex) {
  const room = state.room;
  const roomState = state.roomsState[room.index];
  const lock = room.locks[lockIndex];
  if (roomState.unlocked[lockIndex]) {
    setMessage('That lock hangs open. One down.');
    return;
  }
  if (lock.type === 'key' || lock.type === 'tool') {
    const item = state.inventory.find((i) => i.id === lock.item.id && !i.used);
    if (item) {
      item.used = true;
      setMessage(lock.type === 'key'
        ? 'The brass key turns with a deep, satisfied clunk.'
        : `You ${lock.item.verb}. The mechanism sighs open.`, 'good');
      unlockLock(lockIndex);
    } else {
      sfx.click();
      const clueName = PROP_NAMES[room.props[lock.clueProp]];
      setMessage(`Locked tight. It wants a ${lock.item.name.toLowerCase()} — check the clue on the ${clueName}.`, 'bad');
    }
    return;
  }
  sfx.click();
  state.overlay = {
    type: lock.type,
    lockIndex,
    entry: [],
    dials: [0, 0, 0],
    progress: [],
  };
}

function overlayAction(id) {
  const overlay = state.overlay;
  if (!overlay) return;
  const lock = state.room.locks[overlay.lockIndex];
  if (id === 'close') {
    state.overlay = null;
    sfx.click();
    return;
  }
  if (overlay.type === 'keypad' && id.startsWith('key:')) {
    const key = id.slice(4);
    if (key === 'C') {
      overlay.entry = [];
      sfx.beep(1);
    } else if (key === '⏎') {
      submitKeypad();
    } else if (overlay.entry.length < 4) {
      overlay.entry.push(Number(key));
      sfx.beep(Number(key));
      if (overlay.entry.length === 4) submitKeypad();
    }
    return;
  }
  if (overlay.type === 'dial') {
    if (id === 'dial-submit') {
      if (overlay.dials.every((v, i) => v === lock.solution[i])) unlockLock(overlay.lockIndex);
      else if (!raiseAlarm('The dials grind and refuse.')) { /* keep trying */ }
      return;
    }
    const [kind, indexText] = id.split(':');
    const i = Number(indexText);
    const delta = kind === 'dial-down' ? 9 : 1;
    overlay.dials[i] = (overlay.dials[i] + delta) % 10;
    sfx.dialTick();
    return;
  }
  if (overlay.type === 'symbols' && id.startsWith('symbol:')) {
    const symbol = id.slice(7);
    const expected = lock.solution[overlay.progress.length];
    if (symbol === expected) {
      overlay.progress.push(symbol);
      sfx.symbol(overlay.progress.length);
      if (overlay.progress.length === 4) unlockLock(overlay.lockIndex);
    } else {
      overlay.progress = [];
      raiseAlarm('Wrong symbol — the lock resets with a shriek.');
    }
    return;
  }
  if (overlay.type === 'levers' && id.startsWith('lever:')) {
    const color = id.slice(6);
    if (overlay.progress.includes(color)) return;
    const expected = lock.solution[overlay.progress.length];
    if (color === expected) {
      overlay.progress.push(color);
      sfx.lever();
      if (overlay.progress.length === 4) unlockLock(overlay.lockIndex);
    } else {
      overlay.progress = [];
      sfx.lever();
      raiseAlarm('Wrong lever — all four slam back up.');
    }
  }
}

function submitKeypad() {
  const overlay = state.overlay;
  const lock = state.room.locks[overlay.lockIndex];
  if (overlay.entry.length < 4) {
    setMessage('Four digits, then it listens.', 'bad');
    return;
  }
  if (overlay.entry.every((v, i) => v === lock.solution[i])) {
    unlockLock(overlay.lockIndex);
  } else {
    overlay.entry = [];
    raiseAlarm('Wrong code. The keypad buzzes like an angry wasp.');
  }
}

function useHint() {
  if (state.mode !== 'playing') return;
  const roomState = state.roomsState[state.room.index];
  const lockIndex = roomState.unlocked.findIndex((u) => !u);
  if (lockIndex < 0) return;
  if (state.timeLeft <= 75) {
    setMessage('Too little air left to trade for a hint.', 'bad');
    return;
  }
  state.timeLeft -= 60;
  state.hintsUsed += 1;
  sfx.clue();
  state.cluePanel = `Hint (−1:00): ${state.room.locks[lockIndex].hintText}`;
  setMessage('The house whispers, for a minute of your air.');
}

function togglePause() {
  if (state.mode === 'playing') state.mode = 'paused';
  else if (state.mode === 'paused') state.mode = 'playing';
}

// ---------- hit testing ----------

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function hitTest(x, y) {
  if (state.cluePanel) return { kind: 'clue' };
  if (state.overlay) {
    for (const button of overlayButtons(state.overlay)) {
      if (inRect(x, y, button)) return { kind: 'overlay', id: button.id };
    }
    if (!inRect(x, y, OVERLAY)) return { kind: 'overlay-outside' };
    return { kind: 'overlay-panel' };
  }
  if (state.mode === 'title' && inRect(x, y, START_BUTTON)) return { kind: 'start' };
  if ((state.mode === 'won' || state.mode === 'lost') && inRect(x, y, AGAIN_BUTTON)) return { kind: 'again' };
  for (const button of HUD_BUTTONS) {
    if (inRect(x, y, button)) return { kind: 'button', id: button.id };
  }
  for (let i = 0; i < INV_SLOTS.length; i++) {
    if (inRect(x, y, INV_SLOTS[i]) && state.inventory[i]) return { kind: 'item', id: i };
  }
  if (state.mode !== 'playing') return null;
  for (let i = 0; i < LOCK_POS.length; i++) {
    const pos = LOCK_POS[i];
    if (Math.abs(x - pos.x) <= 52 && Math.abs(y - pos.y) <= 56) return { kind: 'lock', id: i };
  }
  for (let i = 0; i < PROP_SLOTS.length; i++) {
    if (inRect(x, y, PROP_SLOTS[i])) return { kind: 'prop', id: i };
  }
  if (inRect(x, y, DOOR)) return { kind: 'door' };
  return null;
}

function handleClick(x, y) {
  ensureAudio();
  const hit = hitTest(x, y);
  if (!hit) return;
  if (hit.kind === 'clue') {
    state.cluePanel = null;
    sfx.click();
  } else if (hit.kind === 'overlay') {
    overlayAction(hit.id);
  } else if (hit.kind === 'overlay-outside') {
    state.overlay = null;
    sfx.click();
  } else if (hit.kind === 'start' || hit.kind === 'again') {
    startGame();
  } else if (hit.kind === 'button') {
    if (hit.id === 'hint') useHint();
    else if (hit.id === 'pause') { togglePause(); sfx.click(); }
    else if (hit.id === 'sound') { state.muted = toggleMute(); }
  } else if (hit.kind === 'item') {
    const item = state.inventory[hit.id];
    state.selectedItemId = item.id;
    sfx.click();
    setMessage(item.used ? `${item.name} — spent, but lucky.` : `${item.name} in hand. Click its lock on the door.`);
  } else if (hit.kind === 'lock') {
    clickLock(hit.id);
  } else if (hit.kind === 'prop') {
    searchProp(hit.id);
  } else if (hit.kind === 'door') {
    const remaining = state.roomsState[state.room.index].unlocked.filter((u) => !u).length;
    setMessage(remaining === 0
      ? 'The door swings wide…'
      : `${remaining} padlock${remaining === 1 ? '' : 's'} still hold this door. Click one to work it.`);
    sfx.click();
  }
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * W,
    y: ((event.clientY - rect.top) / rect.height) * H,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const { x, y } = canvasPoint(event);
  state.hover = hitTest(x, y);
  canvas.style.cursor = state.hover ? 'pointer' : 'default';
});
canvas.addEventListener('pointerdown', (event) => {
  const { x, y } = canvasPoint(event);
  handleClick(x, y);
});

window.addEventListener('keydown', (event) => {
  const key = event.key;
  if (key === 'n' || key === 'N') {
    ensureAudio();
    state.muted = toggleMute();
    return;
  }
  if (state.mode === 'title' && (key === 'Enter' || key === ' ')) {
    event.preventDefault();
    startGame();
    return;
  }
  if ((state.mode === 'won' || state.mode === 'lost') && (key === 'Enter' || key === ' ')) {
    event.preventDefault();
    startGame();
    return;
  }
  if (key === 'Escape') {
    if (state.cluePanel) state.cluePanel = null;
    else if (state.overlay) state.overlay = null;
    else togglePause();
    return;
  }
  if (key === 'p' || key === 'P') { togglePause(); return; }
  if (state.mode !== 'playing') return;
  if (key === 'h' || key === 'H') { useHint(); return; }
  if (key === 'r' || key === 'R') { startGame(); return; }
  if (state.overlay?.type === 'keypad') {
    if (/^[0-9]$/.test(key)) overlayAction(`key:${key}`);
    else if (key === 'Backspace') {
      state.overlay.entry.pop();
      sfx.beep(1);
    } else if (key === 'Enter') submitKeypad();
  }
});

// ---------- staged screenshots (?shot=…) ----------
// Each shot poses real game state — a real room, real locks, real inventory —
// so the screenshots show exactly what a player sees.

function poseRoom(roomIndex, unlockedIndices) {
  for (let i = 0; i < roomIndex; i++) {
    state.roomsState[i].unlocked = state.roomsState[i].unlocked.map(() => true);
    state.roomsState[i].searched = state.roomsState[i].searched.map(() => true);
  }
  enterRoom(roomIndex, true);
  for (const li of unlockedIndices) state.roomsState[roomIndex].unlocked[li] = true;
  recountLocks();
}

function giveItem(lockIndex) {
  const lock = state.room.locks[lockIndex];
  if (lock?.item && !state.inventory.some((i) => i.id === lock.item.id)) {
    state.inventory.push({ ...lock.item, roomIndex: state.room.index, used: false });
    if (lock.itemProp >= 0) state.roomsState[state.room.index].searched[lock.itemProp] = true;
  }
}

function poseShot(name) {
  setupRun(state.seed);
  if (name === 'cover') {
    state.mode = 'title';
    poseRoom(0, []);
    giveItem(state.room.locks.findIndex((l) => l.type === 'key'));
    state.inventory.push({ id: 'pose-fuse', kind: 'tool', tool: 'fuse', name: 'Spare Fuse', roomIndex: 0, used: false });
    state.selectedItemId = state.inventory[0]?.id ?? null;
    state.timeLeft = TIME_LIMIT_SECONDS;
    setMessage('Four locks on the door. The clues hide in plain sight.');
  } else if (name === 'keypad') {
    state.mode = 'playing';
    poseRoom(0, [1, 2]);
    giveItem(state.room.locks.findIndex((l) => l.type === 'key'));
    const lockIndex = state.room.locks.findIndex((l) => l.type === 'keypad');
    clickLock(lockIndex);
    state.overlay.entry = state.room.locks[lockIndex].solution.slice(0, 2);
    state.timeLeft = 24 * 60 + 37;
    setMessage('The painting knows the code. Two digits in…');
  } else if (name === 'dial') {
    state.mode = 'playing';
    poseRoom(7, [2]);
    giveItem(state.room.locks.findIndex((l) => l.type === 'key'));
    state.inventory.push({ id: 'pose-oil', kind: 'tool', tool: 'oilcan', name: 'Oil Can', roomIndex: 7, used: false });
    const lockIndex = state.room.locks.findIndex((l) => l.type === 'dial');
    clickLock(lockIndex);
    const solution = state.room.locks[lockIndex].solution;
    state.overlay.dials = [solution[0], (solution[1] + 3) % 10, solution[2]];
    state.timeLeft = 19 * 60 + 12;
    state.alarm = 1;
    setMessage('Marble, steam, and three brass dials.');
  } else if (name === 'final') {
    state.mode = 'playing';
    poseRoom(ROOM_COUNT - 1, [0, 1, 2]);
    giveItem(state.room.locks.findIndex((l) => l.item));
    state.doorOpenT = 0.16;
    state.timeLeft = 7 * 60 + 48;
    state.alarm = 2;
    setMessage('One lock left in the whole house. Rain is close enough to smell.');
  }
}

// ---------- loop ----------

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (state.mode === 'playing' && !shot) {
    state.timeLeft -= dt;
    state.elapsed += dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      lose('Thirty minutes of air, spent. The house exhales, and keeps you.');
    }
  }
  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.2);
  if (state.doorTimer > 0 && state.mode === 'playing') {
    state.doorTimer -= dt;
    state.doorOpenT = Math.min(1, state.doorOpenT + dt * 0.9);
    if (state.doorTimer <= 0) {
      if (state.room.index === ROOM_COUNT - 1) win();
      else if (!shot) enterRoom(state.room.index + 1);
    }
  }
  draw(ctx, state, now);
  requestAnimationFrame(frame);
}

setupRun(state.seed);
state.mode = 'title';
if (shot) poseShot(shot);
requestAnimationFrame(frame);

// Test hooks: counts are the title's numbers, snapshot mirrors the screen.
window.__escapeRoom = {
  counts: { rooms: ROOM_COUNT, locks: TOTAL_LOCKS, locksPerRoom: LOCKS_PER_ROOM, lives: LIVES },
  snapshot() {
    return {
      mode: state.mode,
      seed: state.seed,
      room: state.room.index + 1,
      roomName: state.room.name,
      locksLeft: state.locksLeft,
      unlockedHere: state.roomsState[state.room.index].unlocked.filter(Boolean).length,
      lockTypes: state.room.locks.map((l) => l.type),
      timeLeft: Math.round(state.timeLeft),
      alarm: state.alarm,
      inventory: state.inventory.map((i) => i.name),
      overlay: state.overlay?.type ?? null,
      cluePanel: Boolean(state.cluePanel),
      message: state.message,
      muted: isMuted(),
      rects: {
        start: START_BUTTON,
        again: AGAIN_BUTTON,
        props: PROP_SLOTS,
        locks: LOCK_POS,
        buttons: HUD_BUTTONS,
        inventory: INV_SLOTS,
        overlayButtons: state.overlay ? overlayButtons(state.overlay) : [],
      },
    };
  },
  debug: {
    start: () => startGame(),
    searchProp: (i) => searchProp(i),
    clickLock: (i) => clickLock(i),
    overlayAction: (id) => overlayAction(id),
    solution: (i) => state.room.locks[i].solution,
    clueProp: (i) => state.room.locks[i].clueProp,
    itemProp: (i) => state.room.locks[i].itemProp,
  },
};
