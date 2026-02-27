// Core types for the checkers game engine

export enum Piece {
  EMPTY = 0,
  RED = 1,
  BLACK = 2,
  RED_KING = 3,
  BLACK_KING = 4,
}

export enum Player {
  RED = 'RED',
  BLACK = 'BLACK',
}

export interface Position {
  row: number;
  col: number;
}

export interface Move {
  from: Position;
  to: Position;
  jumps?: Position[]; // positions of captured pieces
  path?: Position[];  // full path for multi-jumps (includes from and all intermediate/final positions)
}

export interface GameState {
  board: Piece[][];
  currentPlayer: Player;
  moveCount: number;
  moveHistory: Move[];
}

export type GameResult = {
  winner: Player | null; // null = draw
  reason: 'no_moves' | 'no_pieces' | 'draw_by_repetition' | 'draw_by_move_limit';
  totalMoves: number;
};

export interface Strategy {
  readonly name: string;
  chooseMove(state: GameState): Move;
}
