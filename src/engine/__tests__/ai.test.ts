import { describe, expect, it } from 'vitest';
import {
  chooseAIMove,
  evaluateBoardPosition,
  isSnapbackMove,
  readLadder,
} from '../ai';
import { createInitialGameState, passTurn, playMove } from '../engine';
import { evaluatePlacement } from '../rules';
import type { AIDifficulty, GameState } from '../types';

/** Deterministic linear congruential generator for reproducible AI tests */
function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Smart Go AI — Legality, Captures & Atari Decisions', () => {
  it('always returns a legal move across all 5 difficulty levels', () => {
    const difficulties: AIDifficulty[] = [
      'beginner',
      'easy',
      'intermediate',
      'advanced',
      'expert',
    ];
    const state = createInitialGameState({ size: 9 });

    for (const diff of difficulties) {
      const decision = chooseAIMove(state, diff, createSeededRng(42));
      expect(decision.type).toBe('place');
      expect(decision.point).toBeDefined();
      expect(evaluatePlacement(state, decision.point!, 'black').valid).toBe(true);
    }
  });

  it('captures an opponent stone in atari immediately', () => {
    const state = createInitialGameState({ size: 9 });
    // White stone at (4,4) surrounded on 3 sides by Black; only liberty is (4,5)
    state.board[4]![4] = 'white';
    state.board[3]![4] = 'black';
    state.board[5]![4] = 'black';
    state.board[4]![3] = 'black';
    state.currentTurn = 'black';

    const decision = chooseAIMove(state, 'expert', createSeededRng(1));
    expect(decision.type).toBe('place');
    expect(decision.point).toEqual({ row: 4, col: 5 });
  });

  it('prefers a multi-stone capture over a single-stone capture', () => {
    const state = createInitialGameState({ size: 9 });
    // Single White stone in atari at (0,0) -> liberty (0,1)
    state.board[0]![0] = 'white';
    state.board[1]![0] = 'black';

    // Three-stone White group in atari at (4,4), (4,5), (4,6) -> sole liberty (4,7)
    state.board[4]![4] = 'white';
    state.board[4]![5] = 'white';
    state.board[4]![6] = 'white';
    state.board[3]![4] = 'black';
    state.board[3]![5] = 'black';
    state.board[3]![6] = 'black';
    state.board[5]![4] = 'black';
    state.board[5]![5] = 'black';
    state.board[5]![6] = 'black';
    state.board[4]![3] = 'black';
    state.currentTurn = 'black';

    const decision = chooseAIMove(state, 'expert', createSeededRng(1));
    expect(decision.type).toBe('place');
    expect(decision.point).toEqual({ row: 4, col: 7 });
  });

  it('escapes atari to save an endangered friendly group when escape gives liberties', () => {
    const state = createInitialGameState({ size: 9 });
    // Two Black stones at (4,4) and (4,5) in atari with sole liberty at (4,6) (open space -> 3 liberties!)
    state.board[4]![4] = 'black';
    state.board[4]![5] = 'black';
    state.board[3]![4] = 'white';
    state.board[3]![5] = 'white';
    state.board[5]![4] = 'white';
    state.board[5]![5] = 'white';
    state.board[4]![3] = 'white';
    state.currentTurn = 'black';

    const decision = chooseAIMove(state, 'expert', createSeededRng(1));
    expect(decision.type).toBe('place');
    expect(decision.point).toEqual({ row: 4, col: 6 });
  });

  it('avoids self-atari when safe alternatives exist', () => {
    const state = createInitialGameState({ size: 9 });
    // White surrounds (0,1) and (1,0) partially so playing (0,0) would be a self-atari?
    // Make (0,1) empty with White at (0,2), (1,1) and Black at (0,0) would have 0 libs (suicide);
    // Instead make (0,0) have 1 liberty at (0,1) with White at (1,0) -> playing (0,0) is self-atari!
    state.board[1]![0] = 'white';
    state.board[1]![1] = 'white';
    state.board[0]![2] = 'white';
    // Playing (0,0) leaves Black with 1 liberty at (0,1) (self-atari)
    // Playing (0,1) leaves Black with 1 liberty at (0,0) (self-atari)
    state.currentTurn = 'black';

    const decision = chooseAIMove(state, 'intermediate', createSeededRng(7));
    expect(decision.type).toBe('place');
    expect(decision.point).not.toEqual({ row: 0, col: 0 });
    expect(decision.point).not.toEqual({ row: 0, col: 1 });
  });
});

