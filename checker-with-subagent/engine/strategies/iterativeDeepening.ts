// ── Iterative Deepening Alpha-Beta Strategy ──

import {
  Board,
  BOARD_SIZE,
  GameState,
  Move,
  PieceType,
  Player,
  Strategy,
} from '../types.js';
import { getLegalMoves, applyMove, cloneState, opponent } from '../engine.js';

// ────────────────────────────────────────
// Transposition table types
// ────────────────────────────────────────

const enum TTFlag {
  EXACT = 0,
  LOWER_BOUND = 1,
  UPPER_BOUND = 2,
}

interface TTEntry {
  depth: number;
  score: number;
  flag: TTFlag;
  bestMove: Move | null;
}

// ────────────────────────────────────────
// Constants
// ────────────────────────────────────────

const TIME_LIMIT_MS = 2000;
const INF = 1_000_000;

// ────────────────────────────────────────
// Board hashing (string-based key)
// ────────────────────────────────────────

function boardKey(board: Board, currentPlayer: Player): string {
  let key = currentPlayer === Player.RED ? 'R|' : 'B|';
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const p = board[r][c];
      if (p) {
        if (p.player === Player.RED) {
          key += p.type === PieceType.KING ? 'R' : 'r';
        } else {
          key += p.type === PieceType.KING ? 'B' : 'b';
        }
      } else {
        key += '.';
      }
    }
  }
  return key;
}

// ────────────────────────────────────────
// Evaluation function
// ────────────────────────────────────────

function evaluate(board: Board, player: Player): number {
  const opp = opponent(player);

  let score = 0;

  // Piece values
  const MAN_VALUE = 100;
  const KING_VALUE = 300;

  // Center squares get a bonus
  const CENTER_BONUS = 10;
  const centerCols = new Set([2, 3, 4, 5]);
  const centerRows = new Set([2, 3, 4, 5]);

  // Advancement bonus for men (closer to promotion)
  const ADVANCE_BONUS = 5;

  let playerPieces = 0;
  let oppPieces = 0;
  let playerMobility = 0;
  let oppMobility = 0;

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const piece = board[r][c];
      if (!piece) continue;

      const isPlayer = piece.player === player;
      const value = piece.type === PieceType.KING ? KING_VALUE : MAN_VALUE;

      if (isPlayer) {
        score += value;
        playerPieces++;

        // Center control
        if (centerRows.has(r) && centerCols.has(c)) {
          score += CENTER_BONUS;
        }

        // Advancement bonus for men
        if (piece.type === PieceType.MAN) {
          if (player === Player.RED) {
            // Red moves up (row 7 -> 0), advancement = 7 - row
            score += ADVANCE_BONUS * (7 - r);
          } else {
            // Black moves down (row 0 -> 7), advancement = row
            score += ADVANCE_BONUS * r;
          }
        }
      } else {
        score -= value;
        oppPieces++;

        // Center control for opponent
        if (centerRows.has(r) && centerCols.has(c)) {
          score -= CENTER_BONUS;
        }

        // Advancement bonus for opponent's men
        if (piece.type === PieceType.MAN) {
          if (opp === Player.RED) {
            score -= ADVANCE_BONUS * (7 - r);
          } else {
            score -= ADVANCE_BONUS * r;
          }
        }
      }
    }
  }

  // Mobility
  playerMobility = getLegalMoves(board, player).length;
  oppMobility = getLegalMoves(board, opp).length;
  score += (playerMobility - oppMobility) * 5;

  // Terminal conditions
  if (oppPieces === 0 || oppMobility === 0) {
    score = INF - 1; // winning
  } else if (playerPieces === 0 || playerMobility === 0) {
    score = -(INF - 1); // losing
  }

  return score;
}

// ────────────────────────────────────────
// Iterative Deepening Strategy
// ────────────────────────────────────────

export class IterativeDeepeningStrategy implements Strategy {
  name = 'Iterative Deepening';

  private transpositionTable: Map<string, TTEntry> = new Map();
  private startTime = 0;
  private timeUp = false;

