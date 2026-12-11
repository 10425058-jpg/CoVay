import { cloneBoard, getOrthogonalNeighbors, parsePointKey, pointKey } from './board';
import type { BoardGrid, GameConfig, Point, ScoreResult, StoneColor, TerritoryMap } from './types';

/**
 * Computes Go territory and final score for both Chinese (Area) and Japanese (Territory) rules.
 *
 * - Dead stones marked during scoring review are removed from a working clone of the board
 *   before flood-filling territories, and counted as prisoners for Japanese scoring.
 * - Any empty connected region bordered exclusively by Black belongs to Black territory;
 *   bordered exclusively by White belongs to White territory;
 *   bordered by both (or neither on an empty board) is neutral (dame).
 */
export function calculateScore(
  board: BoardGrid,
  captures: Record<StoneColor, number>,
  config: GameConfig,
  deadStoneKeys: ReadonlyArray<string> = []
): ScoreResult {
  const size = board.length;
  const workingBoard = cloneBoard(board);

  let blackDeadRemoved = 0;
  let whiteDeadRemoved = 0;

  for (const key of deadStoneKeys) {
    const pt = parsePointKey(key);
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
    for (let c = 0; c < size; c++) {
      const cell = workingBoard[r]?.[c];
      if (cell === 'black') blackStones++;
      else if (cell === 'white') whiteStones++;
    }
  }

  const visited = new Set<string>();
  const territory: TerritoryMap = {
    black: [],
    white: [],
    neutral: [],
  };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (workingBoard[r]?.[c] !== null) continue;
      const startKey = `${r},${c}`;
      if (visited.has(startKey)) continue;

      const region: Point[] = [];
      const queue: Point[] = [{ row: r, col: c }];
      visited.add(startKey);

      let touchesBlack = false;
      let touchesWhite = false;

      while (queue.length > 0) {
        const curr = queue.shift()!;
        region.push(curr);

        for (const n of getOrthogonalNeighbors(size, curr)) {
          const nCell = workingBoard[n.row]?.[n.col] ?? null;
          if (nCell === 'black') {
            touchesBlack = true;
          } else if (nCell === 'white') {
            touchesWhite = true;
          } else {
            const nKey = pointKey(n);
            if (!visited.has(nKey)) {
              visited.add(nKey);
              queue.push(n);
            }
          }
        }
      }

      if (touchesBlack && !touchesWhite) {
        territory.black.push(...region);
      } else if (touchesWhite && !touchesBlack) {
        territory.white.push(...region);
      } else {
        territory.neutral.push(...region);
      }
    }
  }

  const blackTerritory = territory.black.length;
  const whiteTerritory = territory.white.length;
  const komi = config.komi;

  let blackTotal: number;
  let whiteTotal: number;

  if (config.ruleSet === 'chinese') {
    // Chinese Area Scoring: live stones on board + surrounded territory
    blackTotal = blackStones + blackTerritory;
    whiteTotal = whiteStones + whiteTerritory + komi;
  } else {
    // Japanese Territory Scoring: territory + opponent captures (in-game + dead stones removed)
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
