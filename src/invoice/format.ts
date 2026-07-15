import type { Invoice } from "../domain/types.ts";

const CURRENCY = "$";

/** Render an invoice as a plain-text block for the console. */
export function formatInvoice(invoice: Invoice): string {
  const lines: string[] = [];
  const period = `${isoDate(invoice.period.start)} .. ${isoDate(invoice.period.end)} (end exclusive)`;

  lines.push("=".repeat(64));
  lines.push(`Invoice for user: ${invoice.userId}`);
  lines.push(`Billing period:   ${period}`);
  lines.push("=".repeat(64));
  lines.push("");
  lines.push("Line items:");

  for (const item of invoice.lineItems) {
    const desc = `  ${item.serviceType}/${item.resourceId}`;
    const usage = `${item.quantity.toString()} ${item.unit}`;
    lines.push(`${pad(desc, 34)}${pad(usage, 22)}${money(item.amount.toFixed(2))}`);
  }

  lines.push("");
  lines.push("Service subtotals:");
  for (const subtotal of invoice.serviceSubtotals) {
    lines.push(`${pad(`  ${subtotal.serviceType}`, 56)}${money(subtotal.amount.toFixed(2))}`);
  }

  lines.push("");
  lines.push("-".repeat(64));
  lines.push(`${pad("  TOTAL", 56)}${money(invoice.total.toFixed(2))}`);
  lines.push("=".repeat(64));

  return lines.join("\n");
}

function money(value: string): string {
  return `${CURRENCY}${value}`.padStart(8, " ");
}

function pad(text: string, width: number): string {
  return text.length >= width ? text : text + " ".repeat(width - text.length);
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
