export type BoardSize = 9 | 13 | 19;

export type StoneColor = 'black' | 'white';

export type Intersection = StoneColor | null;

export type BoardGrid = Intersection[][];

export interface Point {
  row: number;
  col: number;
}

export type RuleSet = 'chinese' | 'japanese';

export type KoRule = 'simple' | 'positional-superko';

export type GameMode = 'local' | 'ai' | 'practice' | 'replay';

export type AIDifficulty = 'beginner' | 'easy' | 'intermediate' | 'advanced' | 'expert';

export interface StoneGroup {
  color: StoneColor;
  stones: Point[];
  liberties: Point[];
}

export interface MoveRecord {
  moveNumber: number;
  color: StoneColor;
  type: 'place' | 'pass' | 'resign';
  point?: Point;
  captured: Point[];
  timestamp: number;
  notation: string;
}

export interface GameConfig {
  size: BoardSize;
  ruleSet: RuleSet;
  koRule: KoRule;
  komi: number;
  handicap?: number;
}

export type GameEndReason = 'double-pass' | 'resignation' | null;

export interface TerritoryMap {
  black: Point[];
  white: Point[];
  neutral: Point[];
}

export interface ScoreResult {
  ruleSet: RuleSet;
  komi: number;
  blackStones: number;
  whiteStones: number;
  blackTerritory: number;
  whiteTerritory: number;
  blackCaptures: number;
  whiteCaptures: number;
  blackDeadRemoved: number;
  whiteDeadRemoved: number;
  blackTotal: number;
  whiteTotal: number;
  winner: StoneColor | 'draw';
  margin: number;
  territory: TerritoryMap;
}

export interface GameState {
  config: GameConfig;
  board: BoardGrid;
  currentTurn: StoneColor;
  captures: Record<StoneColor, number>;
  consecutivePasses: number;
  moveHistory: MoveRecord[];
  lastMove: MoveRecord | null;
  koPoint: Point | null;
  positionHistory: string[];
  status: 'playing' | 'scoring' | 'finished';
  endReason: GameEndReason;
  winner: StoneColor | 'draw' | null;
  resignedBy: StoneColor | null;
  deadStones: string[]; // "row,col" keys marked dead during scoring review
}

export type MoveErrorCode =
  | 'GAME_FINISHED'
  | 'OUT_OF_BOUNDS'
  | 'OCCUPIED'
  | 'SUICIDE'
  | 'KO_VIOLATION'
  | 'SUPERKO_VIOLATION';

export interface MoveResult {
  ok: boolean;
  error?: MoveErrorCode;
  message?: string;
  state: GameState;
  captured: Point[];
}

export interface SavedGameRecord {
  id: string;
  title: string;
  date: string;
  mode: GameMode;
  boardSize: BoardSize;
  ruleSet: RuleSet;
  komi: number;
  blackPlayer: string;
  whitePlayer: string;
  resultSummary: string;
  moves: MoveRecord[];
  isCurated?: boolean;
}
