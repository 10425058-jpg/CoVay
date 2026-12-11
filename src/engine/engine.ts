import {
  cloneBoard,
  createBoard,
  formatNotation,
  hashBoard,
  isOnBoard,
  opponentOf,
  pointKey,
} from './board';
import { evaluatePlacement, getGroup } from './rules';
import { calculateScore } from './scoring';
import type {
  GameConfig,
  GameState,
  MoveRecord,
  MoveResult,
  Point,
  StoneColor,
} from './types';

export const DEFAULT_GAME_CONFIG: GameConfig = {
  size: 19,
  ruleSet: 'chinese',
  koRule: 'positional-superko',
  komi: 7.5,
};

export function createInitialGameState(partialConfig?: Partial<GameConfig>): GameState {
  const ruleSet = partialConfig?.ruleSet ?? DEFAULT_GAME_CONFIG.ruleSet;
  const defaultKomi = ruleSet === 'chinese' ? 7.5 : 6.5;
  const config: GameConfig = {
    size: partialConfig?.size ?? DEFAULT_GAME_CONFIG.size,
    ruleSet,
    koRule: partialConfig?.koRule ?? DEFAULT_GAME_CONFIG.koRule,
    komi: partialConfig?.komi ?? defaultKomi,
    handicap: partialConfig?.handicap,
  };

  const board = createBoard(config.size);
  return {
    config,
    board,
    currentTurn: 'black',
    captures: { black: 0, white: 0 },
    consecutivePasses: 0,
    moveHistory: [],
    lastMove: null,
    koPoint: null,
    positionHistory: [hashBoard(board)],
    status: 'playing',
    endReason: null,
    winner: null,
    resignedBy: null,
    deadStones: [],
  };
}

/**
 * Plays a stone at `point` for `state.currentTurn`.
 * Returns a pure `MoveResult` containing the updated immutable `GameState`.
 */
export function playMove(state: GameState, point: Point): MoveResult {
  const evalResult = evaluatePlacement(state, point, state.currentTurn);
  if (!evalResult.valid || !evalResult.nextBoard || !evalResult.nextBoardHash) {
    return {
      ok: false,
      error: evalResult.error,
      message: evalResult.message,
      state,
      captured: [],
    };
  }

  const color = state.currentTurn;
  const record: MoveRecord = {
    moveNumber: state.moveHistory.length + 1,
    color,
    type: 'place',
    point: { row: point.row, col: point.col },
    captured: evalResult.captured,
    timestamp: Date.now(),
    notation: formatNotation(state.config.size, point),
  };

  const nextState: GameState = {
    ...state,
    board: evalResult.nextBoard,
    currentTurn: opponentOf(color),
    captures: {
      ...state.captures,
      [color]: state.captures[color] + evalResult.captured.length,
    },
    consecutivePasses: 0,
    moveHistory: [...state.moveHistory, record],
    lastMove: record,
    koPoint: evalResult.nextKoPoint,
    positionHistory: [...state.positionHistory, evalResult.nextBoardHash],
  };

  return {
    ok: true,
    state: nextState,
    captured: evalResult.captured,
  };
}

/**
 * Current player passes their turn.
 * Two consecutive passes transition the match into 'scoring' phase for territory & dead stone verification.
 */
export function passTurn(state: GameState): GameState {
  if (state.status !== 'playing') return state;

  const color = state.currentTurn;
  const record: MoveRecord = {
    moveNumber: state.moveHistory.length + 1,
    color,
    type: 'pass',
    captured: [],
    timestamp: Date.now(),
    notation: 'PASS',
  };

  const consecutivePasses = state.consecutivePasses + 1;
  const nextStatus = consecutivePasses >= 2 ? 'scoring' : 'playing';

  return {
    ...state,
    currentTurn: opponentOf(color),
    consecutivePasses,
    moveHistory: [...state.moveHistory, record],
    lastMove: record,
    koPoint: null,
    status: nextStatus,
    endReason: nextStatus === 'scoring' ? 'double-pass' : null,
  };
}

