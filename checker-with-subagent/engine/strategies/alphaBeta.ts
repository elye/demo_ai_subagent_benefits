// ── Alpha-Beta Pruning Strategy for Checkers ──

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
  getLegalMoves,
  applyMove,
  cloneState,
  opponent,
} from '../engine.js';

const MAX_DEPTH = 6;

// ────────────────────────────────────────
// Board evaluation
// ────────────────────────────────────────

const MAN_VALUE = 100;
const KING_VALUE = 300;
const CENTER_BONUS = 15;
const ADVANCEMENT_BONUS = 10;
const BACK_ROW_BONUS = 8;

/**
 * Evaluate the board from the perspective of `player`.
 * Positive scores favour `player`, negative scores favour the opponent.
 *
 * Factors:
 *  1. Material  – men and kings (kings worth 3× a man)
 *  2. Kings     – already captured by weighting above
 *  3. Center control – pieces on columns 2-5 / rows 2-5 get a bonus
 *  4. Advancement – men closer to promotion are worth more
 *  5. Back-row bonus – keeping back-row pieces early helps defence
 */
function evaluate(board: Board, player: Player): number {
  let score = 0;
  const opp = opponent(player);

  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const piece = board[row][col];
      if (!piece) continue;

      const sign = piece.player === player ? 1 : -1;

      // Material
      const material = piece.type === PieceType.KING ? KING_VALUE : MAN_VALUE;
      score += sign * material;

      // Center control (columns 2-5, rows 2-5)
      if (row >= 2 && row <= 5 && col >= 2 && col <= 5) {
        score += sign * CENTER_BONUS;
      }

      // Advancement (only for men)
      if (piece.type === PieceType.MAN) {
        // How far the man has advanced toward promotion
        const advancement =
          piece.player === Player.RED
            ? 7 - row   // RED advances toward row 0 → distance from row 7
            : row;       // BLACK advances toward row 7
        score += sign * advancement * ADVANCEMENT_BONUS;
      }

      // Back-row bonus (keep back-row defenders early)
      if (piece.type === PieceType.MAN) {
        const isBackRow =
          (piece.player === Player.RED && row === 7) ||
          (piece.player === Player.BLACK && row === 0);
        if (isBackRow) {
          score += sign * BACK_ROW_BONUS;
        }
      }
    }
  }

  return score;
}

// ────────────────────────────────────────
// Minimax with Alpha-Beta pruning
// ────────────────────────────────────────

function alphaBeta(
  state: GameState,
  depth: number,
  alpha: number,
  beta: number,
  maximizingPlayer: Player,
): number {
  // Terminal / depth check
  if (depth === 0) {
    return evaluate(state.board, maximizingPlayer);
  }

  const moves = getLegalMoves(state.board, state.currentPlayer);

  if (moves.length === 0) {
    // Current player has no moves → they lose
    return state.currentPlayer === maximizingPlayer ? -100_000 : 100_000;
  }

  const isMaximizing = state.currentPlayer === maximizingPlayer;

  if (isMaximizing) {
    let value = -Infinity;
    for (const move of moves) {
      const nextState = applyMove(cloneState(state), move);
      value = Math.max(value, alphaBeta(nextState, depth - 1, alpha, beta, maximizingPlayer));
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break; // β cut-off
    }
    return value;
  } else {
    let value = Infinity;
    for (const move of moves) {
      const nextState = applyMove(cloneState(state), move);
      value = Math.min(value, alphaBeta(nextState, depth - 1, alpha, beta, maximizingPlayer));
      beta = Math.min(beta, value);
      if (alpha >= beta) break; // α cut-off
    }
    return value;
  }
}

// ────────────────────────────────────────
// Strategy class
// ────────────────────────────────────────

export class AlphaBetaStrategy implements Strategy {
  public readonly name = 'Alpha-Beta';

  pickMove(state: GameState, player: Player): Move {
    const moves = getLegalMoves(state.board, player);

    if (moves.length === 0) {
      throw new Error('No legal moves available');
    }

    if (moves.length === 1) {
      return moves[0];
    }

    let bestMove = moves[0];
    let bestValue = -Infinity;

    for (const move of moves) {
      const nextState = applyMove(cloneState(state), move);
      const value = alphaBeta(nextState, MAX_DEPTH - 1, -Infinity, Infinity, player);
      if (value > bestValue) {
        bestValue = value;
        bestMove = move;
      }
    }

    return bestMove;
  }
}
