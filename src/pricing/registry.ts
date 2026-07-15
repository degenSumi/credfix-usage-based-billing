import type { PricingStrategy } from "./strategy.ts";
import { FlatPerUnitStrategy } from "./flat.ts";
import { TieredStrategy } from "./tiered.ts";
import { SubscriptionWithOverageStrategy } from "./subscription.ts";
import { GraduatedWithCapStrategy } from "./graduatedWithCap.ts";

/**
 * Maps a pricing-model name (as used in configuration) to its strategy instance.
 * Strategies are stateless, so a single shared instance per model is enough.
 */
export class PricingRegistry {
  private readonly strategies = new Map<string, PricingStrategy>();

  register(name: string, strategy: PricingStrategy): this {
    if (this.strategies.has(name)) {
      throw new Error(`Pricing model "${name}" is already registered`);
    }
    this.strategies.set(name, strategy);
    return this;
  }

  get(name: string): PricingStrategy {
    const strategy = this.strategies.get(name);
    if (!strategy) {
      const known = [...this.strategies.keys()].join(", ") || "(none)";
      throw new Error(`Unknown pricing model "${name}". Registered models: ${known}`);
    }
    return strategy;
  }

  has(name: string): boolean {
    return this.strategies.has(name);
  }
}

/**
 * The default registry, wired with all built-in models.
 *
 * Adding a new billing type is one line here (plus its own file and a config entry).
 * No existing model, the registry itself, or the invoice engine needs to change.
 */
export function createDefaultRegistry(): PricingRegistry {
  return new PricingRegistry()
    .register("flat", new FlatPerUnitStrategy())
    .register("tiered", new TieredStrategy())
    .register("subscription", new SubscriptionWithOverageStrategy())
    .register("graduatedWithCap", new GraduatedWithCapStrategy());
}
