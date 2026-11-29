// All drawing: the sunset arena, the two fighters with distinct silhouettes
// and poses, the HUD (health, timer, round pips, meter) and every screen
// (title, fight, pause, match end). Canvas 2D only, no images, no fonts
// from the network — everything is drawn from code.
import { ARENA, FIELD } from './config.js';
import { MOVES } from './config.js';
import { STATE_BLOCK, STATE_HURT, STATE_JAB, STATE_JUMP, STATE_KICK, STATE_KO, STATE_SPECIAL, STATE_WALK, STATE_WIN, attackIsActive } from './fighter.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './match.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_MATCH_END = 'matchEnd';

const W = FIELD.width;
const H = FIELD.height;
const GY = FIELD.groundY;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const clouds = [
    { x: 120, y: 90, s: 1.1 }, { x: 520, y: 60, s: 0.8 }, { x: 900, y: 110, s: 1.3 }, { x: 1120, y: 70, s: 0.7 },
  ];
  let time = 0;

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, GY);
    sky.addColorStop(0, ARENA.skyTop);
    sky.addColorStop(0.55, ARENA.skyMid);
    sky.addColorStop(1, ARENA.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, GY);
    // Low sun.
    ctx.fillStyle = ARENA.sun;
    ctx.beginPath();
    ctx.arc(640, 470, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 210, 62, 0.25)';
    ctx.beginPath();
    ctx.arc(640, 470, 110, 0, Math.PI * 2);
    ctx.fill();
    // Clouds.
    ctx.fillStyle = 'rgba(255, 235, 220, 0.75)';
    for (const c of clouds) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 70 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 40 * c.s, c.y + 6, 46 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Volcano silhouettes, kept low so they never swallow the fighters.
    ctx.fillStyle = ARENA.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, GY);
    ctx.lineTo(180, 500); ctx.lineTo(300, 560); ctx.lineTo(420, GY);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(760, GY);
    ctx.lineTo(980, 480); ctx.lineTo(1120, 560); ctx.lineTo(1280, GY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = ARENA.mountainNear;
    ctx.beginPath();
    ctx.moveTo(300, GY);
    ctx.lineTo(560, 540); ctx.lineTo(700, 580); ctx.lineTo(860, GY);
    ctx.closePath();
    ctx.fill();
    // Arena floor.
    const floor = ctx.createLinearGradient(0, GY, 0, H);
    floor.addColorStop(0, ARENA.floorTop);
    floor.addColorStop(1, ARENA.floor);
    ctx.fillStyle = floor;
    ctx.fillRect(0, GY, W, H - GY);
    ctx.fillStyle = ARENA.floorLine;
    ctx.fillRect(0, GY, W, 4);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (let x = 40; x < W; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, GY + 6);
      ctx.lineTo(x - 18, H);
      ctx.stroke();
    }
    // Braziers at both ends, flames flickering.
    drawTorch(70, GY);
    drawTorch(W - 70, GY);
    // Centre emblem on the floor.
    ctx.strokeStyle = 'rgba(255, 210, 62, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(640, GY + 52, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(640, GY + 18);
    ctx.lineTo(640, GY + 86);
    ctx.moveTo(606, GY + 52);
    ctx.lineTo(674, GY + 52);
    ctx.stroke();
  }

  function drawTorch(x, y) {
    const flick = Math.sin(time * 6 + x) * 4;
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(x - 8, y - 46, 16, 46);
    ctx.fillStyle = '#241a10';
    ctx.fillRect(x - 16, y - 52, 32, 10);
    ctx.fillStyle = ARENA.torch;
    ctx.beginPath();
    ctx.moveTo(x - 12, y - 50);
    ctx.quadraticCurveTo(x + flick, y - 92, x, y - 78 - Math.abs(flick));
    ctx.quadraticCurveTo(x - flick, y - 92, x + 12, y - 50);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(x, y - 58, 6 + flick * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Draw one fighter at its position, posed by its current state. */
  function drawFighter(f) {
    const d = f.def;
    const dir = f.dir;
    const flash = f.state === STATE_HURT && Math.floor(f.stateTime / 2) % 2 === 0;
    ctx.save();
    ctx.translate(f.x, f.y);
    // Drawn 1.3x about the feet, so the fighters read at a glance.
    ctx.translate(0, -4);
    ctx.scale(1.3, 1.3);
    ctx.translate(0, 4);
    ctx.scale(dir, 1);
    if (f.state === STATE_KO) {
      // Lying flat, stars circling.
      ctx.rotate(-Math.PI / 2 * 0.94);
      ctx.translate(0, -6);
    }
    const bob = f.state === STATE_WALK ? Math.abs(Math.sin(f.walkCycle)) * 4 : Math.sin(time * 2 + f.x) * 2;
    const crouch = f.state === STATE_BLOCK ? 10 : 0;
    const hipY = -78 + crouch - bob * 0.3;
    const legSwing = f.state === STATE_WALK ? Math.sin(f.walkCycle) * 14 : 0;
    const lean = f.state === STATE_HURT ? -12 : f.state === STATE_WIN ? -6 : 4;

    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 46, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    const body = flash ? '#ffffff' : d.body;
    const dark = flash ? '#dddddd' : d.dark;
    const light = flash ? '#ffffff' : d.light;

    // Legs, from the hips to the feet.
    ctx.fillStyle = dark;
    ctx.save();
    ctx.translate(-8, hipY + 10);
    ctx.rotate(legSwing * 0.02);
    rr(ctx, -9, 0, 18, 64, 7);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(10, hipY + 10);
    ctx.rotate(-legSwing * 0.02);
    rr(ctx, -9, 0, 18, 64, 7);
    ctx.fill();
    ctx.restore();
    // Kicking leg, extended forward.
    if (f.state === STATE_KICK && attackIsActive(f)) {
      ctx.fillStyle = body;
      rr(ctx, 6, hipY + 22, 78, 16, 8);
      ctx.fill();
      ctx.fillStyle = light;
      rr(ctx, 76, hipY + 18, 18, 22, 6);
      ctx.fill();
    }
    // Torso, leaning into the pose, reaching down to the hips.
    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate((lean * Math.PI) / 180);
    ctx.fillStyle = body;
    rr(ctx, -24, -34, 48, 68, 12);
    ctx.fill();
    // Belt / chest band.
    ctx.fillStyle = d.accent;
    ctx.fillRect(-24, -6, 48, 7);
    // Grom's stone shoulders; Pyra's slim shoulders.
    ctx.fillStyle = light;
    if (f.def.id === 'grom') {
      ctx.beginPath();
      ctx.arc(-22, -26, 14, 0, Math.PI * 2);
      ctx.arc(22, -26, 14, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(-20, -28, 9, 0, Math.PI * 2);
      ctx.arc(20, -28, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    // Arms.
    if (f.state === STATE_JAB && attackIsActive(f)) {
      // Punching arm straight out.
      ctx.fillStyle = d.skin;
      rr(ctx, 8, -26, 74, 13, 6);
      ctx.fill();
      ctx.fillStyle = light;
      rr(ctx, 74, -29, 16, 18, 5);
      ctx.fill();
    } else if (f.state === STATE_BLOCK) {
      // Both forearms up in guard.
      ctx.fillStyle = d.skin;
      rr(ctx, 6, -34, 30, 12, 6);
      ctx.fill();
      rr(ctx, 2, -18, 30, 12, 6);
      ctx.fill();
    } else if (f.state === STATE_SPECIAL && f.stateTime < 14) {
      // Both palms forward, charging the blast.
      ctx.fillStyle = d.accent;
      ctx.beginPath();
      ctx.arc(52, -14, 10 + Math.sin(time * 12) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = d.skin;
      rr(ctx, 8, -22, 40, 12, 6);
      ctx.fill();
    } else {
      // Guard arms at rest.
      ctx.fillStyle = d.skin;
      rr(ctx, 4, -28, 30, 12, 6);
      ctx.fill();
      rr(ctx, -2, -12, 28, 12, 6);
      ctx.fill();
    }
    // Head.
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(6, -52, 19, 0, Math.PI * 2);
    ctx.fill();
    // Pyra's fox ears and tail; Grom's stone crest.
    if (f.def.id === 'pyra') {
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(-6, -64); ctx.lineTo(-2, -84); ctx.lineTo(6, -66);
      ctx.closePath();
      ctx.moveTo(10, -66); ctx.lineTo(18, -84); ctx.lineTo(22, -62);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = d.accent;
      ctx.beginPath();
      ctx.moveTo(-2, -78); ctx.lineTo(0, -84); ctx.lineTo(3, -77);
      ctx.closePath();
      ctx.fill();
      // Tail flame behind.
      ctx.fillStyle = d.accent;
      ctx.beginPath();
      ctx.moveTo(-22, -8);
      ctx.quadraticCurveTo(-52, -26 + Math.sin(time * 5) * 4, -46, -52);
      ctx.quadraticCurveTo(-30, -34, -20, -18);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.moveTo(-10, -66); ctx.lineTo(6, -82); ctx.lineTo(22, -64);
      ctx.closePath();
      ctx.fill();
    }
    // Eye, determined.
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(14, -54, 3.4, 0, Math.PI * 2);
    ctx.fill();
    // Headband.
    ctx.fillStyle = d.accent;
    ctx.fillRect(-12, -64, 38, 5);
    ctx.restore();
    ctx.restore();
  }

  function drawHealthBars(match) {
    const [a, b] = match.fighters;
    bar(40, 26, 520, 26, a.hp / 100, a.def.body, false);
    bar(W - 560, 26, 520, 26, b.hp / 100, b.def.body, true);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${a.def.name} — ${a.def.title}`, 40, 76);
    ctx.textAlign = 'right';
    ctx.fillText(`${b.def.title} — ${b.def.name}`, W - 40, 76);
    // Round pips.
    for (let i = 0; i < 2; i++) {
      pip(320 + i * 30, 34, i < a.rounds, a.def.accent);
      pip(W - 320 - i * 30, 34, i < b.rounds, b.def.accent);
    }
    // Timer.
    ctx.fillStyle = '#1c1426';
    ctx.beginPath();
    ctx.arc(640, 44, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(match.timerSeconds), 640, 55);
    // Meter bars.
    meter(40, 88, 300, a);
    meter(W - 340, 88, 300, b);
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = '#ffd23e';
    ctx.textAlign = 'left';
    ctx.fillText('SPECIAL (F+G)', 40, 118);
    ctx.textAlign = 'right';
    ctx.fillText('SPECIAL (K+L)', W - 40, 118);
  }

  function bar(x, y, w, h, frac, color, flip) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, x - 3, y - 3, w + 6, h + 6, 6);
    ctx.fill();
    ctx.fillStyle = '#3a0d0d';
    rr(ctx, x, y, w, h, 4);
    ctx.fill();
    const fw = Math.max(0, w * frac);
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, '#ffe14d');
    grad.addColorStop(1, color);
    ctx.fillStyle = grad;
    if (flip) rr(ctx, x + w - fw, y, fw, h, 4);
    else rr(ctx, x, y, fw, h, 4);
    ctx.fill();
  }

  function pip(x, y, won, color) {
    ctx.fillStyle = won ? color : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function meter(x, y, w, f) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, x - 2, y - 2, w + 4, 12, 5);
    ctx.fill();
    ctx.fillStyle = f.def.accent;
    const fw = Math.max(0, w * (f.meter / 100));
    if (fw > 0) {
      rr(ctx, x, y, fw, 8, 4);
      ctx.fill();
    }
  }

  function drawProjectiles(match) {
    for (const p of match.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawParticles(match) {
    for (const p of match.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    for (const f of match.floats) {
      ctx.globalAlpha = Math.max(0, f.life / 40);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function banner(text, sub) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 92px sans-serif';
    ctx.fillText(text, 640, 330);
    ctx.shadowBlur = 0;
    if (sub) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(sub, 640, 380);
    }
    ctx.restore();
  }

  function drawTitle(match) {
    ctx.fillStyle = 'rgba(20, 8, 40, 0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 96px sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 24;
    ctx.fillText('EMBER CLASH', 640, 190);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('A two-player duel at the Cinder Arena — first to 2 rounds', 640, 240);
    // The two fighters, facing off.
    const [a, b] = match.fighters;
    const saveA = { x: a.x, y: a.y, dir: a.dir, state: a.state };
    const saveB = { x: b.x, y: b.y, dir: b.dir, state: b.state };
    a.x = 470; a.dir = 1; a.state = 'idle';
    b.x = 810; b.dir = -1; b.state = 'idle';
    drawFighter(a);
    drawFighter(b);
    a.x = saveA.x; a.dir = saveA.dir; a.state = saveA.state;
    b.x = saveB.x; b.dir = saveB.dir; b.state = saveB.state;
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('VS', 640, 560);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText('PYRA — the Ember Fox, quick jab, long roundhouse, fire bolt', 640, 600);
    ctx.fillText('GROM — the Stone Warden, heavy fists, stone shard, slow but sturdy', 640, 628);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 24px sans-serif';
    const blink = Math.floor(time * 2) % 2 === 0;
    if (blink) ctx.fillText('PRESS ENTER TO FIGHT', 640, 676);
    // Controls, bottom corners.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.font = '16px sans-serif';
    ctx.fillText('P1 — A/D move · W jump · S block · F jab · G kick · F+G special', 24, 700);
    ctx.textAlign = 'right';
    ctx.fillText('P2 — ←/→ move · ↑ jump · ↓ block · K jab · L kick · K+L special', W - 24, 700);
  }

  function drawPause() {
    ctx.fillStyle = 'rgba(10, 6, 20, 0.65)';
    ctx.fillRect(0, 0, W, H);
    banner('PAUSED', 'Press P to resume · R to restart the match');
  }

  function drawMatchEnd(match) {
    ctx.fillStyle = 'rgba(20, 8, 40, 0.6)';
    ctx.fillRect(0, 0, W, H);
    const w = match.fighters[match.matchWinner];
    ctx.textAlign = 'center';
    ctx.fillStyle = w.def.accent;
    ctx.font = 'bold 84px sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 22;
    ctx.fillText(`${w.def.name} WINS!`, 640, 300);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`${w.def.name} takes the match ${w.rounds}–${match.fighters[1 - match.matchWinner].rounds} at the Cinder Arena`, 640, 350);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 24px sans-serif';
    const blink = Math.floor(time * 2) % 2 === 0;
    if (blink) ctx.fillText('PRESS R FOR A REMATCH', 640, 410);
  }

  function draw(match, screen) {
    time += 1 / 60;
    ctx.save();
    if (match.shake > 0) {
      ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
    }
    drawBackground();
    if (screen === SCREEN_TITLE) {
      drawTitle(match);
      ctx.restore();
      return;
    }
    for (const f of match.fighters) drawFighter(f);
    drawProjectiles(match);
    drawParticles(match);
    drawHealthBars(match);
    if (screen === SCREEN_PAUSED) {
      drawPause();
    } else if (match.phase === PHASE_INTRO && match.banner) {
      banner(match.banner, match.banner === 'FIGHT!' ? '' : 'First to 2 rounds');
    } else if (match.phase === PHASE_ROUND_END && match.banner) {
      const sub = match.matchWinner >= 0
        ? `${match.fighters[match.matchWinner].def.name} takes the match!`
        : match.roundWinner >= 0
          ? `${match.fighters[match.roundWinner].def.name} takes round ${match.round}`
          : 'No round awarded — fight it again';
      banner(match.banner, sub);
    } else if (match.phase === PHASE_MATCH_END || screen === SCREEN_MATCH_END) {
      drawMatchEnd(match);
    }
    ctx.restore();
  }

  return { draw };
}
