// Tiny synthesized sound effects with the Web Audio API: no audio files,
// no network. Everything is an oscillator or filtered noise burst, created
// on the first key press (browsers require a user gesture for audio).
let ctx = null;

function audio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type, gain, slideTo) {
  const ac = audio();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  } catch {
    // Audio is decoration; a failure never stops the game.
  }
}

export function makeSounds() {
  return {
    unlock() {
      audio();
    },
    hit() {
      tone(180, 0.09, 'square', 0.12, 60);
    },
    block() {
      tone(900, 0.05, 'triangle', 0.08, 700);
    },
    jump() {
      tone(300, 0.12, 'sine', 0.06, 620);
    },
    special() {
      tone(220, 0.25, 'sawtooth', 0.1, 880);
    },
    ko() {
      tone(120, 0.5, 'sawtooth', 0.16, 40);
      tone(60, 0.6, 'square', 0.12, 30);
    },
  };
}
