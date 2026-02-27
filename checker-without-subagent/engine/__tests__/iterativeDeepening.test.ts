import { describe, it, expect } from 'vitest';
import { IterativeDeepeningStrategy } from '../../engine/strategies/iterativeDeepening';
import { Piece, Player, GameState } from '../../engine/types';
import { createInitialState, getLegalMoves } from '../../engine/board';

describe('IterativeDeepeningStrategy', () => {
  const strategy = new IterativeDeepeningStrategy();

  it('should implement the Strategy interface', () => {
    expect(strategy.name).toBe('Iterative Deepening');
    expect(typeof strategy.chooseMove).toBe('function');
  });

  it('should return a legal move from initial position', () => {
    const state = createInitialState();
    const move = strategy.chooseMove(state);
    const legalMoves = getLegalMoves(state.board, state.currentPlayer);

    expect(move).toBeDefined();
    const isLegal = legalMoves.some(
      m => m.from.row === move.from.row && m.from.col === move.from.col &&
           m.to.row === move.to.row && m.to.col === move.to.col,
    );
    expect(isLegal).toBe(true);
  });

  it('should handle forced jumps', () => {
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
    expect(move.jumps).toBeDefined();
    expect(move.jumps!.length).toBeGreaterThan(0);
  });

  it('should handle endgame with few pieces', () => {
    const board: Piece[][] = Array.from({ length: 8 }, () => Array(8).fill(Piece.EMPTY));
    board[3][4] = Piece.RED_KING;
    board[5][6] = Piece.BLACK;

    const state: GameState = {
      board,
      currentPlayer: Player.RED,
      moveCount: 0,
      moveHistory: [],
    };

    const move = strategy.chooseMove(state);
    expect(move).toBeDefined();
  });

  it('should throw when no legal moves', () => {
    const board: Piece[][] = Array.from({ length: 8 }, () => Array(8).fill(Piece.EMPTY));
    board[7][0] = Piece.RED;
    board[6][1] = Piece.BLACK;
    board[5][2] = Piece.BLACK; // blocks jump landing

    const state: GameState = {
      board,
      currentPlayer: Player.RED,
      moveCount: 0,
      moveHistory: [],
    };

    expect(() => strategy.chooseMove(state)).toThrow();
  });

  it('should complete within time limit', () => {
    const state = createInitialState();
    const start = Date.now();
    strategy.chooseMove(state);
    const elapsed = Date.now() - start;
    // Should complete within a reasonable time (allow some overhead over 2s limit)
    expect(elapsed).toBeLessThan(5000);
  });
});
