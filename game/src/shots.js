// The screenshot scenes behind ?shot=start|play|ko|winner. Each one plays
// the real match forward from a fresh state for a fixed number of steps,
// steered by a simple autopilot (walk toward the opponent, strike in range,
// block when the other fighter winds up, throw the special from afar), so
// every frame is what a real game looks like and the same seed always gives
// the same frame.
import { MOVES, mulberry32 } from './config.js';
import { PHASE_FIGHT, PHASE_MATCH_END, PHASE_ROUND_END } from './match.js';

/** The autopilot's input for fighter `i` this step, from the live match state. */
function autopilot(match, i, rng) {
  const me = match.fighters[i];
  const foe = match.fighters[1 - i];
  const input = { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
  if (me.state === 'ko' || me.state === 'hurt') return input;
  const dx = foe.x - me.x;
  const dist = Math.abs(dx);
  const toward = dx > 0 ? 'right' : 'left';
  // Block when the opponent is mid-swing and close.
  if ((foe.state === 'jab' || foe.state === 'kick' || foe.state === 'special') && dist < 160 && rng() < 0.55) {
    input.block = true;
    return input;
  }
  if (dist > MOVES.kick.reach + 30) {
    input[toward] = true;
    if (me.meter >= 50 && dist > 260 && rng() < 0.3) {
      input.jab = true;
      input.kick = true;
    }
    if (rng() < 0.01) input.jump = true;
    return input;
  }
  // In range: strike, favouring the kick when the jab would whiff.
  const roll = rng();
  if (roll < 0.45) input.jab = true;
  else if (roll < 0.8) input.kick = true;
  else if (me.meter >= 50) {
    input.jab = true;
    input.kick = true;
  }
  return input;
}

function run(match, steps, rng) {
  for (let i = 0; i < steps; i++) {
    match.step([autopilot(match, 0, rng), autopilot(match, 1, rng)]);
  }
}

/**
 * Set `match` to the named scene and return the screen to draw over it.
 * start: the round-1 intro, both fighters fresh. play: mid-fight, one
 * fighter landing a kick with sparks in the air. ko: the K.O. banner over
 * a fallen fighter. winner: the match-end screen with the winner named.
 */
export function stageShot(name, match) {
  const rng = mulberry32(20261129);
  match.resetMatch();
  if (name === 'play') {
    run(match, 60 * 7, rng);
    // Freeze the frame on a landed kick: walk Pyra into range, swing, and
    // step through the active frames so the hit, sparks and hitstop are real.
    const pyra = match.fighters[0];
    const grom = match.fighters[1];
    if (match.phase === PHASE_FIGHT) {
      pyra.x = grom.x - 100;
      pyra.dir = 1;
      grom.dir = -1;
      pyra.meter = 60;
      grom.hp = 62;
      pyra.hp = 84;
      // A clean stage: both fighters idle on the ground, so the kick below
      // starts from rest and its active frames are the frame we capture.
      for (const f of [pyra, grom]) {
        f.state = 'idle';
        f.stateTime = 0;
        f.vx = 0;
        f.vy = 0;
        f.onGround = true;
        f.blocking = false;
      }
      for (let i = 0; i < 12; i++) {
        const input = { left: false, right: false, jump: false, block: false, jab: false, kick: i === 0, special: false };
        match.step([input, { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false }]);
      }
    }
    return { screen: 'fight' };
  }
  if (name === 'ko') {
    // Fight round 1 out with the autopilot until somebody is knocked out.
    for (let i = 0; i < 60 * 120; i++) {
      run(match, 1, rng);
      if (match.phase === PHASE_ROUND_END || match.phase === PHASE_MATCH_END) break;
    }
    // A few more steps into the slow-mo so the banner and sparks sit well.
    for (let i = 0; i < 18; i++) {
      match.step([
        { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false },
        { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false },
      ]);
    }
    return { screen: 'fight' };
  }
  if (name === 'winner') {
    // Play the whole match out with the autopilot until it is decided.
    for (let i = 0; i < 60 * 400; i++) {
      run(match, 1, rng);
      if (match.phase === PHASE_MATCH_END) break;
    }
    return { screen: 'matchEnd' };
  }
  // start (and anything else): the intro banner over two fresh fighters.
  run(match, 30, rng);
  return { screen: 'fight' };
}
