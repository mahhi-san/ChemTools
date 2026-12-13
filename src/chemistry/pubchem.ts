export interface PubChemCompound {
  CID: number;
  MolecularFormula?: string;
  MolecularWeight?: string;
  IUPACName?: string;
  InChIKey?: string;
  CanonicalSMILES?: string;
  IsomericSMILES?: string;
  XLogP?: number;
  ExactMass?: string;
  MonoisotopicMass?: string;
  TPSA?: number;
  Complexity?: number;
  HBondDonorCount?: number;
  HBondAcceptorCount?: number;
  RotatableBondCount?: number;
  Charge?: number;
  Synonyms: string[];
}

interface PropertyResponse {
  PropertyTable?: {
    Properties?: Array<Omit<PubChemCompound, "Synonyms">>;
  };
  Fault?: {
    Message?: string;
    Code?: string;
    Details?: string[];
  };
}

interface SynonymResponse {
  InformationList?: {
    Information?: Array<{
      CID?: number;
      Synonym?: string[];
    }>;
  };
}

const BASE_URL = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound";

const PROPERTY_FIELDS = [
  "MolecularFormula",
  "MolecularWeight",
  "IUPACName",
  "InChIKey",
  "CanonicalSMILES",
  "IsomericSMILES",
  "XLogP",
  "ExactMass",
  "MonoisotopicMass",
  "TPSA",
  "Complexity",
  "HBondDonorCount",
  "HBondAcceptorCount",
  "RotatableBondCount",
  "Charge"
].join(",");

export function buildPubChemPropertyUrl(smiles: string): string {
  return `${BASE_URL}/smiles/${encodeURIComponent(smiles)}/property/${PROPERTY_FIELDS}/JSON`;
}

async function readJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal
  });
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new Error("PubChemからJSON形式のデータを取得できませんでした。");
  }

  if (!response.ok) {
    const message =
      typeof data === "object" && data !== null && "Fault" in data
        ? (data as PropertyResponse).Fault?.Message
        : undefined;
    if (response.status === 404) {
      throw new Error("この構造に一致する化合物はPubChemで見つかりませんでした。構造式を確認してください。");
    }
    if (response.status === 503 || response.status === 429) {
      throw new Error("PubChemが混雑しているか、検索頻度が高すぎます。少し時間をおいて再検索してください。");
    }
    throw new Error(message ?? `PubChem APIエラー（HTTP ${response.status}）`);
  }
  return data as T;
}

export async function searchPubChemBySmiles(smiles: string, signal?: AbortSignal): Promise<PubChemCompound> {
  const normalized = smiles.trim();
  if (!normalized) throw new Error("構造式が空です。エディタで構造を描いてください。");
  if (normalized.length > 4000) throw new Error("構造式の文字数が上限を超えています。");

  const propertyData = await readJson<PropertyResponse>(buildPubChemPropertyUrl(normalized), signal);
  const property = propertyData.PropertyTable?.Properties?.[0];
  if (!property?.CID) {
    const fault = propertyData.Fault?.Message;
    throw new Error(fault ?? "PubChemから化合物情報を取得できませんでした。");
  }

  let synonyms: string[] = [];
  try {
    const synonymData = await readJson<SynonymResponse>(
      `${BASE_URL}/cid/${property.CID}/synonyms/JSON`,
      signal
    );
    synonyms = (synonymData.InformationList?.Information ?? [])
      .flatMap((entry) => entry.Synonym ?? [])
      .filter((value) => value.trim().length > 0)
      .slice(0, 12);
  } catch (error) {
    if (signal?.aborted) throw error;
    // A missing synonym record does not invalidate the core compound record.
  }

  return { ...property, Synonyms: synonyms };
}

export async function searchPubChemByName(name: string, signal?: AbortSignal): Promise<PubChemCompound[]> {
  const normalized = name.trim();
  if (!normalized) throw new Error("化合物名を入力してください。");
  if (normalized.length > 200) throw new Error("検索語が長すぎます。");
  const url = \`\${BASE_URL}/name/\${encodeURIComponent(normalized)}/property/\${PROPERTY_FIELDS}/JSON\`;
  const data = await readJson<PropertyResponse>(url, signal);
  const records = data.PropertyTable?.Properties ?? [];
  return records.filter((record) => Boolean(record.CID)).slice(0, 25).map((record) => ({ ...record, CID: Number(record.CID), Synonyms: [] }));
}
