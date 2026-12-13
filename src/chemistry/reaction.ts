import { calculateMolarMass, parseChemicalFormula } from "./formula";

export interface ReactionTerm {
  formula: string;
  coefficient: number;
  molarMass: number;
}

export interface BalancedReaction {
  reactants: ReactionTerm[];
  products: ReactionTerm[];
  equation: string;
}

export interface ReactionYieldResult {
  limitingReactantIndex: number;
  reactionExtentMmol: number;
  productMmol: number;
  theoreticalMassMg: number;
  actualYieldPercent: number | null;
}

interface Fraction {
  numerator: bigint;
  denominator: bigint;
}

function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const remainder = x % y;
    x = y;
    y = remainder;
  }
  return x;
}

function fraction(numerator: bigint, denominator = 1n): Fraction {
  if (denominator === 0n) throw new Error("係数計算でゼロ除算が発生しました。");
  const sign = denominator < 0n ? -1n : 1n;
  const divisor = gcd(numerator, denominator);
  return {
    numerator: (numerator / divisor) * sign,
    denominator: (denominator / divisor) * sign
  };
}

function add(a: Fraction, b: Fraction): Fraction {
  return fraction(a.numerator * b.denominator + b.numerator * a.denominator, a.denominator * b.denominator);
}

function subtract(a: Fraction, b: Fraction): Fraction {
  return fraction(a.numerator * b.denominator - b.numerator * a.denominator, a.denominator * b.denominator);
}

function multiply(a: Fraction, b: Fraction): Fraction {
  return fraction(a.numerator * b.numerator, a.denominator * b.denominator);
}

function divide(a: Fraction, b: Fraction): Fraction {
  if (b.numerator === 0n) throw new Error("係数計算でゼロ除算が発生しました。");
  return fraction(a.numerator * b.denominator, a.denominator * b.numerator);
}

function leastCommonMultiple(a: bigint, b: bigint): bigint {
  return (a / gcd(a, b)) * b;
}

function balanceCoefficients(reactants: string[], products: string[]): number[] {
  const terms = reactants.concat(products);
  const compositions = terms.map((formula) => parseChemicalFormula(formula));
  const symbols = Array.from(new Set(compositions.flatMap((composition) => Object.keys(composition)))).sort();
  const columnCount = terms.length;
  const matrix: Fraction[][] = symbols.map((symbol) =>
    terms.map((_, index) => fraction(
      BigInt((compositions[index][symbol] ?? 0) * (index < reactants.length ? 1 : -1))
    ))
  );

  let pivotRow = 0;
  const pivotColumns: number[] = [];
  for (let column = 0; column < columnCount && pivotRow < matrix.length; column += 1) {
    let selectedRow = pivotRow;
    while (selectedRow < matrix.length && matrix[selectedRow][column].numerator === 0n) selectedRow += 1;
    if (selectedRow === matrix.length) continue;

    [matrix[pivotRow], matrix[selectedRow]] = [matrix[selectedRow], matrix[pivotRow]];
    const pivot = matrix[pivotRow][column];
    for (let j = 0; j < columnCount; j += 1) {
      matrix[pivotRow][j] = divide(matrix[pivotRow][j], pivot);
    }

    for (let row = 0; row < matrix.length; row += 1) {
      if (row === pivotRow) continue;
      const factor = matrix[row][column];
      if (factor.numerator === 0n) continue;
      for (let j = 0; j < columnCount; j += 1) {
        matrix[row][j] = subtract(matrix[row][j], multiply(factor, matrix[pivotRow][j]));
      }
    }

    pivotColumns.push(column);
    pivotRow += 1;
  }

  const freeColumns = Array.from({ length: columnCount }, (_, index) => index)
    .filter((column) => !pivotColumns.includes(column));
  if (freeColumns.length !== 1) {
    throw new Error("係数を一意に決められません。反応物・生成物の化学式や反応式を確認してください。");
  }

  const solution = Array.from({ length: columnCount }, () => fraction(0n));
  const freeColumn = freeColumns[0];
  solution[freeColumn] = fraction(1n);
  for (let row = 0; row < pivotColumns.length; row += 1) {
    solution[pivotColumns[row]] = fraction(-matrix[row][freeColumn].numerator, matrix[row][freeColumn].denominator);
  }

  if (solution.some((value) => value.numerator === 0n)) {
    throw new Error("反応式に係数0となる成分があります。反応式を確認してください。");
  }
  const hasPositive = solution.some((value) => value.numerator > 0n);
  const hasNegative = solution.some((value) => value.numerator < 0n);
  if (hasPositive && hasNegative) {
    throw new Error("入力した反応式の向きでは係数を正にできません。反応物と生成物を確認してください。");
  }

  const sign = hasNegative ? -1n : 1n;
  let commonDenominator = 1n;
  for (const value of solution) {
    commonDenominator = leastCommonMultiple(commonDenominator, value.denominator);
  }
  const integers = solution.map((value) => value.numerator * sign * (commonDenominator / value.denominator));
  const commonDivisor = integers.reduce((current, value) => gcd(current, value), 0n);
  const reduced = integers.map((value) => value / commonDivisor);

  return reduced.map((value) => {
    const numeric = Number(value);
    if (!Number.isSafeInteger(numeric) || numeric < 1 || numeric > 1000000) {
      throw new Error("算出された係数が大きすぎます。反応式を確認してください。");
    }
    return numeric;
  });
}

