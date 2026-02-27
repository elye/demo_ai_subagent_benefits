import { describe, it, expect } from 'vitest';
import { RandomStrategy } from '../../engine/strategies/random';
import { Piece, Player, GameState, Move } from '../../engine/types';
import { createInitialState, getLegalMoves } from '../../engine/board';

describe('RandomStrategy', () => {
  const strategy = new RandomStrategy();

  it('should implement the Strategy interface', () => {
    expect(strategy.name).toBe('Random');
    expect(typeof strategy.chooseMove).toBe('function');
  });

  it('should return a legal move from initial position', () => {
    const state = createInitialState();
    const move = strategy.chooseMove(state);
    const legalMoves = getLegalMoves(state.board, state.currentPlayer);

    expect(move).toBeDefined();
    expect(move.from).toBeDefined();
    expect(move.to).toBeDefined();

    const isLegal = legalMoves.some(
      m => m.from.row === move.from.row && m.from.col === move.from.col &&
           m.to.row === move.to.row && m.to.col === move.to.col,
    );
    expect(isLegal).toBe(true);
  });

  it('should handle forced jumps', () => {
    // Set up a board where RED must jump
    const board: Piece[][] = Array.from({ length: 8 }, () => Array(8).fill(Piece.EMPTY));
    board[4][3] = Piece.BLACK;
    board[5][4] = Piece.RED;

    const state: GameState = {
      board,
      currentPlayer: Player.RED,
      moveCount: 0,
      moveHistory: [],
    };

    const move = strategy.chooseMove(state);
    // Must be a jump
    expect(move.jumps).toBeDefined();
    expect(move.jumps!.length).toBeGreaterThan(0);
  });

  it('should handle endgame with single piece', () => {
    const board: Piece[][] = Array.from({ length: 8 }, () => Array(8).fill(Piece.EMPTY));
    board[3][4] = Piece.RED_KING;

    const state: GameState = {
      board,
      currentPlayer: Player.RED,
      moveCount: 0,
      moveHistory: [],
    };

    const move = strategy.chooseMove(state);
    expect(move).toBeDefined();
    expect(move.from.row).toBe(3);
    expect(move.from.col).toBe(4);
  });

  it('should throw when no legal moves', () => {
    const board: Piece[][] = Array.from({ length: 8 }, () => Array(8).fill(Piece.EMPTY));
    // Red piece trapped in corner
    board[0][1] = Piece.RED;
    // Surrounded by black pieces
    board[1][0] = Piece.BLACK;
    // No legal moves for RED (can't move forward, blocked)

    // Actually, a red piece at row 0 is at the king row so it becomes a king.
    // Let's use a position where red is truly stuck.
    // RED piece in corner, all diagonal moves blocked, no jump available
    const board2: Piece[][] = Array.from({ length: 8 }, () => Array(8).fill(Piece.EMPTY));
    board2[7][0] = Piece.RED;
    board2[6][1] = Piece.BLACK;
    board2[5][2] = Piece.BLACK; // blocks the jump landing

    const state: GameState = {
      board: board2,
      currentPlayer: Player.RED,
      moveCount: 0,
      moveHistory: [],
    };

    expect(() => strategy.chooseMove(state)).toThrow();
  });
});
