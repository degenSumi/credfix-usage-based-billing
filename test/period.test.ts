import { test } from "node:test";
import assert from "node:assert/strict";
import { InMemoryUsageStore } from "../src/store/usageStore.ts";
import { usageEvent } from "../src/domain/types.ts";
import type { Period } from "../src/domain/types.ts";

const period: Period = {
  start: new Date("2026-07-01T00:00:00Z"),
  end: new Date("2026-08-01T00:00:00Z"),
};

function event(timestamp: string) {
  return usageEvent({
    userId: "u1",
    resourceId: "r1",
    serviceType: "storage",
    quantity: "1",
    unit: "GB-hour",
    timestamp: new Date(timestamp),
  });
}

test("includes an event exactly at start (inclusive lower bound)", () => {
  const store = new InMemoryUsageStore();
  store.add(event("2026-07-01T00:00:00Z"));
  assert.equal(store.query("u1", period).length, 1);
});

test("excludes an event exactly at end (exclusive upper bound)", () => {
  const store = new InMemoryUsageStore();
  store.add(event("2026-08-01T00:00:00Z"));
  assert.equal(store.query("u1", period).length, 0);
});

test("excludes events just before the period", () => {
  const store = new InMemoryUsageStore();
  store.add(event("2026-06-30T23:59:59.999Z"));
  assert.equal(store.query("u1", period).length, 0);
});

test("filters by user id", () => {
  const store = new InMemoryUsageStore();
  store.add(event("2026-07-15T00:00:00Z"));
  assert.equal(store.query("someone-else", period).length, 0);
  assert.equal(store.query("u1", period).length, 1);
});
