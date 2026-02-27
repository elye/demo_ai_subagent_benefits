import { GameState, Move, Player, Strategy } from '../types.js';
import { getLegalMoves } from '../engine.js';

export class RandomStrategy implements Strategy {
  name = 'Random';

  pickMove(state: GameState, player: Player): Move {
    const moves = getLegalMoves(state.board, player);
    if (moves.length === 0) {
      throw new Error('No legal moves available');
    }
    const index = Math.floor(Math.random() * moves.length);
    return moves[index];
  }
}
