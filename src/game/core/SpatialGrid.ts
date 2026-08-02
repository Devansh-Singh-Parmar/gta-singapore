/**
 * Uniform-grid spatial partition. Rebuilt fresh every frame (O(n)) rather
 * than incrementally maintained — with a few hundred moving entities that's
 * far cheaper than the bookkeeping an incremental structure would need, and
 * it can never drift out of sync with reality.
 *
 * Turns neighbor queries (crowd collision, AI awareness, obstacle avoidance)
 * from O(n^2) into O(n) amortized, which is what makes 300 NPCs feasible.
 */
export class SpatialGrid<T extends { x: number; y: number }> {
  private cellSize: number;
  private cells = new Map<string, T[]>();

  constructor(cellSize = 96) {
    this.cellSize = cellSize;
  }

  private key(cx: number, cy: number): string {
    return `${cx},${cy}`;
  }

  private cellOf(x: number, y: number): [number, number] {
    return [Math.floor(x / this.cellSize), Math.floor(y / this.cellSize)];
  }

  clear(): void {
    this.cells.clear();
  }

  rebuild(items: Iterable<T>): void {
    this.clear();
    for (const item of items) this.insert(item);
  }

  insert(item: T): void {
    const [cx, cy] = this.cellOf(item.x, item.y);
    const k = this.key(cx, cy);
    let bucket = this.cells.get(k);
    if (!bucket) {
      bucket = [];
      this.cells.set(k, bucket);
    }
    bucket.push(item);
  }

  /** All items in cells overlapping a circle of the given radius around (x, y). */
  queryRadius(x: number, y: number, radius: number): T[] {
    const results: T[] = [];
    const minCx = Math.floor((x - radius) / this.cellSize);
    const maxCx = Math.floor((x + radius) / this.cellSize);
    const minCy = Math.floor((y - radius) / this.cellSize);
    const maxCy = Math.floor((y + radius) / this.cellSize);

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cy = minCy; cy <= maxCy; cy++) {
        const bucket = this.cells.get(this.key(cx, cy));
        if (bucket) results.push(...bucket);
      }
    }
    return results;
  }

  /**
   * Visits every unordered pair of items that share or neighbor a cell,
   * exactly once — the broad phase for pairwise collision resolution.
   * Uses the standard "forward half-neighborhood" trick (compare each cell
   * against itself plus only 4 of its 8 neighbors) so no pair is visited
   * twice and none are missed.
   */
  forEachNearbyPair(cb: (a: T, b: T) => void): void {
    const FORWARD_OFFSETS: Array<[number, number]> = [
      [1, 0], [-1, 1], [0, 1], [1, 1],
    ];

    for (const [k, bucket] of this.cells) {
      const [cxStr, cyStr] = k.split(",");
      const cx = Number(cxStr), cy = Number(cyStr);

      for (let i = 0; i < bucket.length; i++) {
        for (let j = i + 1; j < bucket.length; j++) {
          cb(bucket[i], bucket[j]);
        }
      }

      for (const [dx, dy] of FORWARD_OFFSETS) {
        const neighbor = this.cells.get(this.key(cx + dx, cy + dy));
        if (!neighbor) continue;
        for (const a of bucket) {
          for (const b of neighbor) cb(a, b);
        }
      }
    }
  }
}
