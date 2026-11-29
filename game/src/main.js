// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between three screens:
// title, fight (with pause) and match end.
//
// ?shot=start|play|ko|winner stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { Match, PHASE_MATCH_END } from './match.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_FIGHT, SCREEN_MATCH_END, SCREEN_PAUSED, SCREEN_TITLE } from './render.js';
import { makeSounds } from './sounds.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const match = new Match();
const renderer = createRenderer(canvas);
const sounds = makeSounds();

function runShot(name) {
  const scene = stageShot(name, match);
  let painted = 0;
  function paint() {
    renderer.draw(match, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    match.resetMatch();
    accumulator = 0;
    screen = SCREEN_FIGHT;
    announce('Ember Clash. Pyra versus Grom. First to 2 rounds.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_MATCH_END)) startMatch();
    else if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startMatch();
    else if (actions & ACTION_PAUSE && screen === SCREEN_FIGHT) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) {
      screen = SCREEN_FIGHT;
      announce('Playing.');
    }
  }

  function playEvents() {
    for (const event of match.events) {
      if (event === 'hit') sounds.hit();
      else if (event === 'block') sounds.block();
      else if (event === 'special') sounds.special();
      else if (event === 'ko') {
        sounds.ko();
        announce(`${match.fighters[match.roundWinner].def.name} wins round ${match.round}!`);
      }
    }
  }

  function step() {
    match.step(input.read());
    playEvents();
    if (match.phase === PHASE_MATCH_END && screen === SCREEN_FIGHT) {
      screen = SCREEN_MATCH_END;
      announce(`${match.fighters[match.matchWinner].def.name} wins the match! Press R for a rematch.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_FIGHT) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(match, screen);
  }

  // Leaving the tab pauses a running fight rather than letting the timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_FIGHT) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  window.addEventListener('keydown', () => sounds.unlock(), { once: true });

  announce('Ember Clash. Press Enter to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
