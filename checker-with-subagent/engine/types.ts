// ── Checkers Game Engine Types ──

export const BOARD_SIZE = 8;

export enum PieceType {
  MAN = 'man',
  KING = 'king',
}

export enum Player {
  RED = 'red',
  BLACK = 'black',
}

export interface Piece {
  type: PieceType;
  player: Player;
}

/**
 * Board is an 8x8 grid. null = empty square.
 * Row 0 is the top (Black's home), Row 7 is the bottom (Red's home).
 * Playable squares are those where (row + col) % 2 === 0.
 */
export type Board = (Piece | null)[][];

export interface Position {
  row: number;
  col: number;
}

export interface Move {
  from: Position;
  to: Position;
  jumps?: Position[]; // positions of captured pieces (for multi-jumps, ordered)
  path?: Position[];  // full path for multi-jump moves (including from and to)
}

export enum GameResult {
  RED_WIN = 'red_win',
  BLACK_WIN = 'black_win',
  DRAW = 'draw',
}

export interface GameState {
  board: Board;
  currentPlayer: Player;
  moveCount: number;
  movesSinceCapture: number; // for draw detection
  moveHistory: Move[];
}

export interface Strategy {
  name: string;
  pickMove(state: GameState, player: Player): Move;
}
