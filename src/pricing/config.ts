import { readFileSync } from "node:fs";
import type { PricingParams } from "./strategy.ts";

/**
 * Pricing for one service type: which model to use and its parameters.
 * `unit` is informational (echoed onto invoice line items).
 */
export interface ServicePricing {
  readonly model: string;
  readonly unit: string;
  readonly params: PricingParams;
}

/** serviceType -> pricing configuration. */
export type PricingConfig = Record<string, ServicePricing>;

/** Look up the pricing config for a service, failing loudly if unconfigured. */
export function resolvePricing(config: PricingConfig, serviceType: string): ServicePricing {
  const pricing = config[serviceType];
  if (!pricing) {
    const known = Object.keys(config).join(", ") || "(none)";
    throw new Error(`No pricing configured for service "${serviceType}". Configured: ${known}`);
  }
  return pricing;
}

/** Load and lightly validate a pricing config from a JSON file. */
export function loadPricingConfig(filePath: string | URL): PricingConfig {
  const parsed = JSON.parse(readFileSync(filePath, "utf8")) as unknown;
  return validatePricingConfig(parsed);
}

export function validatePricingConfig(value: unknown): PricingConfig {
  if (typeof value !== "object" || value === null) {
    throw new Error("Pricing config must be a JSON object of serviceType -> pricing");
  }
  const config = value as Record<string, unknown>;
  for (const [serviceType, entry] of Object.entries(config)) {
    if (typeof entry !== "object" || entry === null) {
      throw new Error(`Pricing for "${serviceType}" must be an object`);
    }
    const e = entry as Record<string, unknown>;
    if (typeof e.model !== "string") {
      throw new Error(`Pricing for "${serviceType}" is missing a string "model"`);
    }
    if (typeof e.unit !== "string") {
      throw new Error(`Pricing for "${serviceType}" is missing a string "unit"`);
    }
    if (typeof e.params !== "object" || e.params === null) {
      throw new Error(`Pricing for "${serviceType}" is missing a "params" object`);
    }
  }
  return config as PricingConfig;
}
