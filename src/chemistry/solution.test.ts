import { describe, expect, it } from "vitest";
import { calculateDilution, calculateSolutionMix } from "./solution";

describe("solution dilution", () => {
  it("calculates stock and solvent volumes using C1V1 = C2V2", () => {
    const result = calculateDilution({
      stockConcentration: 1,
      targetConcentration: 0.1,
      finalVolume: 100,
      concentrationUnit: "mol/L",
      volumeUnit: "mL"
    });

    expect(result.requiredStockVolume).toBeCloseTo(10, 10);
    expect(result.diluentVolume).toBeCloseTo(90, 10);
    expect(result.amountOfSoluteMol).toBeCloseTo(0.01, 10);
  });

  it("supports mixed concentration and volume scales", () => {
    const result = calculateDilution({
      stockConcentration: 500,
      targetConcentration: 25,
      finalVolume: 200,
      concentrationUnit: "mmol/L",
      volumeUnit: "μL"
    });

    expect(result.requiredStockVolume).toBeCloseTo(10, 10);
    expect(result.diluentVolume).toBeCloseTo(190, 10);
  });

  it("rejects a target concentration greater than the stock concentration", () => {
    expect(() => calculateDilution({
      stockConcentration: 0.1,
      targetConcentration: 0.2,
      finalVolume: 100,
      concentrationUnit: "mol/L",
      volumeUnit: "mL"
    })).toThrow(/希釈では濃度を高められません/);
  });

  it("rejects non-positive values", () => {
    expect(() => calculateDilution({
      stockConcentration: 1,
      targetConcentration: 0.1,
      finalVolume: 0,
      concentrationUnit: "mol/L",
      volumeUnit: "mL"
    })).toThrow();
  });
});

describe("mixing solutions", () => {
  it("calculates the concentration after mixing two solutions", () => {
    const result = calculateSolutionMix({
      firstConcentration: 0.1,
      firstVolume: 100,
      secondConcentration: 0.2,
      secondVolume: 50,
      concentrationUnit: "mol/L",
      volumeUnit: "mL"
    });

    expect(result.finalConcentration).toBeCloseTo(0.1333333333, 8);
    expect(result.totalVolume).toBeCloseTo(150, 10);
    expect(result.totalAmountOfSoluteMol).toBeCloseTo(0.02, 10);
  });

  it("allows mixing with a zero-concentration solvent", () => {
    const result = calculateSolutionMix({
      firstConcentration: 0.2,
      firstVolume: 25,
      secondConcentration: 0,
      secondVolume: 75,
      concentrationUnit: "mol/L",
      volumeUnit: "mL"
    });

    expect(result.finalConcentration).toBeCloseTo(0.05, 10);
  });

  it("rejects invalid volumes", () => {
    expect(() => calculateSolutionMix({
      firstConcentration: 0.1,
      firstVolume: 0,
      secondConcentration: 0.2,
      secondVolume: 25,
      concentrationUnit: "mol/L",
      volumeUnit: "mL"
    })).toThrow();
  });
});
