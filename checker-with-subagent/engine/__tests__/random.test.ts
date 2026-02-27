import { describe, it, expect } from 'vitest';
import { RandomStrategy } from '../strategies/random.js';
import {
  Board,
  BOARD_SIZE,
  GameState,
  PieceType,
  Player,
  Strategy,
} from '../types.js';
import {
  createInitialState,
  getLegalMoves,
} from '../engine.js';

function emptyBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));
}

describe('RandomStrategy', () => {
  const strategy = new RandomStrategy();

  it('returns a legal move from a standard starting position', () => {
    const state = createInitialState();
    const move = strategy.pickMove(state, state.currentPlayer);
    const legalMoves = getLegalMoves(state.board, state.currentPlayer);

    expect(legalMoves).toContainEqual(move);
  });

  it('implements the Strategy interface', () => {
    const s: Strategy = strategy;
    expect(s.name).toBe('Random');
    expect(typeof s.pickMove).toBe('function');
  });

  it('handles forced jumps', () => {
    const board = emptyBoard();
    // Place a red man that can jump over a black man
    board[4][3] = { type: PieceType.MAN, player: Player.RED };
    board[3][4] = { type: PieceType.MAN, player: Player.BLACK };

    const state: GameState = {
      board,
      currentPlayer: Player.RED,
      moveCount: 0,
      movesSinceCapture: 0,
      moveHistory: [],
    };

    const move = strategy.pickMove(state, Player.RED);
    const legalMoves = getLegalMoves(board, Player.RED);

    // All legal moves should be jumps when a jump is available
    expect(legalMoves.length).toBeGreaterThan(0);
    expect(legalMoves.every((m) => m.jumps && m.jumps.length > 0)).toBe(true);
    expect(legalMoves).toContainEqual(move);
  });

  it('handles endgame positions with very few pieces', () => {
    const board = emptyBoard();
    // One red king vs one black man
    board[0][1] = { type: PieceType.KING, player: Player.RED };
    board[7][6] = { type: PieceType.MAN, player: Player.BLACK };

    const state: GameState = {
      board,
      currentPlayer: Player.RED,
      moveCount: 80,
      movesSinceCapture: 10,
      moveHistory: [],
    };

    const move = strategy.pickMove(state, Player.RED);
    const legalMoves = getLegalMoves(board, Player.RED);

    expect(legalMoves.length).toBeGreaterThan(0);
    expect(legalMoves).toContainEqual(move);
  });
});
