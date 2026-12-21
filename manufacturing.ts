import { BagMaterialSpec, MeasurementUnit } from "../types/bag";

export function convertFromInches(valueIn: number, unit: MeasurementUnit): number {
  if (unit === "in") return Number(valueIn.toFixed(2));
  if (unit === "cm") return Number((valueIn * 2.54).toFixed(2));
  return Number((valueIn * 25.4).toFixed(1));
}

export function formatDimension(valueIn: number, unit: MeasurementUnit): string {
  return `${convertFromInches(valueIn, unit)} ${unit}`;
}

export function classifyBagSize(lengthIn: number, heightIn: number): "small" | "medium" | "large" {
  const maxSide = Math.max(lengthIn, heightIn);
  if (maxSide < 10) return "small";
  if (maxSide <= 15) return "medium";
  return "large";
}

export interface BatchMaterialCalculation {
  batchQuantity: number;
  wastePercent: number;
  totalFabricYards: number;
  totalLiningYards: number;
  totalFoamYards: number;
  totalThreadMeters: number;
  totalZipperInches: number;
  totalZipperMeters: number;
  totalWebbingInches: number;
  totalWebbingYards: number;
  totalBuckles: number;
  totalMetalAccessories: number;
  formulaSummary: string;
}

export function calculateMaterials(
  spec: BagMaterialSpec,
  batchQuantity: number,
  wastePercent: number
): BatchMaterialCalculation {
  const qty = Math.max(1, Math.floor(batchQuantity));
  const waste = Math.max(0, Math.min(100, wastePercent));
  const factor = 1 + waste / 100;

  const totalFabricYards = Number((qty * spec.fabricPerBagYards * factor).toFixed(2));
  const totalLiningYards = Number((qty * spec.liningPerBagYards * factor).toFixed(2));
  const totalFoamYards = Number((qty * spec.foamPerBagYards * factor).toFixed(2));
  const totalThreadMeters = Number((qty * spec.threadMetersPerBag * factor).toFixed(1));
  const totalZipperInches = Number((qty * spec.zipperInchesPerBag * factor).toFixed(1));
  const totalZipperMeters = Number((totalZipperInches * 0.0254).toFixed(2));
  const totalWebbingInches = Number((qty * spec.webbingInchesPerBag * factor).toFixed(1));
  const totalWebbingYards = Number((totalWebbingInches / 36).toFixed(2));
  const totalBuckles = Math.ceil(qty * spec.bucklesPerBag * factor);
  const totalMetalAccessories = Math.ceil(qty * spec.metalAccessoriesPerBag * factor);

  return {
    batchQuantity: qty,
    wastePercent: waste,
    totalFabricYards,
    totalLiningYards,
    totalFoamYards,
    totalThreadMeters,
    totalZipperInches,
    totalZipperMeters,
    totalWebbingInches,
    totalWebbingYards,
    totalBuckles,
    totalMetalAccessories,
    formulaSummary: `Total = Batch Qty (${qty}) × Per-Bag Spec × (1 + Waste% ${waste} / 100)`,
  };
}
