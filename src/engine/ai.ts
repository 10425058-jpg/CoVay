import { getOrthogonalNeighbors, opponentOf, pointKey } from './board';
import { playMove } from './engine';
import { evaluatePlacement, getAllGroups, getGroup } from './rules';
import { calculateScore } from './scoring';
import type { AIDifficulty, BoardGrid, BoardSize, GameState, Point, StoneColor } from './types';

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
    description: 'Relaxed heuristic opponent focused on basic captures and simple shapes.',
  },
  easy: {
    id: 'easy',
    label: 'Easy',
    cultivationTitle: 'Foundation Adept',
    emblem: '基',
    description: 'Recognizes captures and basic atari while leaving openings to explore.',
  },
  intermediate: {
    id: 'intermediate',
    label: 'Intermediate',
    cultivationTitle: 'Golden Core Master',
    emblem: '丹',
    description: 'Balances tactical captures, liberty defense, connections, and opening shape.',
  },
  advanced: {
    id: 'advanced',
    label: 'Advanced',
    cultivationTitle: 'Nascent Soul Elder',
    emblem: '嬰',
    description: 'Evaluates local fighting, cuts, influence, and 1-ply counter-capture threats.',
  },
  expert: {
    id: 'expert',
    label: 'Expert',
    cultivationTitle: 'Celestial Sovereign Spirit',
    emblem: '仙',
    description: 'Strongest heuristic spirit with strict tactical lookahead and endgame discipline.',
  },
};

export interface AIDecision {
  type: 'place' | 'pass';
  point?: Point;
  score: number;
}

function getStarPointKeys(size: BoardSize): Set<string> {
  const pts: number[] = size === 9 ? [2, 4, 6] : size === 13 ? [3, 6, 9] : [3, 9, 15];
  const set = new Set<string>();
  for (const r of pts) {
    for (const c of pts) {
      if (size === 9 && (r === 4) !== (c === 4)) continue;
      if (size === 13 && (r === 6) !== (c === 6)) continue;
      set.add(`${r},${c}`);
    }
  }
  return set;
}

/**
 * Checks if an empty intersection is a true single-point eye for `color`.
 * Prevents the AI from filling its own living eyes.
 */
function isOwnTrueEye(board: BoardGrid, point: Point, color: StoneColor): boolean {
  const size = board.length;
  const ortho = getOrthogonalNeighbors(size, point);
  for (const n of ortho) {
    if (board[n.row]?.[n.col] !== color) return false;
  }

  // Check diagonals: at least 3 of 4 diagonals (or all on edge/corner) must not be opponent
  const diags: Point[] = [];
  for (const dr of [-1, 1]) {
    for (const dc of [-1, 1]) {
      const r = point.row + dr;
      const c = point.col + dc;
      if (r >= 0 && r < size && c >= 0 && c < size) {
        diags.push({ row: r, col: c });
      }
    }
  }

  let enemyDiags = 0;
  const opp = opponentOf(color);
  for (const d of diags) {
    if (board[d.row]?.[d.col] === opp) enemyDiags++;
  }

  // On edge or corner (<=2 diagonals), 0 enemy diagonals allowed; in center, at most 1
  const maxAllowed = diags.length < 4 ? 0 : 1;
  return enemyDiags <= maxAllowed;
}

/**
 * Generates high-relevance candidate intersections to keep evaluation snappy even on 19x19.
 */
