import { useMemo, useState, useCallback, type PointerEvent } from 'react';
import type {
  BoardGrid,
  BoardSize,
  Point,
  StoneColor,
  TerritoryMap,
} from '@/engine/types';
import type { BoardThemeId, StoneThemeId } from '@/store/useAppStore';
import './board.css';

export interface CaptureEffect {
  id: string;
  row: number;
  col: number;
  color: StoneColor;
}

export interface GoBoardProps {
  board: BoardGrid;
  size: BoardSize;
  currentTurn: StoneColor;
  lastMovePoint?: Point | null;
  koPoint?: Point | null;
  interactive?: boolean;
  confirmTouchPlacement?: boolean;
  showCoordinates?: boolean;
  showMoveNumbers?: boolean;
  moveNumberMap?: Map<string, number>;
  territory?: TerritoryMap | null;
  deadStoneKeys?: Set<string>;
  highlightedStones?: Point[];
  highlightedLiberties?: Point[];
  captureEffects?: CaptureEffect[];
  boardTheme?: BoardThemeId;
  stoneTheme?: StoneThemeId;
  previewColor?: StoneColor | null;
  onIntersectionClick?: (point: Point) => void;
}

const COLUMN_LETTERS = 'ABCDEFGHJKLMNOPQRST'; // Standard Go omits 'I'

function getStarPoints(size: BoardSize): Point[] {
  if (size === 9) {
    return [
      { row: 2, col: 2 },
      { row: 2, col: 6 },
      { row: 4, col: 4 },
      { row: 6, col: 2 },
      { row: 6, col: 6 },
    ];
  }
  if (size === 13) {
    return [
      { row: 3, col: 3 },
      { row: 3, col: 9 },
      { row: 6, col: 6 },
      { row: 9, col: 3 },
      { row: 9, col: 9 },
    ];
  }
  const coords = [3, 9, 15];
  const pts: Point[] = [];
  for (const row of coords) {
    for (const col of coords) {
      pts.push({ row, col });
    }
  }
  return pts;
}

const BOARD_PALETTES: Record<
  BoardThemeId,
  {
    bgStart: string;
    bgMid: string;
    bgEnd: string;
    grain: string;
    line: string;
    hoshi: string;
    hoshiCenter: string;
    coord: string;
    vignette: string;
  }
> = {
  // Default: Handcrafted Natural Warm Walnut / Aged Kaya Wood
  'celestial-parchment': {
    bgStart: '#dfbe89',
    bgMid: '#cba269',
    bgEnd: '#b0844c',
    grain: '#6e4921',
    line: '#2d1e10',
    hoshi: '#24170b',
    hoshiCenter: '#d8b56c',
    coord: '#3d2915',
    vignette: 'rgba(44, 26, 10, 0.24)',
  },
  // Rich Dark Imperial Walnut
  'imperial-kaya': {
    bgStart: '#bd8f57',
    bgMid: '#9f703d',
    bgEnd: '#805529',
    grain: '#42260d',
    line: '#211408',
    hoshi: '#1a0f05',
    hoshiCenter: '#e6cc8a',
    coord: '#2e1c0c',
    vignette: 'rgba(28, 15, 5, 0.3)',
  },
  // Polished Celadon Jade Sanctuary
  'jade-sanctuary': {
    bgStart: '#d2e5de',
    bgMid: '#b0cfc5',
    bgEnd: '#8db2a6',
    grain: '#3c6358',
    line: '#1b3a33',
    hoshi: '#17302a',
    hoshiCenter: '#d8ba76',
    coord: '#1f423a',
    vignette: 'rgba(20, 44, 38, 0.22)',
  },
};

const STONE_PALETTES: Record<
  StoneThemeId,
  {
    black0: string;
    black1: string;
    black2: string;
    blackRim: string;
    white0: string;
    white1: string;
    white2: string;
    whiteStroke: string;
  }
> = {
  // Default: Polished Obsidian & Warm Translucent White Jade
  'classic-yunzi': {
    black0: '#494f5c',
    black1: '#1a1d24',
    black2: '#090a0e',
    blackRim: 'rgba(198, 164, 92, 0.16)',
    white0: '#fffef9',
    white1: '#efe8d6',
    white2: '#c9beaa',
    whiteStroke: 'rgba(116, 98, 72, 0.42)',
  },
  // Deep Spirit Jade & Cool Celadon White Jade
  'celestial-jade': {
    black0: '#35665d',
    black1: '#142c2a',
    black2: '#081314',
    blackRim: 'rgba(118, 168, 153, 0.24)',
    white0: '#fdfefe',
    white1: '#e3eee9',
    white2: '#b3c9c1',
    whiteStroke: 'rgba(54, 88, 79, 0.38)',
  },
  // Gilded Imperial Obsidian & Warm Ivory Pearl
  'obsidian-pearl': {
    black0: '#5c4e36',
    black1: '#1c1817',
    black2: '#0a0809',
    blackRim: 'rgba(230, 204, 138, 0.24)',
    white0: '#fffef6',
    white1: '#f3e5c7',
    white2: '#ccb080',
    whiteStroke: 'rgba(128, 96, 44, 0.42)',
  },
};

