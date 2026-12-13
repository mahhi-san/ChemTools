export type ConcentrationUnit = "mol/L" | "mmol/L" | "μmol/L";
export type VolumeUnit = "L" | "mL" | "μL";

export interface DilutionInput {
  stockConcentration: number;
  targetConcentration: number;
  finalVolume: number;
  concentrationUnit: ConcentrationUnit;
  volumeUnit: VolumeUnit;
}

export interface DilutionResult {
  requiredStockVolume: number;
  diluentVolume: number;
  finalVolume: number;
  amountOfSoluteMol: number;
}

export interface SolutionMixInput {
  firstConcentration: number;
  firstVolume: number;
  secondConcentration: number;
  secondVolume: number;
  concentrationUnit: ConcentrationUnit;
  volumeUnit: VolumeUnit;
}

export interface SolutionMixResult {
  finalConcentration: number;
  totalVolume: number;
  totalAmountOfSoluteMol: number;
}

const CONCENTRATION_FACTORS: Record<ConcentrationUnit, number> = {
  "mol/L": 1,
  "mmol/L": 1e-3,
  "μmol/L": 1e-6
};

const VOLUME_FACTORS: Record<VolumeUnit, number> = {
  L: 1,
  mL: 1e-3,
  "μL": 1e-6
};

function requireFinitePositive(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(label + "には0より大きい有限の数値を入力してください。");
  }
}

function requireFiniteNonNegative(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(label + "には0以上の有限の数値を入力してください。");
  }
}

/**
 * C1V1 = C2V2. The returned solvent volume is an estimate;
 * the prepared solution must finally be made up to the specified volume.
 */
export function calculateDilution(input: DilutionInput): DilutionResult {
  requireFinitePositive(input.stockConcentration, "原液濃度");
  requireFinitePositive(input.targetConcentration, "目標濃度");
  requireFinitePositive(input.finalVolume, "最終体積");

  const concentrationFactor = CONCENTRATION_FACTORS[input.concentrationUnit];
  const volumeFactor = VOLUME_FACTORS[input.volumeUnit];
  if (!concentrationFactor || !volumeFactor) {
    throw new Error("濃度または体積の単位が不正です。");
  }

  const stockConcentration = input.stockConcentration * concentrationFactor;
  const targetConcentration = input.targetConcentration * concentrationFactor;
  const finalVolumeL = input.finalVolume * volumeFactor;

  if (targetConcentration > stockConcentration) {
    throw new Error("目標濃度が原液濃度を超えています。希釈では濃度を高められません。");
  }

  const requiredStockVolumeL = (targetConcentration / stockConcentration) * finalVolumeL;
  const diluentVolumeL = Math.max(0, finalVolumeL - requiredStockVolumeL);
  const amountOfSoluteMol = targetConcentration * finalVolumeL;
  if (![requiredStockVolumeL, diluentVolumeL, amountOfSoluteMol].every(Number.isFinite)) {
    throw new Error("入力値が大きすぎるため、計算結果を数値で表せません。");
  }

  return {
    requiredStockVolume: requiredStockVolumeL / volumeFactor,
    diluentVolume: diluentVolumeL / volumeFactor,
    finalVolume: input.finalVolume,
    amountOfSoluteMol
  };
}

/**
 * Mix two solutions containing the same solute, assuming additive volumes
 * and no reaction, precipitation, or loss of solute.
 */
export function calculateSolutionMix(input: SolutionMixInput): SolutionMixResult {
  requireFiniteNonNegative(input.firstConcentration, "1液目の濃度");
  requireFinitePositive(input.firstVolume, "1液目の体積");
  requireFiniteNonNegative(input.secondConcentration, "2液目の濃度");
  requireFinitePositive(input.secondVolume, "2液目の体積");

  const concentrationFactor = CONCENTRATION_FACTORS[input.concentrationUnit];
  const volumeFactor = VOLUME_FACTORS[input.volumeUnit];
  if (!concentrationFactor || !volumeFactor) {
    throw new Error("濃度または体積の単位が不正です。");
  }

  const firstConcentration = input.firstConcentration * concentrationFactor;
  const secondConcentration = input.secondConcentration * concentrationFactor;
  const firstVolumeL = input.firstVolume * volumeFactor;
  const secondVolumeL = input.secondVolume * volumeFactor;
  const totalVolumeL = firstVolumeL + secondVolumeL;
  const totalAmountOfSoluteMol =
    firstConcentration * firstVolumeL + secondConcentration * secondVolumeL;
  if (![firstVolumeL, secondVolumeL, totalVolumeL, totalAmountOfSoluteMol].every(Number.isFinite)) {
    throw new Error("入力値が大きすぎるため、計算結果を数値で表せません。");
  }

  return {
    finalConcentration: (totalAmountOfSoluteMol / totalVolumeL) / concentrationFactor,
    totalVolume: totalVolumeL / volumeFactor,
    totalAmountOfSoluteMol
  };
}
