import { Decimal } from "../money/decimal.ts";
import { decimalParam, type PricingParams, type PricingStrategy } from "./strategy.ts";

/**
 * Flat per-unit pricing: charge `ratePerUnit` for every unit consumed.
 * e.g. $0.02 per GB-hour of storage.
 *
 * Config params: { "ratePerUnit": "0.02" }
 */
export class FlatPerUnitStrategy implements PricingStrategy {
  price(totalQuantity: Decimal, params: PricingParams): Decimal {
    const rate = decimalParam(params, "ratePerUnit");
    return totalQuantity.mul(rate);
  }
}
