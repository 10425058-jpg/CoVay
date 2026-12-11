import { cloneBoard, opponentOf } from './board';
import { playMove } from './engine';
import { evaluatePlacement, getGroup, indexGroups, type IndexedGroups } from './rules';
import { calculateScore } from './scoring';
import type {
  AIDifficulty,
  BoardGrid,
  BoardSize,
  GameState,
  Point,
  StoneColor,
  StoneGroup,
} from './types';

export interface AIDifficultyMeta {
  id: AIDifficulty;
  label: string;
  cultivationTitle: string;
  emblem: string;
  description: string;
}

export const AI_DIFFICULTY_PROFILES: Record<AIDifficulty, AIDifficultyMeta> = {
  beginner: {
    id: 'beginner',
    label: 'Beginner',
    cultivationTitle: 'Qi Condensation Disciple',
    emblem: '初',
    description: 'Casual opponent that notices simple captures and makes forgiving mistakes.',
  },
  easy: {
    id: 'easy',
    label: 'Easy',
    cultivationTitle: 'Foundation Adept',
    emblem: '基',
    description: 'Understands basic captures and atari while leaving strategic openings.',
  },
  intermediate: {
    id: 'intermediate',
    label: 'Intermediate',
    cultivationTitle: 'Golden Core Master',
    emblem: '丹',
    description: 'Balances tactical captures, connections, cuts, ladders, and positional shape.',
  },
  advanced: {
    id: 'advanced',
    label: 'Advanced',
    cultivationTitle: 'Nascent Soul Elder',
    emblem: '嬰',
    description: 'Performs deeper tactical reading for ladders, snapbacks, and counter-threats.',
  },
  expert: {
    id: 'expert',
    label: 'Expert',
    cultivationTitle: 'Celestial Sovereign Spirit',
    emblem: '仙',
    description: 'Strongest offline AI with selective tactical lookahead, pruning, and endgame discipline.',
  },
};

export interface AIDecision {
  type: 'place' | 'pass';
  point?: Point;
  score: number;
}

export interface LadderResult {
  captured: boolean;
  winningMove?: Point;
  /** Intersections visited by the ladder chase — useful for identifying ladder breakers */
  path: Point[];
}

function flatIdx(size: number, row: number, col: number): number {
  return row * size + col;
}

/**
 * Checks whether an empty intersection is a true single-point eye for `color`.
 * Prevents the AI from filling its own living eyes.
 */
export function isOwnTrueEye(board: BoardGrid, point: Point, color: StoneColor): boolean {
  const size = board.length;
  const r = point.row;
  const c = point.col;

  if (r > 0 && board[r - 1]![c] !== color) return false;
  if (r + 1 < size && board[r + 1]![c] !== color) return false;
  if (c > 0 && board[r]![c - 1] !== color) return false;
  if (c + 1 < size && board[r]![c + 1] !== color) return false;

  const opp = opponentOf(color);
  let totalDiags = 0;
  let enemyDiags = 0;

  if (r > 0 && c > 0) {
    totalDiags++;
    if (board[r - 1]![c - 1] === opp) enemyDiags++;
  }
  if (r > 0 && c + 1 < size) {
    totalDiags++;
    if (board[r - 1]![c + 1] === opp) enemyDiags++;
  }
  if (r + 1 < size && c > 0) {
    totalDiags++;
    if (board[r + 1]![c - 1] === opp) enemyDiags++;
  }
  if (r + 1 < size && c + 1 < size) {
    totalDiags++;
    if (board[r + 1]![c + 1] === opp) enemyDiags++;
  }

  // On edge or corner (<4 diagonals), 0 enemy diagonals allowed; in center, at most 1
  const maxAllowed = totalDiags < 4 ? 0 : 1;
  return enemyDiags <= maxAllowed;
}

/**
 * Fast lightweight stone placement simulator on a raw BoardGrid (used inside ladder reading).
 * Returns null if the placement is illegal (occupied or suicide).
 */
