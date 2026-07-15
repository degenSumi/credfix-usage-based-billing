# Usage-Based Billing System

Tracks cloud-style resource usage per `(user, resource)`, prices it with
service-specific pricing models, and generates invoices for a billing period.

Written in TypeScript, **standard library only** — the running system has zero
dependencies (no external billing or test libraries).

## Run it

Requires Node **22.6+** (uses native TypeScript type-stripping, so there is no build step).
`npm start` and `npm test` need **no `npm install`** — they run on the Node standard library alone.

```bash
npm start        # runs the demo driver: 2 users, 3 services, printed invoices
npm test         # runs the test suite (node:test) — no install required

npm install      # dev tooling only (typescript + @types/node), for the typecheck below
npm run typecheck  # tsc --noEmit, strict mode
```

> The only dependencies are **dev-time** tooling for `typecheck` (`typescript`,
> `@types/node`); the billing system itself pulls in nothing.

## What the demo prints

Two users over July 2026. Alice uses all three pricing models; some of her events
fall in June/August and are correctly excluded. Events are inserted **out of order**.

```
Invoice for user: alice
  api/gateway        1200000 call         $250.00   ($50 fee + 200k overage @ $0.001)
  compute/vm-1       1300 compute-hour      $97.00   (100@.10 + 900@.08 + 300@.05)
  storage/bucket-eu  500 GB-hour            $10.00   (500 @ $0.02)
  storage/bucket-us  1000 GB-hour           $20.00   (1000 @ $0.02)
  TOTAL                                    $377.00
```

## Architecture

Three independent layers, wired together only at the edges:

```
  Ingestion                 Pricing                    Invoice assembly
 ┌───────────────┐   ┌──────────────────────┐   ┌───────────────────────────┐
 │ UsageStore    │   │ PricingRegistry      │   │ InvoiceService            │
 │  (interface)  │   │  name → strategy     │   │  aggregate usage,         │
 │ InMemory…     │──▶│ flat / tiered /       │◀──│  price via strategy,      │
 │               │   │ subscription / …      │   │  build line items+totals  │
 └───────────────┘   └──────────────────────┘   └───────────────────────────┘
         ▲                      ▲
         │                      │
   usage events          config/pricing.json  (rates & tiers, resolved at runtime)
```

| Concern | Location | Notes |
| --- | --- | --- |
| Money | `src/money/decimal.ts` | Fixed-point `Decimal` on `bigint`. No floats. |
| Domain types | `src/domain/types.ts` | `UsageEvent`, `Period`, `LineItem`, `Invoice`. |
| Storage | `src/store/usageStore.ts` | `UsageStore` interface + in-memory impl. |
| Pricing | `src/pricing/*` | One strategy per model + a name→strategy registry. |
| Config | `src/pricing/config.ts` + `config/pricing.json` | Data-driven rates/tiers. |
| Invoicing | `src/invoice/*` | Aggregates usage, prices it, formats output. |

The invoice engine **never branches on service type**. It resolves
`serviceType → config → model name → strategy` at runtime, so pricing logic is fully
decoupled from storage and from invoice formatting.

## Pricing models

All models implement one interface (`src/pricing/strategy.ts`):

```ts
interface PricingStrategy {
  price(totalQuantity: Decimal, params: PricingParams): Decimal;
}
```

| Model | Config `model` | Behavior |
| --- | --- | --- |
| Flat per-unit | `flat` | `quantity × ratePerUnit` |
| Tiered | `tiered` | graduated bands, last tier open-ended |
| Subscription + overage | `subscription` | `monthlyFee + max(0, qty − included) × overageRate` |
| Graduated with cap | `graduatedWithCap` | tiered, then `min(charge, cap)` — see below |

Pricing lives entirely in `config/pricing.json`:

```json
{
  "compute": {
    "model": "tiered",
    "unit": "compute-hour",
    "params": {
      "tiers": [
        { "upTo": 100,  "rate": "0.10" },
        { "upTo": 1000, "rate": "0.08" },
        { "upTo": null, "rate": "0.05" }
      ]
    }
  }
}
```

Changing a rate or adding a service is a **config edit only** — no code changes.

## Adding a new billing type (the "graduated-with-cap" probe)

`graduatedWithCap` is included as a worked example. Adding a billing type is exactly
three steps, and **no existing pricing or invoicing code is touched**:

1. **New file** implementing `PricingStrategy` — e.g. `src/pricing/graduatedWithCap.ts`,
   which reuses the tier arithmetic from `tiered.ts` and applies `min(cost, cap)`.
2. **One line** in `src/pricing/registry.ts`:
   ```ts
   .register("graduatedWithCap", new GraduatedWithCapStrategy())
   ```
3. **One config entry** pointing a service at the new model:
   ```json
   "compute": { "model": "graduatedWithCap", "unit": "compute-hour",
                "params": { "tiers": [ ... ], "cap": "500" } }
   ```

That is the whole extensibility story: a new strategy + a config entry, never a
modified `switch`.

## Correctness notes

- **Money is never a float.** `Decimal` stores an integer `units` and a `scale`
  (`value = units / 10^scale`) and does all arithmetic in `bigint`. This keeps
  sub-cent rates like `$0.001/call` exact; `0.1 + 0.2` is exactly `0.3`.
- **Rounding** is round-half-away-from-zero (HALF_UP), applied **per line item** to
  2 decimals, then summed — so printed subtotals and total always reconcile.
- **Rates and fractional quantities are written as strings** in config/tests so no
  precision is lost before a `Decimal` is built.
- **Periods are half-open `[start, end)`**: an event exactly at `end` is excluded and
  one at `start` is included, so adjacent periods never double-bill.
- **Out-of-order arrival is safe.** Querying filters purely by timestamp, and pricing
  aggregates by **summing** quantities, so results are independent of insertion order
  (`test/ordering.test.ts` proves shuffled == chronological).

## Tests

`npm test` runs `node:test` suites covering: decimal precision & rounding, each
pricing model incl. tier boundaries (100 vs 101 units), period boundary inclusion/
exclusion, out-of-order safety, and multi-resource invoice assembly.

## Design decisions & trade-offs

- **In-memory store behind an interface.** Persistence is out of scope; swapping in a
  database means implementing `UsageStore` — nothing else changes.
- **Tiers keyed by cumulative `upTo`** (with `null` for the open-ended final tier),
  which reads the way the pricing is written ("first 100 … next 900 … beyond").
- **Single currency, no FX.** A real system would attach a currency code to amounts;
  `Decimal` would carry it. Left out to stay within scope.
- **Zero dependencies on purpose** — the constraint said standard library only, and
  Node's built-in test runner + native TS execution make that fully achievable.
