import {
  cloneBoard,
  getOrthogonalNeighbors,
  hashBoard,
  isOnBoard,
  opponentOf,
  pointKey,
} from './board';
import type {
  BoardGrid,
  GameState,
  MoveErrorCode,
  Point,
  StoneColor,
  StoneGroup,
} from './types';

/**
 * Flood-fill to find the connected stone group and all unique shared liberties
 * starting from an occupied intersection.
 */
export function getGroup(board: BoardGrid, start: Point): StoneGroup | null {
  const size = board.length;
  if (!isOnBoard(size, start)) return null;
  const color = board[start.row]?.[start.col] ?? null;
  if (!color) return null;

  const visited = new Set<string>([pointKey(start)]);
  const libertySet = new Set<string>();
  const stones: Point[] = [];
  const liberties: Point[] = [];
  const queue: Point[] = [start];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    stones.push(curr);

    for (const n of getOrthogonalNeighbors(size, curr)) {
      const nCell = board[n.row]?.[n.col] ?? null;
      const nKey = pointKey(n);

      if (nCell === null) {
        if (!libertySet.has(nKey)) {
          libertySet.add(nKey);
          liberties.push(n);
        }
      } else if (nCell === color && !visited.has(nKey)) {
        visited.add(nKey);
        queue.push(n);
      }
    }
  }

  return { color, stones, liberties };
}

/**
 * Returns every distinct connected stone group currently on the board.
 */
export function getAllGroups(board: BoardGrid): StoneGroup[] {
  const size = board.length;
  const visited = new Set<string>();
  const groups: StoneGroup[] = [];

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const cell = board[row]?.[col];
      if (!cell) continue;
      const key = `${row},${col}`;
      if (visited.has(key)) continue;

      const group = getGroup(board, { row, col });
      if (group) {
        groups.push(group);
        for (const st of group.stones) {
          visited.add(pointKey(st));
        }
      }
    }
  }

  return groups;
}

export interface PlacementEvaluation {
  valid: boolean;
  error?: MoveErrorCode;
  message?: string;
  nextBoard?: BoardGrid;
  captured: Point[];
  nextKoPoint: Point | null;
  nextBoardHash?: string;
}

/**
 * Pure rule evaluation for placing a stone on the board.
 * Enforces:
 * 1. Bounds & occupancy
 * 2. Capture of all adjacent opponent groups whose liberties reach zero
 * 3. Suicide prevention (after resolving captures)
 * 4. Simple Ko and Positional Superko restrictions
 */
export function evaluatePlacement(
  state: GameState,
  point: Point,
  color: StoneColor = state.currentTurn
): PlacementEvaluation {
  if (state.status !== 'playing') {
    return {
      valid: false,
      error: 'GAME_FINISHED',
      message: 'The match is not currently accepting stone placements.',
      captured: [],
      nextKoPoint: null,
    };
  }

  const size = state.config.size;
  if (!isOnBoard(size, point)) {
    return {
      valid: false,
      error: 'OUT_OF_BOUNDS',
      message: 'Selected intersection is outside the board.',
      captured: [],
      nextKoPoint: null,
    };
  }

  if (state.board[point.row]?.[point.col] !== null) {
    return {
      valid: false,
      error: 'OCCUPIED',
      message: 'This intersection already holds a stone.',
      captured: [],
      nextKoPoint: null,
    };
  }

  // Direct Ko point check
  if (
    state.koPoint &&
    state.koPoint.row === point.row &&
    state.koPoint.col === point.col
  ) {
    return {
      valid: false,
      error: 'KO_VIOLATION',
      message: 'Ko rule: You cannot immediately recapture the single Ko stone.',
      captured: [],
      nextKoPoint: null,
    };
  }

  const nextBoard = cloneBoard(state.board);
  nextBoard[point.row]![point.col] = color;

  const opponent = opponentOf(color);
  const captured: Point[] = [];
  const capturedSet = new Set<string>();

  // Step 1: Check all adjacent opponent groups; capture any with 0 liberties
  for (const neighbor of getOrthogonalNeighbors(size, point)) {
    if (nextBoard[neighbor.row]?.[neighbor.col] !== opponent) continue;
    const key = pointKey(neighbor);
    if (capturedSet.has(key)) continue;

    const oppGroup = getGroup(nextBoard, neighbor);
    if (oppGroup && oppGroup.liberties.length === 0) {
      for (const st of oppGroup.stones) {
        const sKey = pointKey(st);
        if (!capturedSet.has(sKey)) {
          capturedSet.add(sKey);
          captured.push(st);
          nextBoard[st.row]![st.col] = null;
        }
      }
    }
  }

  // Step 2: Check suicide (own group must have at least 1 liberty after captures)
  const ownGroup = getGroup(nextBoard, point);
  if (!ownGroup || ownGroup.liberties.length === 0) {
    return {
      valid: false,
      error: 'SUICIDE',
      message: 'Illegal move: Suicide is forbidden unless it captures opponent stones.',
      captured: [],
      nextKoPoint: null,
    };
  }

  // Step 3: Check Ko / Positional Superko against board history
  const nextBoardHash = hashBoard(nextBoard);
  if (state.config.koRule === 'positional-superko') {
    if (state.positionHistory.includes(nextBoardHash)) {
      return {
        valid: false,
        error: 'SUPERKO_VIOLATION',
        message: 'Superko rule: This move repeats a previous board position.',
        captured: [],
        nextKoPoint: null,
      };
    }
  } else {
    // Simple Ko: cannot recreate the immediately preceding board position (two plies ago)
    const prevHash =
      state.positionHistory.length >= 2
        ? state.positionHistory[state.positionHistory.length - 2]
        : null;
    if (prevHash && nextBoardHash === prevHash) {
      return {
        valid: false,
        error: 'KO_VIOLATION',
        message: 'Ko rule: Immediate repetition of the previous board state is forbidden.',
        captured: [],
        nextKoPoint: null,
      };
    }
  }

  // Step 4: Determine if this move creates a simple Ko point for the next player:
  // Exactly 1 stone captured AND the placed stone forms a single-stone group with exactly 1 liberty
  // (which is the captured point itself).
  let nextKoPoint: Point | null = null;
  if (
    captured.length === 1 &&
    ownGroup.stones.length === 1 &&
    ownGroup.liberties.length === 1
  ) {
    const cap = captured[0]!;
    const lib = ownGroup.liberties[0]!;
    if (cap.row === lib.row && cap.col === lib.col) {
      nextKoPoint = { row: cap.row, col: cap.col };
    }
  }

  return {
    valid: true,
    nextBoard,
    captured,
    nextKoPoint,
    nextBoardHash,
  };
}

export function isLegalMove(
  state: GameState,
  point: Point,
  color: StoneColor = state.currentTurn
): boolean {
  return evaluatePlacement(state, point, color).valid;
}

export function getLegalMoves(
  state: GameState,
  color: StoneColor = state.currentTurn
): Point[] {
  const size = state.config.size;
  const moves: Point[] = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (state.board[row]?.[col] !== null) continue;
      if (evaluatePlacement(state, { row, col }, color).valid) {
        moves.push({ row, col });
      }
    }
  }
  return moves;
}
