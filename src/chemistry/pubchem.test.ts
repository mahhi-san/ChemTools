import { describe, expect, it } from "vitest";
import { buildPubChemPropertyUrl } from "./pubchem";

describe("PubChem structure lookup URL", () => {
  it("encodes special characters in a SMILES string", () => {
    const url = buildPubChemPropertyUrl("CC(=O)NC1=CC=[N+]([O-])C=C1");
    expect(url).toContain("CC(%3DO)NC1%3DCC%3D%5BN%2B%5D(%5BO-%5D)C%3DC1");
    expect(url).toContain("/property/");
    expect(url).toContain("/JSON");
  });

  it("builds a query for the supplied structure", () => {
    const url = buildPubChemPropertyUrl("C1=CC=CC=C1");
    expect(url).toContain("/smiles/C1%3DCC%3DCC%3DC1/");
  });
});
