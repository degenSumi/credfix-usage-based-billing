import { test } from "node:test";
import assert from "node:assert/strict";
import { InMemoryUsageStore } from "../src/store/usageStore.ts";
import { usageEvent } from "../src/domain/types.ts";
import type { Period } from "../src/domain/types.ts";
import { createDefaultRegistry } from "../src/pricing/registry.ts";
import { validatePricingConfig } from "../src/pricing/config.ts";
import { InvoiceService } from "../src/invoice/invoiceService.ts";

const period: Period = {
  start: new Date("2026-07-01T00:00:00Z"),
  end: new Date("2026-08-01T00:00:00Z"),
};

const config = validatePricingConfig({
  storage: { model: "flat", unit: "GB-hour", params: { ratePerUnit: "0.02" } },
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
  api: {
    model: "subscription",
    unit: "call",
    params: { monthlyFee: "50", includedUnits: 1000000, overageRate: "0.001" },
  },
});

function buildInvoicing(store: InMemoryUsageStore) {
  return new InvoiceService(store, config, createDefaultRegistry());
}

test("builds line items, per-service subtotals, and a reconciled total", () => {
  const store = new InMemoryUsageStore();
  store.addAll([
    usageEvent({ userId: "alice", resourceId: "bucket-eu", serviceType: "storage", quantity: "500", unit: "GB-hour", timestamp: new Date("2026-07-20T00:00:00Z") }),
    usageEvent({ userId: "alice", resourceId: "bucket-us", serviceType: "storage", quantity: "1000", unit: "GB-hour", timestamp: new Date("2026-07-02T00:00:00Z") }),
    usageEvent({ userId: "alice", resourceId: "vm-1", serviceType: "compute", quantity: "1300", unit: "compute-hour", timestamp: new Date("2026-07-05T00:00:00Z") }),
    usageEvent({ userId: "alice", resourceId: "gateway", serviceType: "api", quantity: "1200000", unit: "call", timestamp: new Date("2026-07-15T00:00:00Z") }),
  ]);

  const invoice = buildInvoicing(store).generate("alice", period);

  // storage: 10 + 20 ; compute: 97 ; api: 250 -> total 377
  assert.equal(invoice.total.toFixed(2), "377.00");

  const subtotals = Object.fromEntries(
    invoice.serviceSubtotals.map((s) => [s.serviceType, s.amount.toFixed(2)]),
  );
  assert.deepEqual(subtotals, { api: "250.00", compute: "97.00", storage: "30.00" });

  // Two storage buckets stay as separate resource line items.
  const storageItems = invoice.lineItems.filter((i) => i.serviceType === "storage");
  assert.equal(storageItems.length, 2);

  // Total equals the sum of the line items (subtotals reconcile).
  const summed = invoice.lineItems.reduce(
    (acc, item) => acc + Number(item.amount.toFixed(2)),
    0,
  );
  assert.equal(summed.toFixed(2), invoice.total.toFixed(2));
});

test("aggregates multiple events for the same resource+service", () => {
  const store = new InMemoryUsageStore();
  store.addAll([
    usageEvent({ userId: "bob", resourceId: "vm-1", serviceType: "compute", quantity: "600", unit: "compute-hour", timestamp: new Date("2026-07-05T00:00:00Z") }),
    usageEvent({ userId: "bob", resourceId: "vm-1", serviceType: "compute", quantity: "700", unit: "compute-hour", timestamp: new Date("2026-07-25T00:00:00Z") }),
  ]);

  const invoice = buildInvoicing(store).generate("bob", period);
  assert.equal(invoice.lineItems.length, 1);
  const [item] = invoice.lineItems;
  assert.ok(item);
  assert.equal(item.quantity.toString(), "1300");
  assert.equal(invoice.total.toFixed(2), "97.00");
});

test("empty usage produces an empty, zero-total invoice", () => {
  const invoice = buildInvoicing(new InMemoryUsageStore()).generate("nobody", period);
  assert.equal(invoice.lineItems.length, 0);
  assert.equal(invoice.total.toFixed(2), "0.00");
});
