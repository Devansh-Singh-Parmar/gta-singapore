class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set(); // keys down this frame only
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!this.keys.has(e.key)) this.pressed.add(e.key);
      this.keys.add(e.key);
    }, { passive: false });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key);
    });
  }
  down(...keys) {
    return keys.some(k => this.keys.has(k));
  }
  justPressed(...keys) {
    return keys.some(k => this.pressed.has(k));
  }
  clearFrame() {
    this.pressed.clear();
  }
  axis() {
    let x = 0, y = 0;
    if (this.down('ArrowLeft', 'a', 'A')) x -= 1;
    if (this.down('ArrowRight', 'd', 'D')) x += 1;
    if (this.down('ArrowUp', 'w', 'W')) y -= 1;
    if (this.down('ArrowDown', 's', 'S')) y += 1;
    return { x, y };
  }
}
export const input = new Input();
