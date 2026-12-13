import { describe, expect, it } from "vitest";
import { balanceReaction, calculateReactionYield } from "./reaction";

describe("reaction balancing", () => {
  it("balances hydrogen combustion", () => {
    expect(balanceReaction("H2 + O2 -> H2O").equation).toBe("2H2 + O2 → 2H2O");
  });

  it("balances iron oxide formation", () => {
    expect(balanceReaction("Fe + O2 -> Fe2O3").equation).toBe("4Fe + 3O2 → 2Fe2O3");
  });

  it("balances an acid-base reaction", () => {
    expect(balanceReaction("NaOH + H2SO4 -> Na2SO4 + H2O").equation)
      .toBe("2NaOH + H2SO4 → Na2SO4 + 2H2O");
  });

  it("balances dehydration of a hydrate", () => {
    expect(balanceReaction("CuSO4·5H2O -> CuSO4 + H2O").equation)
      .toBe("CuSO4·5H2O → CuSO4 + 5H2O");
  });

  it("rejects equations that cannot be uniquely balanced", () => {
    expect(() => balanceReaction("H2 + O2 -> H2O + H2O2")).toThrow();
    expect(() => balanceReaction("2H2 + O2 -> 2H2O")).toThrow();
  });
});

describe("reaction yield calculations", () => {
  it("finds the limiting reagent and calculates theoretical product mass", () => {
    const reaction = balanceReaction("Fe + O2 -> Fe2O3");
    const result = calculateReactionYield(reaction, [2, 10], 0);
    expect(result.limitingReactantIndex).toBe(0);
    expect(result.productMmol).toBeCloseTo(1, 10);
    expect(result.theoreticalMassMg).toBeCloseTo(159.687, 2);
  });

  it("calculates actual yield from isolated product mass", () => {
    const reaction = balanceReaction("Fe + O2 -> Fe2O3");
    const result = calculateReactionYield(reaction, [2, 10], 0, 0.12);
    expect(result.actualYieldPercent).toBeCloseTo(75.147, 1);
  });
});
