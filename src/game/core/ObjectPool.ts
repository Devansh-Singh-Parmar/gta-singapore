/**
 * Generic object pool. Particles and (in principle) any other short-lived
 * object are recycled instead of allocated/GC'd every frame — at 300 NPCs
 * with active crowd effects, particle churn is the single biggest garbage
 * source, and V8's GC pauses are exactly what blow a 60fps frame budget.
 */
export class ObjectPool<T> {
  private free: T[] = [];
  private factory: () => T;
  private reset: (item: T) => void;
  private active = new Set<T>();

  constructor(factory: () => T, reset: (item: T) => void, prealloc = 0) {
    this.factory = factory;
    this.reset = reset;
    for (let i = 0; i < prealloc; i++) this.free.push(factory());
  }

  acquire(): T {
    const item = this.free.pop() ?? this.factory();
    this.active.add(item);
    return item;
  }

  release(item: T): void {
    if (!this.active.has(item)) return;
    this.active.delete(item);
    this.reset(item);
    this.free.push(item);
  }

  releaseAll(): void {
    for (const item of this.active) {
      this.reset(item);
      this.free.push(item);
    }
    this.active.clear();
  }

  get activeCount(): number {
    return this.active.size;
  }

  get pooledCount(): number {
    return this.free.length;
  }
}
