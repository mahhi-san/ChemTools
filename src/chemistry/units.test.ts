import { describe, expect, it } from "vitest";
import { convertUnits } from "./units";

describe("unit conversions", () => {
  it("converts mass and amount units", () => {
    expect(convertUnits(2.5, "g", "mg")).toBeCloseTo(2500, 10);
    expect(convertUnits(0.12, "mmol", "μmol")).toBeCloseTo(120, 10);
  });

  it("converts volume and pressure units", () => {
    expect(convertUnits(1.5, "L", "mL")).toBeCloseTo(1500, 10);
    expect(convertUnits(1, "atm", "kPa")).toBeCloseTo(101.325, 3);
  });

  it("converts Celsius and Kelvin with an offset", () => {
    expect(convertUnits(25, "°C", "K")).toBeCloseTo(298.15, 10);
    expect(convertUnits(273.15, "K", "°C")).toBeCloseTo(0, 10);
  });

  it("rejects incompatible dimensions and invalid values", () => {
    expect(() => convertUnits(1, "g", "mL")).toThrow();
    expect(() => convertUnits(-1, "g", "mg")).toThrow();
    expect(() => convertUnits(-300, "°C", "K")).toThrow();
  });
});
