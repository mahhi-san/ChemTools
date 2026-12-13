import type { PubChemCompound } from "./pubchem";

export interface StoredCompound extends Partial<PubChemCompound> {
  id: string;
  CID?: number;
  Synonyms?: string[];
  source: string;
  storedAt: string;
}

const DATABASE_NAME = "chemtools-local-compounds";
const DATABASE_VERSION = 1;
const STORE_NAME = "compounds";

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("このブラウザではIndexedDBが利用できません。"));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("CID", "CID", { unique: false });
        store.createIndex("InChIKey", "InChIKey", { unique: false });
        store.createIndex("MolecularFormula", "MolecularFormula", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("ローカルDBを開けませんでした。"));
  });
}

function recordId(record: Partial<PubChemCompound>): string {
  if (record.CID !== undefined && Number.isFinite(Number(record.CID))) return "CID:" + record.CID;
  if (record.InChIKey) return "IK:" + record.InChIKey;
  return "LOCAL:" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

export async function saveCompounds(
  records: Array<Partial<PubChemCompound> & { Synonyms?: string[] }>,
  source = "PubChem / imported"
): Promise<number> {
  if (records.length === 0) return 0;
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const storedAt = new Date().toISOString();
    for (const record of records) {
      const normalized: StoredCompound = {
        ...record,
        id: recordId(record),
        source,
        storedAt
      };
      store.put(normalized);
    }
    transaction.oncomplete = () => {
      database.close();
      resolve(records.length);
    };
    transaction.onerror = () => {
      const message = transaction.error?.message ?? "ローカルDBへの登録に失敗しました。";
      database.close();
      reject(new Error(message));
    };
    transaction.onabort = () => {
      database.close();
      reject(new Error(transaction.error?.message ?? "ローカルDB登録が中断されました。"));
    };
  });
}

export async function getSavedCompounds(): Promise<StoredCompound[]> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).getAll();
    request.onsuccess = () => {
      const records = (request.result as StoredCompound[]).sort((a, b) =>
        (a.IUPACName ?? a.MolecularFormula ?? a.id).localeCompare(b.IUPACName ?? b.MolecularFormula ?? b.id)
      );
      database.close();
      resolve(records);
    };
    request.onerror = () => {
      database.close();
      reject(request.error ?? new Error("ローカルDBを読み込めませんでした。"));
    };
  });
}

export async function deleteSavedCompound(id: string): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(id);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error("削除に失敗しました。"));
    };
  });
}

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some((value) => value.trim() !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  row.push(cell);
  if (row.some((value) => value.trim() !== "")) rows.push(row);
  return rows;
}

function pick(row: Record<string, string>, ...names: string[]): string | undefined {
  for (const name of names) {
    const normalizedName = normalizeHeader(name);
    const entry = Object.entries(row).find(([key, value]) =>
      normalizeHeader(key) === normalizedName && value.trim() !== ""
    );
    if (entry) return entry[1].trim();
  }
  return undefined;
}