describe('Smart Go AI — Ladders, Ladder Breakers, Snapbacks, Connections & Cuts', () => {
  it('reads a working corner-ward ladder as captured and detects when a ladder breaker breaks it', () => {
    // Classic ladder setup on 9x9:
    // White stone at (2,2), surrounded on top (1,2) and left (2,1) by Black -> 2 liberties: (2,3) and (3,2)
    // Additional Black stone at (3,1) guides ladder diagonally down-right toward the edge.
    const state = createInitialGameState({ size: 9 });
    state.board[2]![2] = 'white';
    state.board[1]![2] = 'black';
    state.board[2]![1] = 'black';
    state.board[3]![1] = 'black';

    const working = readLadder(state.board, { row: 2, col: 2 }, true);
    expect(working.captured).toBe(true);
    expect(working.winningMove).toBeDefined();

    // Now place a White ladder-breaker stone along the diagonal path at (5,5)
    state.board[5]![5] = 'white';
    const broken = readLadder(state.board, { row: 2, col: 2 }, true);
    expect(broken.captured).toBe(false);
  });

  it('refuses to extend a stone trapped in a losing ladder and chooses a ladder attack when favorable', () => {
    // Working ladder attack for Black against White stone at (2,2)
    const atkState = createInitialGameState({ size: 9 });
    atkState.board[2]![2] = 'white';
    atkState.board[1]![2] = 'black';
    atkState.board[2]![1] = 'black';
    atkState.board[3]![1] = 'black';
    atkState.currentTurn = 'black';

    const atkMove = chooseAIMove(atkState, 'expert', createSeededRng(1));
    expect(atkMove.type).toBe('place');
    // Winning ladder attack is one of White's two liberties: (2,3) or (3,2)
    const isLadderLiberty =
      (atkMove.point?.row === 2 && atkMove.point?.col === 3) ||
      (atkMove.point?.row === 3 && atkMove.point?.col === 2);
    expect(isLadderLiberty).toBe(true);

    // Now White is in atari inside a dead ladder at (2,2) after Black plays (2,3):
    // White's sole liberty is (3,2), which still gets captured in the ladder.
    // Expert White must NOT throw another stone away at (3,2) when open board / ladder breaker exists!
    const defState = playMove(atkState, { row: 2, col: 3 }).state;
    const defMove = chooseAIMove(defState, 'expert', createSeededRng(1));
    expect(defMove.type).toBe('place');
    expect(defMove.point).not.toEqual({ row: 3, col: 2 });
  });

  it('avoids unnecessary moves inside its own secured territory when open contested space exists', () => {
    const state = createInitialGameState({ size: 9 });
    // Black has a completely secured small 2x2 corner territory at (0,0),(0,1),(1,0),(1,1)
    state.board[0]![2] = 'black';
    state.board[1]![2] = 'black';
    state.board[2]![2] = 'black';
    state.board[2]![1] = 'black';
    state.board[2]![0] = 'black';
    // White has stones on the opposite side of the board
    state.board[6]![6] = 'white';
    state.board[6]![5] = 'white';
    state.currentTurn = 'black';

    const decision = chooseAIMove(state, 'expert', createSeededRng(1));
    expect(decision.type).toBe('place');
    const inOwnCorner =
      decision.point !== undefined && decision.point.row <= 1 && decision.point.col <= 1;
    expect(inOwnCorner).toBe(false);
  });

  it('recognizes and plays a Snapback tesuji instead of rejecting it as self-atari', () => {
    // Corner snapback setup on 9x9:
    // White stones at (0,1) and (1,0) have liberties at (0,0) and (0,2)? Let's build exact textbook snapback:
    // White stones: (0,1), (1,1), (1,2) -> connected 3-stone White group? Wait:
    // Exact 3-stone corner snapback:
    // White at (0,1), (1,0), (1,1) — wait: let's make White at (0,2), (1,1), (1,2):
    //   col:  0  1  2  3
    // row 0:  .  .  W  B
    // row 1:  B  W  W  B
    // row 2:  .  B  B  .
    // Check White group {(0,2), (1,1), (1,2)}:
    //   Neighbors: (0,1)=empty, (0,3)=B, (1,0)=B, (1,3)=B, (2,1)=B, (2,2)=B!
    //   Wait — if (0,1) is White's ONLY liberty, Black captures directly at (0,1)!
    // For a TRUE snapback (throw-in at (0,1), White captures at (0,0), Black recaptures at (0,1)):
    //   col:  0  1  2  3
    // row 0:  .  .  W  B
    // row 1:  W  B  W  B
    // row 2:  B  B  B  .
    // Let's trace!
    //   White group A = {(1,0)} has 1 liberty at (0,0) -> wait, Black at (1,1) blocks (1,0).
    // Even cleaner textbook snapback:
    //   col:  0  1  2  3
    // row 0:  .  .  W  B
    // row 1:  B  W  W  B
    // row 2:  .  B  B  .
    // Add White at (0,0) and make (0,1) empty? No, if (0,0) is empty:
    // Wait: White at (0,1), (1,2), (0,2) with (0,0) empty and (1,0)=B, (1,1)=B, (0,3)=B, (1,3)=B, (2,2)=B:
    //   Let's check White group {(0,1),(0,2),(1,2)}:
    //   Liberties: ONLY (0,0)! Wait, we want White to have 2 liberties? No:
    //   In a snapback:
    //   White group W has 2 liberties: L1=(0,0) and L2=(0,1)?
    //   Wait: if Black plays L2=(0,1), W is reduced to 1 liberty L1=(0,0), AND Black's single stone at (0,1) has 1 liberty L1=(0,0)!
    //   Let's verify!
    //   col:  0  1  2  3
    // row 0:  .  .  W  B
    // row 1:  W  .  W  B  <- no, (1,1) should be W!
    // Try:
    //   col:  0  1  2  3
    // row 0:  .  .  W  B
    // row 1:  B  W  W  B
    // row 2:  B  B  B  .
    // Wait: here White={(0,2),(1,1),(1,2)} has ONLY 1 liberty (0,1)!
    // Make (0,0) a liberty of White too by placing White at (1,0) and Black at (2,0)!
    //   col:  0  1  2  3
    // row 0:  .  .  W  B
    // row 1:  W  W  W  B
    // row 2:  B  B  B  .
    // CHECK THIS!!
    // White group = {(1,0), (1,1), (1,2), (0,2)} (4 stones!).
    // Liberties of White = {(0,0), (0,1)} (2 liberties!).
    // Now Black throws in at (0,1)!
    //   - Black stone at (0,1) has neighbors: (0,0)=empty, (0,2)=W, (1,1)=W -> 1 liberty at (0,0)!
    //   - White group now has 1 liberty at (0,0)!
    //   - White captures Black's single stone by playing (0,0):
    //       Now White group = {(0,0),(1,0),(1,1),(1,2),(0,2)} (5 stones!)
    //       White's ONLY liberty is (0,1)!
    //   - Black IMMEDIATELY plays (0,1) and captures all 5 White stones! (NOT Ko because 5 stones > 1!)
    const state = createInitialGameState({ size: 9 });
    state.board[0]![2] = 'white';
    state.board[1]![0] = 'white';
    state.board[1]![1] = 'white';
    state.board[1]![2] = 'white';

    state.board[0]![3] = 'black';
    state.board[1]![3] = 'black';
    state.board[2]![0] = 'black';
    state.board[2]![1] = 'black';
    state.board[2]![2] = 'black';
    state.currentTurn = 'black';

    const snapCheck = isSnapbackMove(state, { row: 0, col: 1 }, 'black');
    expect(snapCheck.isSnapback).toBe(true);
    expect(snapCheck.targetStones).toBe(5);

    const decision = chooseAIMove(state, 'expert', createSeededRng(1));
    expect(decision.type).toBe('place');
    expect(decision.point).toEqual({ row: 0, col: 1 });
  });

  it('connects separated weak friendly groups when threatened', () => {
    const state = createInitialGameState({ size: 9 });
    // Two weak Black groups separated by (4,4) with White pressing from above & below
    state.board[4]![3] = 'black';
    state.board[4]![2] = 'black';
    state.board[3]![3] = 'white';
    state.board[5]![3] = 'white';

    state.board[4]![5] = 'black';
    state.board[4]![6] = 'black';
    state.board[3]![5] = 'white';
    state.board[5]![5] = 'white';
    state.board[3]![4] = 'white'; // White threatening to cut at (4,4)
    state.currentTurn = 'black';

    const decision = chooseAIMove(state, 'expert', createSeededRng(1));
    expect(decision.type).toBe('place');
    expect(decision.point).toEqual({ row: 4, col: 4 });
  });

  it('cuts separated opponent groups and recognizes double-atari', () => {
    const state = createInitialGameState({ size: 9 });
    // Two White stones at (3,4) and (4,3) each having 2 liberties, sharing liberty (4,4) ->
    // Playing (4,4) puts BOTH White stones into atari simultaneously (double-atari)!
    state.board[3]![4] = 'white';
    state.board[2]![4] = 'black';
    state.board[3]![3] = 'black';

    state.board[4]![3] = 'white';
    state.board[4]![2] = 'black';
    state.board[5]![3] = 'black';

    state.currentTurn = 'black';
    const decision = chooseAIMove(state, 'expert', createSeededRng(1));
    expect(decision.type).toBe('place');
    expect(decision.point).toEqual({ row: 4, col: 4 });
  });
});

