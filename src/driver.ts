/**
 * Demonstration driver.
 *
 * Seeds two users across three services (one per pricing model), inserts usage
 * events deliberately out of order, then generates and prints an invoice for each
 * user over a one-month billing period.
 *
 * Run with:  npm start
 */
import { usageEvent } from "./domain/types.ts";
import type { Period } from "./domain/types.ts";
import { InMemoryUsageStore } from "./store/usageStore.ts";
import { loadPricingConfig } from "./pricing/config.ts";
import { createDefaultRegistry } from "./pricing/registry.ts";
import { InvoiceService } from "./invoice/invoiceService.ts";
import { formatInvoice } from "./invoice/format.ts";

const configUrl = new URL("../config/pricing.json", import.meta.url);
const config = loadPricingConfig(configUrl);
const registry = createDefaultRegistry();

const store = new InMemoryUsageStore();

// July 2026, half-open: includes July 1 .. July 31, excludes Aug 1.
const july: Period = {
  start: new Date("2026-07-01T00:00:00Z"),
  end: new Date("2026-08-01T00:00:00Z"),
};

// --- Usage, inserted intentionally out of chronological order ---------------
store.addAll([
  // Alice: storage (flat) on two buckets, compute (tiered), api (subscription).
  usageEvent({ userId: "alice", resourceId: "bucket-eu", serviceType: "storage", quantity: "500", unit: "GB-hour", timestamp: new Date("2026-07-20T10:00:00Z") }),
  usageEvent({ userId: "alice", resourceId: "vm-1", serviceType: "compute", quantity: "600", unit: "compute-hour", timestamp: new Date("2026-07-05T00:00:00Z") }),
  usageEvent({ userId: "alice", resourceId: "bucket-us", serviceType: "storage", quantity: "1000", unit: "GB-hour", timestamp: new Date("2026-07-02T08:00:00Z") }),
  usageEvent({ userId: "alice", resourceId: "vm-1", serviceType: "compute", quantity: "700", unit: "compute-hour", timestamp: new Date("2026-07-25T00:00:00Z") }),
  usageEvent({ userId: "alice", resourceId: "gateway", serviceType: "api", quantity: "1200000", unit: "call", timestamp: new Date("2026-07-15T12:00:00Z") }),

  // Bob: compute (tiered) staying within the first tier, api under the included allowance.
  usageEvent({ userId: "bob", resourceId: "vm-x", serviceType: "compute", quantity: "80", unit: "compute-hour", timestamp: new Date("2026-07-10T00:00:00Z") }),
  usageEvent({ userId: "bob", resourceId: "gateway", serviceType: "api", quantity: "250000", unit: "call", timestamp: new Date("2026-07-18T00:00:00Z") }),

  // Out-of-period noise that must NOT be billed (June and August).
  usageEvent({ userId: "alice", resourceId: "bucket-us", serviceType: "storage", quantity: "9999", unit: "GB-hour", timestamp: new Date("2026-06-30T23:59:59Z") }),
  usageEvent({ userId: "alice", resourceId: "gateway", serviceType: "api", quantity: "9999", unit: "call", timestamp: new Date("2026-08-01T00:00:00Z") }),
]);

const invoicing = new InvoiceService(store, config, registry);

for (const userId of ["alice", "bob"]) {
  console.log(formatInvoice(invoicing.generate(userId, july)));
  console.log("");
}
