import { describe, expect, it } from 'vitest';
import { chooseAIMove } from '../ai';
import { createInitialGameState, playMove } from '../engine';
import { evaluatePlacement } from '../rules';
import type { AIDifficulty } from '../types';

describe('Heuristic Go AI', () => {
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
      const decision = chooseAIMove(state, diff, () => 0.5);
      expect(decision.type).toBe('place');
      expect(decision.point).toBeDefined();
      expect(evaluatePlacement(state, decision.point!, 'black').valid).toBe(true);
    }
  });

  it('captures an opponent stone in atari immediately on intermediate+ difficulty', () => {
    let state = createInitialGameState({ size: 9 });
    // White stone at (4,4) surrounded on 3 sides by Black; only liberty is (4,5)
    state.board[4]![4] = 'white';
    state.board[3]![4] = 'black';
    state.board[5]![4] = 'black';
    state.board[4]![3] = 'black';
    state.currentTurn = 'black';

    const decision = chooseAIMove(state, 'expert', () => 0.5);
    expect(decision.type).toBe('place');
    expect(decision.point).toEqual({ row: 4, col: 5 });
  });

  it('respects Ko restriction and never selects the illegal Ko point', () => {
    let state = createInitialGameState({ size: 9, koRule: 'positional-superko' });
    state.board[3]![4] = 'black';
    state.board[5]![4] = 'black';
    state.board[4]![3] = 'black';
    state.board[4]![4] = 'white';
    state.board[3]![5] = 'white';
    state.board[5]![5] = 'white';
    state.board[4]![6] = 'white';
    state.currentTurn = 'black';

    // Black captures at (4,5) -> sets Ko at (4,4)
    state = playMove(state, { row: 4, col: 5 }).state;
    expect(state.koPoint).toEqual({ row: 4, col: 4 });

    const whiteDecision = chooseAIMove(state, 'expert', () => 0.5);
    if (whiteDecision.type === 'place' && whiteDecision.point) {
      expect(whiteDecision.point).not.toEqual({ row: 4, col: 4 });
      expect(evaluatePlacement(state, whiteDecision.point, 'white').valid).toBe(true);
    }
  });

  it('does not fill its own true eye and passes when only own eyes remain', () => {
    let state = createInitialGameState({ size: 9 });
    // Fill entire 9x9 board with Black except two separate true eyes at (0,0) and (8,8)
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        state.board[r]![c] = 'black';
      }
    }
    state.board[0]![0] = null;
    state.board[8]![8] = null;
    state.currentTurn = 'black';

    const decision = chooseAIMove(state, 'expert', () => 0.5);
    expect(decision.type).toBe('pass');
  });

  it('executes cleanly and rapidly on a 19x19 board', () => {
    const state = createInitialGameState({ size: 19 });
    const start = Date.now();
    const decision = chooseAIMove(state, 'expert', () => 0.5);
    const elapsed = Date.now() - start;

    expect(decision.type).toBe('place');
    expect(decision.point).toBeDefined();
    expect(evaluatePlacement(state, decision.point!, 'black').valid).toBe(true);
    expect(elapsed).toBeLessThan(500);
  });
});
