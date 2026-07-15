import { test } from "node:test";
import assert from "node:assert/strict";
import { InMemoryUsageStore } from "../src/store/usageStore.ts";
import { usageEvent } from "../src/domain/types.ts";
import type { Period, UsageEvent } from "../src/domain/types.ts";
import { createDefaultRegistry } from "../src/pricing/registry.ts";
import { validatePricingConfig } from "../src/pricing/config.ts";
import { InvoiceService } from "../src/invoice/invoiceService.ts";

const period: Period = {
  start: new Date("2026-07-01T00:00:00Z"),
  end: new Date("2026-08-01T00:00:00Z"),
};

const config = validatePricingConfig({
  compute: {
    model: "tiered",
    unit: "compute-hour",
    params: {
      tiers: [
        { upTo: 100, rate: "0.10" },
        { upTo: 1000, rate: "0.08" },
        { upTo: null, rate: "0.05" },
      ],
    },
  },
});

// A batch of same-resource events; the tiered total depends on their SUM (1300),
// so any insertion order must yield the same invoice.
const jul05 = usageEvent({ userId: "u", resourceId: "vm", serviceType: "compute", quantity: "300", unit: "compute-hour", timestamp: new Date("2026-07-05T00:00:00Z") });
const jul10 = usageEvent({ userId: "u", resourceId: "vm", serviceType: "compute", quantity: "500", unit: "compute-hour", timestamp: new Date("2026-07-10T00:00:00Z") });
const jul15 = usageEvent({ userId: "u", resourceId: "vm", serviceType: "compute", quantity: "200", unit: "compute-hour", timestamp: new Date("2026-07-15T00:00:00Z") });
const jul20 = usageEvent({ userId: "u", resourceId: "vm", serviceType: "compute", quantity: "300", unit: "compute-hour", timestamp: new Date("2026-07-20T00:00:00Z") });
const events: UsageEvent[] = [jul05, jul10, jul15, jul20];

function invoiceFor(order: UsageEvent[]): string {
  const store = new InMemoryUsageStore();
  store.addAll(order);
  const invoicing = new InvoiceService(store, config, createDefaultRegistry());
  return invoicing.generate("u", period).total.toFixed(2);
}

test("out-of-order insertion yields the same invoice as chronological order", () => {
  const chronological = invoiceFor([...events]);
  const shuffled = invoiceFor([jul15, jul05, jul20, jul10]);
  const reversed = invoiceFor([...events].reverse());

  // 1300 tiered -> 97.00
  assert.equal(chronological, "97.00");
  assert.equal(shuffled, chronological);
  assert.equal(reversed, chronological);
});