function simulateSimplePlace(
  board: BoardGrid,
  point: Point,
  color: StoneColor
): { board: BoardGrid; captured: number } | null {
  const size = board.length;
  const r = point.row;
  const c = point.col;
  if (r < 0 || r >= size || c < 0 || c >= size) return null;
  if (board[r]![c] !== null) return null;

  const next = cloneBoard(board);
  next[r]![c] = color;
  const opp = opponentOf(color);
  let captured = 0;

  const dirs: ReadonlyArray<readonly [number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (let d = 0; d < 4; d++) {
    const nr = r + dirs[d]![0];
    const nc = c + dirs[d]![1];
    if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
    if (next[nr]![nc] !== opp) continue;
    const g = getGroup(next, { row: nr, col: nc });
    if (g && g.liberties.length === 0) {
      for (let i = 0; i < g.stones.length; i++) {
        const st = g.stones[i]!;
        next[st.row]![st.col] = null;
        captured++;
      }
    }
  }

  const own = getGroup(next, point);
  if (!own || own.liberties.length === 0) return null;
  return { board: next, captured };
}

/**
 * Exact tactical ladder reader.
 * Reads whether `targetStone`'s group is captured in a ladder chase.
 *
 * - `attackerToMove = true`: target has 2 liberties (or 1); tests whether attacker can force capture.
 * - `attackerToMove = false`: target is in atari (1 liberty); tests whether defender can escape
 *   either by counter-capturing an adjacent attacker stone or by running out to >=3 liberties.
 */
export function readLadder(
  board: BoardGrid,
  targetStone: Point,
  attackerToMove: boolean,
  maxDepth = 36
): LadderResult {
  const path: Point[] = [];
  const startGroup = getGroup(board, targetStone);
  if (!startGroup) return { captured: true, path };

  const defenderColor = startGroup.color;
  const attackerColor = opponentOf(defenderColor);

  function recurse(
    currBoard: BoardGrid,
    stone: Point,
    isAttackerTurn: boolean,
    depth: number
  ): { captured: boolean; move?: Point } {
    const group = getGroup(currBoard, stone);
    if (!group) return { captured: true };

    const libs = group.liberties;
    if (libs.length === 0) return { captured: true };

    if (isAttackerTurn) {
      if (libs.length === 1) {
        return { captured: true, move: libs[0] };
      }
      if (libs.length >= 3 || depth <= 0) {
        return { captured: false };
      }

      // Defender has exactly 2 liberties: try both attacker atari moves.
      // Prefer the liberty closer to center / with fewer defender escape directions first.
      const size = currBoard.length;
      const ordered = [...libs].sort((a, b) => {
        const da = Math.min(a.row, a.col, size - 1 - a.row, size - 1 - a.col);
        const db = Math.min(b.row, b.col, size - 1 - b.row, size - 1 - b.col);
        return db - da; // block center-ward escape first
      });

      for (let i = 0; i < ordered.length; i++) {
        const atkPt = ordered[i]!;
        const sim = simulateSimplePlace(currBoard, atkPt, attackerColor);
        if (!sim) continue;

        // Verify attacker's new stone isn't immediately in self-atari without capturing
        const atkGroup = getGroup(sim.board, atkPt);
        if (!atkGroup || (atkGroup.liberties.length === 1 && sim.captured === 0)) {
          continue;
        }

        const defAfter = getGroup(sim.board, stone);
        if (!defAfter || defAfter.liberties.length === 0) {
          path.push(atkPt);
          return { captured: true, move: atkPt };
        }
        if (defAfter.liberties.length !== 1) continue;

        path.push(atkPt);
        const sub = recurse(sim.board, stone, false, depth - 1);
        if (sub.captured) {
          return { captured: true, move: atkPt };
        }
      }

      return { captured: false };
    } else {
      // Defender's turn to escape atari
      if (libs.length >= 2) {
        // If defender already has 2+ liberties on its own turn, it can easily reach 3+
        return { captured: false };
      }

      const size = currBoard.length;

      // 1. Check counter-capture escape: can defender capture an adjacent attacker group in 1 liberty?
      const checkedOpp = new Set<number>();
      for (let s = 0; s < group.stones.length; s++) {
        const st = group.stones[s]!;
        const neighbors: Array<readonly [number, number]> = [
          [st.row - 1, st.col],
          [st.row + 1, st.col],
          [st.row, st.col - 1],
          [st.row, st.col + 1],
        ];
        for (let d = 0; d < 4; d++) {
          const nr = neighbors[d]![0];
          const nc = neighbors[d]![1];
          if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
          if (currBoard[nr]![nc] !== attackerColor) continue;
          const idx = flatIdx(size, nr, nc);
          if (checkedOpp.has(idx)) continue;
          checkedOpp.add(idx);

          const oppG = getGroup(currBoard, { row: nr, col: nc });
          if (oppG && oppG.liberties.length === 1) {
            const capPt = oppG.liberties[0]!;
            const capSim = simulateSimplePlace(currBoard, capPt, defenderColor);
            if (capSim) {
              const defAfterCap = getGroup(capSim.board, stone);
              if (defAfterCap && defAfterCap.liberties.length >= 2) {
                if (defAfterCap.liberties.length >= 3) return { captured: false };
                const sub = recurse(capSim.board, stone, true, depth - 1);
                if (!sub.captured) return { captured: false };
              }
            }
          }
        }
      }

      // 2. Otherwise defender must extend on its single remaining liberty
      const escapePt = libs[0]!;
      const sim = simulateSimplePlace(currBoard, escapePt, defenderColor);
      if (!sim) return { captured: true };

      const defAfter = getGroup(sim.board, stone);
      if (!defAfter || defAfter.liberties.length <= 1) return { captured: true };
      if (defAfter.liberties.length >= 3) return { captured: false };
      if (depth <= 0) return { captured: false };

      path.push(escapePt);
      return recurse(sim.board, stone, true, depth - 1);
    }
  }

  const res = recurse(board, targetStone, attackerToMove, maxDepth);
  return {
    captured: res.captured,
    winningMove: res.move,
    path,
  };
}

/**
 * Detects whether placing `color` at `point` sets up a genuine Snapback tesuji:
 * - Our stone is played as a single-stone throw-in (1 liberty, 0 immediate captures),
 * - Reduces an adjacent opponent group to 1 liberty (capturing our stone),
 * - When opponent captures our single stone, opponent's resulting group has >=2 stones
 *   and STILL only 1 liberty (allowing immediate legal recapture of the entire group!).
 */
export function isSnapbackMove(
  state: GameState,
  point: Point,
  color: StoneColor
): { isSnapback: boolean; targetStones: number } {
  const evalRes = evaluatePlacement(state, point, color);
  if (!evalRes.valid || !evalRes.nextBoard || evalRes.captured.length > 0) {
    return { isSnapback: false, targetStones: 0 };
  }

  const nextBoard = evalRes.nextBoard;
  const ownGroup = getGroup(nextBoard, point);
  if (!ownGroup || ownGroup.stones.length !== 1 || ownGroup.liberties.length !== 1) {
    return { isSnapback: false, targetStones: 0 };
  }

  const opp = opponentOf(color);
  const size = state.config.size;
  const r = point.row;
  const c = point.col;
  const captureLiberty = ownGroup.liberties[0]!;

  // Check if an adjacent opponent group now has exactly 1 liberty equal to `captureLiberty`
  let hasThreatenedOpp = false;
  const dirs: ReadonlyArray<readonly [number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (let d = 0; d < 4; d++) {
    const nr = r + dirs[d]![0];
    const nc = c + dirs[d]![1];
    if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
    if (nextBoard[nr]![nc] !== opp) continue;
    const og = getGroup(nextBoard, { row: nr, col: nc });
    if (
      og &&
      og.liberties.length === 1 &&
      og.liberties[0]!.row === captureLiberty.row &&
      og.liberties[0]!.col === captureLiberty.col
    ) {
      hasThreatenedOpp = true;
      break;
    }
  }

  if (!hasThreatenedOpp) return { isSnapback: false, targetStones: 0 };

  // Simulate opponent capturing our single stone at `captureLiberty`
  const oppCap = simulateSimplePlace(nextBoard, captureLiberty, opp);
  if (!oppCap || oppCap.captured !== 1) {
    return { isSnapback: false, targetStones: 0 };
  }

  // Opponent's group after capturing must have >=2 stones AND only 1 liberty (our original point!)
  const oppAfterGroup = getGroup(oppCap.board, captureLiberty);
  if (
    oppAfterGroup &&
    oppAfterGroup.stones.length >= 2 &&
    oppAfterGroup.liberties.length === 1 &&
    oppAfterGroup.liberties[0]!.row === point.row &&
    oppAfterGroup.liberties[0]!.col === point.col
  ) {
    return { isSnapback: true, targetStones: oppAfterGroup.stones.length };
  }

  return { isSnapback: false, targetStones: 0 };
}

interface BoardContext {
  size: BoardSize;
  indexed: IndexedGroups;
  /** Number of true single-point eyes bordering each group ID */
  groupEyeCounts: Int16Array;
  /** 1 = Black secured territory, -1 = White secured territory, 0 = contested/open */
  securedOwner: Int8Array;
  /** Opponent group IDs currently in 1 liberty, keyed by their sole liberty flatIdx */
  captureTargetsByLib: Map<number, StoneGroup[]>;
  /** Friendly group IDs in 1 liberty, keyed by their sole liberty flatIdx */
  atariSavesByLib: Map<number, StoneGroup[]>;
  /** Opponent groups in 2 liberties, keyed by each liberty flatIdx */
  atariAttacksByLib: Map<number, StoneGroup[]>;
  /** Set of flatIdx that break a working ladder against a friendly group */
  ladderBreakerCells: Set<number>;
  /** Map of flatIdx -> stones captured by starting a working ladder against an opponent 2-lib group */
  ladderAttackCells: Map<number, number>;
  /** Set of friendly group IDs whose 1-liberty atari cannot escape (dead ladder) */
  deadLadderGroupIds: Set<number>;
  /** Star points flatIdx set */
  starPoints: Set<number>;
  /** Occupied stone count */
  stoneCount: number;
}

function getStarPointIndices(size: BoardSize): Set<number> {
  const pts: number[] = size === 9 ? [2, 4, 6] : size === 13 ? [3, 6, 9] : [3, 9, 15];
  const set = new Set<number>();
  for (const r of pts) {
    for (const c of pts) {
      if (size === 9 && (r === 4) !== (c === 4)) continue;
      if (size === 13 && (r === 6) !== (c === 6)) continue;
      set.add(flatIdx(size, r, c));
    }
  }
  return set;
}

/**
 * Single-pass strategic & tactical context builder for the current board state.
 */
function analyzeBoardContext(
  state: GameState,
  color: StoneColor,
  enableLadderAnalysis: boolean
): BoardContext {
  const size = state.config.size;
  const total = size * size;
  const board = state.board;
  const opp = opponentOf(color);
  const indexed = indexGroups(board);
  const { groups, groupIdByCell } = indexed;

  const groupEyeCounts = new Int16Array(groups.length);
  let stoneCount = 0;

  // Count stones and true eyes per group
  for (let r = 0; r < size; r++) {
    const row = board[r]!;
    for (let c = 0; c < size; c++) {
      if (row[c] !== null) {
        stoneCount++;
        continue;
      }
      const pt = { row: r, col: c };
      const blackEye = isOwnTrueEye(board, pt, 'black');
      const whiteEye = !blackEye && isOwnTrueEye(board, pt, 'white');
      if (!blackEye && !whiteEye) continue;

      const eyeColor: StoneColor = blackEye ? 'black' : 'white';
      const seenGids = new Set<number>();
      if (r > 0 && board[r - 1]![c] === eyeColor) seenGids.add(groupIdByCell[(r - 1) * size + c]!);
      if (r + 1 < size && board[r + 1]![c] === eyeColor) seenGids.add(groupIdByCell[(r + 1) * size + c]!);
      if (c > 0 && board[r]![c - 1] === eyeColor) seenGids.add(groupIdByCell[r * size + c - 1]!);
      if (c + 1 < size && board[r]![c + 1] === eyeColor) seenGids.add(groupIdByCell[r * size + c + 1]!);
      for (const gid of seenGids) {
        if (gid >= 0) groupEyeCounts[gid]! += 1;
      }
    }
  }

  // Flood-fill empty regions to identify secured territory
  const securedOwner = new Int8Array(total);
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);

  for (let startIdx = 0; startIdx < total; startIdx++) {
    if (visited[startIdx]) continue;
    const sr = (startIdx / size) | 0;
    const sc = startIdx - sr * size;
    if (board[sr]![sc] !== null) continue;

    visited[startIdx] = 1;
    let head = 0;
    let tail = 0;
    queue[tail++] = startIdx;

    let touchesBlack = false;
    let touchesWhite = false;
    let minOwnerGroupLibs = 99;
    let ownerAllTwoEyes = true;

    while (head < tail) {
      const idx = queue[head++]!;
      const r = (idx / size) | 0;
      const c = idx - r * size;

      const checkNeighbor = (ni: number, nr: number, nc: number) => {
        const cell = board[nr]![nc];
        if (cell === null) {
          if (!visited[ni]) {
            visited[ni] = 1;
            queue[tail++] = ni;
          }
        } else {
          if (cell === 'black') touchesBlack = true;
          else touchesWhite = true;
          const gid = groupIdByCell[ni]!;
          if (gid >= 0) {
            const g = groups[gid]!;
            if (g.liberties.length < minOwnerGroupLibs) {
              minOwnerGroupLibs = g.liberties.length;
            }
            if ((groupEyeCounts[gid] ?? 0) < 2) {
              ownerAllTwoEyes = false;
            }
          }
        }
      };

      if (r > 0) checkNeighbor(idx - size, r - 1, c);
      if (r + 1 < size) checkNeighbor(idx + size, r + 1, c);
      if (c > 0) checkNeighbor(idx - 1, r, c - 1);
      if (c + 1 < size) checkNeighbor(idx + 1, r, c + 1);
    }

    // Region is secured if bordered by only one color, compact enough not to be a huge open moyo,
    // and its bordering stones are healthy (not in atari / near-atari).
    const maxSecuredRegion = size === 9 ? 16 : size === 13 ? 22 : 28;
    const isHealthy = ownerAllTwoEyes || minOwnerGroupLibs >= 3;
    if (tail <= maxSecuredRegion && isHealthy && touchesBlack !== touchesWhite) {
      const ownerCode = touchesBlack ? 1 : -1;
      for (let i = 0; i < tail; i++) {
        securedOwner[queue[i]!] = ownerCode;
      }
    }
  }

  const captureTargetsByLib = new Map<number, StoneGroup[]>();
  const atariSavesByLib = new Map<number, StoneGroup[]>();
  const atariAttacksByLib = new Map<number, StoneGroup[]>();
  const ladderBreakerCells = new Set<number>();
  const ladderAttackCells = new Map<number, number>();
  const deadLadderGroupIds = new Set<number>();

  for (let gid = 0; gid < groups.length; gid++) {
    const g = groups[gid]!;
    const libCount = g.liberties.length;

    if (g.color === opp && libCount === 1) {
      const libIdx = flatIdx(size, g.liberties[0]!.row, g.liberties[0]!.col);
      const arr = captureTargetsByLib.get(libIdx) ?? [];
      arr.push(g);
      captureTargetsByLib.set(libIdx, arr);
    } else if (g.color === color && libCount === 1) {
      const libIdx = flatIdx(size, g.liberties[0]!.row, g.liberties[0]!.col);
      const arr = atariSavesByLib.get(libIdx) ?? [];
      arr.push(g);
      atariSavesByLib.set(libIdx, arr);

      if (enableLadderAnalysis && g.stones[0]) {
        const ladder = readLadder(board, g.stones[0], false, 28);
        if (ladder.captured) {
          deadLadderGroupIds.add(gid);
          // Check points along the ladder path for ladder breakers!
          const seenPath = new Set<number>();
          for (let p = 0; p < Math.min(ladder.path.length, 10); p++) {
            const pathPt = ladder.path[p]!;
            const pIdx = flatIdx(size, pathPt.row, pathPt.col);
            if (pIdx === libIdx || seenPath.has(pIdx)) continue;
            seenPath.add(pIdx);
            if (board[pathPt.row]![pathPt.col] !== null) continue;
            const sim = simulateSimplePlace(board, pathPt, color);
            if (sim) {
              const testLadder = readLadder(sim.board, g.stones[0], false, 24);
              if (!testLadder.captured) {
                ladderBreakerCells.add(pIdx);
              }
            }
          }
        }
      }
    } else if (g.color === opp && libCount === 2) {
      for (const lib of g.liberties) {
        const libIdx = flatIdx(size, lib.row, lib.col);
        const arr = atariAttacksByLib.get(libIdx) ?? [];
        arr.push(g);
        atariAttacksByLib.set(libIdx, arr);
      }

      if (enableLadderAnalysis && g.stones[0]) {
        const ladder = readLadder(board, g.stones[0], true, 28);
        if (ladder.captured && ladder.winningMove) {
          const wIdx = flatIdx(size, ladder.winningMove.row, ladder.winningMove.col);
          const prev = ladderAttackCells.get(wIdx) ?? 0;
          ladderAttackCells.set(wIdx, Math.max(prev, g.stones.length));
        }
      }
    }
  }

  return {
    size,
    indexed,
    groupEyeCounts,
    securedOwner,
    captureTargetsByLib,
    atariSavesByLib,
    atariAttacksByLib,
    ladderBreakerCells,
    ladderAttackCells,
    deadLadderGroupIds,
    starPoints: getStarPointIndices(size),
    stoneCount,
  };
}

/**
 * Evaluates overall board position (territory + influence + captures + group safety + komi)
 * from `perspective`'s point of view. Used by selective lookahead search & endgame decisions.
 */
export function evaluateBoardPosition(state: GameState, perspective: StoneColor): number {
  const size = state.config.size;
  const board = state.board;
  const opp = opponentOf(perspective);
  const { groups, groupIdByCell } = indexGroups(board);

  let score = 0;

  // 1. Capture differential & Komi awareness
  score += (state.captures[perspective] - state.captures[opp]) * 11;
  if (perspective === 'white') score += state.config.komi * 4.5;
  else score -= state.config.komi * 4.5;

  // 2. Group stone value, liberty health & atari danger
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i]!;
    const sign = g.color === perspective ? 1 : -1;
    const stones = g.stones.length;
    const libs = g.liberties.length;

    score += sign * stones * 5.2;

    if (libs === 1) {
      // Heavily penalize groups left in atari (even worse if opponent is to move!)
      const urgency = state.currentTurn === g.color ? 7.5 : 16.0;
      score -= sign * (12 + stones * urgency);
    } else if (libs === 2) {
      score -= sign * (3 + stones * 1.4);
    } else {
      score += sign * Math.min(libs, 6) * 1.8;
    }
  }

  // 3. Fast radial influence & local territory estimation on empty cells
  for (let r = 0; r < size; r++) {
    const row = board[r]!;
    for (let c = 0; c < size; c++) {
      if (row[c] !== null) continue;
      let myInf = 0;
      let oppInf = 0;

      // Orthogonal neighbors (strong weight 3)
      if (r > 0) {
        const nc = board[r - 1]![c];
        if (nc === perspective) myInf += 3;
        else if (nc === opp) oppInf += 3;
      }
      if (r + 1 < size) {
        const nc = board[r + 1]![c];
        if (nc === perspective) myInf += 3;
        else if (nc === opp) oppInf += 3;
      }
      if (c > 0) {
        const nc = board[r]![c - 1];
        if (nc === perspective) myInf += 3;
        else if (nc === opp) oppInf += 3;
      }
      if (c + 1 < size) {
        const nc = board[r]![c + 1];
        if (nc === perspective) myInf += 3;
        else if (nc === opp) oppInf += 3;
      }

      // Diagonals (weight 1.2)
      if (r > 0 && c > 0) {
        const nc = board[r - 1]![c - 1];
        if (nc === perspective) myInf += 1.2;
        else if (nc === opp) oppInf += 1.2;
      }
      if (r > 0 && c + 1 < size) {
        const nc = board[r - 1]![c + 1];
        if (nc === perspective) myInf += 1.2;
        else if (nc === opp) oppInf += 1.2;
      }
      if (r + 1 < size && c > 0) {
        const nc = board[r + 1]![c - 1];
        if (nc === perspective) myInf += 1.2;
        else if (nc === opp) oppInf += 1.2;
      }
      if (r + 1 < size && c + 1 < size) {
        const nc = board[r + 1]![c + 1];
        if (nc === perspective) myInf += 1.2;
        else if (nc === opp) oppInf += 1.2;
      }

      if (myInf > 0 && oppInf === 0) {
        // Pure friendly territory / influence
        const eyeBonus = isOwnTrueEye(board, { row: r, col: c }, perspective) ? 2.4 : 0;
        score += Math.min(4.2, myInf * 0.45) + eyeBonus;
      } else if (oppInf > 0 && myInf === 0) {
        const eyeBonus = isOwnTrueEye(board, { row: r, col: c }, opp) ? 2.4 : 0;
        score -= Math.min(4.2, oppInf * 0.45) + eyeBonus;
      } else if (myInf !== oppInf) {
        score += (myInf - oppInf) * 0.25;
      }
    }
  }

  // Silence unused variable warning if groupIdByCell is kept for future extensions
  void groupIdByCell;

  return score;
}

