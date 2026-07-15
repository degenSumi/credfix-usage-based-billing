import { Decimal } from "../money/decimal.ts";
import { type PricingParams, type PricingStrategy } from "./strategy.ts";

/**
 * One tier band. `upTo` is the cumulative quantity at which this band ends
 * (null means "everything beyond the previous band"). `rate` is the per-unit
 * price within the band.
 */
export interface Tier {
  readonly upTo: Decimal | null;
  readonly rate: Decimal;
}

/**
 * Tiered (graduated) pricing: each band of quantity is priced at its own rate.
 * e.g. compute-hours: first 100 at $0.10, next 900 at $0.08, beyond at $0.05.
 *
 * Config params:
 *   { "tiers": [
 *       { "upTo": 100,  "rate": "0.10" },
 *       { "upTo": 1000, "rate": "0.08" },
 *       { "upTo": null, "rate": "0.05" }
 *   ] }
 */
export class TieredStrategy implements PricingStrategy {
  price(totalQuantity: Decimal, params: PricingParams): Decimal {
    return computeTieredCost(totalQuantity, parseTiers(params));
  }
}

/**
 * Walk the tiers in order, charging each band's share of the quantity at its rate.
 * Exposed separately so other models (e.g. graduated-with-cap) can reuse the exact
 * band arithmetic instead of duplicating it.
 */
export function computeTieredCost(totalQuantity: Decimal, tiers: readonly Tier[]): Decimal {
  let remaining = totalQuantity;
  let previousBoundary = Decimal.ZERO;
  let cost = Decimal.ZERO;

  for (const tier of tiers) {
    if (!remaining.gt(Decimal.ZERO)) break;

    const bandSize =
      tier.upTo === null
        ? remaining // open-ended final tier absorbs the rest
        : Decimal.min(remaining, tier.upTo.sub(previousBoundary));

    if (bandSize.gt(Decimal.ZERO)) {
      cost = cost.add(bandSize.mul(tier.rate));
      remaining = remaining.sub(bandSize);
    }
    if (tier.upTo !== null) previousBoundary = tier.upTo;
  }

  return cost;
}

/** Parse and validate the tier list from raw config params. */
export function parseTiers(params: PricingParams): Tier[] {
  const raw = params.tiers;
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error(`Tiered pricing requires a non-empty "tiers" array, got ${JSON.stringify(raw)}`);
  }
  return raw.map((entry, index) => {
    const upTo = entry.upTo === null || entry.upTo === undefined ? null : Decimal.from(entry.upTo);
    const rate = Decimal.from(entry.rate);
    if (upTo !== null && !upTo.gt(Decimal.ZERO)) {
      throw new Error(`Tier ${index} "upTo" must be positive or null`);
    }
    return { upTo, rate };
  });
}
