import { Decimal } from "../money/decimal.ts";
import { decimalParam, type PricingParams, type PricingStrategy } from "./strategy.ts";
import { computeTieredCost, parseTiers } from "./tiered.ts";

/**
 * Graduated-with-cap pricing: tiered pricing, but the total charge is capped at a
 * maximum. This is the answer to the interview's live probe ("add a graduated-with-cap
 * model") and demonstrates the extension model end to end:
 *
 *   1. one new file (this one) implementing PricingStrategy,
 *   2. one line in registry.ts to register it,
 *   3. one config entry to use it for a service.
 *
 * No existing pricing or invoicing code changes. It also reuses the tier band
 * arithmetic from tiered.ts rather than reimplementing it.
 *
 * Config params:
 *   { "tiers": [ ... ], "cap": "500" }
 */
export class GraduatedWithCapStrategy implements PricingStrategy {
  price(totalQuantity: Decimal, params: PricingParams): Decimal {
    const cost = computeTieredCost(totalQuantity, parseTiers(params));
    const cap = decimalParam(params, "cap");
    return Decimal.min(cost, cap);
  }
}
