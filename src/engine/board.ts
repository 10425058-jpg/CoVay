import type { BoardGrid, BoardSize, Point, StoneColor } from './types';

const COLUMN_LETTERS = 'ABCDEFGHJKLMNOPQRST'; // Standard Go notation omits 'I'

export function createBoard(size: BoardSize): BoardGrid {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => null));
}

export function cloneBoard(board: BoardGrid): BoardGrid {
  return board.map((row) => [...row]);
}

export function isOnBoard(size: number, point: Point): boolean {
  return point.row >= 0 && point.row < size && point.col >= 0 && point.col < size;
}

export function opponentOf(color: StoneColor): StoneColor {
  return color === 'black' ? 'white' : 'black';
}

export function pointKey(point: Point): string {
  return `${point.row},${point.col}`;
}

export function parsePointKey(key: string): Point {
  const [r, c] = key.split(',').map(Number);
  return { row: r ?? 0, col: c ?? 0 };
}

/**
 * Strictly 4-directional orthogonal neighbors (Up, Down, Left, Right).
 * Diagonal intersections are NEVER connected in Go.
 */
export function getOrthogonalNeighbors(size: number, point: Point): Point[] {
  const neighbors: Point[] = [];
  const deltas: ReadonlyArray<readonly [number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of deltas) {
    const row = point.row + dr;
    const col = point.col + dc;
    if (row >= 0 && row < size && col >= 0 && col < size) {
      neighbors.push({ row, col });
    }
  }
  return neighbors;
}

export function hashBoard(board: BoardGrid): string {
  const rows: string[] = [];
  for (let r = 0; r < board.length; r++) {
    const row = board[r]!;
    let s = '';
    for (let c = 0; c < row.length; c++) {
      const cell = row[c];
      s += cell === 'black' ? 'B' : cell === 'white' ? 'W' : '.';
    }
    rows.push(s);
  }
  return rows.join('/');
}

export function formatNotation(size: BoardSize, point: Point): string {
  const colChar = COLUMN_LETTERS[point.col] ?? '?';
  const rowNum = size - point.row;
  return `${colChar}${rowNum}`;
}

export function countStones(board: BoardGrid): Record<StoneColor, number> {
  let black = 0;
  let white = 0;
  for (const row of board) {
    for (const cell of row) {
      if (cell === 'black') black++;
      else if (cell === 'white') white++;
    }
  }
  return { black, white };
}