function gatherCandidates(state: GameState): Point[] {
  const size = state.config.size;
  const board = state.board;

  // On 9x9 or 13x13, evaluating all empty intersections is fast enough directly
  if (size <= 13) {
    const all: Point[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (board[r]?.[c] === null) all.push({ row: r, col: c });
      }
    }
    return all;
  }

  // On 19x19, focus on star points, 3rd/4th line corner enclosures, and radius-2 around existing stones
  const candidateSet = new Set<string>();
  const add = (r: number, c: number) => {
    if (r >= 0 && r < size && c >= 0 && c < size && board[r]?.[c] === null) {
      candidateSet.add(`${r},${c}`);
    }
  };

  // Standard 19x19 opening points (3-3, 3-4, 4-4, sides, tengen)
  const keyCoords = [2, 3, 9, 15, 16];
  for (const r of keyCoords) {
    for (const c of keyCoords) {
      add(r, c);
    }
  }

  let occupiedCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r]?.[c] !== null) {
        occupiedCount++;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            add(r + dr, c + dc);
          }
        }
      }
    }
  }

  // Fallback if board is nearly full or somehow sparse
  if (candidateSet.size < 16 || occupiedCount > 240) {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (board[r]?.[c] === null) candidateSet.add(`${r},${c}`);
      }
    }
  }

  return Array.from(candidateSet).map((k) => {
    const [r, c] = k.split(',').map(Number);
    return { row: r ?? 0, col: c ?? 0 };
  });
}

interface ScoredCandidate {
  point: Point;
  score: number;
  capturedCount: number;
}

/**
 * Evaluates tactical, structural, and positional value of a single legal placement.
 */
