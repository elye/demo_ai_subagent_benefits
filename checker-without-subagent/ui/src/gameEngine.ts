import { Piece, Player, Move, GameState, Strategy } from '@engine/types';
import {
  createInitialState,
  getLegalMoves,
  applyMoveToState,
  isGameOver,
  getGameResult,
  countPieces,
  isPlayerPiece,
  isKing,
} from '@engine/board';
import { RandomStrategy } from '@engine/strategies/random';
import { MinimaxStrategy } from '@engine/strategies/minimax';
import { AlphaBetaStrategy } from '@engine/strategies/alphabeta';
import { MCTSStrategy } from '@engine/strategies/mcts';
import { IterativeDeepeningStrategy } from '@engine/strategies/iterativeDeepening';
import { HeuristicStrategy } from '@engine/strategies/heuristic';

export {
  Piece,
  Player,
  createInitialState,
  getLegalMoves,
  applyMoveToState,
  isGameOver,
  getGameResult,
  countPieces,
  isPlayerPiece,
  isKing,
};
export type { Move, GameState, Strategy };

export const STRATEGY_OPTIONS: { label: string; create: () => Strategy }[] = [
  { label: 'Random', create: () => new RandomStrategy() },
  { label: 'Minimax (depth 4)', create: () => new MinimaxStrategy() },
  { label: 'Alpha-Beta (depth 6)', create: () => new AlphaBetaStrategy() },
  { label: 'MCTS (1000 sims)', create: () => new MCTSStrategy() },
  { label: 'Iterative Deepening', create: () => new IterativeDeepeningStrategy() },
  { label: 'Heuristic Evaluator', create: () => new HeuristicStrategy() },
];
