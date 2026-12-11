import { cloneBoard, hashBoard, isOnBoard, opponentOf } from './board';
import type {
  BoardGrid,
  GameState,
  MoveErrorCode,
  Point,
  StoneColor,
  StoneGroup,
} from './types';

export interface IndexedGroups {
  groups: StoneGroup[];
  /** Maps flat cell index (row * size + col) -> group index, or -1 if empty */
  groupIdByCell: Int16Array;
}

/**
 * Flood-fill to find the connected stone group and all unique shared liberties
 * starting from an occupied intersection.
 * Uses flat Uint8Array bitmaps and an index-head integer queue for O(k) performance
 * with zero string-key allocations.
 */
export function getGroup(board: BoardGrid, start: Point): StoneGroup | null {
  const size = board.length;
  if (!isOnBoard(size, start)) return null;
  const color = board[start.row]?.[start.col] ?? null;
  if (!color) return null;

  const total = size * size;
  const visited = new Uint8Array(total);
  const libSeen = new Uint8Array(total);
  const startIdx = start.row * size + start.col;
  visited[startIdx] = 1;

  const queue: number[] = [startIdx];
  const stones: Point[] = [];
  const liberties: Point[] = [];
  let head = 0;

  while (head < queue.length) {
    const idx = queue[head++]!;
    const r = (idx / size) | 0;
    const c = idx - r * size;
    stones.push({ row: r, col: c });

    // Up
    if (r > 0) {
      const ni = idx - size;
      const nc = board[r - 1]![c];
      if (nc === null) {
        if (!libSeen[ni]) {
          libSeen[ni] = 1;
          liberties.push({ row: r - 1, col: c });
        }
      } else if (nc === color && !visited[ni]) {
        visited[ni] = 1;
        queue.push(ni);
      }
    }
    // Down
    if (r + 1 < size) {
      const ni = idx + size;
      const nc = board[r + 1]![c];
      if (nc === null) {
        if (!libSeen[ni]) {
          libSeen[ni] = 1;
          liberties.push({ row: r + 1, col: c });
        }
      } else if (nc === color && !visited[ni]) {
        visited[ni] = 1;
        queue.push(ni);
      }
    }
    // Left
    if (c > 0) {
      const ni = idx - 1;
      const nc = board[r]![c - 1];
      if (nc === null) {
        if (!libSeen[ni]) {
          libSeen[ni] = 1;
          liberties.push({ row: r, col: c - 1 });
        }
      } else if (nc === color && !visited[ni]) {
        visited[ni] = 1;
        queue.push(ni);
      }
    }
    // Right
    if (c + 1 < size) {
      const ni = idx + 1;
      const nc = board[r]![c + 1];
      if (nc === null) {
        if (!libSeen[ni]) {
          libSeen[ni] = 1;
          liberties.push({ row: r, col: c + 1 });
        }
      } else if (nc === color && !visited[ni]) {
        visited[ni] = 1;
        queue.push(ni);
      }
    }
  }

  return { color, stones, liberties };
}

/**
 * Single-pass board traversal indexing every connected stone group and mapping
 * every cell to its group ID in O(N^2) time without string keys.
 */
