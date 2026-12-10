import type { BankProp, RiverCrossing, RiverFeature } from './jungleLayout';

/** Stepping-stone ford across the savanna creek strictly where the trail switches banks (no log decks on sand). */
export function StoneFordCrossing({ crossing, compact }: { crossing: RiverCrossing; compact: boolean }) {
  const dir = crossing.toBank === 'left' ? -1 : 1;
  const tilt = dir * (compact ? 4 : 6);
  const scale = compact ? 1.0 : 1.12;

  return (
    <g
      className={`sf-ford${crossing.done ? ' done' : ''}`}
      transform={`translate(${crossing.x}, ${crossing.y}) rotate(${tilt}) scale(${scale})`}
    >
      {/* Subtle downstream ripples hugging the stepping stones */}
      <ellipse cx="-16" cy="7" rx="10" ry="3.6" className="jf-water-foam" />
      <ellipse cx="4" cy="8.5" rx="12" ry="4" className="jf-water-foam" />
      <ellipse cx="20" cy="6.5" rx="9" ry="3.4" className="jf-water-foam" />

      {/* Outer bank cobble approaches */}
      <ellipse cx="-26" cy="2" rx="7.5" ry="4.5" className="sf-ford-stone-alt" />
      <ellipse cx="26" cy="2" rx="7.5" ry="4.5" className="sf-ford-stone-alt" />

      {/* Five flat river-worn stepping boulders bridging the stream */}
      <g>
        <path d="M-24 2 C-24 -4, -15 -6, -10 -3 C-7 -1, -8 4, -14 5 C-20 6, -24 4, -24 2 Z" className="sf-ford-stone" />
        <path d="M-20 -2.5 C-17 -3.5, -13 -3.2, -11 -1.5" className="sf-stone-hi" />

        <path d="M-9 -4 C-8 -9, 1 -10, 5 -6 C8 -3, 6 2, 0 2.5 C-6 3, -10 0, -9 -4 Z" className="sf-ford-stone" />
        <path d="M-5 -6.5 C-2 -7.5, 2 -7, 4 -5" className="sf-stone-hi" />

        <path d="M-4 3 C-3 -2, 6 -3, 11 0 C14 3, 12 8, 5 8.5 C-1 9, -5 6, -4 3 Z" className="sf-ford-stone-alt" />
        <path d="M1 0 C4 -0.5, 8 0, 10 1.8" className="sf-stone-hi" />

        <path d="M10 -3 C11 -8, 19 -8.5, 23 -5 C25 -2, 23 3, 17 3.5 C12 4, 9 0, 10 -3 Z" className="sf-ford-stone" />
        <path d="M14 -5.5 C17 -6.2, 20 -5.6, 21.5 -4" className="sf-stone-hi" />
      </g>
    </g>
  );
}

/** Desert stream pebbles with foam collars & crisp water-glint sparkles. */
export function SavannaRiverFeatureArt({ feature }: { feature: RiverFeature }) {
  if (feature.kind === 'glint') {
    return (
      <g transform={`translate(${feature.x}, ${feature.y}) scale(${feature.scale})`} className="sf-water-glint">
        <path d="M0 -6 Q1 -1 6 0 Q1 1 0 6 Q-1 1 -6 0 Q-1 -1 0 -6 Z" className="sf-sparkle" />
      </g>
    );
  }

  return (
    <g transform={`translate(${feature.x}, ${feature.y}) scale(${feature.scale})`}>
      <ellipse cx="0" cy="3.2" rx="9.5" ry="4" className="jf-water-foam" />
      <path d="M-6.5 2 C-6.5 -3.5, -1 -5.2, 3.8 -4.2 C8 -3.2, 8.8 0.5, 7 2.8 Z" className="sf-ford-stone" />
      <path d="M-2.8 -3 C0 -3.8, 3.5 -3.4, 5.2 -1.8" className="sf-stone-hi" />
      <ellipse cx="7.2" cy="3.6" rx="2.8" ry="1.8" className="sf-ford-stone-alt" />
    </g>
  );
}