  pickMove(state: GameState, player: Player): Move {
    const moves = getLegalMoves(state.board, player);
    if (moves.length === 0) {
      throw new Error('No legal moves available');
    }
    if (moves.length === 1) {
      return moves[0];
    }

    this.transpositionTable.clear();
    this.startTime = Date.now();
    this.timeUp = false;

    let bestMove = moves[0];
    let bestScore = -INF;

    // Iterative deepening: increase depth until time runs out
    for (let depth = 1; ; depth++) {
      if (this.isTimeUp()) break;

      let currentBest = moves[0];
      let currentBestScore = -INF;
      let completedSearch = true;

      // Order moves: try the previous best move first
      const orderedMoves = this.orderMoves(moves, bestMove);

      for (const move of orderedMoves) {
        if (this.isTimeUp()) {
          completedSearch = false;
          break;
        }

        const newState = applyMove(cloneState(state), move);
        const score = -this.alphaBeta(newState, depth - 1, -INF, INF, opponent(player), player);

        if (this.isTimeUp()) {
          completedSearch = false;
          break;
        }

        if (score > currentBestScore) {
          currentBestScore = score;
          currentBest = move;
        }
      }

      // Only update best move if we completed this depth fully
      if (completedSearch) {
        bestMove = currentBest;
        bestScore = currentBestScore;

        // If we found a forced win, stop early
        if (bestScore >= INF - 100) break;
      }
    }

    return bestMove;
  }

  private isTimeUp(): boolean {
    if (this.timeUp) return true;
    if (Date.now() - this.startTime >= TIME_LIMIT_MS) {
      this.timeUp = true;
      return true;
    }
    return false;
  }

  private orderMoves(moves: Move[], bestMove: Move | null): Move[] {
    if (!bestMove) return moves;

    const ordered: Move[] = [];
    let best: Move | null = null;

    for (const m of moves) {
      if (
        m.from.row === bestMove.from.row &&
        m.from.col === bestMove.from.col &&
        m.to.row === bestMove.to.row &&
        m.to.col === bestMove.to.col
      ) {
        best = m;
      } else {
        // Prioritize captures
        if (m.jumps && m.jumps.length > 0) {
          ordered.unshift(m);
        } else {
          ordered.push(m);
        }
      }
    }

    if (best) {
      ordered.unshift(best);
    }

    return ordered;
  }

  private alphaBeta(
    state: GameState,
    depth: number,
    alpha: number,
    beta: number,
    currentPlayer: Player,
    maximizingPlayer: Player,
  ): number {
    if (this.isTimeUp()) return 0;

    const key = boardKey(state.board, currentPlayer);

    // Transposition table lookup
    const ttEntry = this.transpositionTable.get(key);
    if (ttEntry && ttEntry.depth >= depth) {
      if (ttEntry.flag === TTFlag.EXACT) {
        return ttEntry.score;
      } else if (ttEntry.flag === TTFlag.LOWER_BOUND) {
        alpha = Math.max(alpha, ttEntry.score);
      } else if (ttEntry.flag === TTFlag.UPPER_BOUND) {
        beta = Math.min(beta, ttEntry.score);
      }
      if (alpha >= beta) {
        return ttEntry.score;
      }
    }

    const moves = getLegalMoves(state.board, currentPlayer);

    // Terminal or depth-0 node
    if (depth === 0 || moves.length === 0) {
      const score = evaluate(state.board, maximizingPlayer);
      this.transpositionTable.set(key, {
        depth,
        score,
        flag: TTFlag.EXACT,
        bestMove: null,
      });
      return score;
    }

    // Order moves using TT best move
    const ttBestMove = ttEntry?.bestMove ?? null;
    const orderedMoves = this.orderMoves(moves, ttBestMove);

    const isMaximizing = currentPlayer === maximizingPlayer;
    let bestScore = isMaximizing ? -INF : INF;
    let bestMove: Move | null = null;
    let flag: TTFlag = isMaximizing ? TTFlag.UPPER_BOUND : TTFlag.LOWER_BOUND;

    for (const move of orderedMoves) {
      if (this.isTimeUp()) return bestScore;

      const newState = applyMove(cloneState(state), move);
      const score = this.alphaBeta(
        newState,
        depth - 1,
        alpha,
        beta,
        opponent(currentPlayer),
        maximizingPlayer,
      );

      if (this.isTimeUp()) return bestScore;

      if (isMaximizing) {
        if (score > bestScore) {
          bestScore = score;
          bestMove = move;
        }
        alpha = Math.max(alpha, bestScore);
      } else {
        if (score < bestScore) {
          bestScore = score;
          bestMove = move;
        }
        beta = Math.min(beta, bestScore);
      }

      if (alpha >= beta) {
        flag = isMaximizing ? TTFlag.LOWER_BOUND : TTFlag.UPPER_BOUND;
        break;
      }
    }

    // If we didn't cut off, the score is exact
    if (alpha < beta) {
      flag = TTFlag.EXACT;
    }

    this.transpositionTable.set(key, {
      depth,
      score: bestScore,
      flag,
      bestMove,
    });

    return bestScore;
  }
}
