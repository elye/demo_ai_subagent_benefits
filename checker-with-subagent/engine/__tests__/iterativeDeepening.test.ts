import { describe, it, expect } from 'vitest';
import { IterativeDeepeningStrategy } from '../strategies/iterativeDeepening.js';
import {
  createInitialState,
  getLegalMoves,
  cloneBoard,
  createInitialBoard,
} from '../engine.js';
import {
  Board,
  BOARD_SIZE,
  Player,
  PieceType,
  GameState,
} from '../types.js';

function emptyBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));
}

function makeState(board: Board, currentPlayer: Player): GameState {
  return {
    board,
    currentPlayer,
    moveCount: 0,
    movesSinceCapture: 0,
    moveHistory: [],
  };
}

describe('IterativeDeepeningStrategy', () => {
  it('implements the Strategy interface (has name and pickMove)', () => {
    const strategy = new IterativeDeepeningStrategy();
    expect(strategy.name).toBe('Iterative Deepening');
    expect(typeof strategy.pickMove).toBe('function');
  });

  it('returns a legal move from a standard starting position', () => {
    const strategy = new IterativeDeepeningStrategy();
    const state = createInitialState();
    const move = strategy.pickMove(state, Player.RED);

    const legalMoves = getLegalMoves(state.board, Player.RED);

    // The returned move should be among the legal moves
    const isLegal = legalMoves.some(
      m =>
        m.from.row === move.from.row &&
        m.from.col === move.from.col &&
        m.to.row === move.to.row &&
        m.to.col === move.to.col,
    );
    expect(isLegal).toBe(true);
  });

  it('handles forced jumps (returns a jump when one is available)', () => {
    const strategy = new IterativeDeepeningStrategy();

    // Set up a board where RED has a forced jump
    // Place a RED man at (4,2) and a BLACK man at (3,3)
    // so RED can jump from (4,2) over (3,3) to (2,4)
    const board = emptyBoard();
    board[4][2] = { type: PieceType.MAN, player: Player.RED };
    board[3][3] = { type: PieceType.MAN, player: Player.BLACK };
    // Also place a black king far away so the game doesn't end
    board[0][0] = { type: PieceType.KING, player: Player.BLACK };

    const state = makeState(board, Player.RED);

    const legalMoves = getLegalMoves(state.board, Player.RED);
    // All legal moves should be jumps (forced capture rule)
    expect(legalMoves.length).toBeGreaterThan(0);
    expect(legalMoves.every(m => m.jumps && m.jumps.length > 0)).toBe(true);

    const move = strategy.pickMove(state, Player.RED);

    // The move returned must be a jump
    expect(move.jumps).toBeDefined();
    expect(move.jumps!.length).toBeGreaterThan(0);

    // Verify it lands on the correct square
    expect(move.from.row).toBe(4);
    expect(move.from.col).toBe(2);
    expect(move.to.row).toBe(2);
    expect(move.to.col).toBe(4);
  });

  it('handles endgame positions (board with very few pieces)', () => {
    const strategy = new IterativeDeepeningStrategy();

    // Endgame: RED king vs BLACK man
    const board = emptyBoard();
    board[6][2] = { type: PieceType.KING, player: Player.RED };
    board[1][5] = { type: PieceType.MAN, player: Player.BLACK };

    const state = makeState(board, Player.RED);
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

    // The piece should move from its starting position
    expect(move.from.row).toBe(6);
    expect(move.from.col).toBe(2);
  });
});
