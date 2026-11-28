import { describe, expect, it } from "vitest";
import { formatPct, formatSignedUsd, formatSol, formatUsd, shortAddress } from "@/lib/utils/format";

describe("format helpers", () => {
  it("formats USD", () => {
    expect(formatUsd(10000)).toBe("$10,000.00");
  });

  it("always signs percentages", () => {
    expect(formatPct(1.234)).toBe("+1.23%");
    expect(formatPct(-4.5)).toBe("−4.50%");
    expect(formatPct(0)).toBe("0.00%");
  });

  it("signs USD deltas", () => {
    expect(formatSignedUsd(12.5)).toBe("+$12.50");
    expect(formatSignedUsd(-3)).toBe("−$3.00");
  });

  it("shortens addresses", () => {
    expect(shortAddress("ABCDEFGHIJKLMNOP")).toBe("ABCD…MNOP");
    expect(shortAddress("ABC")).toBe("ABC");
  });

  it("converts lamports to SOL", () => {
    expect(formatSol(1_500_000_000)).toBe("1.5");
  });
});
