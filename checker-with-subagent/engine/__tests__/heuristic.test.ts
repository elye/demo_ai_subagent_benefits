import { describe, it, expect } from 'vitest';
import { HeuristicStrategy } from '../strategies/heuristic.js';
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
  applyMove,
} from '../engine.js';

// ── Helper: create an empty 8×8 board ──
function emptyBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () =>
    Array(BOARD_SIZE).fill(null),
  );
}

// ── Helper: build a GameState from a custom board ──
function stateFromBoard(
  board: Board,
  currentPlayer: Player = Player.RED,
): GameState {
  return {
    board,
    currentPlayer,
    moveCount: 0,
    movesSinceCapture: 0,
    moveHistory: [],
  };
}

describe('HeuristicStrategy', () => {
  const strategy = new HeuristicStrategy();

  // ───────────────────────────────────
  // Interface compliance
  // ───────────────────────────────────
  it('implements the Strategy interface (has name and pickMove)', () => {
    const s: Strategy = strategy; // type-check at compile time
    expect(s.name).toBe('Heuristic');
    expect(typeof s.pickMove).toBe('function');
  });

  // ───────────────────────────────────
  // Standard starting position
  // ───────────────────────────────────
  it('returns a legal move from the standard starting position', () => {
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

  // ───────────────────────────────────
  // Forced jump
  // ───────────────────────────────────
  it('handles forced jumps correctly', () => {
    // Set up a board where RED at (5,2) can (must) jump BLACK at (4,3)
    // landing on (3,4).
    const board = emptyBoard();
    board[5][2] = { type: PieceType.MAN, player: Player.RED };
    board[4][3] = { type: PieceType.MAN, player: Player.BLACK };
    // Give BLACK a piece elsewhere so the game isn't immediately over after capture
    board[0][0] = { type: PieceType.MAN, player: Player.BLACK };

    const state = stateFromBoard(board, Player.RED);
    const move = strategy.pickMove(state, Player.RED);

    // The only legal options should be jump moves
    expect(move.jumps).toBeDefined();
    expect(move.jumps!.length).toBeGreaterThanOrEqual(1);

    // Verify it is among legal moves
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

  // ───────────────────────────────────
  // Endgame position (very few pieces)
  // ───────────────────────────────────
  it('handles endgame positions with very few pieces', () => {
    const board = emptyBoard();
    // RED king vs BLACK man — should pick a winning move
    board[3][4] = { type: PieceType.KING, player: Player.RED };
    board[1][2] = { type: PieceType.MAN, player: Player.BLACK };

    const state = stateFromBoard(board, Player.RED);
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
});
