export type MeasurementUnit = "in" | "cm" | "mm";

export type VerificationStatus =
  | "verified"
  | "manufacturer_provided"
  | "estimated"
  | "missing";

export type ViewMode3D = "realistic" | "technical";

export type CameraPreset =
  | "front"
  | "back"
  | "left"
  | "right"
  | "top"
  | "bottom"
  | "reset";

export interface BagMeasurements {
  lengthIn: number;
  widthIn: number;
  heightIn: number;
  depthIn: number;
  handleLengthIn: number;
  handleWidthIn: number;
  strapLengthIn: number;
  strapWidthIn: number;
  zipperLengthIn: number;
  pocketDimensionsText: string;
  bottomDimensionsText: string;
  liningDimensionsText: string;
  seamAllowanceIn: number;
  status: VerificationStatus;
}

export interface CuttingPatternPiece {
  id: string;
  name: string;
  quantity: number;
  shapeDescription: string;
  lengthIn: number;
  widthIn: number;
  seamAllowanceIn: number;
  material: string;
  cuttingNotes: string;
  isPreliminary: boolean;
}

export interface BagMaterialSpec {
  mainFabricName: string;
  fabricWidthIn: number;
  fabricPerBagYards: number;
  liningPerBagYards: number;
  foamPerBagYards: number;
  threadMetersPerBag: number;
  zipperInchesPerBag: number;
  webbingInchesPerBag: number;
  bucklesPerBag: number;
  metalAccessoriesPerBag: number;
  otherComponentsNote: string;
  isEstimated: boolean;
}

export interface BagDesignItem {
  id: string;
  designCode: string;
  name: string;
  category: string;
  tier: "budget" | "standard" | "premium";
  sizeClass: "small" | "medium" | "large";
  color: string;
  primaryMaterial: string;
  popularityScore: number;
  createdAt: string;
  sourceAttribution: string;
  sourceUrl: string;
  imageUrl: string;
  originalImageUrl: string;
  enhancedImageUrl?: string;
  imageQualityStatus: "verified_hq" | "enhanced" | "needs_review" | "original_preserved";
  model3dUrl?: string;
  model3dFormat?: "glb" | "gltf";
  supportsTechnicalMode?: boolean;
  measurements: BagMeasurements;
  patternPieces: CuttingPatternPiece[];
  materials: BagMaterialSpec;
}
