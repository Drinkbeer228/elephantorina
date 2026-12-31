import { useId } from 'react';
import {
  ELEPHANT_PIXEL_RUNS,
  ELEPHANT_WORDMARK,
  LOGO_FULL_GEOMETRY,
  LOGO_ICON_GEOMETRY,
  WORDMARK_COLORS,
} from './elephantLogoData';

export interface ElephantLogoProps {
  /** `full` — пиксельная голова слона + векторная надпись ELEPHANTORINA; `icon` — только голова в квадратном viewBox. */
  variant?: 'full' | 'icon';
  label?: string;
  className?: string;
  /** Необязательная заливка квадратного фона для варианта `icon`. */
  background?: string;
  cornerRadius?: number;
}

/**
 * Чисто кодовый SVG-логотип ELEPHANTORINA:
 * пиксельный слон (`shapeRendering="crispEdges"`) + векторный текст с кремовой обводкой и тёплой тенью.
 */
export function ElephantLogo({
  variant = 'full',
  label = 'Elephantorina',
  className,
  background,
  cornerRadius = 0,
}: ElephantLogoProps) {
  const gradId = useId();

  if (variant === 'icon') {
    const { viewBoxSize, cellSize, headX, headY } = LOGO_ICON_GEOMETRY;
    return (
      <svg
        className={className}
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        width={viewBoxSize}
        height={viewBoxSize}
        role="img"
        aria-label={label}
      >
        {background && (
          <rect
            width={viewBoxSize}
            height={viewBoxSize}
            rx={cornerRadius > 0 ? cornerRadius : undefined}
            fill={background}
          />
        )}
        <g transform={`translate(${headX},${headY}) scale(${cellSize})`} shapeRendering="crispEdges">
          {ELEPHANT_PIXEL_RUNS.map((r) => (
            <rect key={`${r.y}:${r.x}`} x={r.x} y={r.y} width={r.w} height={r.h} fill={r.fill} />
          ))}
        </g>
      </svg>
    );
  }

  const { viewBoxWidth, viewBoxHeight, cellSize, headX, headY, wordmarkX, wordmarkY, wordmarkScale } =
    LOGO_FULL_GEOMETRY;

  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
      width={viewBoxWidth}
      height={viewBoxHeight}
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={WORDMARK_COLORS.fillTop} />
          <stop offset="100%" stopColor={WORDMARK_COLORS.fillBottom} />
        </linearGradient>
      </defs>
      <g transform={`translate(${headX},${headY}) scale(${cellSize})`} shapeRendering="crispEdges">
        {ELEPHANT_PIXEL_RUNS.map((r) => (
          <rect key={`${r.y}:${r.x}`} x={r.x} y={r.y} width={r.w} height={r.h} fill={r.fill} />
        ))}
      </g>
      <g transform={`translate(${wordmarkX},${wordmarkY}) scale(${wordmarkScale})`}>
        <g
          transform="translate(2.6,3.8)"
          fill={WORDMARK_COLORS.shadow}
          stroke={WORDMARK_COLORS.shadow}
          strokeWidth={10.2}
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          {ELEPHANT_WORDMARK.glyphs.map((g, idx) => (
            <path key={`s-${idx}`} transform={`translate(${g.x},0)`} d={g.d} fillRule="evenodd" />
          ))}
        </g>
        <g
          fill={WORDMARK_COLORS.outline}
          stroke={WORDMARK_COLORS.outline}
          strokeWidth={8.6}
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          {ELEPHANT_WORDMARK.glyphs.map((g, idx) => (
            <path key={`o-${idx}`} transform={`translate(${g.x},0)`} d={g.d} fillRule="evenodd" />
          ))}
        </g>
        <g fill={`url(#${gradId})`}>
          {ELEPHANT_WORDMARK.glyphs.map((g, idx) => (
            <path key={`f-${idx}`} transform={`translate(${g.x},0)`} d={g.d} fillRule="evenodd" />
          ))}
        </g>
      </g>
    </svg>
  );
}

/** Компактный квадратный вариант логотипа: только пиксельная голова слона без текста. */
export function ElephantLogoIcon(props: Omit<ElephantLogoProps, 'variant'>) {
  return <ElephantLogo {...props} variant="icon" />;
}
