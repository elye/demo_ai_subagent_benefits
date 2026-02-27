// ── Game Loop: plays two strategies against each other ──

import {
  GameResult,
  GameState,
  Player,
  Strategy,
} from './types.js';

import {
  applyMove,
  checkGameResult,
  createInitialState,
  getLegalMoves,
  isLegalMove,
} from './engine.js';

export interface GamePlayResult {
  result: GameResult;
  totalMoves: number;
  finalState: GameState;
}

/**
 * Play a full game between two strategies.
 * @param redStrategy  Strategy for the Red player (moves first)
 * @param blackStrategy Strategy for the Black player
 * @param verbose  If true, logs each move
 * @returns The result of the game
 */
export function playGame(
  redStrategy: Strategy,
  blackStrategy: Strategy,
  verbose = false,
): GamePlayResult {
  let state = createInitialState();

  while (true) {
    const result = checkGameResult(state);
    if (result !== null) {
      if (verbose) {
        console.log(`Game over after ${state.moveCount} moves: ${result}`);
      }
      return { result, totalMoves: state.moveCount, finalState: state };
    }

    const strategy =
      state.currentPlayer === Player.RED ? redStrategy : blackStrategy;

    const legalMoves = getLegalMoves(state.board, state.currentPlayer);
    if (legalMoves.length === 0) {
      // No moves = current player loses
      const loserResult =
        state.currentPlayer === Player.RED
          ? GameResult.BLACK_WIN
          : GameResult.RED_WIN;
      return { result: loserResult, totalMoves: state.moveCount, finalState: state };
    }

    const move = strategy.pickMove(state, state.currentPlayer);

    // Validate the move
    if (!isLegalMove(state.board, state.currentPlayer, move)) {
      // If strategy returns an illegal move, it forfeits
      if (verbose) {
        console.log(
          `${strategy.name} (${state.currentPlayer}) made an illegal move — forfeit!`,
        );
      }
      const loserResult =
        state.currentPlayer === Player.RED
          ? GameResult.BLACK_WIN
          : GameResult.RED_WIN;
      return { result: loserResult, totalMoves: state.moveCount, finalState: state };
    }

    if (verbose) {
      console.log(
        `Move ${state.moveCount + 1}: ${strategy.name} (${state.currentPlayer}) ` +
        `${move.from.row},${move.from.col} → ${move.to.row},${move.to.col}` +
        (move.jumps ? ` (captures ${move.jumps.length})` : ''),
      );
    }

    state = applyMove(state, move);
  }
}