/**
 * Generates high-relevance candidate intersections to keep evaluation fast even on 19x19.
 */
function gatherCandidates(state: GameState, ctx: BoardContext): Point[] {
  const size = state.config.size;
  const board = state.board;

  if (size <= 13) {
    const all: Point[] = [];
    for (let r = 0; r < size; r++) {
      const row = board[r]!;
      for (let c = 0; c < size; c++) {
        if (row[c] === null) all.push({ row: r, col: c });
      }
    }
    return all;
  }

  // On 19x19: include opening corners/star points, all urgent liberties/ladders, and radius-2 around stones
  const seen = new Uint8Array(size * size);
  const candidates: Point[] = [];
  const add = (r: number, c: number) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    if (board[r]![c] !== null) return;
    const idx = r * size + c;
    if (!seen[idx]) {
      seen[idx] = 1;
      candidates.push({ row: r, col: c });
    }
  };

  // Standard 19x19 opening corners (3-3, 3-4, 4-4), side star points, and tengen
  const openingCoords = [2, 3, 9, 15, 16];
  for (const r of openingCoords) {
    for (const c of openingCoords) {
      add(r, c);
    }
  }

  // Always include all urgent tactical points (captures, atari saves, ladder breakers/attacks)
  for (const idx of ctx.captureTargetsByLib.keys()) add((idx / size) | 0, idx % size);
  for (const idx of ctx.atariSavesByLib.keys()) add((idx / size) | 0, idx % size);
  for (const idx of ctx.ladderBreakerCells) add((idx / size) | 0, idx % size);
  for (const idx of ctx.ladderAttackCells.keys()) add((idx / size) | 0, idx % size);

  for (let r = 0; r < size; r++) {
    const row = board[r]!;
    for (let c = 0; c < size; c++) {
      if (row[c] === null) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          add(r + dr, c + dc);
        }
      }
    }
  }

  if (candidates.length < 20 || ctx.stoneCount > 240) {
    for (let r = 0; r < size; r++) {
      const row = board[r]!;
      for (let c = 0; c < size; c++) {
        if (row[c] === null) add(r, c);
      }
    }
  }

  return candidates;
}

