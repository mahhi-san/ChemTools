import { describe, expect, it } from "vitest";
import { calculateMolarMass, parseChemicalFormula } from "./formula";

describe("chemical formula parser", () => {
  it("parses a simple formula", () => {
    expect(parseChemicalFormula("NaCl")).toEqual({ Na: 1, Cl: 1 });
  });

  it("parses nested coordination brackets", () => {
    expect(parseChemicalFormula("K4[Fe(CN)6]")).toEqual({ K: 4, Fe: 1, C: 6, N: 6 });
  });

  it("parses hydrate notation", () => {
    expect(parseChemicalFormula("CuSO4·5H2O")).toEqual({ Cu: 1, S: 1, O: 9, H: 10 });
  });

  it("calculates sodium chloride molar mass", () => {
    expect(calculateMolarMass("NaCl").molarMass).toBeCloseTo(58.44, 2);
  });

  it("rejects unknown symbols and unmatched brackets", () => {
    expect(() => parseChemicalFormula("Xx2")).toThrow();
    expect(() => parseChemicalFormula("Ca(OH2")).toThrow();
  });
});