// ── Heuristic Evaluator Strategy ──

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

// ────────────────────────────────────────
// Evaluation weights
// ────────────────────────────────────────

const WEIGHTS = {
  MAN_VALUE: 100,
  KING_VALUE: 175,
  CENTER_CONTROL: 15,
  ADVANCEMENT: 10,
  MOBILITY: 5,
  BACK_ROW: 20,
} as const;

// Center squares are weighted more heavily for board control
const CENTER_BONUS: number[][] = (() => {
  const bonus: number[][] = Array.from({ length: BOARD_SIZE }, () =>
    Array(BOARD_SIZE).fill(0),
  );
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const distFromCenter =
        Math.abs(r - 3.5) + Math.abs(c - 3.5);
      // Squares closer to center get higher bonus (max ~3)
      bonus[r][c] = Math.max(0, 4 - distFromCenter);
    }
  }
  return bonus;
})();

// ────────────────────────────────────────
// Evaluation function
// ────────────────────────────────────────

/**
 * Evaluate a board state from the perspective of the given player.
 * Positive scores favour the player, negative scores favour the opponent.
 */
function evaluate(state: GameState, player: Player): number {
  const opp = opponent(player);
  let score = 0;

  let playerMen = 0;
  let playerKings = 0;
  let oppMen = 0;
  let oppKings = 0;

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const piece = state.board[r][c];
      if (!piece) continue;

      const isPlayer = piece.player === player;
      const sign = isPlayer ? 1 : -1;

      // Piece value
      if (piece.type === PieceType.KING) {
        score += sign * WEIGHTS.KING_VALUE;
        if (isPlayer) playerKings++;
        else oppKings++;
      } else {
        score += sign * WEIGHTS.MAN_VALUE;
        if (isPlayer) playerMen++;
        else oppMen++;
      }

      // Center control
      score += sign * WEIGHTS.CENTER_CONTROL * CENTER_BONUS[r][c];

      // Advancement — how far a man has progressed toward kinging
      if (piece.type === PieceType.MAN) {
        const advancement =
          piece.player === Player.RED
            ? (BOARD_SIZE - 1 - r) // Red advances toward row 0
            : r; // Black advances toward row 7
        score += sign * WEIGHTS.ADVANCEMENT * advancement;
      }

      // Back row defence — men on the home rank protect against kings
      if (piece.type === PieceType.MAN) {
        const homeRow =
          piece.player === Player.RED ? BOARD_SIZE - 1 : 0;
        if (r === homeRow) {
          score += sign * WEIGHTS.BACK_ROW;
        }
      }
    }
  }

  // Mobility
  const playerMoves = getLegalMoves(state.board, player).length;
  const oppMoves = getLegalMoves(state.board, opp).length;
  score += WEIGHTS.MOBILITY * (playerMoves - oppMoves);

  // Terminal detection — huge bonus / penalty for wins / losses
  if (oppMen + oppKings === 0 || oppMoves === 0) {
    score += 100_000;
  }
  if (playerMen + playerKings === 0 || playerMoves === 0) {
    score -= 100_000;
  }

  return score;
}

// ────────────────────────────────────────
// Minimax with alpha-beta pruning
// ────────────────────────────────────────

const SEARCH_DEPTH = 4;

function minimax(
  state: GameState,
  depth: number,
  alpha: number,
  beta: number,
  maximising: boolean,
  player: Player,
): number {
  if (depth === 0) {
    return evaluate(state, player);
  }

  const currentPlayer = state.currentPlayer;
  const moves = getLegalMoves(state.board, currentPlayer);

  if (moves.length === 0) {
    // Current player has no moves — they lose
    return currentPlayer === player ? -100_000 + (SEARCH_DEPTH - depth) : 100_000 - (SEARCH_DEPTH - depth);
  }

  if (maximising) {
    let value = -Infinity;
    for (const move of moves) {
      const nextState = applyMove(cloneState(state), move);
      const childValue = minimax(nextState, depth - 1, alpha, beta, false, player);
      value = Math.max(value, childValue);
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return value;
  } else {
    let value = Infinity;
    for (const move of moves) {
      const nextState = applyMove(cloneState(state), move);
      const childValue = minimax(nextState, depth - 1, alpha, beta, true, player);
      value = Math.min(value, childValue);
      beta = Math.min(beta, value);
      if (alpha >= beta) break;
    }
    return value;
  }
}

// ────────────────────────────────────────
// Strategy implementation
// ────────────────────────────────────────

export class HeuristicStrategy implements Strategy {
  name = 'Heuristic';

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
      // After our move it's the opponent's maximising turn → we pass false
      const value = minimax(
        nextState,
        SEARCH_DEPTH - 1,
        -Infinity,
        Infinity,
        false,
        player,
      );

      if (value > bestValue) {
        bestValue = value;
        bestMove = move;
      }
    }

    return bestMove;
  }
}