interface ScoredCandidate {
  point: Point;
  score: number;
  capturedCount: number;
  isUrgentTactical: boolean;
}

/**
 * Evaluates tactical, structural, and strategic value of a single legal placement.
 */
function scoreCandidateMove(
  state: GameState,
  point: Point,
  color: StoneColor,
  difficulty: AIDifficulty,
  ctx: BoardContext
): ScoredCandidate | null {
  const evalRes = evaluatePlacement(state, point, color);
  if (!evalRes.valid || !evalRes.nextBoard) return null;

  const size = state.config.size;
  const opp = opponentOf(color);
  const r = point.row;
  const c = point.col;
  const pIdx = flatIdx(size, r, c);
  const moveCount = state.moveHistory.length;
  const myOwnerCode = color === 'black' ? 1 : -1;

  // 0. Never fill our own true single-point eye unless capturing opponent stones!
  if (evalRes.captured.length === 0 && isOwnTrueEye(state.board, point, color)) {
    return { point, score: -180, capturedCount: 0, isUrgentTactical: false };
  }

  const isBeginner = difficulty === 'beginner';
  const isEasy = difficulty === 'easy';
  const isAdvancedPlus = difficulty === 'advanced' || difficulty === 'expert';
  const isIntermediatePlus = !isBeginner && !isEasy;

  let score = 0;
  let isUrgentTactical = false;

  // 1. Immediate captures (with bonus for counter-capturing to save an endangered friendly group!)
  if (evalRes.captured.length > 0) {
    isUrgentTactical = true;
    const captureWeight = isBeginner ? 26 : isEasy ? 46 : 64;
    const perStone = isBeginner ? 16 : isEasy ? 26 : 38;
    score += captureWeight + evalRes.captured.length * perStone;

    // Bonus if any captured stone was bordering a friendly group in atari (life-saving counter-capture!)
    if (!isBeginner) {
      const savedGids = new Set<number>();
      for (let i = 0; i < evalRes.captured.length; i++) {
        const cap = evalRes.captured[i]!;
        const dirs: ReadonlyArray<readonly [number, number]> = [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ];
        for (let d = 0; d < 4; d++) {
          const nr = cap.row + dirs[d]![0];
          const nc = cap.col + dirs[d]![1];
          if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
          const gid = ctx.indexed.groupIdByCell[flatIdx(size, nr, nc)]!;
          if (gid >= 0 && !savedGids.has(gid)) {
            const g = ctx.indexed.groups[gid]!;
            if (g.color === color && g.liberties.length === 1) {
              savedGids.add(gid);
              score += 52 + g.stones.length * 16;
            }
          }
        }
      }
    }
  }

  // Inspect resulting own group once
  const ownGroup = getGroup(evalRes.nextBoard, point);
  const ownLibs = ownGroup?.liberties.length ?? 0;

  // 2. Saving friendly groups currently in atari
  const endangeredGroups = ctx.atariSavesByLib.get(pIdx);
  if (endangeredGroups && endangeredGroups.length > 0) {
    isUrgentTactical = true;
    let totalEndangeredStones = 0;
    let allDeadLadder = isIntermediatePlus;
    for (const g of endangeredGroups) {
      totalEndangeredStones += g.stones.length;
      const gid = ctx.indexed.groupIdByCell[flatIdx(size, g.stones[0]!.row, g.stones[0]!.col)]!;
      if (!ctx.deadLadderGroupIds.has(gid)) {
        allDeadLadder = false;
      }
    }

    if (allDeadLadder && evalRes.captured.length === 0) {
      // Do NOT throw another stone into a losing ladder!
      score -= isAdvancedPlus ? 48 : 26;
    } else if (ownLibs >= 2 || evalRes.captured.length > 0) {
      const saveBase = isBeginner ? 14 : isEasy ? 42 : 58;
      const perStone = isBeginner ? 5 : isEasy ? 14 : 20;
      score += saveBase + totalEndangeredStones * perStone;
      if (ownLibs >= 3) score += 12;
    } else if (ownLibs === 1 && evalRes.captured.length === 0) {
      // Extending into a dead 1-liberty alley
      score -= isBeginner ? 8 : 34;
    }
  }

  // 3. Snapback tesuji recognition (Intermediate+)
  let isSnapback = false;
  if (isIntermediatePlus && ownLibs === 1 && evalRes.captured.length === 0) {
    const snap = isSnapbackMove(state, point, color);
    if (snap.isSnapback) {
      isSnapback = true;
      isUrgentTactical = true;
      score += 78 + snap.targetStones * 28;
    }
  }

  // 4. Self-atari avoidance (unless capture or snapback)
  if (ownLibs === 1 && evalRes.captured.length === 0 && !isSnapback) {
    const selfAtariPenalty = isBeginner ? 10 : isEasy ? 36 : 62;
    const stoneLossRisk = (ownGroup?.stones.length ?? 1) * (isBeginner ? 4 : 16);
    score -= selfAtariPenalty + stoneLossRisk;
  } else if (ownLibs >= 3) {
    score += Math.min(ownLibs, 6) * 2.2;
  }

  // 5. Ladder attacks & Ladder breakers (Intermediate+ / Advanced+)
  if (isIntermediatePlus) {
    const ladderAttackStones = ctx.ladderAttackCells.get(pIdx);
    if (ladderAttackStones && ladderAttackStones > 0) {
      isUrgentTactical = true;
      score += (isAdvancedPlus ? 44 : 28) + ladderAttackStones * 18;
    }
    if (ctx.ladderBreakerCells.has(pIdx)) {
      isUrgentTactical = true;
      score += isAdvancedPlus ? 54 : 32;
    }
  }

  // 6. Connections, Cuts, Opponent Atari & Double-Atari detection
  const adjFriendlyGids = new Set<number>();
  const adjEnemyGids = new Set<number>();
  let weakFriendlyAdj = 0;
  let newEnemyAtariCount = 0;
  let newEnemyAtariStones = 0;

  const dirs: ReadonlyArray<readonly [number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (let d = 0; d < 4; d++) {
    const nr = r + dirs[d]![0];
    const nc = c + dirs[d]![1];
    if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
    const gid = ctx.indexed.groupIdByCell[flatIdx(size, nr, nc)]!;
    if (gid < 0) continue;
    const g = ctx.indexed.groups[gid]!;
    if (g.color === color) {
      if (!adjFriendlyGids.has(gid)) {
        adjFriendlyGids.add(gid);
        if (g.liberties.length <= 3 && (ctx.groupEyeCounts[gid] ?? 0) < 2) {
          weakFriendlyAdj++;
        }
      }
    } else if (g.color === opp) {
      if (!adjEnemyGids.has(gid)) {
        adjEnemyGids.add(gid);
        const gAfter = getGroup(evalRes.nextBoard, { row: nr, col: nc });
        if (gAfter && gAfter.liberties.length === 1) {
          newEnemyAtariCount++;
          newEnemyAtariStones += gAfter.stones.length;
        }
      }
    }
  }

  // Putting opponent into atari (and huge Double-Atari bonus!)
  if (newEnemyAtariCount > 0 && (ownLibs >= 2 || isSnapback || evalRes.captured.length > 0)) {
    isUrgentTactical = true;
    const atariBase = isBeginner ? 10 : isEasy ? 24 : 32;
    score += atariBase + newEnemyAtariStones * (isBeginner ? 3 : 8);

    if (newEnemyAtariCount >= 2 && isIntermediatePlus) {
      // Double-atari: opponent can only save one of the two groups!
      score += 48 + newEnemyAtariStones * 10;
    }
  }

  // Connecting 2+ separated friendly groups
  if (adjFriendlyGids.size >= 2 && (ownLibs >= 2 || evalRes.captured.length > 0)) {
    const connWeight = isBeginner ? 6 : isEasy ? 14 : 24;
    score += connWeight * (adjFriendlyGids.size - 1) + weakFriendlyAdj * (isIntermediatePlus ? 14 : 5);
  }

  // Cutting 2+ separated enemy groups
  if (adjEnemyGids.size >= 2 && ownLibs >= 2) {
    isUrgentTactical = true;
    const cutWeight = isBeginner ? 4 : isEasy ? 12 : 24;
    score += cutWeight * (adjEnemyGids.size - 1);
  }

  // Defend cross-cut / diagonal peep shape & eye-space awareness (Intermediate+)
  if (isIntermediatePlus && ownLibs >= 2) {
    // Check if this point is the vital eye-making / eye-destroying point
    if (isOwnTrueEye(state.board, point, opp)) {
      // Stealing an opponent's true eye! Huge if bordering weak opponent group
      let bordersWeakOpp = false;
      for (const gid of adjEnemyGids) {
        if ((ctx.groupEyeCounts[gid] ?? 0) <= 2) bordersWeakOpp = true;
      }
      if (bordersWeakOpp) {
        isUrgentTactical = true;
        score += 28;
      }
    }

    // Tiger's mouth / peep defense: two friendly diagonal neighbors + enemy orthogonal neighbor
    let diagFriend = 0;
    let diagEnemy = 0;
    if (r > 0 && c > 0) {
      if (state.board[r - 1]![c - 1] === color) diagFriend++;
      else if (state.board[r - 1]![c - 1] === opp) diagEnemy++;
    }
    if (r > 0 && c + 1 < size) {
      if (state.board[r - 1]![c + 1] === color) diagFriend++;
      else if (state.board[r - 1]![c + 1] === opp) diagEnemy++;
    }
    if (r + 1 < size && c > 0) {
      if (state.board[r + 1]![c - 1] === color) diagFriend++;
      else if (state.board[r + 1]![c - 1] === opp) diagEnemy++;
    }
    if (r + 1 < size && c + 1 < size) {
      if (state.board[r + 1]![c + 1] === color) diagFriend++;
      else if (state.board[r + 1]![c + 1] === opp) diagEnemy++;
    }

    if (diagFriend >= 2 && adjEnemyGids.size >= 1) {
      score += 10; // Solid tiger's mouth connection / push response
    }
    if (diagEnemy >= 2 && adjFriendlyGids.size >= 1) {
      score += 8; // Wedge / hane pressure
    }
  }

  // 7. Secured territory discipline: avoid wasting moves inside our own secured territory!
  const secured = ctx.securedOwner[pIdx]!;
  if (secured === myOwnerCode && evalRes.captured.length === 0 && !isUrgentTactical) {
    score -= isBeginner ? 14 : isEasy ? 36 : 75;
  } else if (secured === -myOwnerCode && evalRes.captured.length === 0 && !isUrgentTactical) {
    // Late-game suicide-like deep throw-in inside small opponent secured territory
    if (moveCount > (size === 9 ? 24 : size === 13 ? 45 : 80) && ownLibs <= 2) {
      score -= isIntermediatePlus ? 42 : 12;
    }
  }

  // 8. Opening Strategy (Fuseki: Corners -> Sides -> Center) & Edge Distance Harmony
  const distEdge = Math.min(r, c, size - 1 - r, size - 1 - c);
  const earlyThreshold = size === 9 ? 14 : size === 13 ? 28 : 48;
  const lateThreshold = size === 9 ? 36 : size === 13 ? 75 : 140;
  const isEarlyGame = moveCount < earlyThreshold;
  const isEndgame = moveCount >= lateThreshold;

  if (isEarlyGame) {
    if (ctx.starPoints.has(pIdx)) {
      score += isBeginner ? 5 : 18;
    }
    // Classic 3-4 (komoku) corner points on 13x13 & 19x19
    if (size >= 13 && !isBeginner) {
      const distR = Math.min(r, size - 1 - r);
      const distC = Math.min(c, size - 1 - c);
      if ((distR === 2 && distC === 3) || (distR === 3 && distC === 2)) {
        score += 17;
      } else if (distR === 2 && distC === 2) {
        score += 12; // 3-3 corner
      }
    }
  }

  if (distEdge === 0) {
    if (!isUrgentTactical && evalRes.captured.length === 0) {
      // First line is bad in early/midgame, only useful in endgame boundary yose
      score -= isEarlyGame ? 26 : isEndgame ? 1 : 12;
    }
  } else if (distEdge === 2 || distEdge === 3) {
    score += isEarlyGame ? 12 : 3.5;
  } else if (distEdge === 1) {
    score += isEarlyGame ? 0 : isEndgame ? 5 : 2;
  } else {
    score += isEarlyGame ? 3 : 2;
  }

  // 9. Local Fighting Proximity & Influence Balance
  const lastPt = state.lastMove?.point;
  if (lastPt && !isEndgame) {
    const manhattan = Math.abs(lastPt.row - r) + Math.abs(lastPt.col - c);
    if (manhattan === 1) score += 7;
    else if (manhattan === 2) score += 10; // Knight's move / diagonal shape
    else if (manhattan === 3) score += 6;
  }

  let localFriend = 0;
  let localEnemy = 0;
  for (let dr = -2; dr <= 2; dr++) {
    const rr = r + dr;
    if (rr < 0 || rr >= size) continue;
    const rowArr = state.board[rr]!;
    for (let dc = -2; dc <= 2; dc++) {
      if (dr === 0 && dc === 0) continue;
      const cc = c + dc;
      if (cc < 0 || cc >= size) continue;
      const cell = rowArr[cc];
      if (cell === color) localFriend++;
      else if (cell === opp) localEnemy++;
    }
  }

  if (localFriend >= 5 && localEnemy === 0 && evalRes.captured.length === 0 && !isUrgentTactical) {
    // Over-concentrated inside own solid wall
    score -= isBeginner ? 6 : 24;
  } else if (localEnemy > 0 && localFriend > 0) {
    // Active frontier / contested boundary (especially valuable in endgame yose!)
    score += isEndgame ? 14 : 8;
  } else if (localEnemy > 0 && localFriend === 0) {
    // Approaching / reducing opponent moyo in early/midgame
    score += isEarlyGame ? 7 : isEndgame ? 3 : 5;
  } else if (isEarlyGame && localFriend === 0 && localEnemy === 0 && (distEdge === 2 || distEdge === 3)) {
    // Claiming open corner / wide empty side efficiently
    score += 10;
  }

  return {
    point,
    score,
    capturedCount: evalRes.captured.length,
    isUrgentTactical,
  };
}

/**
 * Generates top urgent replies for the opponent during selective alpha-beta tactical search.
 */
function gatherTacticalReplies(
  state: GameState,
  lastMove: Point,
  maxReplies: number
): Point[] {
  const size = state.config.size;
  const board = state.board;
  const mover = state.currentTurn;
  const ctx = analyzeBoardContext(state, mover, false);

  const replySeen = new Uint8Array(size * size);
  const pool: Array<{ pt: Point; priority: number }> = [];

  const push = (r: number, c: number, priority: number) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    if (board[r]![c] !== null) return;
    const idx = r * size + c;
    if (replySeen[idx]) return;
    replySeen[idx] = 1;
    pool.push({ pt: { row: r, col: c }, priority });
  };

  // Priority 1: Immediate captures & atari escapes
  for (const [idx, grps] of ctx.captureTargetsByLib.entries()) {
    const stones = grps.reduce((sum, g) => sum + g.stones.length, 0);
    push((idx / size) | 0, idx % size, 120 + stones * 25);
  }
  for (const [idx, grps] of ctx.atariSavesByLib.entries()) {
    const stones = grps.reduce((sum, g) => sum + g.stones.length, 0);
    push((idx / size) | 0, idx % size, 100 + stones * 20);
  }
  // Priority 2: Atari attacks & immediate local responses around `lastMove`
  for (const [idx, grps] of ctx.atariAttacksByLib.entries()) {
    const stones = grps.reduce((sum, g) => sum + g.stones.length, 0);
    push((idx / size) | 0, idx % size, 65 + stones * 10);
  }
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      if (dr === 0 && dc === 0) continue;
      const dist = Math.abs(dr) + Math.abs(dc);
      push(lastMove.row + dr, lastMove.col + dc, 40 - dist * 6);
    }
  }

  pool.sort((a, b) => b.priority - a.priority);
  const legal: Point[] = [];
  for (let i = 0; i < pool.length && legal.length < maxReplies; i++) {
    const pt = pool[i]!.pt;
    if (evaluatePlacement(state, pt, mover).valid) {
      legal.push(pt);
    }
  }
  return legal;
}

