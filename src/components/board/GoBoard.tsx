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
    line: string;
    hoshi: string;
    mountain: string;
    coord: string;
  }
> = {
  'celestial-parchment': {
    bgStart: '#f6ebd5',
    bgMid: '#ecdbbc',
    bgEnd: '#dfc598',
    line: '#6b5336',
    hoshi: '#8d6528',
    mountain: '#8a7a64',
    coord: '#6f5534',
  },
  'imperial-kaya': {
    bgStart: '#e8c27a',
    bgMid: '#d5a356',
    bgEnd: '#ba8236',
    line: '#452b11',
    hoshi: '#3a220c',
    mountain: '#6b4720',
    coord: '#4a2e12',
  },
  'jade-sanctuary': {
    bgStart: '#e0f2eb',
    bgMid: '#bdded2',
    bgEnd: '#95c4b4',
    line: '#255248',
    hoshi: '#8c6926',
    mountain: '#3c7265',
    coord: '#204b41',
  },
};

const STONE_PALETTES: Record<
  StoneThemeId,
  {
    black0: string;
    black1: string;
    black2: string;
    white0: string;
    white1: string;
    white2: string;
    whiteStroke: string;
  }
> = {
  'classic-yunzi': {
    black0: '#58606e',
    black1: '#1a1e26',
    black2: '#050609',
    white0: '#ffffff',
    white1: '#efeae0',
    white2: '#c9c1b2',
    whiteStroke: 'rgba(110, 95, 75, 0.35)',
  },
  'celestial-jade': {
    black0: '#3c8577',
    black1: '#103532',
    black2: '#051416',
    white0: '#ffffff',
    white1: '#dff0ff',
    white2: '#a4c2e3',
    whiteStroke: 'rgba(56, 102, 148, 0.35)',
  },
  'obsidian-pearl': {
    black0: '#78623d',
    black1: '#1d191b',
    black2: '#070609',
    white0: '#fffef8',
    white1: '#f5e8c8',
    white2: '#d0ac6e',
    whiteStroke: 'rgba(138, 100, 38, 0.38)',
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

  const padding = showCoordinates ? 64 : 44;
  const gridSpan = VIEWBOX_SIZE - padding * 2;
  const step = gridSpan / (size - 1);
  const stoneRadius = step * 0.465;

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
        {/* Ornate Xianxia Gold Cloud Corners */}
        {(['tl', 'tr', 'bl', 'br'] as const).map((corner) => (
          <svg
            key={corner}
            className={`xx-board-ornament xx-board-ornament--${corner}`}
            viewBox="0 0 40 40"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M4 34V12C4 7.5 7.5 4 12 4H34"
              stroke="#faeaad"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M10 26V14C10 11.8 11.8 10 14 10H26"
              stroke="#8c621b"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="11" cy="11" r="3.2" fill="#faeaad" stroke="#7f591c" strokeWidth="1.2" />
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
              {/* Wood / Parchment surface gradient */}
              <linearGradient id="boardSurfaceGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={palette.bgStart} />
                <stop offset="52%" stopColor={palette.bgMid} />
                <stop offset="100%" stopColor={palette.bgEnd} />
              </linearGradient>

              {/* Soft vignette for ancient parchment depth */}
              <radialGradient id="boardVignette" cx="50%" cy="50%" r="72%">
                <stop offset="68%" stopColor="rgba(0,0,0,0)" />
                <stop offset="100%" stopColor="rgba(70, 44, 16, 0.18)" />
              </radialGradient>

              {/* Black & White Stone 3D Radial Gradients */}
              <radialGradient id="blackStoneGrad" cx="32%" cy="28%" r="68%">
                <stop offset="0%" stopColor={stoneColors.black0} />
                <stop offset="48%" stopColor={stoneColors.black1} />
                <stop offset="100%" stopColor={stoneColors.black2} />
              </radialGradient>

              <radialGradient id="whiteStoneGrad" cx="32%" cy="26%" r="72%">
                <stop offset="0%" stopColor={stoneColors.white0} />
                <stop offset="62%" stopColor={stoneColors.white1} />
                <stop offset="100%" stopColor={stoneColors.white2} />
              </radialGradient>

              <filter id="stoneDropShadow" x="-25%" y="-25%" width="160%" height="160%">
                <feDropShadow dx="1.8" dy="3.2" stdDeviation="2.6" floodColor="#130d05" floodOpacity="0.46" />
              </filter>
            </defs>

            {/* Surface Background */}
            <rect width={VIEWBOX_SIZE} height={VIEWBOX_SIZE} fill="url(#boardSurfaceGrad)" />

            {/* Subtle Fine Wood Grain Lines */}
            <g opacity="0.08" stroke={palette.line} strokeWidth="1.2">
              {Array.from({ length: 18 }, (_, i) => (
                <path
                  key={i}
                  d={`M0 ${40 + i * 56} Q ${260 + (i % 3) * 140} ${24 + i * 56}, ${VIEWBOX_SIZE} ${44 + i * 56}`}
                  fill="none"
                />
              ))}
            </g>

            {/* Delicate Chinese Ink-Wash Mountain Silhouette Watermark (matching reference mockup) */}
            <g opacity="0.16" fill={palette.mountain} pointerEvents="none">
              <path d="M0 1000 L0 790 Q95 730 185 815 Q260 880 355 835 Q430 800 500 885 Q585 955 690 830 Q780 715 885 750 Q945 770 1000 680 L1000 1000 Z" />
              <path
                d="M660 1000 Q750 820 835 645 Q900 520 960 590 L1000 645 L1000 1000 Z"
                opacity="0.55"
              />
              <path
                d="M0 1000 L0 855 Q70 775 155 860 Q220 925 320 905 L380 1000 Z"
                opacity="0.65"
              />
            </g>

            <rect width={VIEWBOX_SIZE} height={VIEWBOX_SIZE} fill="url(#boardVignette)" />

            {/* Board Grid Lines */}
            <g stroke={palette.line} strokeLinecap="square">
              {/* Outer border slightly stronger */}
              <rect
                x={padding}
                y={padding}
                width={gridSpan}
                height={gridSpan}
                fill="none"
                strokeWidth={size === 19 ? 2.6 : 3.2}
              />
              {gridIndices.map((i) => {
                const pos = toCoord(i);
                const strokeWidth = i === 0 || i === size - 1 ? 0 : size === 19 ? 1.55 : 2;
                if (strokeWidth === 0) return null;
                return (
                  <g key={i}>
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

            {/* Coordinates */}
            {showCoordinates && (
              <g
                fill={palette.coord}
                fontFamily="var(--font-display)"
                fontWeight="600"
                fontSize={size === 19 ? 19 : 22}
                textAnchor="middle"
                dominantBaseline="central"
                opacity="0.82"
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

            {/* Star Points (Hoshi) — Diamond Celestial Stars */}
            <g>
              {starPoints.map((sp) => {
                const cx = toCoord(sp.col);
                const cy = toCoord(sp.row);
                const r = size === 19 ? 6.5 : 8.2;
                return (
                  <g key={`hoshi-${sp.row}-${sp.col}`}>
                    <polygon
                      points={`${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`}
                      fill={palette.hoshi}
                    />
                    <circle cx={cx} cy={cy} r={r * 0.28} fill="#faeaad" opacity="0.7" />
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
                  const s = stoneRadius * 0.48;
                  return (
                    <rect
                      key={`tb-${pt.row}-${pt.col}`}
                      x={cx - s}
                      y={cy - s}
                      width={s * 2}
                      height={s * 2}
                      rx={3}
                      fill="#0f172a"
                      stroke="#e6c268"
                      strokeWidth="1.5"
                      opacity="0.8"
                    />
                  );
                })}
                {territory.white.map((pt) => {
                  const cx = toCoord(pt.col);
                  const cy = toCoord(pt.row);
                  const s = stoneRadius * 0.48;
                  return (
                    <rect
                      key={`tw-${pt.row}-${pt.col}`}
                      x={cx - s}
                      y={cy - s}
                      width={s * 2}
                      height={s * 2}
                      rx={3}
                      fill="#ffffff"
                      stroke="#64748b"
                      strokeWidth="1.5"
                      opacity="0.88"
                    />
                  );
                })}
              </g>
            )}

            {/* Practice Mode Highlighted Liberties */}
            {highlightedLiberties && highlightedLiberties.length > 0 && (
              <g pointerEvents="none">
                {highlightedLiberties.map((pt) => (
                  <g key={`lib-${pt.row}-${pt.col}`}>
                    <circle
                      cx={toCoord(pt.col)}
                      cy={toCoord(pt.row)}
                      r={stoneRadius * 0.42}
                      fill="rgba(56, 168, 139, 0.28)"
                      stroke="#2b9d80"
                      strokeWidth="3"
                    />
                  </g>
                ))}
              </g>
            )}

            {/* Ko Forbidden Marker */}
            {koPoint && board[koPoint.row]?.[koPoint.col] === null && (
              <rect
                x={toCoord(koPoint.col) - stoneRadius * 0.36}
                y={toCoord(koPoint.row) - stoneRadius * 0.36}
                width={stoneRadius * 0.72}
                height={stoneRadius * 0.72}
                fill="none"
                stroke="#c43e49"
                strokeWidth="3"
                opacity="0.82"
                pointerEvents="none"
              />
            )}

            {/* Hover / Pending Touch Placement Preview Ghost Stone */}
            {showGhost && activePreviewPoint && effectivePreviewColor && (
              <circle
                cx={toCoord(activePreviewPoint.col)}
                cy={toCoord(activePreviewPoint.row)}
                r={stoneRadius}
                fill={
                  effectivePreviewColor === 'black'
                    ? 'url(#blackStoneGrad)'
                    : 'url(#whiteStoneGrad)'
                }
                opacity="0.46"
                stroke="#e6c268"
                strokeWidth="2"
                pointerEvents="none"
              />
            )}

            {/* Capture Ripple Effects */}
            {captureEffects.map((fx) => (
              <circle
                key={fx.id}
                className="xx-capture-ripple"
                cx={toCoord(fx.col)}
                cy={toCoord(fx.row)}
                r={stoneRadius * 0.85}
                fill="none"
                stroke={fx.color === 'black' ? '#e6c268' : '#64dab8'}
                strokeWidth="4"
              />
            ))}

            {/* Placed Go Stones */}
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
                      opacity={isDead ? 0.42 : 1}
                    >
                      <circle
                        cx={cx}
                        cy={cy}
                        r={stoneRadius}
                        fill={cell === 'black' ? 'url(#blackStoneGrad)' : 'url(#whiteStoneGrad)'}
                        stroke={cell === 'white' ? stoneColors.whiteStroke : 'rgba(255,255,255,0.08)'}
                        strokeWidth={cell === 'white' ? 1.4 : 0.8}
                        filter="url(#stoneDropShadow)"
                      />

                      {/* Subtle Specular Glint */}
                      <ellipse
                        cx={cx - stoneRadius * 0.28}
                        cy={cy - stoneRadius * 0.3}
                        rx={stoneRadius * 0.22}
                        ry={stoneRadius * 0.14}
                        fill="#ffffff"
                        opacity={cell === 'black' ? 0.22 : 0.65}
                        transform={`rotate(-28 ${cx - stoneRadius * 0.28} ${cy - stoneRadius * 0.3})`}
                        pointerEvents="none"
                      />

                      {/* Practice Mode Selected Group Ring */}
                      {isGroupHighlighted && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={stoneRadius * 0.94}
                          fill="none"
                          stroke="#64dab8"
                          strokeWidth="3.5"
                          pointerEvents="none"
                        />
                      )}

                      {/* Latest Move Indicator */}
                      {isLast && !showMoveNumbers && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={stoneRadius * 0.44}
                          fill="none"
                          stroke={cell === 'black' ? '#faeaad' : '#b83c47'}
                          strokeWidth={size === 19 ? 3.2 : 4}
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
                          fontSize={stoneRadius * (moveNum >= 100 ? 0.72 : 0.88)}
                          fill={
                            isLast
                              ? cell === 'black'
                                ? '#faeaad'
                                : '#b83c47'
                              : cell === 'black'
                              ? '#f4f7fd'
                              : '#111827'
                          }
                          pointerEvents="none"
                        >
                          {moveNum}
                        </text>
                      )}

                      {/* Dead Stone X Marker during Scoring */}
                      {isDead && (
                        <g stroke="#e0525e" strokeWidth="3.8" strokeLinecap="round" pointerEvents="none">
                          <line
                            x1={cx - stoneRadius * 0.45}
                            y1={cy - stoneRadius * 0.45}
                            x2={cx + stoneRadius * 0.45}
                            y2={cy + stoneRadius * 0.45}
                          />
                          <line
                            x1={cx + stoneRadius * 0.45}
                            y1={cy - stoneRadius * 0.45}
                            x2={cx - stoneRadius * 0.45}
                            y2={cy + stoneRadius * 0.45}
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