function scoreCandidateMove(
  state: GameState,
  point: Point,
  color: StoneColor,
  difficulty: AIDifficulty,
  starPointKeys: Set<string>,
  atariSaveSet: Set<string>,
  atariThreatSet: Set<string>
): ScoredCandidate | null {
  const evalRes = evaluatePlacement(state, point, color);
  if (!evalRes.valid || !evalRes.nextBoard) return null;

  const size = state.config.size;
  const opp = opponentOf(color);
  const pKey = pointKey(point);
  const moveCount = state.moveHistory.length;

  // Never fill our own true eye unless capturing opponent stones!
  if (evalRes.captured.length === 0 && isOwnTrueEye(state.board, point, color)) {
    return { point, score: -120, capturedCount: 0 };
  }

  let score = 0;

  // 1. Immediate captures (huge tactical reward)
  if (evalRes.captured.length > 0) {
    score += 55 + evalRes.captured.length * 32;
  }

  // 2. Saving own groups currently in atari
  if (atariSaveSet.has(pKey)) {
    const afterGroup = getGroup(evalRes.nextBoard, point);
    if (afterGroup && afterGroup.liberties.length >= 2) {
      score += 48 + afterGroup.stones.length * 10;
    } else if (afterGroup && afterGroup.liberties.length === 1 && evalRes.captured.length === 0) {
      // Extending into self-atari / ladder dead-end
      score -= 18;
    }
  }

  // 3. Putting opponent groups into atari (reducing 2 -> 1 liberty)
  if (atariThreatSet.has(pKey)) {
    score += 28;
  }

  // 4. Inspect our resulting group liberties & self-atari avoidance
  const ownGroup = getGroup(evalRes.nextBoard, point);
  const ownLibs = ownGroup?.liberties.length ?? 0;
  if (ownLibs === 1 && evalRes.captured.length === 0) {
    // Self-atari penalty (stronger on higher difficulties)
    score -= difficulty === 'beginner' ? 12 : 42;
  } else if (ownLibs >= 3) {
    score += Math.min(ownLibs, 6) * 2.4;
  }

  // 5. Connection & cutting shape heuristics
  const orthoBefore = getOrthogonalNeighbors(size, point);
  const adjacentFriendlyGroupKeys = new Set<string>();
  const adjacentEnemyGroupKeys = new Set<string>();
  let adjEnemyInAtari = 0;

  for (const n of orthoBefore) {
    const c = state.board[n.row]?.[n.col];
    if (c === color) {
      const g = getGroup(state.board, n);
      if (g && g.stones[0]) adjacentFriendlyGroupKeys.add(pointKey(g.stones[0]));
    } else if (c === opp) {
      const gAfter = getGroup(evalRes.nextBoard, n);
      if (gAfter && gAfter.stones[0]) {
        adjacentEnemyGroupKeys.add(pointKey(gAfter.stones[0]));
        if (gAfter.liberties.length === 1) adjEnemyInAtari += gAfter.stones.length;
      }
    }
  }

  // Reward connecting 2+ distinct friendly groups
  if (adjacentFriendlyGroupKeys.size >= 2) {
    score += 18 * (adjacentFriendlyGroupKeys.size - 1);
  }
  // Reward cutting 2+ distinct enemy groups
  if (adjacentEnemyGroupKeys.size >= 2) {
    score += 16 * (adjacentEnemyGroupKeys.size - 1);
  }
  if (adjEnemyInAtari > 0) {
    score += 14 + adjEnemyInAtari * 6;
  }

  // 6. Opening shape & edge distance (3rd & 4th line harmony)
  const distEdge = Math.min(point.row, point.col, size - 1 - point.row, size - 1 - point.col);
  const isEarlyGame = moveCount < (size === 9 ? 14 : size === 13 ? 28 : 48);

  if (starPointKeys.has(pKey)) {
    score += isEarlyGame ? 16 : 4;
  }

  if (distEdge === 0) {
    // First line is generally weak unless tactical capture/atari
    score -= evalRes.captured.length > 0 || atariSaveSet.has(pKey) ? 0 : isEarlyGame ? 18 : 6;
  } else if (distEdge === 2 || distEdge === 3) {
    score += isEarlyGame ? 11 : 4;
  } else if (distEdge === 1) {
    score += isEarlyGame ? 2 : 3;
  } else {
    score += isEarlyGame ? 4 : 2;
  }

  // 7. Local fighting proximity to opponent's last move
  const lastPt = state.lastMove?.point;
  if (lastPt) {
    const manhattan = Math.abs(lastPt.row - point.row) + Math.abs(lastPt.col - point.col);
    if (manhattan === 1) score += 9;
    else if (manhattan === 2) score += 11; // Diagonal / knight attachment shape
    else if (manhattan === 3) score += 6;
  }

  // 8. Local influence balance (radius 2) — prefer expanding into open contested areas rather than over-concentrating
  let localFriend = 0;
  let localEnemy = 0;
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = point.row + dr;
      const c = point.col + dc;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      const cell = state.board[r]?.[c];
      if (cell === color) localFriend++;
      else if (cell === opp) localEnemy++;
    }
  }

  if (localFriend >= 5 && localEnemy === 0 && evalRes.captured.length === 0) {
    // Over-concentrated inside own solid wall
    score -= 16;
  } else if (localEnemy > 0 && localFriend > 0) {
    // Active frontier / contested territory
    score += 7;
  } else if (localEnemy > 0 && localFriend === 0) {
    // Pressing / invading opponent influence
    score += 4;
  }

  return {
    point,
    score,
    capturedCount: evalRes.captured.length,
  };
}

/**
 * 1-ply opponent reply lookahead for Advanced & Expert difficulties:
 * Checks whether our candidate allows the opponent an immediate devastating capture.
 */