/**
 * Selective Alpha-Beta Tactical Lookahead for Advanced & Expert difficulties.
 * Evaluates our top static candidates against opponent's strongest tactical replies
 * (with optional quiescence counter-reply on Expert for captures/ataris).
 */
function refineCandidatesWithSearch(
  state: GameState,
  candidates: ScoredCandidate[],
  color: StoneColor,
  difficulty: 'advanced' | 'expert'
): ScoredCandidate[] {
  const size = state.config.size;
  const topN =
    difficulty === 'expert'
      ? size === 19
        ? 10
        : 14
      : size === 19
      ? 6
      : 10;
  const maxReplies = difficulty === 'expert' ? (size === 19 ? 5 : 7) : 5;
  const enableQuiescence = difficulty === 'expert';

  const inspected = candidates.slice(0, topN);
  const rest = candidates.slice(topN);
  const baselineEval = evaluateBoardPosition(state, color);

  let bestCombinedAlpha = -Infinity;
  const rescored: ScoredCandidate[] = [];

  for (let i = 0; i < inspected.length; i++) {
    const cand = inspected[i]!;
    const afterOurMove = playMove(state, cand.point);
    if (!afterOurMove.ok) {
      rescored.push(cand);
      continue;
    }

    const nextState = afterOurMove.state;
    const replies = gatherTacticalReplies(nextState, cand.point, maxReplies);

    let worstForUs = evaluateBoardPosition(nextState, color);

    for (let j = 0; j < replies.length; j++) {
      const replyPt = replies[j]!;
      const afterOpp = playMove(nextState, replyPt);
      if (!afterOpp.ok) continue;

      let replyEval = evaluateBoardPosition(afterOpp.state, color);

      // Expert quiescence ply: if opponent's reply captured our stones or put us in danger,
      // check whether we have an immediate counter-capture / recapture (like a Snapback!)
      if (enableQuiescence && (afterOpp.captured.length > 0 || replyEval < worstForUs - 12)) {
        const counterReplies = gatherTacticalReplies(afterOpp.state, replyPt, 3);
        let bestCounter = replyEval;
        for (let k = 0; k < counterReplies.length; k++) {
          const counterRes = playMove(afterOpp.state, counterReplies[k]!);
          if (!counterRes.ok) continue;
          const counterEval = evaluateBoardPosition(counterRes.state, color);
          if (counterEval > bestCounter) bestCounter = counterEval;
        }
        replyEval = bestCounter;
      }

      if (replyEval < worstForUs) {
        worstForUs = replyEval;
      }

      // Alpha-beta pruning cutoff: if this candidate's combined value is already worse
      // than the best candidate found so far, stop searching further opponent replies!
      const provisionalDelta = worstForUs - baselineEval;
      const provisionalCombined = cand.score + provisionalDelta * 0.85;
      if (provisionalCombined < bestCombinedAlpha - 2) {
        break;
      }
    }

    const evalDelta = worstForUs - baselineEval;
    const combinedScore = cand.score + evalDelta * 0.85;
    if (combinedScore > bestCombinedAlpha) {
      bestCombinedAlpha = combinedScore;
    }

    rescored.push({
      ...cand,
      score: combinedScore,
    });
  }

  return [...rescored, ...rest].sort((a, b) => b.score - a.score);
}

