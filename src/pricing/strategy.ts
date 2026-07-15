import { Decimal } from "../money/decimal.ts";

/**
 * A pricing model. Given the total quantity consumed for one (resource, service)
 * within a billing period, plus the model's configuration parameters, it returns
 * the charge as an exact Decimal.
 *
 * This is the single extension point of the system: a new billing type is a new
 * implementation of this interface registered by name. The invoice engine resolves
 * strategies by name and never branches on service type, so adding a model requires
 * zero changes to existing pricing or invoicing code.
 */
export interface PricingStrategy {
  price(totalQuantity: Decimal, params: PricingParams): Decimal;
}

/** Raw parameters as they appear in configuration for a given service. */
export type PricingParams = Record<string, unknown>;

/** Read a required numeric/decimal param, keeping string values exact. */
export function decimalParam(params: PricingParams, key: string): Decimal {
  const raw = params[key];
  if (typeof raw !== "string" && typeof raw !== "number") {
    throw new Error(`Missing or invalid decimal parameter "${key}" in ${JSON.stringify(params)}`);
  }
  return Decimal.from(raw);
}
