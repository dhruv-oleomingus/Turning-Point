// Scroll, swipe or keys move a target; the piece eases towards it. A flick carries on a little.
export const INPUT = { wheelUnitsPerPixel: 1 / 900, touchUnitsPerScreen: 1.1, keyStep: 0.4, smoothing: 7, momentum: 0.35 };

export class Scroll {
  listeners = [];
  velocity = 0; lastY = null; lastT = 0;

  constructor(start = 0) {
    this.target = this.value = start;
    addEventListener('wheel', (e) => {
      if (e.target.closest?.('.xinfo')) return;       // let the About text scroll
      e.preventDefault();
      const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
      this.bump(d * INPUT.wheelUnitsPerPixel);
    }, { passive: false });
    addEventListener('touchstart', (e) => { if (e.target.closest?.('.xinfo')) { this.lastY = null; return; } this.lastY = e.touches[0].clientY; this.lastT = performance.now(); this.velocity = 0; }, { passive: true });
    addEventListener('touchmove', (e) => {
      if (this.lastY === null) return;
      e.preventDefault();
      const y = e.touches[0].clientY, t = performance.now();
      const d = (this.lastY - y) / innerHeight * INPUT.touchUnitsPerScreen;
      this.velocity = d / Math.max(1, t - this.lastT) * 1000;
      this.lastY = y; this.lastT = t;
      this.bump(d);
    }, { passive: false });
    const end = () => {
      if (this.lastY !== null && performance.now() - this.lastT < 120) this.bump(this.velocity * INPUT.momentum);
      this.lastY = null;
    };
    addEventListener('touchend', end); addEventListener('touchcancel', end);
    addEventListener('keydown', (e) => {
      if (['ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); this.bump(INPUT.keyStep); }
      if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); this.bump(-INPUT.keyStep); }
    });
  }

  onInput(fn) { this.listeners.push(fn); }
  bump(d) { this.target = Math.max(0, this.target + d); this.listeners.forEach((f) => f()); }
  update(dt) { this.value += (this.target - this.value) * (1 - Math.exp(-INPUT.smoothing * dt)); return this.value; }
}
