/** Allows a number of requests per visitor per window. Lives in memory, so it counts per server. */
export class RequestLimit {
  private readonly seen = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  allow(visitor: string): boolean {
    const time = this.now();
    if (this.seen.size > 10_000) {
      for (const [key, entry] of this.seen) if (entry.resetAt <= time) this.seen.delete(key);
    }
    const entry = this.seen.get(visitor);
    if (!entry || entry.resetAt <= time) {
      this.seen.set(visitor, { count: 1, resetAt: time + this.windowMs });
      return true;
    }
    entry.count++;
    return entry.count <= this.max;
  }
}
