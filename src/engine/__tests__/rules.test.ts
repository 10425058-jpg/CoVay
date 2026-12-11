import { describe, expect, it } from 'vitest';
import { createBoard } from '../board';
import { createInitialGameState, passTurn, playMove } from '../engine';
import { evaluatePlacement, getGroup, getLegalMoves } from '../rules';
import type { BoardSize, GameState, Point } from '../types';

function playSequence(
  size: BoardSize,
  moves: Array<Point | 'pass'>,
  koRule: 'simple' | 'positional-superko' = 'positional-superko'
): GameState {
  let state = createInitialGameState({ size, koRule });
  for (const m of moves) {
    if (m === 'pass') {
      state = passTurn(state);
    } else {
      const res = playMove(state, m);
      if (!res.ok) {
        throw new Error(`Unexpected illegal move at (${m.row},${m.col}): ${res.error}`);
      }
      state = res.state;
    }
  }
  return state;
}

describe('Go Rules — Groups, Liberties & Connectivity', () => {
  it('supports 9x9, 13x13, and 19x19 board creation', () => {
    expect(createBoard(9).length).toBe(9);
    expect(createBoard(13).length).toBe(13);
    expect(createBoard(19).length).toBe(19);
    expect(createBoard(19)[0]?.length).toBe(19);
  });

  it('counts liberties accurately for center (4), edge (3), and corner (2)', () => {
    const board = createBoard(9);
    board[4]![4] = 'black'; // center
    board[0]![4] = 'white'; // edge
    board[0]![0] = 'black'; // corner

    expect(getGroup(board, { row: 4, col: 4 })?.liberties.length).toBe(4);
    expect(getGroup(board, { row: 0, col: 4 })?.liberties.length).toBe(3);
    expect(getGroup(board, { row: 0, col: 0 })?.liberties.length).toBe(2);
  });

  it('does NOT connect diagonal stones', () => {
    const board = createBoard(9);
    board[3]![3] = 'black';
    board[4]![4] = 'black';

    const g1 = getGroup(board, { row: 3, col: 3 });
    const g2 = getGroup(board, { row: 4, col: 4 });
    expect(g1?.stones.length).toBe(1);
    expect(g2?.stones.length).toBe(1);
  });

  it('connects orthogonal stones into a shared-liberty group without double counting', () => {
    const board = createBoard(9);
    // 2x2 square of black stones in center -> 8 shared liberties
    board[3]![3] = 'black';
    board[3]![4] = 'black';
    board[4]![3] = 'black';
    board[4]![4] = 'black';

    const group = getGroup(board, { row: 3, col: 3 });
    expect(group?.stones.length).toBe(4);
    expect(group?.liberties.length).toBe(8);
  });
});

