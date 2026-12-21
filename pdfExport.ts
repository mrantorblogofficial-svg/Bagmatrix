import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { BagDesignItem, MeasurementUnit } from "../types/bag";
import { BatchMaterialCalculation, formatDimension } from "./manufacturing";

export function exportBagManufacturingPdf(
  bag: BagDesignItem,
  unit: MeasurementUnit,
  calc: BatchMaterialCalculation
): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  doc.setFontSize(18);
  doc.text("BAGMATRIX — Manufacturing Specification Sheet", 14, 18);

  doc.setFontSize(10);
  doc.text(`Design Name: ${bag.name}`, 14, 27);
  doc.text(`Design ID: ${bag.designCode} | Category: ${bag.category}`, 14, 33);
  doc.text(
    `Measurement Trust Status: ${bag.measurements.status} | Source: ${bag.sourceAttribution}`,
    14,
    39
  );

  autoTable(doc, {
    startY: 46,
    head: [["Dimension Parameter", `Value (${unit})`]],
    body: [
      ["Length", formatDimension(bag.measurements.lengthIn, unit)],
      ["Width", formatDimension(bag.measurements.widthIn, unit)],
      ["Height", formatDimension(bag.measurements.heightIn, unit)],
      ["Depth", formatDimension(bag.measurements.depthIn, unit)],
      ["Handle Length / Width", `${formatDimension(bag.measurements.handleLengthIn, unit)} / ${formatDimension(bag.measurements.handleWidthIn, unit)}`],
      ["Strap Length / Width", `${formatDimension(bag.measurements.strapLengthIn, unit)} / ${formatDimension(bag.measurements.strapWidthIn, unit)}`],
      ["Zipper Length", formatDimension(bag.measurements.zipperLengthIn, unit)],
      ["Seam Allowance", formatDimension(bag.measurements.seamAllowanceIn, unit)],
    ],
  });

  const afterDimsY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 115;

  autoTable(doc, {
    startY: afterDimsY + 8,
    head: [["Pattern Piece", "Qty", `Size (${unit})`, "Material", "Status"]],
    body: bag.patternPieces.map((p) => [
      p.name,
      String(p.quantity),
      `${formatDimension(p.lengthIn, unit)} x ${formatDimension(p.widthIn, unit)}`,
      p.material,
      p.isPreliminary ? "Preliminary" : "Verified",
    ]),
  });

  const afterPatternsY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 170;

  autoTable(doc, {
    startY: afterPatternsY + 8,
    head: [["Batch Material Estimate", "Quantity"]],
    body: [
      ["Batch Quantity / Waste", `${calc.batchQuantity} bags / ${calc.wastePercent}%`],
      ["Estimated Main Fabric", `${calc.totalFabricYards} yards`],
      ["Estimated Lining Fabric", `${calc.totalLiningYards} yards`],
      ["Estimated Zipper Length", `${calc.totalZipperInches} in (${calc.totalZipperMeters} m)`],
      ["Formula", calc.formulaSummary],
    ],
  });

  doc.save(`${bag.designCode}-manufacturing-sheet.pdf`);
}