/**
 * Selects the AI's next move (placement or pass) for the given `GameState` and `AIDifficulty`.
 * Strictly guaranteed to only return legal moves according to `evaluatePlacement`.
 */
export function chooseAIMove(
  state: GameState,
  difficulty: AIDifficulty,
  rng: () => number = Math.random
): AIDecision {
  if (state.status !== 'playing') {
    return { type: 'pass', score: 0 };
  }

  const color = state.currentTurn;
  const enableLadderAnalysis =
    difficulty === 'intermediate' || difficulty === 'advanced' || difficulty === 'expert';
  const ctx = analyzeBoardContext(state, color, enableLadderAnalysis);

  const rawCandidates = gatherCandidates(state, ctx);
  const scored: ScoredCandidate[] = [];

  for (let i = 0; i < rawCandidates.length; i++) {
    const res = scoreCandidateMove(state, rawCandidates[i]!, color, difficulty, ctx);
    if (res) scored.push(res);
  }

  if (scored.length === 0) {
    return { type: 'pass', score: 0 };
  }

  scored.sort((a, b) => b.score - a.score);

  // Smart endgame & opponent-pass judgment
  const bestStatic = scored[0]!;
  if (state.consecutivePasses >= 1) {
    const liveScore = calculateScore(state.board, state.captures, state.config);
    const aiAhead = liveScore.winner === color;
    // Pass cleanly if no constructive move remains, or if AI is ahead with no urgent tactical gain
    if (
      bestStatic.score < 4 ||
      (!bestStatic.isUrgentTactical && aiAhead && bestStatic.score < 22)
    ) {
      return { type: 'pass', score: bestStatic.score };
    }
  }

  // Pass when every remaining legal intersection is harmful (own eyes, own secured territory, self-atari)
  if (bestStatic.score <= -14) {
    return { type: 'pass', score: bestStatic.score };
  }

  let ranked = scored;
  if (difficulty === 'advanced' || difficulty === 'expert') {
    ranked = refineCandidatesWithSearch(state, scored, color, difficulty);
  }

  const topBest = ranked[0]!;
  if (topBest.score <= -14) {
    return { type: 'pass', score: topBest.score };
  }

  // Meaningful difficulty differentiation in candidate selection & noise
  let pickPoolSize: number;
  let noiseAmplitude: number;
  switch (difficulty) {
    case 'beginner':
      pickPoolSize = Math.min(12, ranked.length);
      noiseAmplitude = 42;
      break;
    case 'easy':
      pickPoolSize = Math.min(6, ranked.length);
      noiseAmplitude = 18;
      break;
    case 'intermediate':
      pickPoolSize = Math.min(3, ranked.length);
      noiseAmplitude = 7;
      break;
    case 'advanced':
      pickPoolSize = Math.min(2, ranked.length);
      noiseAmplitude = 2;
      break;
    case 'expert':
      pickPoolSize = 1;
      noiseAmplitude = 0;
      break;
  }

  const pool = ranked.slice(0, pickPoolSize);
  let chosen = pool[0]!;
  let bestNoisy = -Infinity;

  for (let i = 0; i < pool.length; i++) {
    const cand = pool[i]!;
    // Don't let Beginner/Easy accidentally pick a deeply negative move (like own-eye fill) when positive moves exist
    if (cand.score <= -60 && topBest.score > -14) continue;
    const noisy = cand.score + (rng() - 0.5) * noiseAmplitude;
    if (noisy > bestNoisy) {
      bestNoisy = noisy;
      chosen = cand;
    }
  }

  return {
    type: 'place',
    point: chosen.point,
    score: chosen.score,
  };
}