const VIEWBOX_SIZE = 1000;

export function GoBoard({
  board,
  size,
  currentTurn,
  lastMovePoint = null,
  koPoint = null,
  interactive = true,
  confirmTouchPlacement = false,
  showCoordinates = true,
  showMoveNumbers = false,
  moveNumberMap,
  territory = null,
  deadStoneKeys,
  highlightedStones,
  highlightedLiberties,
  captureEffects = [],
  boardTheme = 'celestial-parchment',
  stoneTheme = 'classic-yunzi',
  previewColor,
  onIntersectionClick,
}: GoBoardProps) {
  const [hoverPoint, setHoverPoint] = useState<Point | null>(null);
  const [pendingTouchPoint, setPendingTouchPoint] = useState<Point | null>(null);

  const padding = showCoordinates ? 66 : 46;
  const gridSpan = VIEWBOX_SIZE - padding * 2;
  const step = gridSpan / (size - 1);
  const stoneRadius = step * 0.468;

  const palette = BOARD_PALETTES[boardTheme];
  const stoneColors = STONE_PALETTES[stoneTheme];
  const starPoints = useMemo(() => getStarPoints(size), [size]);

  const toCoord = useCallback(
    (index: number) => padding + index * step,
    [padding, step]
  );

  const pointFromEvent = useCallback(
    (event: PointerEvent<SVGSVGElement>): Point | null => {
      const svg = event.currentTarget;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;

      const svgX = ((event.clientX - rect.left) / rect.width) * VIEWBOX_SIZE;
      const svgY = ((event.clientY - rect.top) / rect.height) * VIEWBOX_SIZE;

      const col = Math.round((svgX - padding) / step);
      const row = Math.round((svgY - padding) / step);

      if (row < 0 || row >= size || col < 0 || col >= size) return null;

      const dist = Math.hypot(svgX - toCoord(col), svgY - toCoord(row));
      if (dist > step * 0.56) return null;

      return { row, col };
    },
    [padding, size, step, toCoord]
  );

  const handlePointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!interactive || event.pointerType !== 'mouse') {
      if (hoverPoint && event.pointerType === 'mouse') setHoverPoint(null);
      return;
    }
    const pt = pointFromEvent(event);
    setHoverPoint((prev) =>
      prev && pt && prev.row === pt.row && prev.col === pt.col ? prev : pt
    );
  };

  const handlePointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (!interactive || !onIntersectionClick) return;
    const pt = pointFromEvent(event);
    if (!pt) return;

    if (event.pointerType === 'touch' && confirmTouchPlacement && board[pt.row]?.[pt.col] === null) {
      if (
        pendingTouchPoint &&
        pendingTouchPoint.row === pt.row &&
        pendingTouchPoint.col === pt.col
      ) {
        setPendingTouchPoint(null);
        onIntersectionClick(pt);
      } else {
        setPendingTouchPoint(pt);
      }
      return;
    }

    setPendingTouchPoint(null);
    onIntersectionClick(pt);
  };

  const effectivePreviewColor = previewColor === undefined ? currentTurn : previewColor;
  const activePreviewPoint = pendingTouchPoint ?? hoverPoint;
  const showGhost =
    interactive &&
    activePreviewPoint !== null &&
    effectivePreviewColor !== null &&
    board[activePreviewPoint.row]?.[activePreviewPoint.col] === null;

  const gridIndices = useMemo(() => Array.from({ length: size }, (_, i) => i), [size]);

  return (
    <div className="xx-board-outer">
      <div className="xx-board-aura" aria-hidden="true" />
      <div className="xx-board-frame">
        {/* Carved Antique-Gold Corner Brackets */}
        {(['tl', 'tr', 'bl', 'br'] as const).map((corner) => (
          <svg
            key={corner}
            className={`xx-board-ornament xx-board-ornament--${corner}`}
            viewBox="0 0 36 36"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M4 30V10C4 6.7 6.7 4 10 4H30"
              stroke="#e6cc8a"
              strokeWidth="2.4"
              strokeLinecap="square"
            />
            <path
              d="M10 22V13C10 11.3 11.3 10 13 10H22"
              stroke="#c6a45c"
              strokeWidth="1.5"
              opacity="0.85"
            />
            <rect x="8.5" y="8.5" width="3.5" height="3.5" fill="#f3e4bc" />
          </svg>
        ))}

        <div className="xx-board-inner-bevel">
          <svg
            viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
            className={`xx-board-svg ${interactive ? '' : 'xx-board-svg--disabled'}`}
            role="grid"
            aria-label={`${size} by ${size} Go board`}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setHoverPoint(null)}
            onPointerDown={handlePointerDown}
          >
            <defs>
              {/* Natural Handcrafted Wood / Jade Surface Gradient */}
              <linearGradient id="boardSurfaceGrad" x1="12%" y1="4%" x2="88%" y2="96%">
                <stop offset="0%" stopColor={palette.bgStart} />
                <stop offset="52%" stopColor={palette.bgMid} />
                <stop offset="100%" stopColor={palette.bgEnd} />
              </linearGradient>

              {/* Soft satin studio lighting & edge bevel vignette */}
              <radialGradient id="boardLighting" cx="32%" cy="24%" r="76%">
                <stop offset="0%" stopColor="rgba(255, 248, 228, 0.16)" />
                <stop offset="56%" stopColor="rgba(0, 0, 0, 0)" />
                <stop offset="100%" stopColor={palette.vignette} />
              </radialGradient>

              {/* Polished Obsidian Black Stone Gradient */}
              <radialGradient id="blackStoneGrad" cx="34%" cy="28%" r="68%">
                <stop offset="0%" stopColor={stoneColors.black0} />
                <stop offset="46%" stopColor={stoneColors.black1} />
                <stop offset="100%" stopColor={stoneColors.black2} />
              </radialGradient>

              {/* Translucent White Jade Stone Gradient */}
              <radialGradient id="whiteStoneGrad" cx="34%" cy="26%" r="72%">
                <stop offset="0%" stopColor={stoneColors.white0} />
                <stop offset="58%" stopColor={stoneColors.white1} />
                <stop offset="100%" stopColor={stoneColors.white2} />
              </radialGradient>

              {/* Soft Grounded Contact Shadow */}
              <filter id="stoneDropShadow" x="-22%" y="-22%" width="152%" height="152%">
                <feDropShadow
                  dx="1.4"
                  dy="2.8"
                  stdDeviation="2.2"
                  floodColor="#0c0804"
                  floodOpacity="0.46"
                />
              </filter>
            </defs>

            {/* Primary Wood / Jade Surface */}
            <rect width={VIEWBOX_SIZE} height={VIEWBOX_SIZE} fill="url(#boardSurfaceGrad)" />

            {/* Subtle Organic Natural Wood Grain Streaks */}
            <g opacity="0.11" stroke={palette.grain} fill="none" pointerEvents="none">
              {Array.from({ length: 24 }, (_, i) => {
                const y = 22 + i * 42;
                const amp = (i % 4 - 1.5) * 9;
                return (
                  <path
                    key={i}
                    d={`M0 ${y} C 280 ${y + amp}, 680 ${y - amp}, ${VIEWBOX_SIZE} ${y + amp * 0.5}`}
                    strokeWidth={i % 3 === 0 ? 1.9 : 1.05}
                  />
                );
              })}
            </g>

            {/* Subtle Satin Studio Lighting & Vignette */}
            <rect width={VIEWBOX_SIZE} height={VIEWBOX_SIZE} fill="url(#boardLighting)" />

            {/* Crisp Board Grid Lines */}
            <g stroke={palette.line} strokeLinecap="square">
              <rect
                x={padding}
                y={padding}
                width={gridSpan}
                height={gridSpan}
                fill="none"
                strokeWidth={size === 19 ? 2.5 : 3.0}
                opacity="0.92"
              />
              {gridIndices.map((i) => {
                const pos = toCoord(i);
                if (i === 0 || i === size - 1) return null;
                const strokeWidth = size === 19 ? 1.45 : 1.85;
                return (
                  <g key={i} opacity="0.86">
                    <line
                      x1={padding}
                      y1={pos}
                      x2={VIEWBOX_SIZE - padding}
                      y2={pos}
                      strokeWidth={strokeWidth}
                    />
                    <line
                      x1={pos}
                      y1={padding}
                      x2={pos}
                      y2={VIEWBOX_SIZE - padding}
                      strokeWidth={strokeWidth}
                    />
                  </g>
                );
              })}
            </g>

            {/* Crisp Readable Board Coordinates (Clean Sans Font) */}
            {showCoordinates && (
              <g
                fill={palette.coord}
                fontFamily="var(--font-sans)"
                fontWeight="600"
                fontSize={size === 19 ? 18 : 21}
                textAnchor="middle"
                dominantBaseline="central"
                opacity="0.85"
              >
                {gridIndices.map((i) => {
                  const pos = toCoord(i);
                  const colChar = COLUMN_LETTERS[i] ?? '';
                  const rowNum = String(size - i);
                  return (
                    <g key={`coord-${i}`}>
                      <text x={pos} y={padding * 0.44}>
                        {colChar}
                      </text>
                      <text x={pos} y={VIEWBOX_SIZE - padding * 0.42}>
                        {colChar}
                      </text>
                      <text x={padding * 0.42} y={pos}>
                        {rowNum}
                      </text>
                      <text x={VIEWBOX_SIZE - padding * 0.42} y={pos}>
                        {rowNum}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}

            {/* Refined Traditional Star Points (Hoshi) with Delicate Brass Inlay */}
            <g>
              {starPoints.map((sp) => {
                const cx = toCoord(sp.col);
                const cy = toCoord(sp.row);
                const r = size === 19 ? 5.6 : 7.0;
                return (
                  <g key={`hoshi-${sp.row}-${sp.col}`}>
                    <circle cx={cx} cy={cy} r={r} fill={palette.hoshi} />
                    <circle cx={cx} cy={cy} r={r * 0.34} fill={palette.hoshiCenter} opacity="0.72" />
                  </g>
                );
              })}
            </g>

            {/* Territory Overlay Visualization */}
            {territory && (
              <g pointerEvents="none">
                {territory.black.map((pt) => {
                  const cx = toCoord(pt.col);
                  const cy = toCoord(pt.row);
                  const s = stoneRadius * 0.42;
                  return (
                    <rect
                      key={`tb-${pt.row}-${pt.col}`}
                      x={cx - s}
                      y={cy - s}
                      width={s * 2}
                      height={s * 2}
                      rx={2.5}
                      fill="#12151c"
                      stroke="#c6a45c"
                      strokeWidth="1.5"
                      opacity="0.84"
                    />
                  );
                })}
                {territory.white.map((pt) => {
                  const cx = toCoord(pt.col);
                  const cy = toCoord(pt.row);
                  const s = stoneRadius * 0.42;
                  return (
                    <rect
                      key={`tw-${pt.row}-${pt.col}`}
                      x={cx - s}
                      y={cy - s}
                      width={s * 2}
                      height={s * 2}
                      rx={2.5}
                      fill="#f5efe0"
                      stroke="#527c70"
                      strokeWidth="1.5"
                      opacity="0.9"
                    />
                  );
                })}
              </g>
            )}

            {/* Practice Mode Highlighted Liberties */}
            {highlightedLiberties && highlightedLiberties.length > 0 && (
              <g pointerEvents="none">
                {highlightedLiberties.map((pt) => (
                  <circle
                    key={`lib-${pt.row}-${pt.col}`}
                    cx={toCoord(pt.col)}
                    cy={toCoord(pt.row)}
                    r={stoneRadius * 0.4}
                    fill="rgba(82, 124, 112, 0.34)"
                    stroke="#2b5c50"
                    strokeWidth="2.8"
                  />
                ))}
              </g>
            )}

            {/* Ko Forbidden Marker */}
            {koPoint && board[koPoint.row]?.[koPoint.col] === null && (
              <rect
                x={toCoord(koPoint.col) - stoneRadius * 0.34}
                y={toCoord(koPoint.row) - stoneRadius * 0.34}
                width={stoneRadius * 0.68}
                height={stoneRadius * 0.68}
                fill="none"
                stroke="#a8424a"
                strokeWidth="3"
                opacity="0.88"
                pointerEvents="none"
              />
            )}

            {/* Refined Hover / Touch Placement Preview */}
            {showGhost && activePreviewPoint && effectivePreviewColor && (
              <g pointerEvents="none">
                <circle
                  cx={toCoord(activePreviewPoint.col)}
                  cy={toCoord(activePreviewPoint.row)}
                  r={stoneRadius * 1.04}
                  fill="none"
                  stroke="#e6cc8a"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                  opacity="0.85"
                />
                <circle
                  cx={toCoord(activePreviewPoint.col)}
                  cy={toCoord(activePreviewPoint.row)}
                  r={stoneRadius}
                  fill={
                    effectivePreviewColor === 'black'
                      ? 'url(#blackStoneGrad)'
                      : 'url(#whiteStoneGrad)'
                  }
                  opacity="0.48"
                />
              </g>
            )}

            {/* Subtle Capture Ripple Effects */}
            {captureEffects.map((fx) => (
              <circle
                key={fx.id}
                className="xx-capture-ripple"
                cx={toCoord(fx.col)}
                cy={toCoord(fx.row)}
                r={stoneRadius * 0.82}
                fill="none"
                stroke={fx.color === 'black' ? '#c6a45c' : '#527c70'}
                strokeWidth="3.2"
              />
            ))}

            {/* Placed Obsidian & White-Jade Go Stones */}
            <g>
              {board.map((rowArr, row) =>
                rowArr.map((cell, col) => {
                  if (!cell) return null;
                  const cx = toCoord(col);
                  const cy = toCoord(row);
                  const key = `${row},${col}`;
                  const isLast =
                    lastMovePoint !== null &&
                    lastMovePoint.row === row &&
                    lastMovePoint.col === col;
                  const isDead = deadStoneKeys?.has(key) ?? false;
                  const isGroupHighlighted =
                    highlightedStones?.some((p) => p.row === row && p.col === col) ?? false;
                  const moveNum = moveNumberMap?.get(key);

                  return (
                    <g
                      key={`stone-${row}-${col}-${cell}`}
                      className="xx-stone-appear"
                      opacity={isDead ? 0.4 : 1}
                    >
                      <circle
                        cx={cx}
                        cy={cy}
                        r={stoneRadius}
                        fill={cell === 'black' ? 'url(#blackStoneGrad)' : 'url(#whiteStoneGrad)'}
                        stroke={cell === 'white' ? stoneColors.whiteStroke : stoneColors.blackRim}
                        strokeWidth={cell === 'white' ? 1.35 : 0.9}
                        filter="url(#stoneDropShadow)"
                      />

                      {/* Subtle Translucent Inner Rim for White Jade */}
                      {cell === 'white' && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={stoneRadius * 0.86}
                          fill="none"
                          stroke="rgba(255, 253, 245, 0.55)"
                          strokeWidth="1.1"
                          pointerEvents="none"
                        />
                      )}

                      {/* Soft Natural Specular Reflection */}
                      <ellipse
                        cx={cx - stoneRadius * 0.27}
                        cy={cy - stoneRadius * 0.29}
                        rx={stoneRadius * 0.21}
                        ry={stoneRadius * 0.13}
                        fill="#ffffff"
                        opacity={cell === 'black' ? 0.2 : 0.58}
                        transform={`rotate(-28 ${cx - stoneRadius * 0.27} ${cy - stoneRadius * 0.29})`}
                        pointerEvents="none"
                      />

                      {/* Practice Mode Selected Group Ring */}
                      {isGroupHighlighted && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={stoneRadius * 0.94}
                          fill="none"
                          stroke="#76a899"
                          strokeWidth="3.2"
                          pointerEvents="none"
                        />
                      )}

                      {/* Refined Last-Move Indicator Ring */}
                      {isLast && !showMoveNumbers && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={stoneRadius * 0.42}
                          fill="none"
                          stroke={cell === 'black' ? '#e6cc8a' : '#a8424a'}
                          strokeWidth={size === 19 ? 2.8 : 3.6}
                          pointerEvents="none"
                        />
                      )}

                      {/* Optional Move Numbers */}
                      {showMoveNumbers && moveNum !== undefined && (
                        <text
                          x={cx}
                          y={cy}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontFamily="var(--font-sans)"
                          fontWeight="700"
                          fontSize={stoneRadius * (moveNum >= 100 ? 0.72 : 0.86)}
                          fill={
                            isLast
                              ? cell === 'black'
                                ? '#e6cc8a'
                                : '#a8424a'
                              : cell === 'black'
                              ? '#f1e8d2'
                              : '#17191e'
                          }
                          pointerEvents="none"
                        >
                          {moveNum}
                        </text>
                      )}

                      {/* Dead Stone Marker during Scoring Review */}
                      {isDead && (
                        <g
                          stroke="#c84c56"
                          strokeWidth="3.4"
                          strokeLinecap="round"
                          pointerEvents="none"
                        >
                          <line
                            x1={cx - stoneRadius * 0.42}
                            y1={cy - stoneRadius * 0.42}
                            x2={cx + stoneRadius * 0.42}
                            y2={cy + stoneRadius * 0.42}
                          />
                          <line
                            x1={cx + stoneRadius * 0.42}
                            y1={cy - stoneRadius * 0.42}
                            x2={cx - stoneRadius * 0.42}
                            y2={cy + stoneRadius * 0.42}
                          />
                        </g>
                      )}
                    </g>
                  );
                })
              )}
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}