describe('Smart Go AI — Ko, Endgame Passing & Difficulty Differentiation', () => {
  it('strictly respects Ko and Superko restrictions', () => {
    let state = createInitialGameState({ size: 9, koRule: 'positional-superko' });
    state.board[3]![4] = 'black';
    state.board[5]![4] = 'black';
    state.board[4]![3] = 'black';
    state.board[4]![4] = 'white';
    state.board[3]![5] = 'white';
    state.board[5]![5] = 'white';
    state.board[4]![6] = 'white';
    state.currentTurn = 'black';

    state = playMove(state, { row: 4, col: 5 }).state;
    expect(state.koPoint).toEqual({ row: 4, col: 4 });

    for (const diff of ['beginner', 'intermediate', 'expert'] as AIDifficulty[]) {
      const whiteDecision = chooseAIMove(state, diff, createSeededRng(12));
      if (whiteDecision.type === 'place' && whiteDecision.point) {
        expect(whiteDecision.point).not.toEqual({ row: 4, col: 4 });
        expect(evaluatePlacement(state, whiteDecision.point, 'white').valid).toBe(true);
      }
    }
  });

  it('passes cleanly in endgame when only own eyes or secured territory remain', () => {
    const state = createInitialGameState({ size: 9 });
    // Entire board settled: left half Black wall on col 3, right half White wall on col 5,
    // col 4 filled with alternating stones so no dame remain, leaving only secured territory.
    for (let r = 0; r < 9; r++) {
      state.board[r]![2] = 'black';
      state.board[r]![3] = 'black';
      state.board[r]![4] = r % 2 === 0 ? 'black' : 'white';
      state.board[r]![5] = 'white';
      state.board[r]![6] = 'white';
    }
    // Give each side eyes on cols 0..1 and 7..8 so every empty space is strictly own secured territory
    for (let r = 0; r < 9; r++) {
      if (r !== 1 && r !== 7) {
        state.board[r]![0] = 'black';
        state.board[r]![1] = 'black';
        state.board[r]![7] = 'white';
        state.board[r]![8] = 'white';
      }
    }
    // Simulate opponent having passed in a settled endgame
    const afterPass: GameState = passTurn(state);
    const decision = chooseAIMove(afterPass, 'expert', createSeededRng(1));
    expect(decision.type).toBe('pass');
  });

  it('produces meaningfully different behavior between Beginner and Expert', () => {
    // Tactical snapback position: Expert deterministically finds (0,1),
    // while Beginner (which skips snapback reading and uses broad noisy pool) misses it across seeded runs.
    const state = createInitialGameState({ size: 9 });
    state.board[0]![2] = 'white';
    state.board[1]![0] = 'white';
    state.board[1]![1] = 'white';
    state.board[1]![2] = 'white';
    state.board[0]![3] = 'black';
    state.board[1]![3] = 'black';
    state.board[2]![0] = 'black';
    state.board[2]![1] = 'black';
    state.board[2]![2] = 'black';
    state.currentTurn = 'black';

    const expertMove = chooseAIMove(state, 'expert', createSeededRng(1));
    expect(expertMove.point).toEqual({ row: 0, col: 1 });

    // Run Beginner with several seeds — it treats (0,1) as a self-atari and picks other moves
    let beginnerFoundSnapback = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const m = chooseAIMove(state, 'beginner', createSeededRng(seed * 97));
      if (m.point?.row === 0 && m.point?.col === 1) beginnerFoundSnapback++;
    }
    expect(beginnerFoundSnapback).toBe(0);
  });

  it('evaluates board position consistently with captures and material', () => {
    const state = createInitialGameState({ size: 9, komi: 6.5 });
    state.board[3]![3] = 'black';
    state.board[3]![4] = 'black';
    state.board[4]![3] = 'black';
    state.captures.black = 3;

    const blackEval = evaluateBoardPosition(state, 'black');
    const whiteEval = evaluateBoardPosition(state, 'white');
    expect(blackEval).toBeGreaterThan(0);
    expect(blackEval).toBeCloseTo(-whiteEval, 4);
  });

  it('executes rapidly on a 19x19 midgame board even at Expert difficulty', () => {
    let state = createInitialGameState({ size: 19 });
    const openingMoves = [
      { row: 3, col: 3 },
      { row: 15, col: 15 },
      { row: 3, col: 15 },
      { row: 15, col: 3 },
      { row: 5, col: 3 },
      { row: 13, col: 15 },
      { row: 3, col: 5 },
      { row: 15, col: 13 },
      { row: 9, col: 3 },
      { row: 9, col: 15 },
    ];
    for (const pt of openingMoves) {
      state = playMove(state, pt).state;
    }

    const start = Date.now();
    const decision = chooseAIMove(state, 'expert', createSeededRng(1));
    const elapsed = Date.now() - start;

    expect(decision.type).toBe('place');
    expect(decision.point).toBeDefined();
    expect(evaluatePlacement(state, decision.point!, state.currentTurn).valid).toBe(true);
    expect(elapsed).toBeLessThan(800);
  });
});
