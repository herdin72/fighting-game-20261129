// The match: two fighters, rounds, the 60-second timer, projectiles,
// hit sparks, damage numbers, hitstop and screen shake. Pure logic —
// no DOM here, so it can be driven by the live game or by the shot scenes.
import { FIELD, FIGHTERS, FIGHTER, MOVES, PROJECTILE, ROUND_SECONDS, ROUNDS_TO_WIN, STEP, mulberry32 } from './config.js';
import { Fighter, STATE_IDLE, STATE_KO, STATE_WIN, attackIsActive } from './fighter.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_FRAMES = 70;
const FIGHT_FRAMES = 16;
const ROUND_END_FRAMES = 110;

export class Match {
  constructor(seed = 20261129) {
    this.rng = mulberry32(seed);
    this.fighters = [
      new Fighter(FIGHTERS[0], 380, 1),
      new Fighter(FIGHTERS[1], FIELD.width - 380, -1),
    ];
    this.round = 1;
    this.phase = PHASE_INTRO;
    this.phaseTime = 0;
    this.timerFrames = ROUND_SECONDS * 60;
    this.projectiles = [];
    this.particles = [];
    this.floats = [];
    this.hitstop = 0;
    this.shake = 0;
    this.roundWinner = -1;
    this.matchWinner = -1;
    this.banner = '';
    this.events = [];
  }

  get timerSeconds() {
    return Math.max(0, Math.ceil(this.timerFrames / 60));
  }

  resetMatch() {
    this.fighters[0].rounds = 0;
    this.fighters[1].rounds = 0;
    this.round = 1;
    this.matchWinner = -1;
    this.startRound();
  }

  startRound() {
    this.fighters[0].reset(380, 1);
    this.fighters[1].reset(FIELD.width - 380, -1);
    this.phase = PHASE_INTRO;
    this.phaseTime = 0;
    this.timerFrames = ROUND_SECONDS * 60;
    this.projectiles = [];
    this.particles = [];
    this.floats = [];
    this.hitstop = 0;
    this.shake = 0;
    this.roundWinner = -1;
    this.banner = `ROUND ${this.round}`;
  }

  /** One fixed step. `inputs` is an array of two input objects (see fighter.step). */
  step(inputs) {
    this.events = [];
    if (this.hitstop > 0) {
      this.hitstop -= 1;
      this.updateParticles();
      return;
    }
    this.phaseTime += 1;

    if (this.phase === PHASE_INTRO) {
      this.banner = this.phaseTime < INTRO_FRAMES - FIGHT_FRAMES ? `ROUND ${this.round}` : 'FIGHT!';
      if (this.phaseTime >= INTRO_FRAMES) {
        this.phase = PHASE_FIGHT;
        this.phaseTime = 0;
        this.banner = '';
      }
      this.idleStep();
      return;
    }
    if (this.phase === PHASE_ROUND_END) {
      this.updateParticles();
      this.updateProjectiles();
      if (this.phaseTime >= ROUND_END_FRAMES) {
        if (this.matchWinner >= 0) {
          this.phase = PHASE_MATCH_END;
          this.phaseTime = 0;
        } else {
          this.round += 1;
          this.startRound();
        }
      }
      return;
    }
    if (this.phase === PHASE_MATCH_END) {
      this.updateParticles();
      return;
    }

    // PHASE_FIGHT
    const [a, b] = this.fighters;
    a.step(inputs[0], STEP);
    b.step(inputs[1], STEP);
    this.faceEachOther();
    this.separateBodies();
    // The special throws its projectile the moment its startup ends,
    // whether or not the swing itself connected.
    for (let i = 0; i < 2; i++) {
      const f = this.fighters[i];
      if (f.state === 'special' && !f.specialThrown && f.stateTime >= MOVES.special.startup) {
        f.specialThrown = true;
        this.projectiles.push({
          x: f.x + f.dir * 50,
          y: f.y - 95,
          dir: f.dir,
          owner: i,
          color: f.def.accent,
        });
        this.events.push('special');
      }
    }
    this.resolveAttacks();
    this.updateProjectiles();
    this.updateParticles();
    this.timerFrames -= 1;
    if (this.shake > 0) this.shake -= 1;

    if (a.hp <= 0 || b.hp <= 0) {
      this.endRound(a.hp <= 0 ? 1 : 0, 'K.O.');
    } else if (this.timerFrames <= 0) {
      if (a.hp === b.hp) {
        this.banner = 'DRAW';
        this.roundWinner = -1;
        this.phase = PHASE_ROUND_END;
        this.phaseTime = 0;
      } else {
        this.endRound(a.hp > b.hp ? 0 : 1, 'TIME UP');
      }
    }
  }

