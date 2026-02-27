// ── Minimax Strategy (Depth 4) ──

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
  applyMove,
  cloneState,
  getLegalMoves,
  opponent,
} from '../engine.js';

const DEFAULT_DEPTH = 4;

/**
 * Evaluate the board from the perspective of `player`.
 *
 * Heuristic components:
 *  - Material: men = 1 pt, kings = 3 pts
 *  - Advancement bonus: men closer to promotion row get up to 0.5 bonus
 */
function evaluateBoard(board: Board, player: Player): number {
  let score = 0;
  const opp = opponent(player);

  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const piece = board[row][col];
      if (!piece) continue;

      const isOwn = piece.player === player;
      const sign = isOwn ? 1 : -1;

      if (piece.type === PieceType.KING) {
        score += sign * 3;
      } else {
        score += sign * 1;

        // Advancement bonus: how far toward promotion
        let advancement: number;
        if (piece.player === Player.RED) {
          // Red moves up (row 7 → 0), so advancement = 7 - row
          advancement = (BOARD_SIZE - 1 - row) / (BOARD_SIZE - 1);
        } else {
          // Black moves down (row 0 → 7), so advancement = row
          advancement = row / (BOARD_SIZE - 1);
        }
        score += sign * advancement * 0.5;
      }
    }
  }

  return score;
}

/**
 * Minimax with alpha-beta pruning.
 * Returns the evaluation score from the perspective of `maximizingPlayer`.
 */
function minimax(
  state: GameState,
  depth: number,
  alpha: number,
  beta: number,
  maximizingPlayer: Player,
): number {
  const moves = getLegalMoves(state.board, state.currentPlayer);

  // Terminal or depth-0: evaluate
  if (depth === 0 || moves.length === 0) {
    if (moves.length === 0) {
      // Current player has no moves → they lose
      return state.currentPlayer === maximizingPlayer ? -1000 : 1000;
    }
    return evaluateBoard(state.board, maximizingPlayer);
  }

  if (state.currentPlayer === maximizingPlayer) {
    let maxEval = -Infinity;
    for (const move of moves) {
      const newState = applyMove(cloneState(state), move);
      const evalScore = minimax(newState, depth - 1, alpha, beta, maximizingPlayer);
      maxEval = Math.max(maxEval, evalScore);
      alpha = Math.max(alpha, evalScore);
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of moves) {
      const newState = applyMove(cloneState(state), move);
      const evalScore = minimax(newState, depth - 1, alpha, beta, maximizingPlayer);
      minEval = Math.min(minEval, evalScore);
      beta = Math.min(beta, evalScore);
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

export class MinimaxStrategy implements Strategy {
  public readonly name = 'Minimax';
  private readonly depth: number;

  constructor(depth: number = DEFAULT_DEPTH) {
    this.depth = depth;
  }

  pickMove(state: GameState, player: Player): Move {
    const moves = getLegalMoves(state.board, player);
    if (moves.length === 0) {
      throw new Error('No legal moves available');
    }
    if (moves.length === 1) {
      return moves[0];
    }

    let bestMove = moves[0];
    let bestScore = -Infinity;

    for (const move of moves) {
      const newState = applyMove(cloneState(state), move);
      const score = minimax(newState, this.depth - 1, -Infinity, Infinity, player);
      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
      }
    }

    return bestMove;
  }
}
