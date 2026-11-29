// One fighter: position, facing, health, meter and the state machine that
// turns inputs into walks, jumps, blocks, attacks, stuns and knockouts.
// This file knows nothing about the DOM; the match drives it once a step.
import { FIELD, FIGHTER, MOVES } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_BLOCK = 'block';
export const STATE_JAB = 'jab';
export const STATE_KICK = 'kick';
export const STATE_SPECIAL = 'special';
export const STATE_HURT = 'hurt';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

const ATTACK_STATES = [STATE_JAB, STATE_KICK, STATE_SPECIAL];

/** Total frames of an attack from its first startup frame to its last recovery frame. */
export function attackLength(move) {
  return move.startup + move.active + move.recovery;
}

/** True while the attack's hitbox is live this frame. */
export function attackIsActive(fighter) {
  const move = MOVES[fighter.state];
  if (!move) return false;
  const t = fighter.stateTime;
  return t >= move.startup && t < move.startup + move.active;
}

export class Fighter {
  constructor(def, x, dir) {
    this.def = def;
    this.x = x;
    this.y = FIELD.groundY;
    this.vx = 0;
    this.vy = 0;
    this.dir = dir; // 1 faces right, -1 faces left
    this.hp = FIGHTER.maxHp;
    this.meter = 0;
    this.rounds = 0;
    this.state = STATE_IDLE;
    this.stateTime = 0;
    this.attackLanded = false;
    this.onGround = true;
    this.walkCycle = 0;
    this.blocking = false;
  }

  get width() {
    return FIGHTER.width;
  }

  get height() {
    return FIGHTER.height;
  }

  get busy() {
    return ATTACK_STATES.includes(this.state) || this.state === STATE_HURT || this.state === STATE_KO;
  }

  reset(x, dir) {
    this.x = x;
    this.y = FIELD.groundY;
    this.vx = 0;
    this.vy = 0;
    this.dir = dir;
    this.hp = FIGHTER.maxHp;
    this.meter = 0;
    this.state = STATE_IDLE;
    this.stateTime = 0;
    this.attackLanded = false;
    this.onGround = true;
    this.blocking = false;
  }

  startAttack(name) {
    this.state = name;
    this.stateTime = 0;
    this.attackLanded = false;
    this.specialThrown = false;
    this.vx = 0;
  }

  takeHit(move, fromDir, blocked) {
    if (this.state === STATE_KO) return;
    const chip = blocked ? 1 : 0;
    this.hp = Math.max(0, this.hp - (blocked ? chip : move.damage));
    this.meter = Math.min(FIGHTER.maxMeter, this.meter + 6);
    this.vx = fromDir * move.knockback * (blocked ? 0.4 : 1);
    if (this.hp <= 0) {
      this.state = STATE_KO;
      this.stateTime = 0;
      this.vx = fromDir * 320;
      return;
    }
    this.state = STATE_HURT;
    this.stateTime = 0;
    this.hurtFrames = blocked ? move.blockstun : move.hitstun;
  }

  /** Advance one fixed step from `input` ({left,right,jump,block,jab,kick,special}). */
  step(input, dt) {
    this.stateTime += 1;
    if (this.state === STATE_KO) {
      this.applyPhysics(dt);
      return;
    }
    if (this.state === STATE_HURT) {
      this.applyPhysics(dt);
      if (this.stateTime >= (this.hurtFrames || 12)) {
        this.state = STATE_IDLE;
        this.stateTime = 0;
      }
      return;
    }
    if (ATTACK_STATES.includes(this.state)) {
      const move = MOVES[this.state];
      this.applyPhysics(dt);
      if (this.stateTime >= attackLength(move)) {
        this.state = STATE_IDLE;
        this.stateTime = 0;
      }
      return;
    }

    // Free to act: walk, jump or block.
    this.blocking = false;
    const speed = this.def.speed;
    if (input.block && this.onGround) {
      this.state = STATE_BLOCK;
      this.blocking = true;
      this.vx = 0;
    } else if (input.left || input.right) {
      const dir = input.left ? -1 : 1;
      this.state = STATE_WALK;
      this.vx = dir * speed;
      this.walkCycle += dt * 10;
    } else {
      this.state = this.onGround ? STATE_IDLE : STATE_JUMP;
      this.vx = 0;
    }
    if (input.jump && this.onGround) {
      this.vy = -FIGHTER.jumpVelocity;
      this.onGround = false;
      this.state = STATE_JUMP;
    }
    if (!this.onGround) this.state = STATE_JUMP;
    if (input.special && this.onGround && this.meter >= FIGHTER.specialCost) {
      this.meter -= FIGHTER.specialCost;
      this.startAttack(STATE_SPECIAL);
    } else if (input.jab && this.onGround) this.startAttack(STATE_JAB);
    else if (input.kick && this.onGround) this.startAttack(STATE_KICK);
    this.applyPhysics(dt);
  }

  applyPhysics(dt) {
    if (!this.onGround) {
      this.vy += FIGHTER.gravity * dt;
      this.y += this.vy * dt;
      if (this.y >= FIELD.groundY) {
        this.y = FIELD.groundY;
        this.vy = 0;
        this.onGround = true;
      }
    }
    this.x += this.vx * dt;
    const half = this.width / 2;
    this.x = Math.max(half + 8, Math.min(FIELD.width - half - 8, this.x));
    // Ground friction when nobody is pushing.
    if (this.onGround && this.state !== STATE_WALK) this.vx *= 0.8;
  }
}
