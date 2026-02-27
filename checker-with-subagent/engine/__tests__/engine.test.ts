// ── Engine tests: verify a full game runs to completion ──

import { describe, it, expect } from 'vitest';
import {
  createInitialBoard,
  createInitialState,
  getLegalMoves,
  applyMove,
  checkGameResult,
  cloneState,
  isLegalMove,
  countPieces,
} from '../engine.js';
import {
  Board,
  BOARD_SIZE,
  GameResult,
  GameState,
  Move,
  Piece,
  PieceType,
  Player,
  Strategy,
} from '../types.js';
import { playGame } from '../gameLoop.js';

// Simple random strategy for engine tests
class SimpleRandom implements Strategy {
  name = 'TestRandom';
  pickMove(state: GameState, player: Player): Move {
    const moves = getLegalMoves(state.board, player);
    return moves[Math.floor(Math.random() * moves.length)];
  }
}

describe('Checkers Engine', () => {
  it('should create a valid initial board with 12 pieces per side', () => {
    const board = createInitialBoard();
    expect(board.length).toBe(BOARD_SIZE);

    const red = countPieces(board, Player.RED);
    const black = countPieces(board, Player.BLACK);

    expect(red.men).toBe(12);
    expect(red.kings).toBe(0);
    expect(black.men).toBe(12);
    expect(black.kings).toBe(0);
  });

  it('should generate legal moves from starting position', () => {
    const board = createInitialBoard();
    const redMoves = getLegalMoves(board, Player.RED);
    const blackMoves = getLegalMoves(board, Player.BLACK);

    // Red should have 7 possible opening moves
    expect(redMoves.length).toBe(7);
    // Black should also have 7
    expect(blackMoves.length).toBe(7);
  });

  it('should apply a move correctly', () => {
    const state = createInitialState();
    const moves = getLegalMoves(state.board, state.currentPlayer);
    expect(moves.length).toBeGreaterThan(0);

    const newState = applyMove(state, moves[0]);

    // Player should switch
    expect(newState.currentPlayer).toBe(Player.BLACK);
    expect(newState.moveCount).toBe(1);

    // Old state should be unchanged
    expect(state.currentPlayer).toBe(Player.RED);
    expect(state.moveCount).toBe(0);
  });

  it('should detect forced jump moves', () => {
    // Set up a board with a forced jump for Red
    const board: Board = Array.from({ length: BOARD_SIZE }, () =>
      Array(BOARD_SIZE).fill(null),
    );
    // Red piece at (4, 2), Black piece at (3, 3), empty at (2, 4)
    board[4][2] = { type: PieceType.MAN, player: Player.RED };
    board[3][3] = { type: PieceType.MAN, player: Player.BLACK };

    const moves = getLegalMoves(board, Player.RED);

    // Should only have jump moves (forced capture)
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.every(m => m.jumps && m.jumps.length > 0)).toBe(true);
  });

  it('should promote a piece to king when reaching the back row', () => {
    const board: Board = Array.from({ length: BOARD_SIZE }, () =>
      Array(BOARD_SIZE).fill(null),
    );
    // Red piece at row 1, about to reach row 0
    board[1][0] = { type: PieceType.MAN, player: Player.RED };

    const state: GameState = {
      board,
      currentPlayer: Player.RED,
      moveCount: 0,
      movesSinceCapture: 0,
      moveHistory: [],
    };

    const moves = getLegalMoves(state.board, Player.RED);
    // Should be able to move to row 0
    const kingMove = moves.find(m => m.to.row === 0);
    expect(kingMove).toBeDefined();

    const newState = applyMove(state, kingMove!);
    const piece = newState.board[0][kingMove!.to.col];
    expect(piece).not.toBeNull();
    expect(piece!.type).toBe(PieceType.KING);
  });

  it('should detect game over when a player has no pieces', () => {
    const board: Board = Array.from({ length: BOARD_SIZE }, () =>
      Array(BOARD_SIZE).fill(null),
    );
    // Only red pieces
    board[4][2] = { type: PieceType.MAN, player: Player.RED };

    const state: GameState = {
      board,
      currentPlayer: Player.RED,
      moveCount: 0,
      movesSinceCapture: 0,
      moveHistory: [],
    };

    const result = checkGameResult(state);
    expect(result).toBe(GameResult.RED_WIN);
  });

  it('should detect game over when a player has no legal moves', () => {
    const board: Board = Array.from({ length: BOARD_SIZE }, () =>
      Array(BOARD_SIZE).fill(null),
    );
    // Black piece trapped in a corner at (0,0)
    board[0][0] = { type: PieceType.MAN, player: Player.BLACK };
    // Red pieces blocking all moves AND jump landing squares
    board[1][1] = { type: PieceType.MAN, player: Player.RED };
    board[2][2] = { type: PieceType.MAN, player: Player.RED }; // blocks jump landing

    const state: GameState = {
      board,
      currentPlayer: Player.BLACK,
      moveCount: 0,
      movesSinceCapture: 0,
      moveHistory: [],
    };

    const result = checkGameResult(state);
    expect(result).toBe(GameResult.RED_WIN);
  });

  it('should play a full game to completion between two random strategies', () => {
    const red = new SimpleRandom();
    const black = new SimpleRandom();

    const { result, totalMoves } = playGame(red, black);

    expect([GameResult.RED_WIN, GameResult.BLACK_WIN, GameResult.DRAW]).toContain(
      result,
    );
    expect(totalMoves).toBeGreaterThan(0);
  });

  it('should validate legal moves correctly', () => {
    const board = createInitialBoard();
    const moves = getLegalMoves(board, Player.RED);

    // First legal move should be valid
    expect(isLegalMove(board, Player.RED, moves[0])).toBe(true);

    // An impossible move should be invalid
    const badMove: Move = {
      from: { row: 0, col: 0 },
      to: { row: 7, col: 7 },
    };
    expect(isLegalMove(board, Player.RED, badMove)).toBe(false);
  });
});