describe('Go Rules — Captures, Suicide, Ko & Superko', () => {
  it('captures a single surrounded center stone', () => {
    const state = playSequence(9, [
      { row: 4, col: 3 }, // B
      { row: 4, col: 4 }, // W (target)
      { row: 4, col: 5 }, // B
      { row: 0, col: 0 }, // W elsewhere
      { row: 3, col: 4 }, // B
      { row: 0, col: 1 }, // W elsewhere
      { row: 5, col: 4 }, // B captures (4,4)
    ]);

    expect(state.board[4]![4]).toBeNull();
    expect(state.captures.black).toBe(1);
    expect(state.lastMove?.captured).toEqual([{ row: 4, col: 4 }]);
  });

  it('captures a corner group correctly', () => {
    const state = playSequence(9, [
      { row: 0, col: 1 }, // B
      { row: 0, col: 0 }, // W corner
      { row: 1, col: 0 }, // B captures corner W
    ]);

    expect(state.board[0]![0]).toBeNull();
    expect(state.captures.black).toBe(1);
  });

  it('captures multiple separate opponent groups with a single stone', () => {
    // Set up two separate white stones at (0,0) and (0,2), surrounded except at (0,1)
    let state = createInitialGameState({ size: 9 });
    state.board[0]![0] = 'white';
    state.board[1]![0] = 'black';
    state.board[0]![2] = 'white';
    state.board[1]![2] = 'black';
    state.board[0]![3] = 'black';
    state.currentTurn = 'black';

    const res = playMove(state, { row: 0, col: 1 });
    expect(res.ok).toBe(true);
    expect(res.captured.length).toBe(2);
    expect(res.state.board[0]![0]).toBeNull();
    expect(res.state.board[0]![2]).toBeNull();
    expect(res.state.board[0]![1]).toBe('black');
    expect(res.state.captures.black).toBe(2);
  });

  it('prevents single-stone suicide', () => {
    let state = createInitialGameState({ size: 9 });
    // Surround (0,0) with black stones
    state.board[0]![1] = 'black';
    state.board[1]![0] = 'black';
    state.currentTurn = 'white';

    const res = playMove(state, { row: 0, col: 0 });
    expect(res.ok).toBe(false);
    expect(res.error).toBe('SUICIDE');
  });

  it('prevents multi-stone group suicide', () => {
    let state = createInitialGameState({ size: 9 });
    // White stone at (0,0); black surrounds (0,1) and (1,0) except (0,1) is empty surrounded by black
    state.board[0]![0] = 'white';
    state.board[1]![0] = 'black';
    state.board[1]![1] = 'black';
    state.board[0]![2] = 'black';
    state.currentTurn = 'white';

    // White playing (0,1) leaves the 2-stone white group with 0 liberties and captures nothing -> SUICIDE
    const res = playMove(state, { row: 0, col: 1 });
    expect(res.ok).toBe(false);
    expect(res.error).toBe('SUICIDE');
  });

  it('allows playing into a zero-liberty intersection when it captures opponent stones', () => {
    let state = createInitialGameState({ size: 9 });
    // Black stone at (0,1) and (1,0) have only 1 liberty at (0,0) because White surrounds them
    state.board[0]![1] = 'black';
    state.board[1]![0] = 'black';
    state.board[0]![2] = 'white';
    state.board[1]![1] = 'white';
    state.board[2]![0] = 'white';
    state.currentTurn = 'white';

    // White plays (0,0) -> captures both black stones at (0,1) and (1,0) -> LEGAL!
    const res = playMove(state, { row: 0, col: 0 });
    expect(res.ok).toBe(true);
    expect(res.captured.length).toBe(2);
    expect(res.state.board[0]![0]).toBe('white');
    expect(res.state.board[0]![1]).toBeNull();
    expect(res.state.board[1]![0]).toBeNull();
  });

  it('enforces Simple Ko and allows recapture after playing elsewhere', () => {
    // Classic Ko shape around (4,4) and (4,5):
    // Black at (3,4), (5,4), (4,3) and (4,5) -> wait:
    // Black surrounds (4,4): (3,4), (5,4), (4,3)
    // White surrounds (4,5): (3,5), (5,5), (4,6) and occupies (4,4)
    let state = createInitialGameState({ size: 9, koRule: 'simple' });
    state.board[3]![4] = 'black';
    state.board[5]![4] = 'black';
    state.board[4]![3] = 'black';
    state.board[4]![4] = 'white';

    state.board[3]![5] = 'white';
    state.board[5]![5] = 'white';
    state.board[4]![6] = 'white';
    state.currentTurn = 'black';

    // Black plays (4,5) capturing White at (4,4) -> sets Ko at (4,4)
    const capRes = playMove(state, { row: 4, col: 5 });
    expect(capRes.ok).toBe(true);
    expect(capRes.captured).toEqual([{ row: 4, col: 4 }]);
    expect(capRes.state.koPoint).toEqual({ row: 4, col: 4 });

    // Immediate White recapture at (4,4) must be blocked by KO_VIOLATION
    const illegalKo = playMove(capRes.state, { row: 4, col: 4 });
    expect(illegalKo.ok).toBe(false);
    expect(illegalKo.error).toBe('KO_VIOLATION');

    // White plays a ko threat elsewhere, Black answers elsewhere, then White CAN recapture (4,4)
    const wThreat = playMove(capRes.state, { row: 0, col: 0 });
    expect(wThreat.ok).toBe(true);
    expect(wThreat.state.koPoint).toBeNull();

    const bAnswer = playMove(wThreat.state, { row: 8, col: 8 });
    expect(bAnswer.ok).toBe(true);

    const wRecapture = playMove(bAnswer.state, { row: 4, col: 4 });
    expect(wRecapture.ok).toBe(true);
    expect(wRecapture.captured).toEqual([{ row: 4, col: 5 }]);
  });

  it('enforces Positional Superko against historical board repetition', () => {
    // Construct a state where a legal move would recreate an earlier board position in positionHistory
    let state = createInitialGameState({ size: 9, koRule: 'positional-superko' });
    // Play a stone at (0,0) as Black, then capture it with White at (0,1) and (1,0)
    // Wait: simpler direct cycle test using snapback/ko with pass:
    state.board[3]![4] = 'black';
    state.board[5]![4] = 'black';
    state.board[4]![3] = 'black';
    state.board[4]![4] = 'white';
    state.board[3]![5] = 'white';
    state.board[5]![5] = 'white';
    state.board[4]![6] = 'white';
    state.currentTurn = 'black';

    // Snapshot starting position into positionHistory
    const beforeCap = playMove(state, { row: 4, col: 5 });
    expect(beforeCap.ok).toBe(true);
    // Inject the pre-capture board hash into positionHistory and pass to clear simple koPoint
    const preCapHash = state.board
      .map((r) => r.map((c) => (c === 'black' ? 'B' : c === 'white' ? 'W' : '.')).join(''))
      .join('/');

    let next = passTurn(beforeCap.state); // White passes (clears koPoint)
    // Now force White to play (4,4) (which recreates preCapHash without immediate koPoint!)
    next = {
      ...next,
      currentTurn: 'white',
      positionHistory: [...next.positionHistory, preCapHash],
    };

    const evalRes = evaluatePlacement(next, { row: 4, col: 4 }, 'white');
    expect(evalRes.valid).toBe(false);
    expect(evalRes.error).toBe('SUPERKO_VIOLATION');
  });

  it('rejects duplicate placement on occupied intersections', () => {
    const state = playSequence(9, [{ row: 4, col: 4 }]);
    const res = playMove(state, { row: 4, col: 4 });
    expect(res.ok).toBe(false);
    expect(res.error).toBe('OCCUPIED');
  });

  it('generates exact legal move counts on an empty 9x9 board', () => {
    const state = createInitialGameState({ size: 9 });
    expect(getLegalMoves(state, 'black').length).toBe(81);
  });
});
