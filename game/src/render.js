// render.js — all drawing for "24 Rooms, 96 Locks, 1 Life Out".
// One room fills the frame: wallpaper, floorboards, seven searchable pieces
// of furniture with clues hidden in plain sight, a small lantern-bearer, and
// the exit door on the right carrying four big padlocks. The HUD never
// leaves: ROOM x/24, LOCKS LEFT n/96, the countdown, and the single life.
// Layout rects are exported so input handling and tests click exactly what
// is drawn.

import { LEVER_COLORS, PROP_NAMES, SYMBOL_GLYPHS, mulberry32 } from './data.js';

export const W = 1280;
export const H = 720;
export const HUD_H = 86;
export const INV_Y = 614;
export const FLOOR_Y = 472;

export const DOOR = { x: 982, y: 130, w: 240, h: 456 };
// Four padlocks down the door — one per lock, big enough to read at thumbnail size.
export const LOCK_POS = [0, 1, 2, 3].map((i) => ({ x: DOOR.x + DOOR.w / 2, y: 202 + i * 104 }));

export const PROP_SLOTS = [
  { x: 48, y: 140, w: 196, h: 332 }, // tall left (shelf / pipes / aquarium)
  { x: 272, y: 138, w: 228, h: 178 }, // painting
  { x: 528, y: 132, w: 118, h: 226 }, // narrow (clock)
  { x: 674, y: 138, w: 216, h: 250 }, // window
  { x: 262, y: 436, w: 302, h: 132 }, // desk / safe
  { x: 592, y: 452, w: 188, h: 116 }, // floor right
  { x: 64, y: 484, w: 160, h: 96 }, // floor left
];

export const START_BUTTON = { x: 116, y: 486, w: 300, h: 62 };
export const AGAIN_BUTTON = { x: 490, y: 470, w: 300, h: 62 };
export const HUD_BUTTONS = [
  { id: 'hint', label: 'HINT −1:00', x: 952, y: 640, w: 118, h: 48 },
  { id: 'pause', label: 'PAUSE', x: 1078, y: 640, w: 88, h: 48 },
  { id: 'sound', label: 'SOUND', x: 1174, y: 640, w: 88, h: 48 },
];
export const INV_SLOTS = Array.from({ length: 6 }, (_, i) => ({ x: 28 + i * 84, y: 628, w: 76, h: 78 }));

export const OVERLAY = { x: 466, y: 146, w: 462, h: 414 };

/** Clickable rects inside a puzzle overlay, shared by drawing and input. */
export function overlayButtons(overlay) {
  const { x, y, w } = OVERLAY;
  const buttons = [{ id: 'close', label: '✕', x: x + w - 52, y: y + 14, w: 38, h: 38 }];
  if (!overlay) return buttons;
  if (overlay.type === 'keypad') {
    const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⏎'];
    labels.forEach((label, i) => {
      buttons.push({
        id: `key:${label}`, label,
        x: x + 96 + (i % 3) * 96, y: y + 150 + Math.floor(i / 3) * 62, w: 84, h: 52,
      });
    });
  } else if (overlay.type === 'dial') {
    for (let i = 0; i < 3; i++) {
      const cx = x + 96 + i * 136;
      buttons.push({ id: `dial-up:${i}`, label: '▲', x: cx - 34, y: y + 150, w: 68, h: 44 });
      buttons.push({ id: `dial-down:${i}`, label: '▼', x: cx - 34, y: y + 308, w: 68, h: 44 });
      buttons.push({ id: `dial:${i}`, label: '', x: cx - 52, y: y + 200, w: 104, h: 104 });
    }
    buttons.push({ id: 'dial-submit', label: 'TRY THE DIALS', x: x + 116, y: y + 360, w: 230, h: 44 });
  } else if (overlay.type === 'symbols') {
    const symbols = ['sun', 'moon', 'star', 'diamond', 'wave', 'eye'];
    symbols.forEach((symbol, i) => {
      buttons.push({
        id: `symbol:${symbol}`, label: SYMBOL_GLYPHS[symbol], symbol,
        x: x + 62 + (i % 3) * 122, y: y + 168 + Math.floor(i / 3) * 108, w: 104, h: 92,
      });
    });
  } else if (overlay.type === 'levers') {
    LEVER_COLORS.forEach((color, i) => {
      buttons.push({
        id: `lever:${color.id}`, label: color.name, color: color.hex,
        x: x + 48 + i * 96, y: y + 170, w: 84, h: 190,
      });
    });
  }
  return buttons;
}

