import { test } from "node:test";
import assert from "node:assert/strict";
import { Decimal } from "../src/money/decimal.ts";
import { FlatPerUnitStrategy } from "../src/pricing/flat.ts";
import { TieredStrategy } from "../src/pricing/tiered.ts";
import { SubscriptionWithOverageStrategy } from "../src/pricing/subscription.ts";
import { GraduatedWithCapStrategy } from "../src/pricing/graduatedWithCap.ts";

const money = (v: string) => Decimal.from(v);
const priced = (v: Decimal) => v.toFixed(2);

test("flat: charges rate per unit, exact for fractional quantities", () => {
  const flat = new FlatPerUnitStrategy();
  assert.equal(priced(flat.price(money("500"), { ratePerUnit: "0.02" })), "10.00");
  assert.equal(priced(flat.price(money("1234.5"), { ratePerUnit: "0.02" })), "24.69");
});

const computeTiers = {
  tiers: [
    { upTo: 100, rate: "0.10" },
    { upTo: 1000, rate: "0.08" },
    { upTo: null, rate: "0.05" },
  ],
};

test("tiered: within first tier only", () => {
  const tiered = new TieredStrategy();
  // 80 * 0.10 = 8.00
  assert.equal(priced(tiered.price(money("80"), computeTiers)), "8.00");
});

test("tiered: exactly at a tier boundary vs one unit past it", () => {
  const tiered = new TieredStrategy();
  // exactly 100: 100 * 0.10 = 10.00
  assert.equal(priced(tiered.price(money("100"), computeTiers)), "10.00");
  // 101: 100*0.10 + 1*0.08 = 10.08
  assert.equal(priced(tiered.price(money("101"), computeTiers)), "10.08");
});

test("tiered: spans all three bands", () => {
  const tiered = new TieredStrategy();
  // 1300: 100*0.10 + 900*0.08 + 300*0.05 = 10 + 72 + 15 = 97.00
  assert.equal(priced(tiered.price(money("1300"), computeTiers)), "97.00");
});

test("subscription: under the included allowance charges only the flat fee", () => {
  const sub = new SubscriptionWithOverageStrategy();
  const params = { monthlyFee: "50", includedUnits: 1000000, overageRate: "0.001" };
  assert.equal(priced(sub.price(money("250000"), params)), "50.00");
  // exactly at the allowance: still just the fee
  assert.equal(priced(sub.price(money("1000000"), params)), "50.00");
});

test("subscription: overage beyond the allowance", () => {
  const sub = new SubscriptionWithOverageStrategy();
  const params = { monthlyFee: "50", includedUnits: 1000000, overageRate: "0.001" };
  // 1,200,000 -> 50 + 200,000 * 0.001 = 250.00
  assert.equal(priced(sub.price(money("1200000"), params)), "250.00");
});

test("graduatedWithCap: caps the tiered charge (extensibility probe)", () => {
  const capped = new GraduatedWithCapStrategy();
  const params = { ...computeTiers, cap: "50" };
  // Uncapped 1300 would be 97.00; cap pins it to 50.00
  assert.equal(priced(capped.price(money("1300"), params)), "50.00");
  // Below the cap, behaves exactly like tiered
  assert.equal(priced(capped.price(money("100"), params)), "10.00");
});

test("strategies validate their config", () => {
  const tiered = new TieredStrategy();
  assert.throws(() => tiered.price(money("10"), { tiers: [] }));
  const flat = new FlatPerUnitStrategy();
  assert.throws(() => flat.price(money("10"), {}));
});
