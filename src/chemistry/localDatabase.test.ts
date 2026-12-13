import { describe, expect, it } from "vitest";
import { parseCompoundCsv, parseCompoundJsonLines, parseCompoundSdf } from "./localDatabase";

describe("compound database import", () => {
  it("imports PubChem CSV with quoted names and formulas", () => {
    const csv = 'CID,IUPACName,MolecularFormula,MolecularWeight,InChIKey\r\n2244,"2-acetyloxybenzoic acid",C9H8O4,180.16,BSYNRYMUTXBXSQ-UHFFFAOYSA-N\r\n';
    const records = parseCompoundCsv(csv);
    expect(records).toHaveLength(1);
    expect(records[0].CID).toBe(2244);
    expect(records[0].MolecularFormula).toBe("C9H8O4");
    expect(records[0].IUPACName).toBe("2-acetyloxybenzoic acid");
  });

  it("imports a PubChem SDF property block", () => {
    const sdf = [
      "aspirin",
      "  PubChem",
      "",
      "  0  0  0  0  0  0            999 V2000",
      "M  END",
      ">  <PUBCHEM_COMPOUND_CID>",
      "2244",
      "",
      ">  <PUBCHEM_MOLECULAR_FORMULA>",
      "C9H8O4",
      "",
      ">  <PUBCHEM_MOLECULAR_WEIGHT>",
      "180.16",
      "",
      ">  <PUBCHEM_IUPAC_NAME>",
      "2-acetyloxybenzoic acid",
      "",
      "$$$$",
      ""
    ].join("\n");
    const records = parseCompoundSdf(sdf);
    expect(records).toHaveLength(1);
    expect(records[0].CID).toBe(2244);
    expect(records[0].MolecularFormula).toBe("C9H8O4");
  });

  it("imports JSON Lines exported property records", () => {
    const records = parseCompoundJsonLines('{"CID":2244,"MolecularFormula":"C9H8O4","MolecularWeight":"180.16"}\n');
    expect(records).toHaveLength(1);
    expect(records[0].CID).toBe(2244);
  });
});
