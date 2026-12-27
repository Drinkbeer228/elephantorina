import { memo, useId } from 'react';
import { getFarRidgeBundle } from './farRidges';

export const FarRidges = memo(function FarRidges({ biome }: { biome?: string | null }) {
  const uid = useId().replace(/:/g, '');
  const bundle = getFarRidgeBundle(biome);
  const farGradId = `farFade-${uid}-far`;
  const nearGradId = `farFade-${uid}-near`;

  return (
    <div className="far-ridges" data-ridge-biome={bundle.biome} aria-hidden="true">
      <div className="far-ridges-horizon">
        <svg
          className="far-ridge far-ridge-far"
          viewBox={`0 0 ${bundle.far.viewBoxWidth} ${bundle.far.viewBoxHeight}`}
          preserveAspectRatio="xMidYMax slice"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={farGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={`var(${bundle.far.colorVar})`} stopOpacity="0" />
              <stop offset="0.38" stopColor={`var(${bundle.far.colorVar})`} stopOpacity="0.78" />
              <stop offset="1" stopColor={`var(${bundle.far.colorVar})`} stopOpacity="1" />
            </linearGradient>
          </defs>
          <path fill={`url(#${farGradId})`} d={bundle.far.path} />
        </svg>
        <svg
          className="far-ridge far-ridge-near"
          viewBox={`0 0 ${bundle.near.viewBoxWidth} ${bundle.near.viewBoxHeight}`}
          preserveAspectRatio="xMidYMax slice"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={nearGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={`var(${bundle.near.colorVar})`} stopOpacity="0" />
              <stop offset="0.38" stopColor={`var(${bundle.near.colorVar})`} stopOpacity="0.82" />
              <stop offset="1" stopColor={`var(${bundle.near.colorVar})`} stopOpacity="1" />
            </linearGradient>
          </defs>
          <path fill={`url(#${nearGradId})`} d={bundle.near.path} />
        </svg>
      </div>
    </div>
  );
});
