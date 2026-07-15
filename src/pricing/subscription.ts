import { Decimal } from "../money/decimal.ts";
import { decimalParam, type PricingParams, type PricingStrategy } from "./strategy.ts";

/**
 * Fixed subscription plus overage: a flat fee that includes an allowance, then a
 * per-unit charge for everything beyond it.
 * e.g. $50/month includes 1,000,000 API calls, then $0.001 each.
 *
 * Config params:
 *   { "monthlyFee": "50", "includedUnits": 1000000, "overageRate": "0.001" }
 */
export class SubscriptionWithOverageStrategy implements PricingStrategy {
  price(totalQuantity: Decimal, params: PricingParams): Decimal {
    const monthlyFee = decimalParam(params, "monthlyFee");
    const includedUnits = decimalParam(params, "includedUnits");
    const overageRate = decimalParam(params, "overageRate");

    const overageUnits = Decimal.max(Decimal.ZERO, totalQuantity.sub(includedUnits));
    return monthlyFee.add(overageUnits.mul(overageRate));
  }
}
