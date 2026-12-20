import type {
  HiddenCostBreakdown,
  PriceConfidence,
  RankableProviderOption,
  RankedProviderScore,
  RankingPreferences,
  RankingWeightPreset,
  RoomCategory,
} from "@medilo/shared";

const EARTH_RADIUS_KM = 6371;

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Number((2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
}

export function resolvePresetWeights(prefs: Partial<RankingPreferences>): {
  cost: number;
  distance: number;
  trust: number;
} {
  const preset: RankingWeightPreset = prefs.preset ?? "balanced";
  if (preset === "lowest_cost") return { cost: 0.65, distance: 0.2, trust: 0.15 };
  if (preset === "nearest") return { cost: 0.25, distance: 0.6, trust: 0.15 };
  if (preset === "highest_trust") return { cost: 0.25, distance: 0.15, trust: 0.6 };

  const c = prefs.costWeight ?? 0.45;
  const d = prefs.distanceWeight ?? 0.3;
  const t = prefs.trustWeight ?? 0.25;
  const sum = c + d + t || 1;
  return { cost: c / sum, distance: d / sum, trust: t / sum };
}

export function computeHiddenCosts(params: {
  distanceKm: number | null;
  midpointInr: number;
  isProcedure?: boolean;
  roomCategory?: RoomCategory | null;
}): HiddenCostBreakdown {
  const dist = params.distanceKm ?? 6;
  const travelInr = Math.max(80, Math.round(dist * 2 * 14));
  const needsStay = Boolean(params.isProcedure) || dist > 25;
  const caregiverStayInr = needsStay
    ? params.roomCategory === "icu"
      ? 1400
      : 650
    : 0;
  const consumablesBufferInr = params.isProcedure
    ? Math.max(350, Math.round(params.midpointInr * 0.08))
    : Math.round(params.midpointInr * 0.04);

  const totalHiddenInr = travelInr + caregiverStayInr + consumablesBufferInr;
  const assumptions = [
    `Round-trip local travel estimated at ₹14/km (${dist} km assumed if GPS not shared).`,
    needsStay
      ? `Caregiver food/stay allowance (₹${caregiverStayInr}) included for procedure/outstation visit.`
      : "No overnight caregiver stay assumed for outpatient visit.",
    `Consumables & follow-up buffer (${params.isProcedure ? "8%" : "4%"} of midpoint) added as indicative non-bill cushion.`,
  ];

  return {
    travelInr,
    caregiverStayInr,
    consumablesBufferInr,
    totalHiddenInr,
    assumptions,
  };
}

function confidenceScore(confidence: PriceConfidence): number {
  if (confidence === "high") return 1;
  if (confidence === "medium") return 0.7;
  return 0.4;
}

export function rankProviderOptions(
  options: RankableProviderOption[],
  prefs: Partial<RankingPreferences> = {},
  userCoords?: { lat: number; lng: number } | null,
  roomCategory?: RoomCategory | null,
): RankedProviderScore[] {
  if (options.length === 0) return [];
  const weights = resolvePresetWeights(prefs);

  const distances = options.map((o) =>
    userCoords && o.latitude != null && o.longitude != null
      ? haversineKm(userCoords.lat, userCoords.lng, o.latitude, o.longitude)
      : null,
  );

  const minCost = Math.min(...options.map((o) => o.totalMidpoint));
  const maxCost = Math.max(...options.map((o) => o.totalMidpoint));
  const costSpan = Math.max(1, maxCost - minCost);

  const validDistances = distances.filter((d): d is number => d !== null);
  const minDist = validDistances.length ? Math.min(...validDistances) : 0;
  const maxDist = validDistances.length ? Math.max(...validDistances) : 10;
  const distSpan = Math.max(1, maxDist - minDist);

  return options
    .map((opt, idx) => {
      const distKm = distances[idx] ?? null;
      const costScore = maxCost === minCost ? 1 : 1 - (opt.totalMidpoint - minCost) / costSpan;
      const distanceScore =
        distKm === null ? 0.65 : maxDist === minDist ? 1 : 1 - (distKm - minDist) / distSpan;
      const trustScore = (opt.verified ? 0.55 : 0.2) + 0.45 * confidenceScore(opt.confidence);

      const compositeScore = Math.round(
        (costScore * weights.cost + distanceScore * weights.distance + trustScore * weights.trust) *
          100,
      );

      const hiddenCosts = computeHiddenCosts({
        distanceKm: distKm,
        midpointInr: opt.totalMidpoint,
        isProcedure: opt.isProcedure,
        roomCategory,
      });

      const reasons: string[] = [];
      if (costScore >= 0.75) reasons.push("Lower indicative tariff");
      if (opt.verified) reasons.push("Verified directory entry");
      if (distKm !== null && distKm <= 10) reasons.push(`Nearby (${distKm} km)`);
      if (opt.confidence === "high") reasons.push("High pricing confidence");

      return {
        providerId: opt.providerId,
        compositeScore,
        costScore: Math.round(costScore * 100),
        distanceScore: Math.round(distanceScore * 100),
        trustScore: Math.round(trustScore * 100),
        distanceKm: distKm,
        hiddenCosts,
        trueOutOfPocketMin: opt.totalMin + hiddenCosts.totalHiddenInr,
        trueOutOfPocketMax: opt.totalMax + hiddenCosts.totalHiddenInr,
        reasons,
      };
    })
    .sort((a, b) => b.compositeScore - a.compositeScore);
}