// ---------- small drawing helpers ----------

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function panel(ctx, x, y, w, h, fill, stroke) {
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function text(ctx, str, x, y, { size = 20, color = '#f5ead2', weight = 700, align = 'left', font = 'Georgia, serif', alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.restore();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amt);
  const g = clamp(((n >> 8) & 0xff) + amt);
  const b = clamp((n & 0xff) + amt);
  return `rgb(${r},${g},${b})`;
}

// ---------- the room ----------

function drawRoom(ctx, state, t) {
  const room = state.room;
  // Wall with a soft vertical gradient and a diamond wallpaper pattern.
  const wallGrad = ctx.createLinearGradient(0, HUD_H, 0, FLOOR_Y);
  wallGrad.addColorStop(0, shade(room.wall, 16));
  wallGrad.addColorStop(1, room.wallDark);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, HUD_H, W, FLOOR_Y - HUD_H);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,235,190,0.07)';
  ctx.lineWidth = 1.5;
  for (let x = -FLOOR_Y; x < W + FLOOR_Y; x += 56) {
    ctx.beginPath(); ctx.moveTo(x, HUD_H); ctx.lineTo(x + (FLOOR_Y - HUD_H), FLOOR_Y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, HUD_H); ctx.lineTo(x - (FLOOR_Y - HUD_H), FLOOR_Y); ctx.stroke();
  }
  ctx.restore();
  // Wainscot rail.
  ctx.fillStyle = room.trim;
  ctx.fillRect(0, FLOOR_Y - 64, W, 10);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, FLOOR_Y - 54, W, 54);
  for (let x = 24; x < W; x += 128) {
    ctx.strokeStyle = 'rgba(255,235,190,0.10)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, FLOOR_Y - 44, 96, 36);
  }
  // Floorboards with perspective seams and a warm sheen.
  const floorGrad = ctx.createLinearGradient(0, FLOOR_Y, 0, INV_Y);
  floorGrad.addColorStop(0, shade(room.floor, 22));
  floorGrad.addColorStop(1, shade(room.floor, -26));
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, FLOOR_Y, W, INV_Y - FLOOR_Y);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 6; i++) {
    const y = FLOOR_Y + (i * i) * 4.4 + i * 6;
    if (y > INV_Y) break;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(640 + i * 74, FLOOR_Y);
    ctx.lineTo(640 + i * 168, INV_Y);
    ctx.stroke();
  }
  // Rug under the middle of the room.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(500, 578, 330, 40, 0, 0, Math.PI * 2);
  ctx.fillStyle = shade(room.accent, -70);
  ctx.globalAlpha = 0.55;
  ctx.fill();
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = room.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(500, 578, 300, 32, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Hanging lamp glow.
  const lampX = 470;
  ctx.strokeStyle = 'rgba(20,12,6,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(lampX, HUD_H); ctx.lineTo(lampX, 128); ctx.stroke();
  ctx.fillStyle = '#2a1c10';
  ctx.beginPath();
  ctx.moveTo(lampX - 42, 158); ctx.lineTo(lampX + 42, 158); ctx.lineTo(lampX + 18, 126); ctx.lineTo(lampX - 18, 126);
  ctx.closePath(); ctx.fill();
  const glow = ctx.createRadialGradient(lampX, 170, 8, lampX, 170, 430);
  glow.addColorStop(0, 'rgba(255,196,96,0.34)');
  glow.addColorStop(1, 'rgba(255,196,96,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, HUD_H, W, INV_Y - HUD_H);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(lampX, 162, 11, 0, Math.PI * 2); ctx.fill();
  // Dust motes drifting in the lamplight.
  ctx.fillStyle = 'rgba(255,230,180,0.5)';
  for (let i = 0; i < 42; i++) {
    const px = (i * 173 + Math.sin(t * 0.0004 + i) * 22 + W) % W;
    const py = HUD_H + 30 + ((i * 97 + t * 0.008 * (1 + (i % 3))) % (INV_Y - HUD_H - 60));
    ctx.globalAlpha = 0.14 + 0.2 * Math.abs(Math.sin(t * 0.001 + i * 1.7));
    ctx.beginPath(); ctx.arc(px, py, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------- furniture ----------

function drawProp(ctx, state, slotIndex, t) {
  const room = state.room;
  const kind = room.props[slotIndex];
  const s = PROP_SLOTS[slotIndex];
  const rng = mulberry32(state.seed ^ (room.index * 131 + slotIndex * 17));
  const hovered = state.hover?.kind === 'prop' && state.hover.id === slotIndex && state.mode === 'playing';
  const searched = state.roomsState[room.index].searched[slotIndex];

  ctx.save();
  if (hovered) {
    ctx.shadowColor = 'rgba(255,205,110,0.9)';
    ctx.shadowBlur = 22;
  }
  const wood = '#4a3220';
  const woodLight = '#6b4a2c';

  if (kind === 'shelf') {
    ctx.fillStyle = wood; ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = '#2c1c10'; ctx.fillRect(s.x + 10, s.y + 10, s.w - 20, s.h - 20);
    const bookColors = ['#a63d40', '#3e6b8f', '#4d7c4d', '#c9a227', '#6d4c7d', '#b4652a', '#38686a'];
    for (let shelf = 0; shelf < 4; shelf++) {
      const sy = s.y + 18 + shelf * 80;
      let bx = s.x + 18;
      while (bx < s.x + s.w - 30) {
        const bw = 13 + rng() * 12;
        const bh = 46 + rng() * 16;
        ctx.fillStyle = bookColors[Math.floor(rng() * bookColors.length)];
        ctx.fillRect(bx, sy + 62 - bh, bw, bh);
        ctx.fillStyle = 'rgba(255,240,200,0.55)';
        ctx.fillRect(bx + 2, sy + 62 - bh + 6, bw - 4, 3);
        bx += bw + 3;
      }
      ctx.fillStyle = woodLight; ctx.fillRect(s.x + 8, sy + 62, s.w - 16, 8);
    }
  } else if (kind === 'painting') {
    ctx.fillStyle = '#8a6a2f'; ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = '#c9a227'; ctx.fillRect(s.x + 6, s.y + 6, s.w - 12, s.h - 12);
    const sky = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
    sky.addColorStop(0, shade(room.accent, -30));
    sky.addColorStop(0.6, room.wall);
    sky.addColorStop(1, room.wallDark);
    ctx.fillStyle = sky; ctx.fillRect(s.x + 14, s.y + 14, s.w - 28, s.h - 28);
    // A house on a hill, moon, and lit windows.
    ctx.fillStyle = '#f7e8b0';
    ctx.beginPath(); ctx.arc(s.x + s.w - 52, s.y + 44, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(10,14,20,0.85)';
    ctx.beginPath();
    ctx.moveTo(s.x + 14, s.y + s.h - 14);
    ctx.quadraticCurveTo(s.x + s.w / 2, s.y + s.h - 74, s.x + s.w - 14, s.y + s.h - 14);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(s.x + s.w / 2 - 34, s.y + 62, 68, 58);
    ctx.beginPath();
    ctx.moveTo(s.x + s.w / 2 - 44, s.y + 64);
    ctx.lineTo(s.x + s.w / 2, s.y + 30);
    ctx.lineTo(s.x + s.w / 2 + 44, s.y + 64);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166';
    for (const [wx, wy] of [[-22, 76], [8, 76], [-8, 96]]) ctx.fillRect(s.x + s.w / 2 + wx, s.y + wy, 11, 14);
  } else if (kind === 'clock') {
    ctx.fillStyle = wood; rr(ctx, s.x + 14, s.y, s.w - 28, s.h, 10); ctx.fill();
    ctx.fillStyle = woodLight; rr(ctx, s.x + 22, s.y + 8, s.w - 44, s.h - 16, 8); ctx.fill();
    ctx.fillStyle = '#f3e5c3';
    ctx.beginPath(); ctx.arc(s.x + s.w / 2, s.y + 54, 36, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a6a2f'; ctx.lineWidth = 4; ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.fillStyle = '#3a2a16';
      ctx.beginPath();
      ctx.arc(s.x + s.w / 2 + Math.cos(a) * 29, s.y + 54 + Math.sin(a) * 29, i % 3 === 0 ? 3.4 : 2, 0, Math.PI * 2);
      ctx.fill();
    }
    const hourA = ((room.index * 5 + 7) % 12) / 12 * Math.PI * 2 - Math.PI / 2;
    const minA = ((room.index * 23 + 41) % 60) / 60 * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = '#2a1c10'; ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(s.x + s.w / 2, s.y + 54);
    ctx.lineTo(s.x + s.w / 2 + Math.cos(hourA) * 19, s.y + 54 + Math.sin(hourA) * 19); ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(s.x + s.w / 2, s.y + 54);
    ctx.lineTo(s.x + s.w / 2 + Math.cos(minA) * 28, s.y + 54 + Math.sin(minA) * 28); ctx.stroke();
    // Pendulum behind glass.
    ctx.fillStyle = 'rgba(180,220,235,0.16)';
    ctx.fillRect(s.x + 34, s.y + 104, s.w - 68, s.h - 122);
    const swing = Math.sin(t * 0.0022) * 16;
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(s.x + s.w / 2, s.y + 108);
    ctx.lineTo(s.x + s.w / 2 + swing, s.y + s.h - 44); ctx.stroke();
    ctx.fillStyle = '#e8c85a';
    ctx.beginPath(); ctx.arc(s.x + s.w / 2 + swing, s.y + s.h - 38, 13, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'window') {
    ctx.fillStyle = '#241a12'; ctx.fillRect(s.x, s.y, s.w, s.h);
    const night = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
    night.addColorStop(0, '#16283f'); night.addColorStop(1, '#2c4a63');
    ctx.fillStyle = night; ctx.fillRect(s.x + 10, s.y + 10, s.w - 20, s.h - 20);
    ctx.fillStyle = '#f7e8b0';
    ctx.beginPath(); ctx.arc(s.x + s.w - 58, s.y + 52, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#16283f';
    ctx.beginPath(); ctx.arc(s.x + s.w - 70, s.y + 44, 19, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = `rgba(255,246,214,${0.35 + rng() * 0.6})`;
      ctx.fillRect(s.x + 16 + rng() * (s.w - 32), s.y + 16 + rng() * (s.h - 60), 2.4, 2.4);
    }
    // Rain streaks.
    ctx.strokeStyle = 'rgba(190,220,240,0.35)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 18; i++) {
      const rx = s.x + 18 + ((i * 47 + t * 0.05) % (s.w - 30));
      const ry = s.y + 14 + ((i * 71 + t * 0.22) % (s.h - 40));
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 15); ctx.stroke();
    }
    ctx.fillStyle = '#241a12';
    ctx.fillRect(s.x + s.w / 2 - 5, s.y + 8, 10, s.h - 16);
    ctx.fillRect(s.x + 8, s.y + s.h / 2 - 5, s.w - 16, 10);
    // Curtains.
    ctx.fillStyle = shade(room.accent, -55);
    for (const side of [0, 1]) {
      ctx.beginPath();
      const cx = side === 0 ? s.x : s.x + s.w;
      ctx.moveTo(cx, s.y);
      ctx.quadraticCurveTo(cx + (side === 0 ? 52 : -52), s.y + s.h * 0.45, cx + (side === 0 ? 26 : -26), s.y + s.h);
      ctx.lineTo(cx, s.y + s.h);
      ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'desk') {
    ctx.fillStyle = woodLight; ctx.fillRect(s.x, s.y + 26, s.w, 18);
    ctx.fillStyle = wood;
    ctx.fillRect(s.x + 12, s.y + 44, 86, s.h - 44);
    ctx.fillRect(s.x + s.w - 98, s.y + 44, 86, s.h - 44);
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = 'rgba(255,230,180,0.35)'; ctx.lineWidth = 2;
      ctx.strokeRect(s.x + 22, s.y + 54 + i * 28, 66, 20);
      ctx.strokeRect(s.x + s.w - 88, s.y + 54 + i * 28, 66, 20);
      ctx.fillStyle = '#c9a227';
      ctx.beginPath(); ctx.arc(s.x + 55, s.y + 64 + i * 28, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s.x + s.w - 55, s.y + 64 + i * 28, 4, 0, Math.PI * 2); ctx.fill();
    }
    // Papers, an inkwell, a candle.
    ctx.fillStyle = '#efe3c2';
    ctx.save();
    ctx.translate(s.x + s.w / 2 - 30, s.y + 22); ctx.rotate(-0.06);
    ctx.fillRect(-46, -12, 92, 30);
    ctx.strokeStyle = 'rgba(70,50,30,0.6)';
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-36, -4 + i * 8); ctx.lineTo(30 - i * 12, -4 + i * 8); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = '#1c2430'; ctx.fillRect(s.x + s.w / 2 + 44, s.y + 12, 18, 16);
    const flicker = Math.sin(t * 0.02) * 2;
    ctx.fillStyle = '#e8ddc8'; ctx.fillRect(s.x + 36, s.y + 2, 14, 26);
    ctx.fillStyle = '#ffb454';
    ctx.beginPath(); ctx.ellipse(s.x + 43 + flicker * 0.4, s.y - 6, 5, 9 + flicker, 0, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'safe') {
    ctx.fillStyle = '#2e3438'; rr(ctx, s.x + 20, s.y, s.w - 40, s.h, 12); ctx.fill();
    ctx.strokeStyle = '#59636a'; ctx.lineWidth = 4;
    rr(ctx, s.x + 34, s.y + 12, s.w - 68, s.h - 24, 10); ctx.stroke();
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(s.x + s.w / 2, s.y + s.h / 2 - 8, 30, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = t * 0.0004 + (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(s.x + s.w / 2, s.y + s.h / 2 - 8);
      ctx.lineTo(s.x + s.w / 2 + Math.cos(a) * 30, s.y + s.h / 2 - 8 + Math.sin(a) * 30);
      ctx.stroke();
    }
    ctx.fillStyle = '#171c1f'; ctx.fillRect(s.x + 44, s.y + s.h - 16, 22, 16); ctx.fillRect(s.x + s.w - 66, s.y + s.h - 16, 22, 16);
  } else if (kind === 'plant') {
    ctx.fillStyle = '#8a4a2c';
    ctx.beginPath();
    ctx.moveTo(s.x + s.w / 2 - 30, s.y + s.h - 44);
    ctx.lineTo(s.x + s.w / 2 + 30, s.y + s.h - 44);
    ctx.lineTo(s.x + s.w / 2 + 22, s.y + s.h);
    ctx.lineTo(s.x + s.w / 2 - 22, s.y + s.h);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a85c36'; ctx.fillRect(s.x + s.w / 2 - 34, s.y + s.h - 54, 68, 14);
    for (let i = 0; i < 11; i++) {
      const a = -Math.PI / 2 + (i - 5) * 0.26 + Math.sin(t * 0.0012 + i) * 0.03;
      const len = 52 + rng() * 46;
      const ex = s.x + s.w / 2 + Math.cos(a) * len;
      const ey = s.y + s.h - 50 + Math.sin(a) * len;
      ctx.strokeStyle = i % 2 ? '#2f6b35' : '#3f8a45';
      ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x + s.w / 2, s.y + s.h - 50);
      ctx.quadraticCurveTo(s.x + s.w / 2 + Math.cos(a) * len * 0.5, s.y + s.h - 50 + Math.sin(a) * len * 0.7, ex, ey);
      ctx.stroke();
    }
  } else if (kind === 'crate') {
    ctx.fillStyle = '#7a5a34'; ctx.fillRect(s.x + 8, s.y + 8, s.w - 16, s.h - 8);
    ctx.strokeStyle = '#543d20'; ctx.lineWidth = 5;
    ctx.strokeRect(s.x + 8, s.y + 8, s.w - 16, s.h - 8);
    ctx.beginPath();
    ctx.moveTo(s.x + 8, s.y + 8); ctx.lineTo(s.x + s.w - 8, s.y + s.h);
    ctx.moveTo(s.x + s.w - 8, s.y + 8); ctx.lineTo(s.x + 8, s.y + s.h);
    ctx.stroke();
    ctx.fillStyle = 'rgba(40,26,12,0.75)';
    ctx.font = '700 15px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('FRAGILE', s.x + s.w / 2, s.y + s.h / 2 + 5);
  } else if (kind === 'pipes') {
    for (let i = 0; i < 3; i++) {
      const px = s.x + 34 + i * 58;
      const grad = ctx.createLinearGradient(px - 17, 0, px + 17, 0);
      grad.addColorStop(0, '#6e4526'); grad.addColorStop(0.45, '#c98a4b'); grad.addColorStop(1, '#5c3a20');
      ctx.fillStyle = grad;
      ctx.fillRect(px - 17, s.y, 34, s.h - 40);
      ctx.fillStyle = '#4a2f18';
      for (const fy of [0.22, 0.55, 0.86]) ctx.fillRect(px - 23, s.y + s.h * fy, 46, 14);
    }
    // Valve wheel.
    const vx = s.x + 92;
    const vy = s.y + 120;
    ctx.strokeStyle = '#b03a3a'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(vx, vy, 34, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(vx - Math.cos(a) * 34, vy - Math.sin(a) * 34);
      ctx.lineTo(vx + Math.cos(a) * 34, vy + Math.sin(a) * 34);
      ctx.stroke();
    }
    // Pressure gauge.
    ctx.fillStyle = '#f3e5c3';
    ctx.beginPath(); ctx.arc(s.x + 150, s.y + 56, 24, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3a2a16'; ctx.lineWidth = 3; ctx.stroke();
    const ga = -2.2 + (0.5 + 0.5 * Math.sin(t * 0.0016)) * 2.6;
    ctx.strokeStyle = '#b03a3a'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(s.x + 150, s.y + 56);
    ctx.lineTo(s.x + 150 + Math.cos(ga) * 18, s.y + 56 + Math.sin(ga) * 18); ctx.stroke();
    // Steam puffs.
    ctx.fillStyle = 'rgba(230,240,245,0.20)';
    for (let i = 0; i < 5; i++) {
      const ph = (t * 0.0006 + i * 0.2) % 1;
      ctx.beginPath();
      ctx.arc(s.x + 34 + ph * 26, s.y + s.h - 60 - ph * 90, 8 + ph * 20, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'statue') {
    ctx.fillStyle = '#5a6068'; ctx.fillRect(s.x + 18, s.y + s.h - 34, s.w - 36, 34);
    ctx.fillStyle = '#767e88'; ctx.fillRect(s.x + 26, s.y + s.h - 46, s.w - 52, 14);
    const cx = s.x + s.w / 2;
    ctx.fillStyle = '#8b939e';
    ctx.beginPath(); // robed figure
    ctx.moveTo(cx - 34, s.y + s.h - 46);
    ctx.quadraticCurveTo(cx - 30, s.y + 66, cx - 16, s.y + 48);
    ctx.lineTo(cx + 16, s.y + 48);
    ctx.quadraticCurveTo(cx + 30, s.y + 66, cx + 34, s.y + s.h - 46);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, s.y + 34, 21, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,36,44,0.55)'; ctx.lineWidth = 3;
    for (const off of [-16, 0, 16]) {
      ctx.beginPath();
      ctx.moveTo(cx + off, s.y + 62);
      ctx.quadraticCurveTo(cx + off * 1.5, s.y + s.h / 2, cx + off * 1.8, s.y + s.h - 50);
      ctx.stroke();
    }
    ctx.strokeStyle = '#3c434c'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx - 8, s.y + 34, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 8, s.y + 34, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  } else if (kind === 'aquarium') {
    ctx.fillStyle = '#1d2b33'; ctx.fillRect(s.x + 6, s.y + s.h - 30, s.w - 12, 30);
    const water = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
    water.addColorStop(0, 'rgba(64,160,190,0.75)');
    water.addColorStop(1, 'rgba(18,70,96,0.9)');
    ctx.fillStyle = water; ctx.fillRect(s.x + 10, s.y + 14, s.w - 20, s.h - 44);
    ctx.strokeStyle = '#9fd8e8'; ctx.lineWidth = 3;
    ctx.strokeRect(s.x + 10, s.y + 14, s.w - 20, s.h - 44);
    // Paper fish drifting.
    for (let i = 0; i < 6; i++) {
      const fx = s.x + 34 + ((i * 53 + t * 0.012 * (1 + (i % 3))) % (s.w - 68));
      const fy = s.y + 52 + i * 38 + Math.sin(t * 0.002 + i * 2) * 7;
      ctx.fillStyle = ['#f2f0e4', '#ffd9a0', '#ffc7d9'][i % 3];
      ctx.beginPath();
      ctx.moveTo(fx - 17, fy); ctx.lineTo(fx + 6, fy - 10); ctx.lineTo(fx + 17, fy);
      ctx.lineTo(fx + 6, fy + 10); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(fx - 17, fy); ctx.lineTo(fx - 27, fy - 9); ctx.lineTo(fx - 27, fy + 9);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#22303a';
      ctx.beginPath(); ctx.arc(fx + 10, fy - 2, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(220,245,255,0.65)';
    for (let i = 0; i < 14; i++) {
      const bx = s.x + 24 + ((i * 41) % (s.w - 48));
      const by = s.y + s.h - 44 - ((i * 67 + t * 0.03) % (s.h - 80));
      ctx.beginPath(); ctx.arc(bx, by, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  // Clue plaque: hidden in plain sight at the foot of the furniture.
  const roomState = state.roomsState[room.index];
  const clueLock = room.locks.find((lock, li) => lock.clueProp === slotIndex && !roomState.unlocked[li]);
  if (clueLock) drawCluePlaque(ctx, s, clueLock, t);

  if (searched) {
    ctx.save();
    ctx.fillStyle = 'rgba(120,220,150,0.95)';
    ctx.beginPath(); ctx.arc(s.x + s.w - 14, s.y + 14, 12, 0, Math.PI * 2); ctx.fill();
    text(ctx, '✓', s.x + s.w - 14, s.y + 15, { size: 15, color: '#10240f', align: 'center', weight: 900 });
    ctx.restore();
  }
  if (hovered) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,214,130,0.95)';
    ctx.lineWidth = 3;
    rr(ctx, s.x - 4, s.y - 4, s.w + 8, s.h + 8, 12);
    ctx.stroke();
    const label = `Search the ${PROP_NAMES[kind]}`;
    ctx.font = '700 19px Georgia, serif';
    const tw = ctx.measureText(label).width + 28;
    panel(ctx, s.x + s.w / 2 - tw / 2, s.y - 40, tw, 32, 'rgba(16,12,8,0.92)', 'rgba(255,214,130,0.8)');
    text(ctx, label, s.x + s.w / 2, s.y - 23, { size: 19, align: 'center', color: '#ffe2a8' });
    ctx.restore();
  }
}

function drawCluePlaque(ctx, s, lock, t) {
  const w = Math.min(s.w - 8, 164);
  const x = s.x + s.w / 2 - w / 2;
  const y = s.y + s.h - 40;
  ctx.save();
  const pulse = 0.75 + 0.25 * Math.sin(t * 0.004);
  ctx.shadowColor = `rgba(255,205,110,${0.55 * pulse})`;
  ctx.shadowBlur = 14;
  panel(ctx, x, y, w, 36, 'rgba(24,17,9,0.94)', '#c9a227');
  ctx.shadowBlur = 0;
  text(ctx, '🔍', x + 22, y + 19, { size: 17, align: 'center' });
  if (lock.type === 'keypad' || lock.type === 'dial') {
    text(ctx, lock.solution.join(' '), x + w / 2 + 12, y + 19, { size: 25, align: 'center', color: '#ffd166', weight: 900, font: 'ui-monospace, monospace' });
  } else if (lock.type === 'symbols') {
    text(ctx, lock.solution.map((sym) => SYMBOL_GLYPHS[sym]).join(' '), x + w / 2 + 12, y + 19, { size: 24, align: 'center', color: '#ffd166', weight: 900 });
  } else if (lock.type === 'levers') {
    lock.solution.forEach((id, i) => {
      const color = LEVER_COLORS.find((c) => c.id === id);
      ctx.fillStyle = color.hex;
      ctx.beginPath(); ctx.arc(x + 50 + i * 28, y + 18, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,210,0.8)'; ctx.lineWidth = 2; ctx.stroke();
    });
  } else {
    text(ctx, lock.type === 'key' ? 'KEY ?' : 'TOOL ?', x + w / 2 + 12, y + 19, { size: 21, align: 'center', color: '#ffd166', weight: 900 });
  }
  ctx.restore();
}

// ---------- door and its four padlocks ----------

const LOCK_ICONS = { keypad: '123', dial: '◉', key: '🗝', symbols: '★☾', levers: '⚙', tool: '🔧' };

function drawPadlock(ctx, x, y, lock, unlocked, hovered, t, index) {
  ctx.save();
  ctx.translate(x, y);
  if (unlocked) ctx.rotate(-0.16);
  const bob = unlocked ? 0 : Math.sin(t * 0.002 + index * 1.3) * 1.6;
  ctx.translate(0, bob);
  if (hovered && !unlocked) {
    ctx.shadowColor = 'rgba(255,214,130,0.95)';
    ctx.shadowBlur = 26;
  }
  // Shackle.
  ctx.strokeStyle = unlocked ? '#7d8a7a' : '#cfd6dd';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (unlocked) ctx.arc(6, -26, 24, Math.PI * 0.95, Math.PI * 2.05);
  else ctx.arc(0, -24, 24, Math.PI, Math.PI * 2);
  ctx.stroke();
  // Body: brass, with a darker base band.
  const bodyGrad = ctx.createLinearGradient(-40, -28, 40, 40);
  if (unlocked) {
    bodyGrad.addColorStop(0, '#8fa58b'); bodyGrad.addColorStop(1, '#5c7059');
  } else {
    bodyGrad.addColorStop(0, '#f2c14e'); bodyGrad.addColorStop(0.55, '#c9962e'); bodyGrad.addColorStop(1, '#8a6414');
  }
  ctx.fillStyle = bodyGrad;
  rr(ctx, -40, -28, 80, 70, 12);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(60,40,8,0.8)';
  ctx.lineWidth = 3;
  rr(ctx, -40, -28, 80, 70, 12);
  ctx.stroke();
  ctx.fillStyle = 'rgba(70,48,10,0.55)';
  ctx.fillRect(-40, 28, 80, 6);
  for (const [rx, ry] of [[-31, -19], [31, -19], [-31, 33], [31, 33]]) {
    ctx.fillStyle = 'rgba(70,48,10,0.8)';
    ctx.beginPath(); ctx.arc(rx, ry, 3.6, 0, Math.PI * 2); ctx.fill();
  }
  if (unlocked) {
    text(ctx, '✓', 0, 8, { size: 44, align: 'center', color: '#eaffea', weight: 900 });
  } else {
    // Keyhole plus the lock-type icon.
    ctx.fillStyle = '#241806';
    ctx.beginPath(); ctx.arc(0, -6, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-4.5, -6, 9, 20);
    text(ctx, LOCK_ICONS[lock.type], 0, 30, {
      size: lock.type === 'keypad' ? 18 : 23, align: 'center', color: '#3a2808', weight: 900,
      font: lock.type === 'keypad' ? 'ui-monospace, monospace' : 'Georgia, serif',
    });
  }
  ctx.restore();
  // Label chip beside the lock.
  ctx.save();
  const label = unlocked ? 'OPEN' : lock.label;
  ctx.font = '900 16px Georgia, serif';
  const tw = ctx.measureText(label).width + 20;
  panel(ctx, x - 52 - tw, y - 15, tw, 30, unlocked ? 'rgba(28,60,34,0.92)' : 'rgba(16,12,8,0.92)',
    unlocked ? 'rgba(140,230,160,0.8)' : 'rgba(255,214,130,0.75)');
  text(ctx, label, x - 52 - tw / 2, y + 1, { size: 16, align: 'center', color: unlocked ? '#b8f1cc' : '#ffe2a8', weight: 900 });
  ctx.restore();
}

function drawDoor(ctx, state, t) {
  const room = state.room;
  const roomState = state.roomsState[room.index];
  const open = state.doorOpenT; // 0 shut, 1 wide open
  // Stone frame.
  ctx.fillStyle = '#3b332a';
  rr(ctx, DOOR.x - 16, DOOR.y - 18, DOOR.w + 32, DOOR.h + 18, 10);
  ctx.fill();
  ctx.fillStyle = '#55483a';
  for (let i = 0; i < 7; i++) {
    ctx.fillRect(DOOR.x - 16, DOOR.y - 18 + i * 68, 16, 60);
    ctx.fillRect(DOOR.x + DOOR.w, DOOR.y - 18 + i * 68, 16, 60);
  }
  ctx.fillRect(DOOR.x - 16, DOOR.y - 18, DOOR.w + 32, 16);
  // Light beyond the door as it opens.
  if (open > 0) {
    const grad = ctx.createLinearGradient(DOOR.x, 0, DOOR.x + DOOR.w, 0);
    grad.addColorStop(0, '#fff3c4');
    grad.addColorStop(1, '#ffb454');
    ctx.fillStyle = grad;
    ctx.fillRect(DOOR.x, DOOR.y, DOOR.w, DOOR.h);
    ctx.fillStyle = 'rgba(90,60,20,0.85)';
    ctx.fillRect(DOOR.x + DOOR.w * 0.62, DOOR.y + DOOR.h - 120, 10, 120);
    ctx.beginPath(); ctx.arc(DOOR.x + DOOR.w * 0.62 + 5, DOOR.y + DOOR.h - 138, 20, 0, Math.PI * 2); ctx.fill();
  }
  // The door slab itself, swinging (squashed) as it opens.
  const slabW = DOOR.w * (1 - open * 0.86);
  ctx.save();
  ctx.beginPath();
  ctx.rect(DOOR.x, DOOR.y, DOOR.w, DOOR.h);
  ctx.clip();
  const woodGrad = ctx.createLinearGradient(DOOR.x, 0, DOOR.x + slabW, 0);
  woodGrad.addColorStop(0, '#5d3d22');
  woodGrad.addColorStop(0.5, '#77512e');
  woodGrad.addColorStop(1, '#4a2f18');
  ctx.fillStyle = woodGrad;
  ctx.fillRect(DOOR.x, DOOR.y, slabW, DOOR.h);
  ctx.strokeStyle = 'rgba(30,18,8,0.65)';
  ctx.lineWidth = 3;
  for (let i = 1; i < 5; i++) {
    const px = DOOR.x + (slabW / 5) * i;
    ctx.beginPath(); ctx.moveTo(px, DOOR.y); ctx.lineTo(px, DOOR.y + DOOR.h); ctx.stroke();
  }
  // Iron bands and studs.
  ctx.fillStyle = '#23272c';
  for (const fy of [0.08, 0.5, 0.9]) ctx.fillRect(DOOR.x, DOOR.y + DOOR.h * fy, slabW, 20);
  ctx.fillStyle = '#454d55';
  for (const fy of [0.08, 0.5, 0.9]) {
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(DOOR.x + 22 + i * ((slabW - 40) / 5), DOOR.y + DOOR.h * fy + 10, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Ring handle.
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(DOOR.x + slabW - 42, DOOR.y + DOOR.h * 0.52, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#8a6414';
  ctx.beginPath(); ctx.arc(DOOR.x + slabW - 42, DOOR.y + DOOR.h * 0.52 - 26, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // The four locks.
  room.locks.forEach((lock, i) => {
    const pos = LOCK_POS[i];
    const hovered = state.hover?.kind === 'lock' && state.hover.id === i && state.mode === 'playing';
    drawPadlock(ctx, pos.x, pos.y, lock, roomState.unlocked[i], hovered, t, i);
  });
  // Room number carved above the door.
  text(ctx, `ROOM ${room.index + 1} OF 24`, DOOR.x + DOOR.w / 2, DOOR.y - 34, {
    size: 19, align: 'center', color: room.accent, weight: 900,
  });
}

// ---------- the escapee ----------

function drawFigure(ctx, state, t) {
  const bob = Math.sin(t * 0.0024) * 3;
  const x = 856;
  const baseY = 596 + bob * 0.4;
  // Lantern glow first.
  const glow = ctx.createRadialGradient(x + 44, baseY - 96, 6, x + 44, baseY - 96, 210);
  glow.addColorStop(0, 'rgba(255,205,110,0.40)');
  glow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 180, baseY - 320, 440, 380);
  ctx.save();
  ctx.translate(x, baseY);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(4, 4, 52, 11, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak.
  const cloak = ctx.createLinearGradient(0, -190, 0, 0);
  cloak.addColorStop(0, '#31435c');
  cloak.addColorStop(1, '#141d2c');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-40, 0);
  ctx.quadraticCurveTo(-46, -110, -24, -152);
  ctx.quadraticCurveTo(0, -176, 24, -152);
  ctx.quadraticCurveTo(46, -110, 40, 0);
  ctx.quadraticCurveTo(0, -12, -40, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,130,0.35)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-24, -152);
  ctx.quadraticCurveTo(-46, -110, -40, 0);
  ctx.stroke();
  // Hood and face in shadow, two determined eyes.
  ctx.fillStyle = '#1d2a3f';
  ctx.beginPath(); ctx.arc(0, -158, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0c1220';
  ctx.beginPath(); ctx.arc(3, -154, 21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(-4, -156, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(11, -156, 3.2, 0, Math.PI * 2); ctx.fill();
  // Scarf.
  ctx.fillStyle = '#b03a3a';
  rr(ctx, -22, -134, 48, 13, 6); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16, -122); ctx.lineTo(30, -122); ctx.lineTo(24, -84); ctx.lineTo(12, -88);
  ctx.closePath(); ctx.fill();
  // Arm holding the lantern out toward the door.
  ctx.strokeStyle = '#22334c';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(22, -118); ctx.quadraticCurveTo(48, -112, 46, -104); ctx.stroke();
  // Lantern.
  ctx.save();
  ctx.translate(46, -96 + Math.sin(t * 0.003) * 2.4);
  ctx.strokeStyle = '#8a6414'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -16, 8, Math.PI, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#3a2c14';
  rr(ctx, -14, -14, 28, 36, 5); ctx.fill();
  const flame = ctx.createRadialGradient(0, 4, 2, 0, 4, 15);
  flame.addColorStop(0, '#fff3c4');
  flame.addColorStop(1, '#ff9a3d');
  ctx.fillStyle = flame;
  rr(ctx, -9, -8, 18, 24, 4); ctx.fill();
  ctx.restore();
  ctx.restore();
}

// ---------- HUD and inventory ----------

export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawHud(ctx, state, t) {
  ctx.fillStyle = 'rgba(12,9,6,0.96)';
  ctx.fillRect(0, 0, W, HUD_H);
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(0, HUD_H - 3, W, 3);
  const room = state.room;
  // Left: room counter and name.
  text(ctx, `ROOM ${room.index + 1}/24`, 28, 30, { size: 34, color: '#ffe2a8', weight: 900 });
  text(ctx, room.name, 28, 64, { size: 20, color: room.accent, weight: 700 });
  // Centre: the great lock counter.
  const locksLeft = state.locksLeft;
  panel(ctx, 452, 8, 376, 70, 'rgba(38,26,12,0.95)', '#c9a227');
  text(ctx, '🔒 LOCKS LEFT', 640, 28, { size: 19, align: 'center', color: '#ffd166', weight: 900 });
  const pulse = locksLeft <= 4 ? 1 + 0.05 * Math.sin(t * 0.008) : 1;
  ctx.save();
  ctx.translate(640, 60);
  ctx.scale(pulse, pulse);
  text(ctx, `${locksLeft} / 96`, 0, 0, { size: 38, align: 'center', color: '#fff3c4', weight: 900, font: 'ui-monospace, monospace' });
  ctx.restore();
  // Right: countdown, the one life, alarm pips.
  const danger = state.timeLeft <= 120 && state.mode === 'playing';
  text(ctx, `⏳ ${formatTime(state.timeLeft)}`, 900, 32, {
    size: 36, color: danger && Math.sin(t * 0.01) > 0 ? '#ff6b6b' : '#f5ead2', weight: 900,
    font: 'ui-monospace, monospace',
  });
  text(ctx, '❤ 1 LIFE', 1120, 32, { size: 32, color: '#ff8fa3', weight: 900 });
  text(ctx, 'ALARM', 900, 66, { size: 16, color: '#cbbaa0', weight: 900 });
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < state.alarm ? '#e5484d' : 'rgba(255,240,210,0.22)';
    ctx.beginPath(); ctx.arc(978 + i * 26, 66, 9, 0, Math.PI * 2); ctx.fill();
    if (i < state.alarm) {
      ctx.strokeStyle = 'rgba(255,180,180,0.9)'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  text(ctx, state.muted ? 'muted (N)' : 'sound on (N)', 1120, 66, { size: 16, color: 'rgba(245,234,210,0.65)' });
}

const TOOL_ICONS = {
  screwdriver: '🪛', oilcan: '🛢', fuse: '⚡', crank: '⚙', pliers: '✂', magnet: '🧲',
};

export function itemIcon(item) {
  if (item.kind === 'key') return '🗝';
  return TOOL_ICONS[item.tool] ?? '🔧';
}

function drawInventory(ctx, state) {
  ctx.fillStyle = 'rgba(12,9,6,0.96)';
  ctx.fillRect(0, INV_Y, W, H - INV_Y);
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(0, INV_Y, W, 3);
  INV_SLOTS.forEach((slot, i) => {
    const item = state.inventory[i];
    const selected = item && state.selectedItemId === item.id;
    panel(ctx, slot.x, slot.y, slot.w, slot.h,
      selected ? 'rgba(92,64,16,0.98)' : 'rgba(34,26,18,0.95)',
      selected ? '#ffd166' : 'rgba(201,162,39,0.45)');
    if (item) {
      ctx.save();
      if (item.used) ctx.globalAlpha = 0.38;
      text(ctx, itemIcon(item), slot.x + slot.w / 2, slot.y + 30, { size: 36, align: 'center' });
      text(ctx, item.name, slot.x + slot.w / 2, slot.y + 62, { size: 13.5, align: 'center', color: '#ffe2a8', weight: 700 });
      ctx.restore();
      if (item.used) text(ctx, '✓', slot.x + slot.w - 13, slot.y + 14, { size: 17, align: 'center', color: '#8ce6a0', weight: 900 });
    }
  });
  // Message line.
  const msgX = 548;
  panel(ctx, msgX, INV_Y + 14, 392, 78, 'rgba(24,18,12,0.95)', 'rgba(201,162,39,0.35)');
  wrapText(ctx, state.message, msgX + 16, INV_Y + 36, 360, 21, {
    size: 18.5, color: state.messageKind === 'bad' ? '#ff9d9d' : state.messageKind === 'good' ? '#b8f1cc' : '#f5ead2',
  });
  // Buttons.
  for (const button of HUD_BUTTONS) {
    const hovered = state.hover?.kind === 'button' && state.hover.id === button.id;
    panel(ctx, button.x, button.y, button.w, button.h,
      hovered ? 'rgba(92,64,16,0.98)' : 'rgba(34,26,18,0.95)', 'rgba(201,162,39,0.7)');
    const label = button.id === 'sound' ? (state.muted ? 'SOUND OFF' : 'SOUND ON')
      : button.id === 'pause' ? (state.mode === 'paused' ? 'RESUME' : 'PAUSE')
      : button.label;
    text(ctx, label, button.x + button.w / 2, button.y + button.h / 2 + 1, {
      size: 16, align: 'center', color: '#ffe2a8', weight: 900,
    });
  }
}

function wrapText(ctx, str, x, y, maxWidth, lineHeight, { size = 19, color = '#f5ead2', weight = 700, align = 'left' } = {}) {
  ctx.save();
  ctx.font = `${weight} ${size}px Georgia, serif`;
  const words = String(str).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((l, i) => {
    text(ctx, l, align === 'center' ? x + maxWidth / 2 : x, y + i * lineHeight, { size, color, weight, align });
  });
  ctx.restore();
  return lines.length;
}

// ---------- puzzle overlays ----------

function drawOverlay(ctx, state, t) {
  const overlay = state.overlay;
  if (!overlay) return;
  const { x, y, w, h } = OVERLAY;
  ctx.fillStyle = 'rgba(6,4,3,0.45)';
  ctx.fillRect(0, HUD_H, W, INV_Y - HUD_H);
  panel(ctx, x, y, w, h, 'rgba(26,19,12,0.98)', '#c9a227');
  panel(ctx, x + 10, y + 10, w - 20, h - 20, 'rgba(0,0,0,0)', 'rgba(201,162,39,0.35)');
  const lock = state.room.locks[overlay.lockIndex];
  const titles = {
    keypad: '🔢 KEYPAD LOCK',
    dial: '◉ COMBINATION DIALS',
    symbols: '★ SYMBOL LOCK',
    levers: '⚙ LEVER LOCK',
  };
  text(ctx, titles[overlay.type], x + 34, y + 40, { size: 30, color: '#ffe2a8', weight: 900 });
  const prompts = {
    keypad: 'Four digits. The clue is hidden in plain sight.',
    dial: 'Three dials, 0–9. Click a dial or use ▲ ▼.',
    symbols: 'Press the four symbols in the mural’s order.',
    levers: 'Pull the four levers in the ribbons’ order.',
  };
  text(ctx, prompts[overlay.type], x + 34, y + 74, { size: 18, color: 'rgba(245,234,210,0.8)', weight: 400 });

  const buttons = overlayButtons(overlay);
  for (const button of buttons) {
    const hovered = state.hover?.kind === 'overlay' && state.hover.id === button.id;
    if (button.id.startsWith('dial:')) continue; // dial faces drawn below
    if (button.id.startsWith('lever:')) continue;
    panel(ctx, button.x, button.y, button.w, button.h,
      hovered ? 'rgba(122,84,22,0.98)' : 'rgba(48,36,22,0.98)', 'rgba(255,214,130,0.75)');
    text(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2 + 1, {
      size: button.id === 'dial-submit' ? 20 : 27, align: 'center', color: '#ffe2a8', weight: 900,
      font: 'ui-monospace, monospace',
    });
  }

  if (overlay.type === 'keypad') {
    panel(ctx, x + 96, y + 92, 272, 48, '#0e1a12', '#46a758');
    const shown = overlay.entry.join(' ') + (overlay.entry.length < 4 ? ' _'.repeat(4 - overlay.entry.length) : '');
    text(ctx, shown.trim(), x + 232, y + 117, { size: 32, align: 'center', color: '#8ef0a8', weight: 900, font: 'ui-monospace, monospace' });
  } else if (overlay.type === 'dial') {
    overlay.dials.forEach((value, i) => {
      const cx = x + 96 + i * 136;
      const cy = y + 252;
      ctx.fillStyle = '#17110a';
      ctx.beginPath(); ctx.arc(cx, cy, 54, 0, Math.PI * 2); ctx.fill();
      const grad = ctx.createRadialGradient(cx - 16, cy - 18, 8, cx, cy, 54);
      grad.addColorStop(0, '#e8c85a'); grad.addColorStop(1, '#8a6414');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(cx, cy, 48, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(60,40,8,0.9)'; ctx.lineWidth = 3; ctx.stroke();
      for (let n = 0; n < 10; n++) {
        const a = -Math.PI / 2 + ((n - value) / 10) * Math.PI * 2;
        const nx = cx + Math.cos(a) * 36;
        const ny = cy + Math.sin(a) * 36;
        text(ctx, String(n), nx, ny, {
          size: n === value ? 24 : 15, align: 'center',
          color: n === value ? '#241806' : 'rgba(58,40,8,0.65)', weight: 900, font: 'ui-monospace, monospace',
        });
      }
      ctx.fillStyle = '#b03a3a';
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 62); ctx.lineTo(cx + 8, cy - 62); ctx.lineTo(cx, cy - 48);
      ctx.closePath(); ctx.fill();
      text(ctx, String(value), cx, cy + 2, { size: 40, align: 'center', color: '#241806', weight: 900, font: 'ui-monospace, monospace' });
    });
  } else if (overlay.type === 'symbols') {
    for (let i = 0; i < 4; i++) {
      const cx = x + w / 2 - 66 + i * 44;
      const filled = i < overlay.progress.length;
      ctx.fillStyle = filled ? '#ffd166' : 'rgba(255,240,210,0.18)';
      ctx.beginPath(); ctx.arc(cx, y + 118, 15, 0, Math.PI * 2); ctx.fill();
      if (filled) {
        text(ctx, SYMBOL_GLYPHS[overlay.progress[i]], cx, y + 119, { size: 18, align: 'center', color: '#241806', weight: 900 });
      }
    }
  } else if (overlay.type === 'levers') {
    for (let i = 0; i < 4; i++) {
      const cx = x + w / 2 - 66 + i * 44;
      const filled = i < overlay.progress.length;
      const color = filled ? LEVER_COLORS.find((c) => c.id === overlay.progress[i]).hex : 'rgba(255,240,210,0.18)';
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(cx, y + 118, 14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,210,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    }
    for (const button of buttons.filter((b) => b.id.startsWith('lever:'))) {
      const pulled = overlay.progress.includes(button.id.slice(6));
      const hovered = state.hover?.kind === 'overlay' && state.hover.id === button.id;
      panel(ctx, button.x, button.y, button.w, button.h,
        hovered ? 'rgba(70,52,30,0.98)' : 'rgba(40,30,19,0.98)', 'rgba(255,214,130,0.6)');
      const cx = button.x + button.w / 2;
      ctx.strokeStyle = '#2a2118'; ctx.lineWidth = 12; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx, button.y + 128); ctx.lineTo(cx, button.y + (pulled ? 118 : 42)); ctx.stroke();
      ctx.fillStyle = button.color;
      ctx.beginPath(); ctx.arc(cx, button.y + (pulled ? 118 : 38), 24, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,210,0.85)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#17110a';
      ctx.beginPath(); ctx.arc(cx, button.y + 132, 13, 0, Math.PI * 2); ctx.fill();
      text(ctx, button.label, cx, button.y + button.h - 18, { size: 16, align: 'center', color: '#ffe2a8', weight: 900 });
    }
  }
  void lock;
  void t;
}

function drawCluePanel(ctx, state) {
  if (!state.cluePanel) return;
  const x = 226;
  const y = 462;
  const w = 700;
  const h = 132;
  panel(ctx, x, y, w, h, 'rgba(243,229,195,0.98)', '#8a6414');
  text(ctx, '🔍 CLUE', x + 26, y + 28, { size: 19, color: '#7a5410', weight: 900 });
  wrapText(ctx, state.cluePanel, x + 26, y + 62, w - 52, 27, { size: 22, color: '#33240e', weight: 700 });
  text(ctx, 'click anywhere to put it down', x + w - 26, y + h - 18, {
    size: 14.5, align: 'right', color: 'rgba(90,64,24,0.75)', weight: 400,
  });
}

// ---------- title / pause / endings ----------

function drawTitle(ctx, state, t) {
  const x = 52;
  const y = 118;
  const w = 588;
  const h = 472;
  panel(ctx, x, y, w, h, 'rgba(14,10,7,0.96)', '#c9a227');
  text(ctx, '24 Rooms, 96 Locks, 1 Life Out', x + 36, y + 44, { size: 33, color: '#fff3c4', weight: 900 });
  const rows = [
    ['24', 'ROOMS', '#9fd8ff'],
    ['96', 'LOCKS — four on every door', '#ffd166'],
    ['1', 'LIFE — and 30 minutes of air', '#ff8fa3'],
  ];
  rows.forEach(([num, label, color], i) => {
    const ry = y + 100 + i * 68;
    text(ctx, num, x + 96, ry, { size: 62, align: 'center', color, weight: 900, font: 'ui-monospace, monospace' });
    text(ctx, label, x + 168, ry + 2, { size: 25, color: '#f5ead2', weight: 900 });
  });
  wrapText(ctx,
    'Search the furniture — every clue hides in plain sight. Click a padlock to work it: keypads, dials, brass keys, symbols, levers, mechanisms. Five loud mistakes wake the house.',
    x + 36, y + 302, w - 72, 24, { size: 18.5, color: 'rgba(245,234,210,0.92)', weight: 400 });
  const hovered = state.hover?.kind === 'start';
  const pulse = 1 + 0.02 * Math.sin(t * 0.005);
  ctx.save();
  ctx.translate(START_BUTTON.x + START_BUTTON.w / 2, START_BUTTON.y + START_BUTTON.h / 2);
  ctx.scale(pulse, pulse);
  panel(ctx, -START_BUTTON.w / 2, -START_BUTTON.h / 2, START_BUTTON.w, START_BUTTON.h,
    hovered ? '#a87c1e' : '#8a6414', '#ffd166');
  text(ctx, '▶  START ESCAPING', 0, 2, { size: 26, align: 'center', color: '#fff8e0', weight: 900 });
  ctx.restore();
  text(ctx, 'mouse + keyboard · P pause · H hint · N sound', x + w - 30, y + h - 22, {
    size: 16, align: 'right', color: 'rgba(245,234,210,0.7)', weight: 400,
  });
  if (state.bestTime) {
    text(ctx, `Best escape: ${formatTime(state.bestTime)}`, x + 36, y + h - 22, {
      size: 17, color: '#b8f1cc', weight: 700,
    });
  }
}

function drawEndPanel(ctx, state) {
  const won = state.mode === 'won';
  ctx.fillStyle = won ? 'rgba(20,16,6,0.45)' : 'rgba(10,4,4,0.62)';
  ctx.fillRect(0, HUD_H, W, INV_Y - HUD_H);
  const x = 330;
  const y = 150;
  const w = 620;
  const h = 400;
  panel(ctx, x, y, w, h, 'rgba(16,12,8,0.95)', won ? '#ffd166' : '#e5484d');
  if (won) {
    text(ctx, '🌧 YOU ARE OUT', x + w / 2, y + 66, { size: 52, align: 'center', color: '#fff3c4', weight: 900 });
    text(ctx, '24 rooms · 96 locks · 1 life, still yours', x + w / 2, y + 118, { size: 24, align: 'center', color: '#ffd166', weight: 900 });
    text(ctx, `Escaped with ${formatTime(state.timeLeft)} of air to spare`, x + w / 2, y + 168, { size: 23, align: 'center', color: '#f5ead2' });
    text(ctx, `Time used ${formatTime(state.elapsed)} · hints ${state.hintsUsed} · alarm ${state.alarm}/5`, x + w / 2, y + 206, { size: 20, align: 'center', color: 'rgba(245,234,210,0.85)', weight: 400 });
    if (state.bestTime) {
      text(ctx, `Best escape: ${formatTime(state.bestTime)}`, x + w / 2, y + 244, { size: 20, align: 'center', color: '#b8f1cc' });
    }
  } else {
    text(ctx, '🔒 THE HOUSE KEEPS YOU', x + w / 2, y + 66, { size: 44, align: 'center', color: '#ffb3b3', weight: 900 });
    text(ctx, state.loseReason || 'Your one life is spent.', x + w / 2, y + 122, { size: 24, align: 'center', color: '#f5ead2' });
    text(ctx, `You reached room ${state.room.index + 1} of 24 · ${96 - state.locksLeft} locks opened`, x + w / 2, y + 170, { size: 22, align: 'center', color: '#ffd166' });
    text(ctx, 'The clues were in plain sight. They still are.', x + w / 2, y + 212, { size: 19, align: 'center', color: 'rgba(245,234,210,0.8)', weight: 400 });
  }
  const hovered = state.hover?.kind === 'again';
  panel(ctx, AGAIN_BUTTON.x, AGAIN_BUTTON.y, AGAIN_BUTTON.w, AGAIN_BUTTON.h,
    hovered ? '#a87c1e' : '#8a6414', '#ffd166');
  text(ctx, won ? '↻ ESCAPE AGAIN' : '↻ TRY AGAIN — 1 LIFE', AGAIN_BUTTON.x + AGAIN_BUTTON.w / 2, AGAIN_BUTTON.y + AGAIN_BUTTON.h / 2 + 2, {
    size: 24, align: 'center', color: '#fff8e0', weight: 900,
  });
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8,6,4,0.66)';
  ctx.fillRect(0, HUD_H, W, INV_Y - HUD_H);
  panel(ctx, 440, 240, 400, 210, 'rgba(16,12,8,0.96)', '#c9a227');
  text(ctx, '⏸ PAUSED', 640, 300, { size: 42, align: 'center', color: '#ffe2a8', weight: 900 });
  text(ctx, 'The house holds its breath.', 640, 348, { size: 20, align: 'center', color: 'rgba(245,234,210,0.85)', weight: 400 });
  text(ctx, 'P / Esc to resume · R restart · N sound', 640, 392, { size: 18, align: 'center', color: 'rgba(245,234,210,0.7)', weight: 400 });
}

// ---------- frame ----------

export function draw(ctx, state, t) {
  ctx.clearRect(0, 0, W, H);
  drawRoom(ctx, state, t);
  for (let i = 0; i < state.room.props.length; i++) drawProp(ctx, state, i, t);
  drawDoor(ctx, state, t);
  drawFigure(ctx, state, t);
  // Vignette.
  const vig = ctx.createRadialGradient(640, 360, 420, 640, 360, 860);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(229,72,77,${state.flash * 0.22})`;
    ctx.fillRect(0, 0, W, H);
  }
  drawHud(ctx, state, t);
  drawInventory(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state, t);
  if (state.mode === 'paused') drawPause(ctx);
  if (state.mode === 'won' || state.mode === 'lost') drawEndPanel(ctx, state);
  drawOverlay(ctx, state, t);
  drawCluePanel(ctx, state);
}
