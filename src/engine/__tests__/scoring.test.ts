import { describe, expect, it } from 'vitest';
import { createBoard } from '../board';
import { calculateScore } from '../scoring';
import type { GameConfig } from '../types';

describe('Go Scoring — Chinese Area vs Japanese Territory Scoring', () => {
  it('treats an empty board as neutral (0 territory each) with komi deciding winner', () => {
    const board = createBoard(9);
    const config: GameConfig = {
      size: 9,
      ruleSet: 'chinese',
      koRule: 'positional-superko',
      komi: 7.5,
    };
    const score = calculateScore(board, { black: 0, white: 0 }, config);
    expect(score.blackTerritory).toBe(0);
    expect(score.whiteTerritory).toBe(0);
    expect(score.territory.neutral.length).toBe(81);
    expect(score.blackTotal).toBe(0);
    expect(score.whiteTotal).toBe(7.5);
    expect(score.winner).toBe('white');
    expect(score.margin).toBe(7.5);
  });

  it('accurately calculates Chinese Area Scoring vs Japanese Territory Scoring on a split 9x9 board', () => {
    const board = createBoard(9);
    // Vertical wall of Black on col 3 (9 stones), White on col 5 (9 stones).
    // Cols 0..2 = 27 pts Black territory
    // Col 4 = 9 pts neutral (touches both)
    // Cols 6..8 = 27 pts White territory
    for (let r = 0; r < 9; r++) {
      board[r]![3] = 'black';
      board[r]![5] = 'white';
    }

    const chineseScore = calculateScore(
      board,
      { black: 4, white: 1 },
      { size: 9, ruleSet: 'chinese', koRule: 'positional-superko', komi: 7.5 }
    );
    expect(chineseScore.blackStones).toBe(9);
    expect(chineseScore.whiteStones).toBe(9);
    expect(chineseScore.blackTerritory).toBe(27);
    expect(chineseScore.whiteTerritory).toBe(27);
    expect(chineseScore.territory.neutral.length).toBe(9);
    // Chinese ignores captures directly (stones + territory)
    expect(chineseScore.blackTotal).toBe(36);
    expect(chineseScore.whiteTotal).toBe(43.5);
    expect(chineseScore.winner).toBe('white');
    expect(chineseScore.margin).toBe(7.5);

    const japaneseScore = calculateScore(
      board,
      { black: 4, white: 1 },
      { size: 9, ruleSet: 'japanese', koRule: 'positional-superko', komi: 6.5 }
    );
    // Japanese: territory + captures (+ komi for white)
    expect(japaneseScore.blackTotal).toBe(27 + 4); // 31
    expect(japaneseScore.whiteTotal).toBe(27 + 1 + 6.5); // 34.5
    expect(japaneseScore.winner).toBe('white');
    expect(japaneseScore.margin).toBe(3.5);
  });

  it('removes marked dead stones and awards both territory and prisoners accurately', () => {
    const board = createBoard(9);
    for (let r = 0; r < 9; r++) {
      board[r]![3] = 'black';
      board[r]![5] = 'white';
    }
    // Place a dead white stone inside Black's left territory at (1,1)
    board[1]![1] = 'white';

    // Without marking dead, cols 0..2 touch both black & white -> neutral!
    const unmarked = calculateScore(
      board,
      { black: 0, white: 0 },
      { size: 9, ruleSet: 'japanese', koRule: 'positional-superko', komi: 6.5 }
    );
    expect(unmarked.blackTerritory).toBe(0);

    // Marking (1,1) as dead restores all 27 points of Black territory AND adds +1 prisoner to Black!
    const marked = calculateScore(
      board,
      { black: 0, white: 0 },
      { size: 9, ruleSet: 'japanese', koRule: 'positional-superko', komi: 6.5 },
      ['1,1']
    );
    expect(marked.whiteDeadRemoved).toBe(1);
    expect(marked.blackTerritory).toBe(27);
    expect(marked.blackTotal).toBe(28); // 27 territory + 1 dead white prisoner
    expect(marked.whiteTotal).toBe(33.5); // 27 + 6.5 komi
  });
});