function numeric(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function createImportedRecord(values: Record<string, string>): Partial<PubChemCompound> | null {
  const record: Partial<PubChemCompound> = {
    CID: numeric(pick(values, "CID", "PUBCHEM_COMPOUND_CID")),
    MolecularFormula: pick(values, "MolecularFormula", "Molecular Formula", "PUBCHEM_MOLECULAR_FORMULA"),
    MolecularWeight: pick(values, "MolecularWeight", "Molecular Weight", "PUBCHEM_MOLECULAR_WEIGHT"),
    IUPACName: pick(values, "IUPACName", "IUPAC Name", "PUBCHEM_IUPAC_NAME", "Name"),
    InChIKey: pick(values, "InChIKey", "PUBCHEM_IUPAC_INCHIKEY"),
    CanonicalSMILES: pick(values, "CanonicalSMILES", "PUBCHEM_OPENEYE_CAN_SMILES"),
    IsomericSMILES: pick(values, "IsomericSMILES", "PUBCHEM_OPENEYE_ISO_SMILES"),
    ExactMass: pick(values, "ExactMass", "PUBCHEM_EXACT_MASS"),
    MonoisotopicMass: pick(values, "MonoisotopicMass", "PUBCHEM_MONOISOTOPIC_WEIGHT"),
    XLogP: numeric(pick(values, "XLogP", "PUBCHEM_XLOGP3")),
    TPSA: numeric(pick(values, "TPSA", "PUBCHEM_TPSA")),
    Complexity: numeric(pick(values, "Complexity", "PUBCHEM_COMPLEXITY")),
    HBondDonorCount: numeric(pick(values, "HBondDonorCount", "PUBCHEM_HBOND_DONOR_COUNT")),
    HBondAcceptorCount: numeric(pick(values, "HBondAcceptorCount", "PUBCHEM_HBOND_ACCEPTOR_COUNT")),
    RotatableBondCount: numeric(pick(values, "RotatableBondCount", "PUBCHEM_BOND_COUNT_10")),
    Charge: numeric(pick(values, "Charge", "PUBCHEM_TOTAL_CHARGE")),
    Synonyms: (pick(values, "Synonyms", "Synonym", "Name") ?? "").split(/[;|]/).map((value) => value.trim()).filter(Boolean)
  };

  if (!record.CID && !record.InChIKey && !record.MolecularFormula && !record.CanonicalSMILES) return null;
  return record;
}

export function parseCompoundCsv(text: string): Partial<PubChemCompound>[] {
  const rows = parseCsvRows(text.replace(/^\uFEFF/, ""));
  if (rows.length < 2) throw new Error("CSVにヘッダーとデータ行がありません。");
  const headers = rows[0].map(normalizeHeader);
  const records: Partial<PubChemCompound>[] = [];

  for (const values of rows.slice(1)) {
    const row: Record<string, string> = {};
    headers.forEach((header, index) => { row[header] = values[index] ?? ""; });
    const record = createImportedRecord(row);
    if (record) records.push(record);
  }
  return records;
}

export function parseCompoundSdf(text: string): Partial<PubChemCompound>[] {
  const records: Partial<PubChemCompound>[] = [];
  const blocks = text.split(/\$\$\$\$\s*(?:\r?\n|$)/);
  for (const block of blocks) {
    const lines = block.split(/\r?\n/);
    const values: Record<string, string> = {};
    for (let index = 0; index < lines.length; index += 1) {
      const match = lines[index].match(/^>\s*<([^>]+)>/);
      if (!match) continue;
      const fieldLines: string[] = [];
      index += 1;
      while (index < lines.length && lines[index].trim() !== "") {
        fieldLines.push(lines[index]);
        index += 1;
      }
      values[match[1]] = fieldLines.join("\n").trim();
    }
    const record = createImportedRecord(values);
    if (record) records.push(record);
  }
  if (records.length === 0) {
    throw new Error("SDFからPubChemの化合物プロパティを読み取れませんでした。PubChem由来のSDFをお試しください。");
  }
  return records;
}

export function parseCompoundJsonLines(text: string): Partial<PubChemCompound>[] {
  const records: Partial<PubChemCompound>[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const value = JSON.parse(line) as Record<string, unknown>;
    const record: Partial<PubChemCompound> = {
      CID: numeric(String(value.CID ?? "")),
      MolecularFormula: String(value.MolecularFormula ?? "") || undefined,
      MolecularWeight: String(value.MolecularWeight ?? "") || undefined,
      IUPACName: String(value.IUPACName ?? "") || undefined,
      InChIKey: String(value.InChIKey ?? "") || undefined,
      CanonicalSMILES: String(value.CanonicalSMILES ?? "") || undefined,
      IsomericSMILES: String(value.IsomericSMILES ?? "") || undefined
    };
    if (record.CID || record.InChIKey || record.MolecularFormula || record.CanonicalSMILES) records.push(record);
  }
  return records;
}

export function exportCompoundsCsv(records: StoredCompound[]): string {
  const fields: Array<keyof StoredCompound> = [
    "CID", "IUPACName", "MolecularFormula", "MolecularWeight", "InChIKey",
    "CanonicalSMILES", "IsomericSMILES", "XLogP", "ExactMass", "MonoisotopicMass",
    "TPSA", "HBondDonorCount", "HBondAcceptorCount", "RotatableBondCount", "Charge",
    "source", "storedAt"
  ];
  const quote = (value: unknown) => {
    const text = value === undefined || value === null ? "" : String(value);
    return '"' + text.replace(/"/g, '""') + '"';
  };
  return [fields.map(quote).join(","), ...records.map((record) => fields.map((field) => quote(record[field])).join(","))].join("\r\n");
}