/**
 * Toggles dead-stone marking for the entire connected group containing `point` during scoring review.
 */
export function toggleDeadStoneGroup(state: GameState, point: Point): GameState {
  if (state.status !== 'scoring') return state;
  const group = getGroup(state.board, point);
  if (!group) return state;

  const deadSet = new Set(state.deadStones);
  const clickedKey = pointKey(point);
  const shouldMarkDead = !deadSet.has(clickedKey);

  for (const st of group.stones) {
    const key = pointKey(st);
    if (shouldMarkDead) deadSet.add(key);
    else deadSet.delete(key);
  }

  return {
    ...state,
    deadStones: Array.from(deadSet),
  };
}

/**
 * Finalizes scoring after double-pass (or manual score finish), locking the winner.
 */
export function finalizeScoring(state: GameState): GameState {
  const score = calculateScore(state.board, state.captures, state.config, state.deadStones);
  return {
    ...state,
    status: 'finished',
    endReason: state.endReason ?? 'double-pass',
    winner: score.winner,
  };
}

/**
 * Resumes playing from scoring review if players wish to resolve unsettled borders.
 */
export function resumeFromScoring(state: GameState): GameState {
  if (state.status !== 'scoring') return state;
  return {
    ...state,
    status: 'playing',
    consecutivePasses: 0,
    endReason: null,
    deadStones: [],
  };
}

/**
 * Resigns the game for `color` (defaults to currentTurn).
 */
export function resignGame(state: GameState, color: StoneColor = state.currentTurn): GameState {
  if (state.status === 'finished') return state;

  const record: MoveRecord = {
    moveNumber: state.moveHistory.length + 1,
    color,
    type: 'resign',
    captured: [],
    timestamp: Date.now(),
    notation: 'RESIGN',
  };

  return {
    ...state,
    moveHistory: [...state.moveHistory, record],
    lastMove: record,
    status: 'finished',
    endReason: 'resignation',
    winner: opponentOf(color),
    resignedBy: color,
  };
}

/**
 * Replays moves cleanly from the initial board to undo `steps` plies
 * while guaranteeing exact board hash history, Ko state, and capture counts.
 */
export function undoMove(state: GameState, steps = 1): GameState {
  if (state.moveHistory.length === 0 || steps <= 0) return state;
  const targetCount = Math.max(0, state.moveHistory.length - steps);
  const keptMoves = state.moveHistory.slice(0, targetCount);

  let rebuilt = createInitialGameState(state.config);
  for (const mv of keptMoves) {
    if (mv.type === 'place' && mv.point) {
      const res = playMove(rebuilt, mv.point);
      if (res.ok) rebuilt = res.state;
    } else if (mv.type === 'pass') {
      rebuilt = passTurn(rebuilt);
    }
  }
  return rebuilt;
}

/**
 * Reconstructs a board position at a specific move index (for Replay Records).
 */
export function replayToMoveIndex(
  config: Partial<GameConfig>,
  moves: ReadonlyArray<MoveRecord>,
  upToCount: number
): GameState {
  let state = createInitialGameState(config);
  const clamped = Math.max(0, Math.min(upToCount, moves.length));
  for (let i = 0; i < clamped; i++) {
    const mv = moves[i]!;
    if (mv.type === 'place' && mv.point) {
      const res = playMove(state, mv.point);
      if (res.ok) state = res.state;
    } else if (mv.type === 'pass') {
      state = passTurn(state);
    } else if (mv.type === 'resign') {
      state = resignGame(state, mv.color);
    }
  }
  return state;
}

/**
 * Practice Mode helper: freely place or remove a stone on the board without turn/rule restrictions.
 */
export function setPracticeStone(
  state: GameState,
  point: Point,
  stone: StoneColor | null
): GameState {
  if (!isOnBoard(state.config.size, point)) return state;
  const nextBoard = cloneBoard(state.board);
  nextBoard[point.row]![point.col] = stone;
  return {
    ...state,
    board: nextBoard,
    koPoint: null,
    positionHistory: [hashBoard(nextBoard)],
    status: 'playing',
  };
}
