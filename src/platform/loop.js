/**
 * Fixed-timestep requestAnimationFrame accumulator loop for NOONMARK.
 * Guarantees single rAF scheduling, clamped dt <= 0.05s, and max 5 steps/frame.
 */
import { FIXED_DT, MAX_DT, MAX_STEPS_PER_FRAME } from '../sim/constants.js';

export function createGameLoop(onFixedStep, onRender) {
  let rafId = null;
  let running = false;
  let lastTime = 0;
  let accumulator = 0;

  function frame(now) {
    if (!running) return;
    rafId = requestAnimationFrame(frame);

    const rawDt = lastTime === 0 ? FIXED_DT : (now - lastTime) / 1000;
    lastTime = now;

    const clampedDt = Number.isFinite(rawDt) && rawDt > 0 ? Math.min(rawDt, MAX_DT) : FIXED_DT;
    accumulator += clampedDt;

    let steps = 0;
    while (accumulator >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
      onFixedStep(FIXED_DT);
      accumulator -= FIXED_DT;
      steps += 1;
    }

    // Prevent spiral-of-death backlog after background stalls
    if (steps >= MAX_STEPS_PER_FRAME && accumulator > FIXED_DT) {
      accumulator = 0;
    }

    const alpha = Math.max(0, Math.min(1, accumulator / FIXED_DT));
    onRender(alpha, clampedDt);
  }

  function start() {
    if (running) return;
    running = true;
    lastTime = 0;
    accumulator = 0;
    rafId = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTime = 0;
    accumulator = 0;
  }

  function isRunning() {
    return running;
  }

  return { start, stop, isRunning };
}
