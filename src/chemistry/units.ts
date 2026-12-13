export type UnitCategory =
  | "mass"
  | "amount"
  | "volume"
  | "length"
  | "pressure"
  | "temperature"
  | "energy";

export interface ConversionUnit {
  symbol: string;
  name: string;
  factor: number;
  offset?: number;
}

export const CONVERSION_CATEGORIES: Array<{ value: UnitCategory; label: string }> = [
  { value: "mass", label: "質量" },
  { value: "amount", label: "物質量" },
  { value: "volume", label: "体積" },
  { value: "length", label: "長さ" },
  { value: "pressure", label: "圧力" },
  { value: "temperature", label: "温度" },
  { value: "energy", label: "エネルギー" }
];

export const CONVERSION_UNITS: Record<UnitCategory, ConversionUnit[]> = {
  mass: [
    { symbol: "μg", name: "マイクログラム", factor: 1e-9 },
    { symbol: "mg", name: "ミリグラム", factor: 1e-6 },
    { symbol: "g", name: "グラム", factor: 1e-3 },
    { symbol: "kg", name: "キログラム", factor: 1 }
  ],
  amount: [
    { symbol: "nmol", name: "ナノモル", factor: 1e-9 },
    { symbol: "μmol", name: "マイクロモル", factor: 1e-6 },
    { symbol: "mmol", name: "ミリモル", factor: 1e-3 },
    { symbol: "mol", name: "モル", factor: 1 }
  ],
  volume: [
    { symbol: "μL", name: "マイクロリットル", factor: 1e-6 },
    { symbol: "mL", name: "ミリリットル", factor: 1e-3 },
    { symbol: "L", name: "リットル", factor: 1 },
    { symbol: "m³", name: "立方メートル", factor: 1000 }
  ],
  length: [
    { symbol: "nm", name: "ナノメートル", factor: 1e-9 },
    { symbol: "μm", name: "マイクロメートル", factor: 1e-6 },
    { symbol: "mm", name: "ミリメートル", factor: 1e-3 },
    { symbol: "cm", name: "センチメートル", factor: 1e-2 },
    { symbol: "m", name: "メートル", factor: 1 }
  ],
  pressure: [
    { symbol: "Pa", name: "パスカル", factor: 1 },
    { symbol: "kPa", name: "キロパスカル", factor: 1000 },
    { symbol: "MPa", name: "メガパスカル", factor: 1e6 },
    { symbol: "bar", name: "バール", factor: 100000 },
    { symbol: "atm", name: "標準気圧", factor: 101325 },
    { symbol: "mmHg", name: "水銀柱ミリメートル", factor: 133.322387415 }
  ],
  temperature: [
    { symbol: "°C", name: "セルシウス度", factor: 1, offset: 273.15 },
    { symbol: "K", name: "ケルビン", factor: 1 }
  ],
  energy: [
    { symbol: "J", name: "ジュール", factor: 1 },
    { symbol: "kJ", name: "キロジュール", factor: 1000 },
    { symbol: "cal", name: "カロリー（熱化学）", factor: 4.184 },
    { symbol: "kcal", name: "キロカロリー（熱化学）", factor: 4184 }
  ]
};

export function convertUnits(value: number, fromSymbol: string, toSymbol: string): number {
  if (!Number.isFinite(value)) {
    throw new Error("有限の数値を入力してください。");
  }

  let source: ConversionUnit | undefined;
  let target: ConversionUnit | undefined;
  let category: UnitCategory | undefined;

  for (const [key, units] of Object.entries(CONVERSION_UNITS) as Array<[UnitCategory, ConversionUnit[]]>) {
    const foundSource = units.find((unit) => unit.symbol === fromSymbol);
    const foundTarget = units.find((unit) => unit.symbol === toSymbol);
    if (foundSource) {
      source = foundSource;
      category = key;
    }
    if (foundTarget) target = foundTarget;
  }

  if (!source || !target || !category) {
    throw new Error("指定された単位が見つかりません。");
  }
  const targetCategory = Object.entries(CONVERSION_UNITS).find(([, units]) =>
    units.some((unit) => unit.symbol === toSymbol)
  )?.[0];
  if (targetCategory !== category) {
    throw new Error("異なる種類の単位同士は換算できません。");
  }

  if (category !== "temperature" && value < 0) {
    throw new Error("質量・物質量・体積・長さ・圧力・エネルギーには0以上の値を入力してください。");
  }

  const baseValue = value * source.factor + (source.offset ?? 0);
  if (category === "temperature" && baseValue < 0) {
    throw new Error("絶対零度より低い温度には換算できません。");
  }

  const converted = (baseValue - (target.offset ?? 0)) / target.factor;
  if (!Number.isFinite(converted)) {
    throw new Error("換算結果が数値の範囲を超えています。");
  }
  return converted;
}
