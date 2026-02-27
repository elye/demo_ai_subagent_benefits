import { describe, it, expect } from 'vitest';
import { MinimaxStrategy } from '../strategies/minimax.js';
import {
  Board,
  BOARD_SIZE,
  GameState,
  Move,
  PieceType,
  Player,
  Strategy,
} from '../types.js';
import {
  createInitialState,
  getLegalMoves,
  isLegalMove,
} from '../engine.js';

function emptyBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));
}

function stateFromBoard(board: Board, currentPlayer: Player): GameState {
  return {
    board,
    currentPlayer,
    moveCount: 0,
    movesSinceCapture: 0,
    moveHistory: [],
  };
}

describe('MinimaxStrategy', () => {
  it('returns a legal move from a standard starting position', () => {
    const strategy = new MinimaxStrategy(4);
    const state = createInitialState();
    const move = strategy.pickMove(state, Player.RED);

    expect(move).toBeDefined();
    expect(move.from).toBeDefined();
    expect(move.to).toBeDefined();
    expect(isLegalMove(state.board, Player.RED, move)).toBe(true);
  });

  it('implements the Strategy interface (has name and pickMove)', () => {
    const strategy: Strategy = new MinimaxStrategy();
    expect(strategy.name).toBe('Minimax');
    expect(typeof strategy.pickMove).toBe('function');
  });

  it('handles forced jumps', () => {
    // Set up a board where RED is forced to jump over a BLACK piece.
    //
    //   col: 0  1  2  3  4  5  6  7
    // row 0: .  .  .  .  .  .  .  .
    // row 1: .  .  .  .  .  .  .  .
    // row 2: .  .  .  .  .  .  .  .
    // row 3: .  .  B  .  .  .  .  .      (Black man at 3,2)
    // row 4: .  R  .  .  .  .  .  .      (Red man at 4,0 — wait, wrong parity)
    //
    // Playable squares satisfy (row+col)%2===0.
    // Place Red man at (4,2) and Black man at (3,1).
    // Red can jump from (4,2) over (3,1) to (2,0).
    const board = emptyBoard();
    board[4][2] = { type: PieceType.MAN, player: Player.RED };
    board[3][1] = { type: PieceType.MAN, player: Player.BLACK };

    const state = stateFromBoard(board, Player.RED);
    const strategy = new MinimaxStrategy(4);
    const move = strategy.pickMove(state, Player.RED);

    // The forced capture must jump the Black piece
    expect(move.from).toEqual({ row: 4, col: 2 });
    expect(move.to).toEqual({ row: 2, col: 0 });
    expect(move.jumps).toBeDefined();
    expect(move.jumps!.length).toBeGreaterThanOrEqual(1);
    expect(move.jumps).toContainEqual({ row: 3, col: 1 });
  });

  it('handles endgame positions (very few pieces)', () => {
    // Red king vs Black man — Red should be able to pick a move.
    const board = emptyBoard();
    board[0][0] = { type: PieceType.KING, player: Player.RED };
    board[6][2] = { type: PieceType.MAN, player: Player.BLACK };

    const state = stateFromBoard(board, Player.RED);
    const strategy = new MinimaxStrategy(4);
    const move = strategy.pickMove(state, Player.RED);

    expect(move).toBeDefined();
    expect(isLegalMove(state.board, Player.RED, move)).toBe(true);
  });
});
