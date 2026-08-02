export class InputManager {
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private target: HTMLElement | Window;
  private onKeyDown = (e: KeyboardEvent) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
    if (!this.keys.has(e.key)) this.pressed.add(e.key);
    this.keys.add(e.key);
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key);
  };

  constructor(target: HTMLElement | Window = window) {
    this.target = target;
    this.target.addEventListener("keydown", this.onKeyDown as EventListener, { passive: false } as AddEventListenerOptions);
    this.target.addEventListener("keyup", this.onKeyUp as EventListener);
  }

  destroy(): void {
    this.target.removeEventListener("keydown", this.onKeyDown as EventListener);
    this.target.removeEventListener("keyup", this.onKeyUp as EventListener);
  }

  down(...keys: string[]): boolean {
    return keys.some((k) => this.keys.has(k));
  }

  justPressed(...keys: string[]): boolean {
    return keys.some((k) => this.pressed.has(k));
  }

  clearFrame(): void {
    this.pressed.clear();
  }

  axis(): { x: number; y: number } {
    let x = 0, y = 0;
    if (this.down("ArrowLeft", "a", "A")) x -= 1;
    if (this.down("ArrowRight", "d", "D")) x += 1;
    if (this.down("ArrowUp", "w", "W")) y -= 1;
    if (this.down("ArrowDown", "s", "S")) y += 1;
    return { x, y };
  }
}