/** Sunlit Savanna & Sands botanical, geological & wildlife props styled after the reference screenshot. */
export function SavannaPropArt({ prop }: { prop: BankProp }) {
  const sx = prop.flip ? -prop.scale : prop.scale;
  const sy = prop.scale;
  const tf = `translate(${prop.x}, ${prop.y}) scale(${sx}, ${sy})`;
  const v = prop.variant ?? 0;
  const op = prop.opacity !== undefined && prop.opacity < 1 ? prop.opacity : undefined;

  if (prop.kind === 'termiteMound') {
    return (
      <g transform={tf} opacity={op} className="sf-prop sf-termite">
        <ellipse cx="0" cy="18" rx="22" ry="6" className="sf-cast-shadow" />
        {/* Side shoulder buttress */}
        <path
          d="M-19 16 C-18 6, -13 -3, -9 -4 C-5 -3, -3 6, -2 16 Z"
          className="sf-cliff-wall"
        />
        {/* Tall sculpted cathedral clay chimney */}
        <path
          d="M-12 17 C-12 4, -8 -16, -2 -26 C2 -28, 6 -21, 9 -7 C13 -10, 17 -4, 18 16 C10 19, -4 19, -12 17 Z"
          className="sf-cliff-spire"
        />
        {/* Sunlit clay crest & weathered fissures */}
        <path
          d="M-5 15 C-5 2, -3 -12, -1 -22 C2 -18, 4 -5, 4 15 Z"
          className="sf-cliff-top"
        />
        <path
          d="M-7 4 L-6 14 M1 -12 L1 12 M8 1 L9 14 M-13 6 L-12 14"
          className="sf-cliff-crack"
        />
        {/* Tiny savanna grass tufts around the mound base */}
        <path d="M-21 17 Q-23 11 -26 8 M16 17 Q19 11 22 9 M14 17 Q15 10 16 7" className="sf-grass-blade" />
      </g>
    );
  }

  if (prop.kind === 'cliff') {
    if (v === 1) {
      // Stepped terracotta canyon wall framing the outer margin
      return (
        <g transform={tf} opacity={op} className="sf-prop sf-cliff">
          <path d="M-8 56 L42 52 L56 34 L48 16 L-8 10 Z" className="sf-cast-shadow" />
          {/* Lower faceted sandstone shelf */}
          <path
            d="M-8 -44 L44 -34 L56 -14 L50 18 L34 46 L-8 52 Z"
            className="sf-cliff-wall"
          />
          <path d="M12 -22 L10 38 M28 -14 L25 40 M42 -6 L38 26 M20 8 L22 44" className="sf-cliff-crack" />
          {/* Sunlit angular mesa plateau cap */}
          <path
            d="M-8 -52 L48 -42 L58 -24 L36 -16 L12 -18 L-8 -28 Z"
            className="sf-cliff-top"
          />
          <path d="M-2 -45 L44 -36 L50 -25 L34 -20" className="sf-cliff-rim" />
        </g>
      );
    }

    // Terraced sandstone canyon bluff with vertical strata & rocky pinnacle
    return (
      <g transform={tf} opacity={op} className="sf-prop sf-cliff">
        <path d="M-8 54 L46 50 L62 32 L54 14 L-8 8 Z" className="sf-cast-shadow" />
        {/* Faceted vertical canyon wall */}
        <path
          d="M-8 -22 L42 -12 L58 10 L54 36 L34 48 L-8 50 Z"
          className="sf-cliff-wall"
        />
        <path d="M8 -6 L6 42 M24 -2 L22 44 M40 6 L37 36 M16 14 L18 44 M48 12 L46 32" className="sf-cliff-crack" />
        {/* Sunlit stepped sandy terrace */}
        <path
          d="M-8 -36 L44 -24 L56 -4 L36 6 L10 4 L-8 -8 Z"
          className="sf-cliff-top"
        />
        <path d="M-2 -29 L40 -18 L48 -6 L34 1" className="sf-cliff-rim" />
        {/* Sculpted terracotta spire / buttress rising from terrace */}
        <path
          d="M6 -14 L15 -42 L21 -44 L29 -12 L18 -8 Z"
          className="sf-cliff-spire"
        />
        <path d="M18 -41 L20 -11 M12 -26 L11 -14" className="sf-cliff-crack" />
      </g>
    );
  }

  if (prop.kind === 'acacia') {
    return (
      <g transform={tf} opacity={op} className="sf-prop sf-acacia">
        {/* Soft flat ground cast shadow */}
        <ellipse cx="0" cy="24" rx="34" ry="8" className="sf-cast-shadow" />
        {/* Crooked multi-fork savannah trunk */}
        <path
          d="M-5 24 Q-3 12 -2 -1 L-17 -14 L-12 -16 L-1 -5 L1 -17 L5 -17 L4 -5 L18 -13 L21 -10 L4 2 Q5 14 7 24 Q1 22 -5 24 Z"
          className="sf-trunk"
        />
        {/* Flat umbrella canopy: dark shadow layer -> main sunlit olive crown -> sunlit upper highlight */}
        <g className="jf-sway" style={{ transformOrigin: '0px -10px' }}>
          <path
            d="M-36 -13 C-38 -20, -24 -24, -10 -22 C-2 -27, 14 -26, 22 -21 C34 -22, 41 -17, 37 -11 C25 -8, -24 -8, -36 -13 Z"
            className="sf-leaf-dark"
          />
          <path
            d="M-32 -16 C-33 -23, -18 -27, -6 -24 C3 -30, 18 -29, 25 -22 C35 -23, 38 -17, 32 -13 C18 -11, -18 -11, -32 -16 Z"
            className="sf-leaf-mid"
          />
          <ellipse cx="-14" cy="-21" rx="11" ry="3.5" className="sf-leaf-light" />
          <ellipse cx="9" cy="-23" rx="12" ry="3.8" className="sf-leaf-light" />
          <path d="M-21 -18 Q-14 -21 -7 -18 M3 -19 Q11 -22 18 -19" className="sf-leaf-vein" />
        </g>
      </g>
    );
  }

  if (prop.kind === 'baobab') {
    return (
      <g transform={tf} opacity={op} className="sf-prop sf-baobab">
        <ellipse cx="0" cy="28" rx="28" ry="7.5" className="sf-cast-shadow" />
        {/* Swollen bottle-shaped grey-brown baobab trunk with flared roots and 3 gnarled limbs */}
        <path
          d="M-16 28 C-17 19, -12 8, -9 -10 L-20 -20 L-16 -23 L-6 -14 L-1 -26 L3 -26 L6 -14 L18 -22 L21 -19 L9 -9 C11 8, 16 19, 15 28 C6 25, -6 25, -16 28 Z"
          className="sf-baobab-trunk"
        />
        <path d="M-6 20 C-7 10, -5 1, -4 -7 M5 19 C6 9, 5 1, 3 -7" className="sf-trunk-crack" />
        <path d="M-8 5 C-8 0, -6 -5, -5 -9" className="sf-baobab-hi" />
        {/* Three distinct clustered leafy pads capping the splayed branches */}
        <g className="jf-sway" style={{ transformOrigin: '0px -18px' }}>
          <g transform="translate(-17, -21)">
            <ellipse cx="0" cy="1.5" rx="10" ry="5.5" className="sf-leaf-dark" />
            <ellipse cx="-1" cy="-0.5" rx="8.5" ry="4.5" className="sf-leaf-mid" />
            <ellipse cx="-2" cy="-2" rx="4.5" ry="2.4" className="sf-leaf-light" />
          </g>
          <g transform="translate(17, -20)">
            <ellipse cx="0" cy="1.5" rx="10" ry="5.5" className="sf-leaf-dark" />
            <ellipse cx="1" cy="-0.5" rx="8.5" ry="4.5" className="sf-leaf-mid" />
            <ellipse cx="2" cy="-2" rx="4.5" ry="2.4" className="sf-leaf-light" />
          </g>
          <g transform="translate(1, -28)">
            <ellipse cx="0" cy="1.5" rx="13" ry="6.5" className="sf-leaf-dark" />
            <ellipse cx="0" cy="-0.5" rx="11" ry="5.2" className="sf-leaf-mid" />
            <ellipse cx="-2" cy="-2.5" rx="6" ry="2.8" className="sf-leaf-light" />
          </g>
        </g>
      </g>
    );
  }

  if (prop.kind === 'lizardRock') {
    return (
      <g transform={tf} opacity={op} className="sf-prop sf-lizard">
        <ellipse cx="0" cy="8.5" rx="22" ry="5.5" className="sf-cast-shadow" />
        {/* Warm desert sandstone slab */}
        <path d="M-20 7 C-21 -1, -11 -6, 2 -5 C15 -4, 21 1, 19 7 Z" className="sf-ford-stone" />
        <path d="M-12 -2 C-5 -4.5, 5 -4, 12 -1.5" className="sf-stone-hi" />
        <ellipse cx="-19" cy="6.5" rx="4" ry="2.4" className="sf-ford-stone-alt" />
        {/* Cute basking agama lizard perched cleanly on the sunlit rock */}
        <g transform="translate(-1, -5)">
          {/* Curved tail */}
          <path d="M7 1 Q16 0 21 -4" className="sf-lizard-tail" />
          {/* Splayed tiny legs */}
          <path d="M-4 1 L-7 4 M4 1 L7 4 M-6 -1 L-9 -3 M3 -1 L6 -3" className="sf-lizard-limbs" />
          {/* Body & pointed head */}
          <path
            d="M-10 -1 C-12 -3.5, -8 -5.5, -4 -3.5 C0 -2, 5 -1, 8 1 C5 2.8, -2 2.5, -6 1 C-8 0.5, -10 0.5, -10 -1 Z"
            className="sf-lizard-body"
          />
          <circle cx="-8.2" cy="-2.2" r="0.9" fill="#2a190f" />
          <circle cx="-1" cy="-0.4" r="0.9" className="sf-lizard-spot" />
          <circle cx="2.2" cy="0.3" r="0.8" className="sf-lizard-spot" />
        </g>
      </g>
    );
  }

  if (prop.kind === 'scrubBush') {
    return (
      <g transform={tf} opacity={op} className="sf-prop sf-scrub">
        <ellipse cx="0" cy="9" rx="18" ry="4.6" className="sf-cast-shadow" />
        {/* Layer 1: dark olive scrub shadow */}
        <path
          d="M-16 4 C-19 -2, -13 -9, -6 -7 C-3 -14, 7 -14, 10 -7 C16 -8, 19 -1, 15 4 C9 7, -9 7, -16 4 Z"
          className="sf-leaf-dark"
        />
        {/* Layer 2: mid savanna olive */}
        <path
          d="M-12 1 C-14 -5, -8 -9, -3 -7 C0 -13, 8 -12, 10 -6 C14 -7, 15 -1, 12 3 C6 5, -6 5, -12 1 Z"
          className="sf-leaf-mid"
        />
        <ellipse cx="-2" cy="-6" rx="5.5" ry="3.2" className="sf-leaf-light" />
        {v === 0 && (
          <>
            <circle cx="-6" cy="1" r="1.5" className="sf-berry-ochre" />
            <circle cx="6" cy="0" r="1.5" className="sf-berry-ochre" />
          </>
        )}
      </g>
    );
  }

  if (prop.kind === 'thornBush') {
    return (
      <g transform={tf} opacity={op} className="sf-prop sf-thorn">
        <ellipse cx="0" cy="8" rx="15" ry="4" className="sf-cast-shadow" />
        <path d="M0 7 L-2 -2 M0 7 L2 -1" className="sf-thorn-stem" />
        <path d="M-1 2 Q-9 -4 -14 -9 M-6 -2 L-11 0 M1 1 Q9 -5 14 -10 M6 -3 L11 -1 M0 -1 L-4 -12 M0 -2 L5 -12" className="sf-thorn-twig" />
        <ellipse cx="-12" cy="-8" rx="2.5" ry="1.4" transform="rotate(-28 -12 -8)" className="sf-leaf-mid" />
        <ellipse cx="12" cy="-9" rx="2.4" ry="1.4" transform="rotate(24 12 -9)" className="sf-leaf-mid" />
        <ellipse cx="4" cy="-11" rx="2.2" ry="1.3" className="sf-leaf-light" />
      </g>
    );
  }

  if (prop.kind === 'dryGrass') {
    const blades = v === 0 ? 5 : 4;
    return (
      <g transform={tf} opacity={op} className="sf-dry-grass">
        <ellipse cx="0" cy="5.5" rx="11" ry="2.6" className="sf-cast-shadow" />
        <path
          d={
            blades === 5
              ? 'M-2 5 Q-7 -2 -12 -7 M-1 5 Q-4 -4 -6 -11 M0 5 Q0 -5 1 -13 M1 5 Q5 -4 8 -10 M3 5 Q8 -1 13 -5'
              : 'M-2 5 Q-7 -2 -11 -7 M0 5 Q-2 -5 -3 -11 M1 5 Q3 -5 5 -11 M3 5 Q8 -2 11 -6'
          }
          className="sf-grass-blade"
        />
      </g>
    );
  }

  if (prop.kind === 'crackedEarth') {
    return (
      <g transform={tf} opacity={op} className="sf-cracked-earth">
        <path
          d="M-18 -2 L-6 1 L5 -4 L16 2 M-6 1 L-10 10 L-19 13 M-6 1 L3 9 L12 11 M5 -4 L8 -11 M-11 -9 L-6 1"
          className="sf-crack-line"
        />
      </g>
    );
  }

  if (prop.kind === 'sandHollow') {
    return (
      <g transform={tf} opacity={op} className="sf-sand-hollow">
        <ellipse cx="0" cy="0" rx="22" ry="7.5" className="sf-hollow-fill" />
        <path d="M-13 -2 Q0 -5.5 14 -1.5" className="sf-hollow-rim" />
      </g>
    );
  }

  // Smooth sand stone with tiny dry blade
  return (
    <g transform={tf} opacity={op} className="sf-sand-stone">
      <ellipse cx="0" cy="4.2" rx="9" ry="3" className="sf-cast-shadow" />
      <path d="M-8 3 C-8 -2, -2 -4, 3 -3 C8 -2, 9 1, 7 3.5 Z" className="sf-ford-stone" />
      <path d="M-4 -1.8 C-1 -2.6, 3 -2.2, 5 -0.8" className="sf-stone-hi" />
      <path d="M6 3 Q9 -1 11 -4" className="sf-grass-blade" />
    </g>
  );
}