  idleStep() {
    // Fighters breathe on the spot during the intro.
    for (const f of this.fighters) {
      f.stateTime += 1;
      f.state = STATE_IDLE;
    }
    this.updateParticles();
  }

  faceEachOther() {
    const [a, b] = this.fighters;
    if (a.state === STATE_KO || b.state === STATE_KO) return;
    const dir = a.x < b.x ? 1 : -1;
    if (!a.busy) a.dir = dir;
    if (!b.busy) b.dir = -dir;
  }

  separateBodies() {
    const [a, b] = this.fighters;
    const min = (a.width + b.width) / 2 - 6;
    const dx = b.x - a.x;
    if (Math.abs(dx) < min && Math.abs(a.y - b.y) < 120) {
      const push = (min - Math.abs(dx)) / 2;
      const s = dx >= 0 ? 1 : -1;
      a.x -= s * push;
      b.x += s * push;
    }
  }

  resolveAttacks() {
    const [a, b] = this.fighters;
    this.tryHit(a, b);
    this.tryHit(b, a);
  }

  tryHit(att, def) {
    if (!attackIsActive(att) || att.attackLanded) return;
    const move = MOVES[att.state];
    const dx = (def.x - att.x) * att.dir;
    const reach = move.reach + def.width / 2;
    const vertical = Math.abs(att.y - def.y) < 110;
    if (dx < -10 || dx > reach || !vertical) return;
    att.attackLanded = true;
    const blocked = def.blocking && def.dir === -att.dir;
    def.takeHit(move, att.dir, blocked);
    att.meter = Math.min(FIGHTER.maxMeter, att.meter + move.meter);
    const hx = att.x + att.dir * (move.reach - 14);
    const hy = att.y - 95;
    this.spawnSparks(hx, hy, blocked ? '#7fd4ff' : '#ffd23e', blocked ? 6 : 12);
    this.floats.push({ x: hx, y: hy - 20, text: blocked ? 'BLOCK' : String(move.damage), life: 40, color: blocked ? '#7fd4ff' : '#ffffff' });
    this.hitstop = blocked ? 3 : 5;
    this.shake = blocked ? 3 : 6;
    this.events.push(blocked ? 'block' : 'hit');
    if (att.state === 'special' && !blocked) this.events.push('specialHit');
    if (def.hp <= 0) {
      this.hitstop = 22;
      this.shake = 14;
      this.events.push('ko');
    }
  }

  updateProjectiles() {
    for (const p of this.projectiles) {
      p.x += p.dir * PROJECTILE.speed * STEP;
      const target = this.fighters[1 - p.owner];
      const dx = Math.abs(target.x - p.x);
      if (dx < target.width / 2 + PROJECTILE.width / 2 && Math.abs(target.y - p.y) < 130 && target.state !== STATE_KO) {
        const blocked = target.blocking && target.dir === -p.dir;
        target.takeHit({ damage: PROJECTILE.damage, hitstun: PROJECTILE.hitstun, blockstun: 10, knockback: PROJECTILE.knockback }, p.dir, blocked);
        this.spawnSparks(p.x, p.y, p.color, 14);
        this.hitstop = 4;
        this.shake = 5;
        this.events.push(blocked ? 'block' : 'hit');
        if (target.hp <= 0) this.events.push('ko');
        p.dead = true;
      }
      if (p.x < -40 || p.x > FIELD.width + 40) p.dead = true;
      if (!p.dead && this.rng() < 0.5) {
        this.particles.push({ x: p.x, y: p.y + (this.rng() - 0.5) * 20, vx: -p.dir * 40, vy: (this.rng() - 0.5) * 40, life: 14, max: 14, size: 3, color: p.color });
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  spawnSparks(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const angle = this.rng() * Math.PI * 2;
      const speed = 120 + this.rng() * 320;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        life: 18 + Math.floor(this.rng() * 12),
        max: 30,
        size: 4 + this.rng() * 5,
        color,
      });
    }
  }

  updateParticles() {
    for (const p of this.particles) {
      p.x += p.vx * STEP;
      p.y += p.vy * STEP;
      p.vy += 500 * STEP;
      p.life -= 1;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floats) {
      f.y -= 0.9;
      f.life -= 1;
    }
    this.floats = this.floats.filter((f) => f.life > 0);
  }

  endRound(winner, banner) {
    this.roundWinner = winner;
    this.banner = banner;
    this.fighters[winner].rounds += 1;
    this.fighters[winner].state = STATE_WIN;
    this.fighters[winner].stateTime = 0;
    this.phase = PHASE_ROUND_END;
    this.phaseTime = 0;
    if (this.fighters[winner].rounds >= ROUNDS_TO_WIN) {
      this.matchWinner = winner;
    }
  }
}
