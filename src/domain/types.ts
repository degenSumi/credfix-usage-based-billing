import { Decimal } from "../money/decimal.ts";

/**
 * A half-open billing window: events with `start <= timestamp < end` are billed.
 * The end is exclusive so adjacent periods (e.g. two months) never double-bill.
 */
export interface Period {
  readonly start: Date;
  readonly end: Date;
}

/**
 * A single metered usage record, scoped to a (user, resource) pair.
 * `serviceType` selects the pricing model via configuration.
 */
export interface UsageEvent {
  readonly userId: string;
  readonly resourceId: string;
  readonly serviceType: string;
  readonly quantity: Decimal;
  readonly unit: string;
  readonly timestamp: Date;
}

/** One priced row on an invoice, for a single (resource, service). */
export interface LineItem {
  readonly resourceId: string;
  readonly serviceType: string;
  readonly quantity: Decimal;
  readonly unit: string;
  readonly amount: Decimal;
}

/** Sum of all line items belonging to one service type. */
export interface ServiceSubtotal {
  readonly serviceType: string;
  readonly amount: Decimal;
}

export interface Invoice {
  readonly userId: string;
  readonly period: Period;
  readonly lineItems: readonly LineItem[];
  readonly serviceSubtotals: readonly ServiceSubtotal[];
  readonly total: Decimal;
}

/**
 * Ergonomic factory for building a UsageEvent. Quantity is accepted as a string
 * (preferred, exact) or number and normalized to a Decimal so callers never have
 * to construct one by hand.
 */
export function usageEvent(input: {
  userId: string;
  resourceId: string;
  serviceType: string;
  quantity: string | number | Decimal;
  unit: string;
  timestamp: Date;
}): UsageEvent {
  return {
    userId: input.userId,
    resourceId: input.resourceId,
    serviceType: input.serviceType,
    quantity: Decimal.from(input.quantity),
    unit: input.unit,
    timestamp: input.timestamp,
  };
}
