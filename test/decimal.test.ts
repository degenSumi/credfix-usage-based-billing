import { test } from "node:test";
import assert from "node:assert/strict";
import { Decimal } from "../src/money/decimal.ts";

test("adds without binary floating-point drift (0.1 + 0.2 === 0.3)", () => {
  const sum = Decimal.from("0.1").add(Decimal.from("0.2"));
  assert.equal(sum.toString(), "0.3");
  assert.equal(sum.compare(Decimal.from("0.3")), 0);
});

test("multiplies with combined scale and stays exact for sub-cent rates", () => {
  // 1,200,000 API calls at $0.001 each = $1200.000
  const cost = Decimal.from("1200000").mul(Decimal.from("0.001"));
  assert.equal(cost.compare(Decimal.from("1200")), 0);
});

test("compares across differing scales", () => {
  assert.equal(Decimal.from("1.5").compare(Decimal.from("1.50")), 0);
  assert.ok(Decimal.from("1.5").gt(Decimal.from("1.49")));
  assert.ok(Decimal.from("1.5").lt(Decimal.from("1.51")));
});

test("rounds half away from zero (HALF_UP) for money", () => {
  assert.equal(Decimal.from("0.005").toFixed(2), "0.01");
  assert.equal(Decimal.from("0.015").toFixed(2), "0.02");
  assert.equal(Decimal.from("0.014").toFixed(2), "0.01");
  assert.equal(Decimal.from("-0.005").toFixed(2), "-0.01");
});

test("toFixed pads to the requested number of places", () => {
  assert.equal(Decimal.from("50").toFixed(2), "50.00");
  assert.equal(Decimal.from("2.5").toFixed(2), "2.50");
});

test("subtraction and negative values format correctly", () => {
  assert.equal(Decimal.from("100").sub(Decimal.from("100.25")).toString(), "-0.25");
});

test("min and max pick the correct operand", () => {
  assert.equal(Decimal.min(Decimal.from("3"), Decimal.from("5")).toString(), "3");
  assert.equal(Decimal.max(Decimal.from("3"), Decimal.from("5")).toString(), "5");
});

test("rejects malformed literals and non-finite numbers", () => {
  assert.throws(() => Decimal.from("1.2.3"));
  assert.throws(() => Decimal.from("abc"));
  assert.throws(() => Decimal.from(Number.NaN));
});
