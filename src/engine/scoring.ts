import { cloneBoard, parsePointKey } from './board';
import type { BoardGrid, GameConfig, Point, ScoreResult, StoneColor, TerritoryMap } from './types';

/**
 * Computes Go territory and final score for both Chinese (Area) and Japanese (Territory) rules.
 * Uses flat Uint8Array visited maps and an index-head integer queue for O(N^2) performance.
 */
export function calculateScore(
  board: BoardGrid,
  captures: Record<StoneColor, number>,
  config: GameConfig,
  deadStoneKeys: ReadonlyArray<string> = []
): ScoreResult {
  const size = board.length;
  const total = size * size;
  const workingBoard = cloneBoard(board);

  let blackDeadRemoved = 0;
  let whiteDeadRemoved = 0;

  for (let i = 0; i < deadStoneKeys.length; i++) {
    const pt = parsePointKey(deadStoneKeys[i]!);
    const cell = workingBoard[pt.row]?.[pt.col];
    if (cell === 'black') {
      blackDeadRemoved++;
      workingBoard[pt.row]![pt.col] = null;
    } else if (cell === 'white') {
      whiteDeadRemoved++;
      workingBoard[pt.row]![pt.col] = null;
    }
  }

  let blackStones = 0;
  let whiteStones = 0;

  for (let r = 0; r < size; r++) {
    const row = workingBoard[r]!;
    for (let c = 0; c < size; c++) {
      const cell = row[c];
      if (cell === 'black') blackStones++;
      else if (cell === 'white') whiteStones++;
    }
  }

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const territory: TerritoryMap = {
    black: [],
    white: [],
    neutral: [],
  };

  for (let startIdx = 0; startIdx < total; startIdx++) {
    if (visited[startIdx]) continue;
    const sr = (startIdx / size) | 0;
    const sc = startIdx - sr * size;
    if (workingBoard[sr]![sc] !== null) continue;

    visited[startIdx] = 1;
    let head = 0;
    let tail = 0;
    queue[tail++] = startIdx;

    const region: Point[] = [];
    let touchesBlack = false;
    let touchesWhite = false;

    while (head < tail) {
      const idx = queue[head++]!;
      const r = (idx / size) | 0;
      const c = idx - r * size;
      region.push({ row: r, col: c });

      if (r > 0) {
        const ni = idx - size;
        const nc = workingBoard[r - 1]![c];
        if (nc === 'black') touchesBlack = true;
        else if (nc === 'white') touchesWhite = true;
        else if (!visited[ni]) {
          visited[ni] = 1;
          queue[tail++] = ni;
        }
      }
      if (r + 1 < size) {
        const ni = idx + size;
        const nc = workingBoard[r + 1]![c];
        if (nc === 'black') touchesBlack = true;
        else if (nc === 'white') touchesWhite = true;
        else if (!visited[ni]) {
          visited[ni] = 1;
          queue[tail++] = ni;
        }
      }
      if (c > 0) {
        const ni = idx - 1;
        const nc = workingBoard[r]![c - 1];
        if (nc === 'black') touchesBlack = true;
        else if (nc === 'white') touchesWhite = true;
        else if (!visited[ni]) {
          visited[ni] = 1;
          queue[tail++] = ni;
        }
      }
      if (c + 1 < size) {
        const ni = idx + 1;
        const nc = workingBoard[r]![c + 1];
        if (nc === 'black') touchesBlack = true;
        else if (nc === 'white') touchesWhite = true;
        else if (!visited[ni]) {
          visited[ni] = 1;
          queue[tail++] = ni;
        }
      }
    }

    if (touchesBlack && !touchesWhite) {
      for (let i = 0; i < region.length; i++) territory.black.push(region[i]!);
    } else if (touchesWhite && !touchesBlack) {
      for (let i = 0; i < region.length; i++) territory.white.push(region[i]!);
    } else {
      for (let i = 0; i < region.length; i++) territory.neutral.push(region[i]!);
    }
  }

  const blackTerritory = territory.black.length;
  const whiteTerritory = territory.white.length;
  const komi = config.komi;

  let blackTotal: number;
  let whiteTotal: number;

  if (config.ruleSet === 'chinese') {
    blackTotal = blackStones + blackTerritory;
    whiteTotal = whiteStones + whiteTerritory + komi;
  } else {
    blackTotal = blackTerritory + captures.black + whiteDeadRemoved;
    whiteTotal = whiteTerritory + captures.white + blackDeadRemoved + komi;
  }

  const diff = Number((blackTotal - whiteTotal).toFixed(2));
  const winner: StoneColor | 'draw' = diff > 0 ? 'black' : diff < 0 ? 'white' : 'draw';
  const margin = Math.abs(diff);

  return {
    ruleSet: config.ruleSet,
    komi,
    blackStones,
    whiteStones,
    blackTerritory,
    whiteTerritory,
    blackCaptures: captures.black,
    whiteCaptures: captures.white,
    blackDeadRemoved,
    whiteDeadRemoved,
    blackTotal,
    whiteTotal,
    winner,
    margin,
    territory,
  };
}
