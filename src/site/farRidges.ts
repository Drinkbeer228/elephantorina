export type RidgeBiome = 'savanna' | 'jungle' | 'neutral';

export interface RidgeLayerSpec {
  id: 'far' | 'near';
  viewBoxWidth: number;
  viewBoxHeight: number;
  path: string;
  colorVar: '--jf-far1' | '--jf-far2';
}

export interface FarRidgeBundle {
  biome: RidgeBiome;
  far: RidgeLayerSpec;
  near: RidgeLayerSpec;
}

const VIEW_W = 840;
const FAR_H = 260;
const NEAR_H = 190;

export function resolveRidgeBiome(biome?: string | null): RidgeBiome {
  if (biome === 'savanna' || biome === 'jungle') return biome;
  return 'neutral';
}

/**
 * Generates smooth C-curve mountain/hill silhouettes across a 840px panorama.
 * Savanna -> broad rounded hills & tablelands;
 * Jungle  -> slightly taller, crisper misty rainforest peaks (no sharp L corners);
 * Neutral -> calm, balanced rolling hills fallback.
 */
const RIDGE_PATHS: Record<RidgeBiome, { far: string; near: string }> = {
  savanna: {
    // Smooth wide savanna swells and plateau-like rounded domes
    far:
      `M0,${FAR_H} L0,138 ` +
      'C75,92 145,88 215,112 ' +
      'C285,134 340,56 425,52 ' +
      'C510,48 565,116 640,98 ' +
      'C715,82 775,64 840,96 ' +
      `L840,${FAR_H} Z`,
    // Offset foreground gentle hills overlapping the lower savanna horizon
    near:
      `M0,${NEAR_H} L0,104 ` +
      'C85,64 155,98 245,84 ' +
      'C335,70 395,38 485,50 ' +
      'C575,62 635,102 720,76 ' +
      'C775,60 810,72 840,86 ' +
      `L840,${NEAR_H} Z`,
  },
  jungle: {
    // Slightly steeper, multi-crested rainforest ridges with smooth rounded peaks
    far:
      `M0,${FAR_H} L0,136 ` +
      'C55,102 105,48 165,60 ' +
      'C218,70 248,120 300,92 ' +
      'C352,64 392,28 452,42 ' +
      'C510,56 545,114 602,88 ' +
      'C658,62 698,38 756,60 ' +
      'C795,76 818,98 840,92 ' +
      `L840,${FAR_H} Z`,
    // Overlapping closer foothill crests shifted out of phase with far peaks
    near:
      `M0,${NEAR_H} L0,110 ` +
      'C68,84 118,38 178,54 ' +
      'C232,68 272,106 334,82 ' +
      'C396,58 438,32 498,54 ' +
      'C554,74 598,100 656,64 ' +
      'C714,32 776,62 840,78 ' +
      `L840,${NEAR_H} Z`,
  },
  neutral: {
    // Calm neutral rolling hills when biome is omitted or non-biomic
    far:
      `M0,${FAR_H} L0,126 ` +
      'C80,72 160,100 240,76 ' +
      'C330,52 410,108 500,78 ' +
      'C590,54 660,102 740,76 ' +
      'C788,60 818,78 840,94 ' +
      `L840,${FAR_H} Z`,
    near:
      `M0,${NEAR_H} L0,102 ` +
      'C75,74 150,50 235,72 ' +
      'C320,94 395,48 480,64 ' +
      'C565,80 645,96 725,70 ' +
      'C775,54 812,68 840,84 ' +
      `L840,${NEAR_H} Z`,
  },
};

export function getFarRidgeBundle(biome?: string | null): FarRidgeBundle {
  const resolved = resolveRidgeBiome(biome);
  const paths = RIDGE_PATHS[resolved];
  return {
    biome: resolved,
    far: {
      id: 'far',
      viewBoxWidth: VIEW_W,
      viewBoxHeight: FAR_H,
      path: paths.far,
      colorVar: '--jf-far1',
    },
    near: {
      id: 'near',
      viewBoxWidth: VIEW_W,
      viewBoxHeight: NEAR_H,
      path: paths.near,
      colorVar: '--jf-far2',
    },
  };
}