function applyOnePlyTacticalLookahead(
  state: GameState,
  candidates: ScoredCandidate[],
  color: StoneColor,
  topN: number
): ScoredCandidate[] {
  const opp = opponentOf(color);
  const inspected = candidates.slice(0, topN);
  const rest = candidates.slice(topN);

  const rescored = inspected.map((cand) => {
    const afterOurMove = playMove(state, cand.point);
    if (!afterOurMove.ok) return cand;

    // Check immediate liberties of our newly placed group and adjacent friendly groups
    const nextState = afterOurMove.state;
    const ourGroup = getGroup(nextState.board, cand.point);
    let penalty = 0;

    if (ourGroup && ourGroup.liberties.length === 1) {
      const onlyLib = ourGroup.liberties[0]!;
      const oppCap = evaluatePlacement(nextState, onlyLib, opp);
      if (oppCap.valid && oppCap.captured.length > 0) {
        penalty += 38 + oppCap.captured.length * 24;
      }
    }

    // Also check if opponent has any immediate adjacent recapture of >= 2 stones
    const neighbors = getOrthogonalNeighbors(state.config.size, cand.point);
    for (const n of neighbors) {
      if (nextState.board[n.row]?.[n.col] === null) {
        const reply = evaluatePlacement(nextState, n, opp);
        if (reply.valid && reply.captured.length >= 2) {
          penalty += reply.captured.length * 16;
        }
      }
    }

    return { ...cand, score: cand.score - penalty };
  });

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
  const opp = opponentOf(color);
  const starPointKeys = getStarPointKeys(state.config.size);

  // Precompute groups in atari (1 liberty) and near-atari (2 liberties)
  const groups = getAllGroups(state.board);
  const atariSaveSet = new Set<string>();
  const atariThreatSet = new Set<string>();

  for (const g of groups) {
    if (g.color === color && g.liberties.length === 1 && g.liberties[0]) {
      atariSaveSet.add(pointKey(g.liberties[0]));
    } else if (g.color === opp && g.liberties.length === 2) {
      for (const lib of g.liberties) {
        atariThreatSet.add(pointKey(lib));
      }
    }
  }

  const rawCandidates = gatherCandidates(state);
  const scored: ScoredCandidate[] = [];

  for (const pt of rawCandidates) {
    const res = scoreCandidateMove(
      state,
      pt,
      color,
      difficulty,
      starPointKeys,
      atariSaveSet,
      atariThreatSet
    );
    if (res) scored.push(res);
  }

  if (scored.length === 0) {
    return { type: 'pass', score: 0 };
  }

  scored.sort((a, b) => b.score - a.score);

  // If opponent just passed and no meaningful positive move remains (or AI is already ahead), pass cleanly
  const bestPreLookahead = scored[0]!;
  if (state.consecutivePasses >= 1) {
    const liveScore = calculateScore(state.board, state.captures, state.config);
    const aiAhead = liveScore.winner === color;
    if (bestPreLookahead.score < 8 || (aiAhead && bestPreLookahead.score < 22)) {
      return { type: 'pass', score: bestPreLookahead.score };
    }
  }

  // Pass in deep endgame if every remaining move is strictly negative (like filling own eyes)
  if (bestPreLookahead.score <= -15) {
    return { type: 'pass', score: bestPreLookahead.score };
  }

  let ranked = scored;
  if (difficulty === 'advanced') {
    ranked = applyOnePlyTacticalLookahead(state, scored, color, 8);
  } else if (difficulty === 'expert') {
    ranked = applyOnePlyTacticalLookahead(state, scored, color, 14);
  }

  // Re-check pass threshold after lookahead
  const topBest = ranked[0]!;
  if (topBest.score <= -15) {
    return { type: 'pass', score: topBest.score };
  }

  // Difficulty-controlled candidate selection
  let pickPoolSize: number;
  let noiseAmplitude: number;
  switch (difficulty) {
    case 'beginner':
      pickPoolSize = Math.min(10, ranked.length);
      noiseAmplitude = 24;
      break;
    case 'easy':
      pickPoolSize = Math.min(6, ranked.length);
      noiseAmplitude = 14;
      break;
    case 'intermediate':
      pickPoolSize = Math.min(3, ranked.length);
      noiseAmplitude = 6;
      break;
    case 'advanced':
      pickPoolSize = Math.min(2, ranked.length);
      noiseAmplitude = 2.5;
      break;
    case 'expert':
      pickPoolSize = 1;
      noiseAmplitude = 0;
      break;
  }

  const pool = ranked.slice(0, pickPoolSize);
  let chosen = pool[0]!;
  let bestNoisy = -Infinity;

  for (const cand of pool) {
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