function parseSide(side: string): string[] {
  const terms = side.split("+").map((term) => term.trim());
  if (terms.length === 0 || terms.some((term) => term.length === 0)) {
    throw new Error("反応式の「+」の位置を確認してください。");
  }
  for (const term of terms) {
    if (/^\d/.test(term)) {
      throw new Error("化学式の前に係数を付けずに入力してください。");
    }
    parseChemicalFormula(term);
  }
  return terms;
}

export function balanceReaction(rawEquation: string): BalancedReaction {
  const normalized = rawEquation.trim().replace(/<=>|⇌|↔|→|=>|=/g, "->");
  const arrows = normalized.match(/->/g) ?? [];
  if (arrows.length !== 1) {
    throw new Error("反応物と生成物を「->」または「→」で1回だけ区切ってください。");
  }
  const sides = normalized.split("->");
  const reactantFormulas = parseSide(sides[0]);
  const productFormulas = parseSide(sides[1]);
  const coefficients = balanceCoefficients(reactantFormulas, productFormulas);
  const reactants = reactantFormulas.map((formula, index) => ({
    formula,
    coefficient: coefficients[index],
    molarMass: calculateMolarMass(formula).molarMass
  }));
  const products = productFormulas.map((formula, index) => {
    const coefficient = coefficients[reactantFormulas.length + index];
    return { formula, coefficient, molarMass: calculateMolarMass(formula).molarMass };
  });
  const formatSide = (terms: ReactionTerm[]) =>
    terms.map((term) => (term.coefficient === 1 ? "" : String(term.coefficient)) + term.formula).join(" + ");

  return {
    reactants,
    products,
    equation: formatSide(reactants) + " → " + formatSide(products)
  };
}

export function calculateReactionYield(
  reaction: BalancedReaction,
  reactantAmountsMmol: number[],
  productIndex: number,
  actualProductMassG?: number | null
): ReactionYieldResult {
  if (reactantAmountsMmol.length !== reaction.reactants.length) {
    throw new Error("すべての反応物の物質量を入力してください。");
  }
  if (reactantAmountsMmol.some((amount) => !Number.isFinite(amount) || amount <= 0)) {
    throw new Error("反応物の物質量はすべて0より大きい値にしてください。");
  }
  if (!Number.isInteger(productIndex) || productIndex < 0 || productIndex >= reaction.products.length) {
    throw new Error("生成物を選択してください。");
  }
  if (actualProductMassG !== undefined && actualProductMassG !== null &&
      (!Number.isFinite(actualProductMassG) || actualProductMassG < 0)) {
    throw new Error("実際に得られた生成物の質量は0以上で入力してください。");
  }

  const reactionExtents = reactantAmountsMmol.map(
    (amount, index) => amount / reaction.reactants[index].coefficient
  );
  const reactionExtentMmol = Math.min(...reactionExtents);
  const limitingReactantIndex = reactionExtents.indexOf(reactionExtentMmol);
  const product = reaction.products[productIndex];
  const productMmol = reactionExtentMmol * product.coefficient;
  const theoreticalMassMg = productMmol * product.molarMass;
  const actualYieldPercent =
    actualProductMassG === undefined || actualProductMassG === null
      ? null
      : (actualProductMassG * 1000 / theoreticalMassMg) * 100;

  return {
    limitingReactantIndex,
    reactionExtentMmol,
    productMmol,
    theoreticalMassMg,
    actualYieldPercent
  };
}
