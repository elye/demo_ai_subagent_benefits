import { describe, it, expect } from 'vitest';
import { AlphaBetaStrategy } from '../strategies/alphaBeta.js';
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

// ── Helpers ─────────────────────────────

/** Create an empty 8×8 board. */
function emptyBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));
}

/** Build a GameState from a custom board, defaulting to RED's turn. */
function stateFromBoard(board: Board, currentPlayer: Player = Player.RED): GameState {
  return {
    board,
    currentPlayer,
    moveCount: 0,
    movesSinceCapture: 0,
    moveHistory: [],
  };
}

// ── Tests ───────────────────────────────

describe('AlphaBetaStrategy', () => {
  const strategy = new AlphaBetaStrategy();

  // ── Interface compliance ──────────────

  it('implements the Strategy interface (has name and pickMove)', () => {
    // Structural check: name is a string, pickMove is a function
    expect(typeof strategy.name).toBe('string');
    expect(strategy.name).toBe('Alpha-Beta');
    expect(typeof strategy.pickMove).toBe('function');

    // Satisfies the Strategy type at compile-time
    const s: Strategy = strategy;
    expect(s).toBeDefined();
  });

  // ── Starting position ─────────────────

  it('returns a legal move from a standard starting position', () => {
    const state = createInitialState();
    const move = strategy.pickMove(state, Player.RED);

    // The returned move must be among the engine's legal moves
    expect(isLegalMove(state.board, Player.RED, move)).toBe(true);
  });

  // ── Forced jumps ──────────────────────

  it('handles forced jumps (returns a jump move when one is available)', () => {
    // Set up a board where RED has a forced jump over a BLACK piece.
    //
    //  Board layout (only relevant squares):
    //    row 4, col 2 → RED MAN
    //    row 3, col 3 → BLACK MAN  (to be captured)
    //    row 2, col 4 → empty      (landing square)
    //
    const board = emptyBoard();
    board[4][2] = { type: PieceType.MAN, player: Player.RED };
    board[3][3] = { type: PieceType.MAN, player: Player.BLACK };
    // Give BLACK a piece elsewhere so the game isn't trivially over
    board[0][0] = { type: PieceType.MAN, player: Player.BLACK };

    const state = stateFromBoard(board, Player.RED);
    const move = strategy.pickMove(state, Player.RED);

    // Because a jump is available the engine forces it.
    const legalMoves = getLegalMoves(state.board, Player.RED);
    const allAreJumps = legalMoves.every(m => m.jumps && m.jumps.length > 0);
    expect(allAreJumps).toBe(true);

    // The strategy must return a jump
    expect(move.jumps).toBeDefined();
    expect(move.jumps!.length).toBeGreaterThanOrEqual(1);

    // And the jump must capture the BLACK piece at (3,3)
    expect(move.from).toEqual({ row: 4, col: 2 });
    expect(move.to).toEqual({ row: 2, col: 4 });
    expect(move.jumps).toEqual(
      expect.arrayContaining([expect.objectContaining({ row: 3, col: 3 })]),
    );
  });

  // ── Endgame with very few pieces ──────

  it('handles endgame positions (board with very few pieces)', () => {
    // RED king vs BLACK man → RED should still find a move
    const board = emptyBoard();
    board[3][3] = { type: PieceType.KING, player: Player.RED };
    board[6][6] = { type: PieceType.MAN, player: Player.BLACK };

    const state = stateFromBoard(board, Player.RED);
    const move = strategy.pickMove(state, Player.RED);

    expect(move).toBeDefined();
    expect(isLegalMove(state.board, Player.RED, move)).toBe(true);
  });
});