export function indexGroups(board: BoardGrid): IndexedGroups {
  const size = board.length;
  const total = size * size;
  const groupIdByCell = new Int16Array(total);
  groupIdByCell.fill(-1);

  const libStamp = new Int32Array(total);
  const groups: StoneGroup[] = [];
  const queue = new Int32Array(total);
  let stamp = 0;

  for (let startIdx = 0; startIdx < total; startIdx++) {
    if (groupIdByCell[startIdx] !== -1) continue;
    const sr = (startIdx / size) | 0;
    const sc = startIdx - sr * size;
    const color = board[sr]![sc];
    if (!color) continue;

    const gid = groups.length;
    stamp++;
    groupIdByCell[startIdx] = gid;

    let head = 0;
    let tail = 0;
    queue[tail++] = startIdx;

    const stones: Point[] = [];
    const liberties: Point[] = [];

    while (head < tail) {
      const idx = queue[head++]!;
      const r = (idx / size) | 0;
      const c = idx - r * size;
      stones.push({ row: r, col: c });

      if (r > 0) {
        const ni = idx - size;
        const nc = board[r - 1]![c];
        if (nc === null) {
          if (libStamp[ni] !== stamp) {
            libStamp[ni] = stamp;
            liberties.push({ row: r - 1, col: c });
          }
        } else if (nc === color && groupIdByCell[ni] === -1) {
          groupIdByCell[ni] = gid;
          queue[tail++] = ni;
        }
      }
      if (r + 1 < size) {
        const ni = idx + size;
        const nc = board[r + 1]![c];
        if (nc === null) {
          if (libStamp[ni] !== stamp) {
            libStamp[ni] = stamp;
            liberties.push({ row: r + 1, col: c });
          }
        } else if (nc === color && groupIdByCell[ni] === -1) {
          groupIdByCell[ni] = gid;
          queue[tail++] = ni;
        }
      }
      if (c > 0) {
        const ni = idx - 1;
        const nc = board[r]![c - 1];
        if (nc === null) {
          if (libStamp[ni] !== stamp) {
            libStamp[ni] = stamp;
            liberties.push({ row: r, col: c - 1 });
          }
        } else if (nc === color && groupIdByCell[ni] === -1) {
          groupIdByCell[ni] = gid;
          queue[tail++] = ni;
        }
      }
      if (c + 1 < size) {
        const ni = idx + 1;
        const nc = board[r]![c + 1];
        if (nc === null) {
          if (libStamp[ni] !== stamp) {
            libStamp[ni] = stamp;
            liberties.push({ row: r, col: c + 1 });
          }
        } else if (nc === color && groupIdByCell[ni] === -1) {
          groupIdByCell[ni] = gid;
          queue[tail++] = ni;
        }
      }
    }

    groups.push({ color, stones, liberties });
  }

  return { groups, groupIdByCell };
}

/**
 * Returns every distinct connected stone group currently on the board.
 */
export function getAllGroups(board: BoardGrid): StoneGroup[] {
  return indexGroups(board).groups;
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
  const total = size * size;
  const capturedMark = new Uint8Array(total);
  const pr = point.row;
  const pc = point.col;

  // Step 1: Check up to 4 orthogonal opponent neighbors; capture any group with 0 liberties
  const neighborCoords: Array<readonly [number, number]> = [];
  if (pr > 0) neighborCoords.push([pr - 1, pc]);
  if (pr + 1 < size) neighborCoords.push([pr + 1, pc]);
  if (pc > 0) neighborCoords.push([pr, pc - 1]);
  if (pc + 1 < size) neighborCoords.push([pr, pc + 1]);

  for (let i = 0; i < neighborCoords.length; i++) {
    const [nr, nc] = neighborCoords[i]!;
    if (nextBoard[nr]![nc] !== opponent) continue;
    const nIdx = nr * size + nc;
    if (capturedMark[nIdx]) continue;

    const oppGroup = getGroup(nextBoard, { row: nr, col: nc });
    if (oppGroup && oppGroup.liberties.length === 0) {
      for (let s = 0; s < oppGroup.stones.length; s++) {
        const st = oppGroup.stones[s]!;
        const sIdx = st.row * size + st.col;
        if (!capturedMark[sIdx]) {
          capturedMark[sIdx] = 1;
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
    for (let h = state.positionHistory.length - 1; h >= 0; h--) {
      if (state.positionHistory[h] === nextBoardHash) {
        return {
          valid: false,
          error: 'SUPERKO_VIOLATION',
          message: 'Superko rule: This move repeats a previous board position.',
          captured: [],
          nextKoPoint: null,
        };
      }
    }
  } else {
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

  // Step 4: Detect simple Ko point (single-stone capture leaving single-stone group with 1 liberty at captured point)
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
