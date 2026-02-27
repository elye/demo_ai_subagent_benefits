import { describe, it, expect } from 'vitest';
import { MCTSStrategy } from '../strategies/mcts.js';
import {
  createInitialState,
  getLegalMoves,
  cloneState,
} from '../engine.js';
import {
  Board,
  BOARD_SIZE,
  GameState,
  PieceType,
  Player,
} from '../types.js';

function emptyBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));
}

describe('MCTSStrategy', () => {
  it('returns a legal move from a standard starting position', () => {
    const strategy = new MCTSStrategy();
    const state = createInitialState();
    const move = strategy.pickMove(state, Player.RED);

    const legalMoves = getLegalMoves(state.board, Player.RED);
    const isLegal = legalMoves.some(
      m =>
        m.from.row === move.from.row &&
        m.from.col === move.from.col &&
        m.to.row === move.to.row &&
        m.to.col === move.to.col,
    );
    expect(isLegal).toBe(true);
  });

  it('implements the Strategy interface (has name and pickMove)', () => {
    const strategy = new MCTSStrategy();
    expect(strategy.name).toBe('MCTS');
    expect(typeof strategy.pickMove).toBe('function');
  });

  it('handles forced jumps', () => {
    const strategy = new MCTSStrategy();

    // Set up a board where Red has a forced jump
    const board = emptyBoard();
    // Red man at (4, 2)
    board[4][2] = { type: PieceType.MAN, player: Player.RED };
    // Black man at (3, 1) — can be jumped by Red landing on (2, 0)
    board[3][1] = { type: PieceType.MAN, player: Player.BLACK };

    const state: GameState = {
      board,
      currentPlayer: Player.RED,
      moveCount: 0,
      movesSinceCapture: 0,
      moveHistory: [],
    };

    const move = strategy.pickMove(cloneState(state), Player.RED);
    const legalMoves = getLegalMoves(state.board, Player.RED);

    // All legal moves should be jumps (forced capture rule)
    expect(legalMoves.length).toBeGreaterThan(0);
    expect(legalMoves.every(m => m.jumps && m.jumps.length > 0)).toBe(true);

    // The returned move must be one of the legal (jump) moves
    const isLegal = legalMoves.some(
      m =>
        m.from.row === move.from.row &&
        m.from.col === move.from.col &&
        m.to.row === move.to.row &&
        m.to.col === move.to.col,
    );
    expect(isLegal).toBe(true);

    // Verify it is indeed a jump
    expect(move.jumps).toBeDefined();
    expect(move.jumps!.length).toBeGreaterThan(0);
  });

  it('handles endgame positions (board with very few pieces)', () => {
    const strategy = new MCTSStrategy();

    // Endgame: Red king vs Black man
    const board = emptyBoard();
    board[6][2] = { type: PieceType.KING, player: Player.RED };
    board[0][4] = { type: PieceType.MAN, player: Player.BLACK };

    const state: GameState = {
      board,
      currentPlayer: Player.RED,
      moveCount: 80,
      movesSinceCapture: 10,
      moveHistory: [],
    };

    const move = strategy.pickMove(cloneState(state), Player.RED);
    const legalMoves = getLegalMoves(state.board, Player.RED);

    expect(legalMoves.length).toBeGreaterThan(0);
    const isLegal = legalMoves.some(
      m =>
        m.from.row === move.from.row &&
        m.from.col === move.from.col &&
        m.to.row === move.to.row &&
        m.to.col === move.to.col,
    );
    expect(isLegal).toBe(true);
  });
});
