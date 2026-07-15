/**
 * Fixed-point decimal backed by a bigint.
 *
 * Money and rates must never be represented with binary floating point, because
 * values like 0.1 or 0.001 cannot be stored exactly in a float and accumulate error.
 *
 * A Decimal is stored as an integer `units` and a `scale`, where the real value is
 * `units / 10^scale`. All arithmetic is exact bigint arithmetic; rounding only ever
 * happens explicitly via `roundTo`.
 *
 *   1.25  -> { units: 125n,  scale: 2 }
 *   0.001 -> { units: 1n,    scale: 3 }
 */
export class Decimal {
  readonly units: bigint;
  readonly scale: number;

  private constructor(units: bigint, scale: number) {
    this.units = units;
    this.scale = scale;
  }

  static readonly ZERO = new Decimal(0n, 0);

  /**
   * Build a Decimal from a string ("0.001"), a safe integer, or a bigint.
   * Fractional values should be passed as strings to stay exact — passing a
   * float literal like 0.1 would already have lost precision before it got here.
   */
  static from(value: string | number | bigint | Decimal): Decimal {
    if (value instanceof Decimal) return value;
    if (typeof value === "bigint") return new Decimal(value, 0);
    if (typeof value === "number") {
      if (!Number.isFinite(value)) {
        throw new Error(`Cannot build Decimal from non-finite number: ${value}`);
      }
      return Decimal.parse(String(value));
    }
    return Decimal.parse(value);
  }

  private static parse(text: string): Decimal {
    const trimmed = text.trim();
    const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(trimmed);
    if (!match) {
      throw new Error(`Invalid decimal literal: "${text}"`);
    }
    const [, sign, intPart, fracPart = ""] = match;
    const digits = intPart + fracPart;
    const units = BigInt(digits) * (sign ? -1n : 1n);
    return new Decimal(units, fracPart.length);
  }

  /** Rescale to a (larger or equal) target scale without changing the value. */
  private rescale(targetScale: number): bigint {
    if (targetScale < this.scale) {
      throw new Error("rescale can only increase scale");
    }
    return this.units * pow10(targetScale - this.scale);
  }

  add(other: Decimal): Decimal {
    const scale = Math.max(this.scale, other.scale);
    return new Decimal(this.rescale(scale) + other.rescale(scale), scale);
  }

  sub(other: Decimal): Decimal {
    return this.add(other.negate());
  }

  mul(other: Decimal): Decimal {
    return new Decimal(this.units * other.units, this.scale + other.scale);
  }

  negate(): Decimal {
    return new Decimal(-this.units, this.scale);
  }

  /** -1 if this < other, 0 if equal, 1 if this > other. */
  compare(other: Decimal): number {
    const scale = Math.max(this.scale, other.scale);
    const a = this.rescale(scale);
    const b = other.rescale(scale);
    return a < b ? -1 : a > b ? 1 : 0;
  }

  gt(other: Decimal): boolean {
    return this.compare(other) > 0;
  }

  gte(other: Decimal): boolean {
    return this.compare(other) >= 0;
  }

  lt(other: Decimal): boolean {
    return this.compare(other) < 0;
  }

  isZero(): boolean {
    return this.units === 0n;
  }

  isNegative(): boolean {
    return this.units < 0n;
  }

  static min(a: Decimal, b: Decimal): Decimal {
    return a.compare(b) <= 0 ? a : b;
  }

  static max(a: Decimal, b: Decimal): Decimal {
    return a.compare(b) >= 0 ? a : b;
  }

  /**
   * Round to `decimalPlaces` using round-half-away-from-zero (a.k.a. HALF_UP):
   * 0.005 -> 0.01, -0.005 -> -0.01. This is the conventional rule for currency.
   */
  roundTo(decimalPlaces: number): Decimal {
    if (decimalPlaces < 0) throw new Error("decimalPlaces must be >= 0");
    if (this.scale <= decimalPlaces) {
      return new Decimal(this.rescale(decimalPlaces), decimalPlaces);
    }
    const divisor = pow10(this.scale - decimalPlaces);
    const negative = this.units < 0n;
    const absUnits = negative ? -this.units : this.units;
    const quotient = absUnits / divisor;
    const remainder = absUnits % divisor;
    // Round half away from zero: bump up when twice the remainder reaches the divisor.
    const rounded = remainder * 2n >= divisor ? quotient + 1n : quotient;
    const signed = negative ? -rounded : rounded;
    return new Decimal(signed, decimalPlaces);
  }

  /** Fixed-width string with exactly `decimalPlaces` digits, e.g. "12.50". */
  toFixed(decimalPlaces: number): string {
    return this.roundTo(decimalPlaces).format();
  }

  toString(): string {
    return this.format();
  }

  private format(): string {
    const negative = this.units < 0n;
    const absDigits = (negative ? -this.units : this.units).toString();
    if (this.scale === 0) {
      return (negative ? "-" : "") + absDigits;
    }
    const padded = absDigits.padStart(this.scale + 1, "0");
    const cut = padded.length - this.scale;
    const intPart = padded.slice(0, cut);
    const fracPart = padded.slice(cut);
    return `${negative ? "-" : ""}${intPart}.${fracPart}`;
  }
}

const POW10_CACHE = new Map<number, bigint>();

function pow10(exp: number): bigint {
  if (exp < 0) throw new Error("pow10 exponent must be >= 0");
  const cached = POW10_CACHE.get(exp);
  if (cached !== undefined) return cached;
  const value = 10n ** BigInt(exp);
  POW10_CACHE.set(exp, value);
  return value;
}
