import type { Period, UsageEvent } from "../domain/types.ts";

/**
 * Storage boundary for usage events. Persistence is out of scope, but keeping the
 * store behind an interface means the in-memory implementation below could be
 * swapped for a database-backed one without touching pricing or invoicing.
 */
export interface UsageStore {
  add(event: UsageEvent): void;
  addAll(events: Iterable<UsageEvent>): void;
  /** All events for a user whose timestamp falls in the half-open period [start, end). */
  query(userId: string, period: Period): UsageEvent[];
}

export class InMemoryUsageStore implements UsageStore {
  private readonly events: UsageEvent[] = [];

  add(event: UsageEvent): void {
    this.events.push(event);
  }

  addAll(events: Iterable<UsageEvent>): void {
    for (const event of events) this.add(event);
  }

  query(userId: string, period: Period): UsageEvent[] {
    const start = period.start.getTime();
    const end = period.end.getTime();
    // Filtering purely by timestamp makes the result independent of insertion
    // order, so out-of-order arrival cannot affect correctness.
    return this.events.filter((event) => {
      if (event.userId !== userId) return false;
      const ts = event.timestamp.getTime();
      return ts >= start && ts < end;
    });
  }
}
