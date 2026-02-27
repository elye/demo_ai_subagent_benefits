// ── Monte Carlo Tree Search Strategy ──

import {
  GameState,
  GameResult,
  Move,
  Player,
  Strategy,
} from '../types.js';

import {
  getLegalMoves,
  applyMove,
  cloneState,
  checkGameResult,
  opponent,
} from '../engine.js';

const SIMULATIONS = 1000;
const EXPLORATION_CONSTANT = Math.SQRT2;

class MCTSNode {
  state: GameState;
  parent: MCTSNode | null;
  move: Move | null; // the move that led to this node
  children: MCTSNode[];
  untriedMoves: Move[];
  wins: number;
  visits: number;
  player: Player; // the player who *moved* to reach this node

  constructor(state: GameState, parent: MCTSNode | null = null, move: Move | null = null) {
    this.state = state;
    this.parent = parent;
    this.move = move;
    this.children = [];
    this.wins = 0;
    this.visits = 0;
    // The player who just moved (parent's currentPlayer before the move)
    this.player = opponent(state.currentPlayer);
    this.untriedMoves = getLegalMoves(state.board, state.currentPlayer);
  }

  /** UCB1 value for child selection */
  ucb1(): number {
    if (this.visits === 0) return Infinity;
    return (
      this.wins / this.visits +
      EXPLORATION_CONSTANT * Math.sqrt(Math.log(this.parent!.visits) / this.visits)
    );
  }

  /** Is this node fully expanded (all moves tried)? */
  isFullyExpanded(): boolean {
    return this.untriedMoves.length === 0;
  }

  /** Is this a terminal node? */
  isTerminal(): boolean {
    return checkGameResult(this.state) !== null;
  }

  /** Select best child by UCB1 */
  bestChild(): MCTSNode {
    let best: MCTSNode | null = null;
    let bestValue = -Infinity;
    for (const child of this.children) {
      const value = child.ucb1();
      if (value > bestValue) {
        bestValue = value;
        best = child;
      }
    }
    return best!;
  }

  /** Expand: pick a random untried move, create a child node */
  expand(): MCTSNode {
    const idx = Math.floor(Math.random() * this.untriedMoves.length);
    const move = this.untriedMoves.splice(idx, 1)[0];
    const newState = applyMove(cloneState(this.state), move);
    const child = new MCTSNode(newState, this, move);
    this.children.push(child);
    return child;
  }
}

/** Run a random playout from the given state and return the game result. */
function simulate(state: GameState): GameResult {
  let current = cloneState(state);
  let result = checkGameResult(current);
  // Cap rollout length to prevent infinite games
  const maxRolloutMoves = 200;
  let rolloutMoves = 0;

  while (result === null && rolloutMoves < maxRolloutMoves) {
    const moves = getLegalMoves(current.board, current.currentPlayer);
    if (moves.length === 0) {
      // Current player has no moves → they lose
      return current.currentPlayer === Player.RED
        ? GameResult.BLACK_WIN
        : GameResult.RED_WIN;
    }
    const move = moves[Math.floor(Math.random() * moves.length)];
    current = applyMove(current, move);
    result = checkGameResult(current);
    rolloutMoves++;
  }

  return result ?? GameResult.DRAW;
}

/** Backpropagate the simulation result up the tree. */
function backpropagate(node: MCTSNode | null, result: GameResult, rootPlayer: Player): void {
  while (node !== null) {
    node.visits++;
    // Count a win for this node if the result favours the player who moved to reach it
    if (
      (node.player === Player.RED && result === GameResult.RED_WIN) ||
      (node.player === Player.BLACK && result === GameResult.BLACK_WIN)
    ) {
      node.wins++;
    } else if (result === GameResult.DRAW) {
      node.wins += 0.5;
    }
    node = node.parent;
  }
}

export class MCTSStrategy implements Strategy {
  name = 'MCTS';

  pickMove(state: GameState, player: Player): Move {
    const root = new MCTSNode(cloneState(state));

    // If only one legal move, return it immediately
    const legalMoves = getLegalMoves(state.board, state.currentPlayer);
    if (legalMoves.length === 1) {
      return legalMoves[0];
    }

    for (let i = 0; i < SIMULATIONS; i++) {
      // 1. Selection – walk down tree choosing best children
      let node = root;
      while (node.isFullyExpanded() && !node.isTerminal()) {
        node = node.bestChild();
      }

      // 2. Expansion – if the node is not terminal, expand it
      if (!node.isTerminal()) {
        node = node.expand();
      }

      // 3. Simulation – random rollout from the expanded node
      const result = simulate(node.state);

      // 4. Backpropagation – propagate result up the tree
      backpropagate(node, result, player);
    }

    // Pick the child with the most visits (most robust choice)
    let bestMove: Move | null = null;
    let bestVisits = -1;
    for (const child of root.children) {
      if (child.visits > bestVisits) {
        bestVisits = child.visits;
        bestMove = child.move;
      }
    }

    return bestMove!;
  }
}
