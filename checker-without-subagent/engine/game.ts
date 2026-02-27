import { GameState, GameResult, Strategy, Player } from './types';
import { createInitialState, applyMoveToState, isGameOver, getGameResult } from './board';

export interface GameOptions {
  maxMoves?: number;
  onMove?: (state: GameState, moveNumber: number) => void;
}

export function playGame(
  redStrategy: Strategy,
  blackStrategy: Strategy,
  options: GameOptions = {},
): { result: GameResult; finalState: GameState } {
  let state = createInitialState();
  const maxMoves = options.maxMoves ?? 200;

  while (!isGameOver(state) && state.moveCount < maxMoves) {
    const strategy = state.currentPlayer === Player.RED ? redStrategy : blackStrategy;
    const move = strategy.chooseMove(state);
    state = applyMoveToState(state, move);

    if (options.onMove) {
      options.onMove(state, state.moveCount);
    }
  }

  const result = getGameResult(state);
  return {
    result: result ?? { winner: null, reason: 'draw_by_move_limit', totalMoves: state.moveCount },
    finalState: state,
  };
}
