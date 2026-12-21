export interface PermittedSourceCandidate {
  externalId: string;
  title: string;
  sourceName: string;
  sourceUrl: string;
  licenseStatus: "verified_permitted" | "requires_review";
  imageUrl: string;
  widthPx: number;
  heightPx: number;
}

export interface ImageQualityEvaluation {
  originalUrl: string;
  meetsResolutionThreshold: boolean;
  recommendedAction: "keep_original" | "queue_enhancement" | "manual_review";
  reason: string;
}

export function deduplicateCandidates(
  existingTitlesAndUrls: Set<string>,
  candidates: PermittedSourceCandidate[]
): PermittedSourceCandidate[] {
  const seen = new Set(existingTitlesAndUrls);
  return candidates.filter((item) => {
    const key = `${item.title.trim().toLowerCase()}|${item.sourceUrl.trim().toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function evaluateImageQuality(
  imageUrl: string,
  widthPx: number,
  heightPx: number,
  enhancementApiConfigured: boolean
): ImageQualityEvaluation {
  const minSide = Math.min(widthPx, heightPx);
  const meetsResolutionThreshold = minSide >= 800;

  if (meetsResolutionThreshold) {
    return {
      originalUrl: imageUrl,
      meetsResolutionThreshold: true,
      recommendedAction: "keep_original",
      reason: "Resolution meets baseline quality check; original preserved.",
    };
  }

  if (enhancementApiConfigured) {
    return {
      originalUrl: imageUrl,
      meetsResolutionThreshold: false,
      recommendedAction: "queue_enhancement",
      reason: "Below 800px minimum side; queued for enhancement while keeping original.",
    };
  }

  return {
    originalUrl: imageUrl,
    meetsResolutionThreshold: false,
    recommendedAction: "manual_review",
    reason: "Low resolution and no external enhancement API configured; original preserved.",
  };
}
