import { describe, expect, it } from 'vitest';
import {
  createInitialGameState,
  finalizeScoring,
  passTurn,
  playMove,
  replayToMoveIndex,
  resignGame,
  resumeFromScoring,
  toggleDeadStoneGroup,
  undoMove,
} from '../engine';

describe('Go Game Engine — Turn Flow, Pass, Resign, Scoring & Undo', () => {
  it('alternates turns properly and tracks move history & notation', () => {
    let state = createInitialGameState({ size: 19 });
    expect(state.currentTurn).toBe('black');

    const m1 = playMove(state, { row: 3, col: 3 }); // D16
    expect(m1.ok).toBe(true);
    state = m1.state;
    expect(state.currentTurn).toBe('white');
    expect(state.moveHistory[0]?.notation).toBe('D16');

    const m2 = playMove(state, { row: 15, col: 15 }); // Q4
    expect(m2.ok).toBe(true);
    state = m2.state;
    expect(state.currentTurn).toBe('black');
    expect(state.moveHistory[1]?.notation).toBe('Q4');
  });

  it('transitions to scoring on two consecutive passes and supports resume & finalize', () => {
    let state = createInitialGameState({ size: 9 });
    state = playMove(state, { row: 4, col: 4 }).state;
    state = passTurn(state);
    expect(state.status).toBe('playing');
    expect(state.consecutivePasses).toBe(1);

    state = passTurn(state);
    expect(state.status).toBe('scoring');
    expect(state.endReason).toBe('double-pass');

    // Toggle dead stone group on (4,4)
    state = toggleDeadStoneGroup(state, { row: 4, col: 4 });
    expect(state.deadStones).toContain('4,4');

    // Resume play clears dead stones & resets passes
    state = resumeFromScoring(state);
    expect(state.status).toBe('playing');
    expect(state.deadStones.length).toBe(0);

    // Double pass again and finalize
    state = passTurn(passTurn(state));
    state = finalizeScoring(state);
    expect(state.status).toBe('finished');
    expect(state.winner).toBe('black'); // 81 black area vs 7.5 komi
  });

  it('handles resignation cleanly', () => {
    let state = createInitialGameState({ size: 9 });
    state = resignGame(state, 'black');
    expect(state.status).toBe('finished');
    expect(state.endReason).toBe('resignation');
    expect(state.winner).toBe('white');
    expect(state.resignedBy).toBe('black');
  });

  it('restores captures and board cleanly on undo', () => {
    let state = createInitialGameState({ size: 9 });
    state = playMove(state, { row: 0, col: 1 }).state; // B
    state = playMove(state, { row: 0, col: 0 }).state; // W
    state = playMove(state, { row: 1, col: 0 }).state; // B captures W at (0,0)

    expect(state.captures.black).toBe(1);
    expect(state.board[0]![0]).toBeNull();

    const undone = undoMove(state, 1);
    expect(undone.captures.black).toBe(0);
    expect(undone.board[0]![0]).toBe('white');
    expect(undone.board[1]![0]).toBeNull();
    expect(undone.currentTurn).toBe('black');
  });

  it('replays move histories accurately to any index', () => {
    let state = createInitialGameState({ size: 9 });
    state = playMove(state, { row: 4, col: 4 }).state;
    state = playMove(state, { row: 2, col: 2 }).state;
    state = playMove(state, { row: 6, col: 6 }).state;

    const atMove1 = replayToMoveIndex(state.config, state.moveHistory, 1);
    expect(atMove1.board[4]![4]).toBe('black');
    expect(atMove1.board[2]![2]).toBeNull();
    expect(atMove1.moveHistory.length).toBe(1);
  });
});
