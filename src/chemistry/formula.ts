import { ELEMENTS, ELEMENT_BY_SYMBOL } from "./elements";

export interface ElementComposition {
  symbol: string;
  nameJa: string;
  count: number;
  atomicWeight: number;
  massContribution: number;
  massPercent: number;
}

export interface MolarMassResult {
  formula: string;
  molarMass: number;
  totalAtoms: number;
  elements: ElementComposition[];
}

type Composition = Record<string, number>;

function addComposition(target: Composition, source: Composition, multiplier: number): void {
  for (const [symbol, count] of Object.entries(source)) {
    target[symbol] = (target[symbol] ?? 0) + count * multiplier;
  }
}

function readCount(input: string, index: number): { count: number; next: number } {
  let end = index;
  while (end < input.length && /[0-9]/.test(input[end])) end += 1;
  if (end === index) return { count: 1, next: index };
  const count = Number(input.slice(index, end));
  if (!Number.isSafeInteger(count) || count < 1) {
    throw new Error("原子数・係数は1以上の整数で入力してください。");
  }
  return { count, next: end };
}

function parseGroup(input: string, start: number, close?: ")" | "]"): { composition: Composition; next: number } {
  const composition: Composition = {};
  let index = start;

  while (index < input.length) {
    const char = input[index];

    if (char === ")" || char === "]") {
      if (!close || char !== close) throw new Error("括弧の対応が正しくありません。");
      return { composition, next: index + 1 };
    }

    if (char === "(" || char === "[") {
      const inner = parseGroup(input, index + 1, char === "(" ? ")" : "]");
      const multiplier = readCount(input, inner.next);
      addComposition(composition, inner.composition, multiplier.count);
      index = multiplier.next;
      continue;
    }

    if (/[A-Z]/.test(char)) {
      let symbol = char;
      index += 1;
      if (index < input.length && /[a-z]/.test(input[index])) {
        symbol += input[index];
        index += 1;
      }
      if (!ELEMENT_BY_SYMBOL.has(symbol)) throw new Error("未知の元素記号です: " + symbol);
      const multiplier = readCount(input, index);
      composition[symbol] = (composition[symbol] ?? 0) + multiplier.count;
      index = multiplier.next;
      continue;
    }

    throw new Error("化学式を読み取れません（位置 " + (index + 1) + "）。");
  }

  if (close) throw new Error("閉じ括弧が不足しています。");
  return { composition, next: index };
}

export function parseChemicalFormula(rawFormula: string): Record<string, number> {
  const formula = rawFormula.replace(/\\s+/g, "").replace(/[•.]/g, "·");
  if (!formula) throw new Error("化学式を入力してください。");

  const total: Composition = {};
  const parts = formula.split("·");
  if (parts.some((part) => part.length === 0)) throw new Error("水和物の区切り位置を確認してください。");

  for (const part of parts) {
    const coefficientMatch = part.match(/^(\\d+)/);
    const coefficient = coefficientMatch ? Number(coefficientMatch[1]) : 1;
    const body = coefficientMatch ? part.slice(coefficientMatch[0].length) : part;
    if (!body || !Number.isSafeInteger(coefficient) || coefficient < 1) {
      throw new Error("化学式の先頭係数を確認してください。");
    }
    const parsed = parseGroup(body, 0);
    if (parsed.next !== body.length || Object.keys(parsed.composition).length === 0) {
      throw new Error("化学式の形式を確認してください。");
    }
    addComposition(total, parsed.composition, coefficient);
  }
  return total;
}

export function calculateMolarMass(formula: string): MolarMassResult {
  const composition = parseChemicalFormula(formula);
  let molarMass = 0;
  let totalAtoms = 0;

  const elements = ELEMENTS
    .filter((element) => composition[element.symbol] !== undefined)
    .map((element) => {
      const count = composition[element.symbol];
      const massContribution = count * element.atomicWeight;
      molarMass += massContribution;
      totalAtoms += count;
      return {
        symbol: element.symbol,
        nameJa: element.nameJa,
        count,
        atomicWeight: element.atomicWeight,
        massContribution,
        massPercent: 0
      };
    });

  for (const element of elements) {
    element.massPercent = element.massContribution / molarMass * 100;
  }
  return { formula: formula.trim(), molarMass, totalAtoms, elements };
}

export function formatFormula(formula: string): string {
  const subscript: Record<string, string> = {
    "0":"₀","1":"₁","2":"₂","3":"₃","4":"₄","5":"₅","6":"₆","7":"₇","8":"₈","9":"₉"
  };
  return formula.replace(/[0-9]/g, (digit) => subscript[digit]);
}