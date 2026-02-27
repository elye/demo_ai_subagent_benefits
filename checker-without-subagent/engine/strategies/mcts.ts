import { Strategy, GameState, Move, Piece, Player } from '../types';

// ============================================================
// Monte Carlo Tree Search (MCTS) — 1000 simulations per move
// ============================================================

function isPlayerPiece(piece: Piece, player: Player): boolean {
  if (player === Player.RED) return piece === Piece.RED || piece === Piece.RED_KING;
  return piece === Piece.BLACK || piece === Piece.BLACK_KING;
}

function isKing(piece: Piece): boolean {
  return piece === Piece.RED_KING || piece === Piece.BLACK_KING;
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function opponentOf(player: Player): Player {
  return player === Player.RED ? Player.BLACK : Player.RED;
}

function moveDirs(piece: Piece, player: Player): number[] {
  if (isKing(piece)) return [-1, 1];
  return player === Player.RED ? [-1] : [1];
}

function cloneBoard(board: Piece[][]): Piece[][] {
  return board.map(r => [...r]);
}

function getSimpleMoves(board: Piece[][], player: Player): Move[] {
  const moves: Move[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!isPlayerPiece(piece, player)) continue;
      for (const dr of moveDirs(piece, player)) {
        for (const dc of [-1, 1]) {
          const nr = r + dr, nc = c + dc;
          if (!inBounds(nr, nc) || board[nr][nc] !== Piece.EMPTY) continue;
          moves.push({ from: { row: r, col: c }, to: { row: nr, col: nc }, jumps: [], path: [{ row: r, col: c }, { row: nr, col: nc }] });
        }
      }
    }
  }
  return moves;
}

function getJumpsForPiece(board: Piece[][], player: Player, row: number, col: number, piece: Piece): Move[] {
  const jumps: Move[] = [];
  for (const dr of moveDirs(piece, player)) {
    for (const dc of [-1, 1]) {
      const midR = row + dr, midC = col + dc;
      const endR = row + 2 * dr, endC = col + 2 * dc;
      if (!inBounds(endR, endC)) continue;
      if (board[midR][midC] === Piece.EMPTY || isPlayerPiece(board[midR][midC], player)) continue;
      if (board[endR][endC] !== Piece.EMPTY) continue;
      jumps.push({ from: { row, col }, to: { row: endR, col: endC }, jumps: [{ row: midR, col: midC }], path: [{ row, col }, { row: endR, col: endC }] });
    }
  }
  return jumps;
}

function getMultiJumps(
  board: Piece[][], player: Player, row: number, col: number,
  piece: Piece, jumped: { row: number; col: number }[], path: { row: number; col: number }[],
): Move[] {
  let cur = piece;
  if (row === 0 && player === Player.RED && piece === Piece.RED) cur = Piece.RED_KING;
  if (row === 7 && player === Player.BLACK && piece === Piece.BLACK) cur = Piece.BLACK_KING;
  if (cur !== piece && jumped.length > 0) {
    return [{ from: path[0], to: { row, col }, jumps: [...jumped], path: [...path] }];
  }
  const nexts = getJumpsForPiece(board, player, row, col, cur)
    .filter(j => !jumped.some(p => p.row === j.jumps![0].row && p.col === j.jumps![0].col));
  if (nexts.length === 0) {
    if (jumped.length === 0) return [];
    return [{ from: path[0], to: { row, col }, jumps: [...jumped], path: [...path] }];
  }
  const results: Move[] = [];
  for (const nj of nexts) {
    const nb = cloneBoard(board);
    nb[nj.jumps![0].row][nj.jumps![0].col] = Piece.EMPTY;
    nb[nj.to.row][nj.to.col] = nb[row][col];
    nb[row][col] = Piece.EMPTY;
    results.push(...getMultiJumps(nb, player, nj.to.row, nj.to.col, cur, [...jumped, nj.jumps![0]], [...path, nj.to]));
  }
  return results;
}

function getLegalMoves(board: Piece[][], player: Player): Move[] {
  const allJumps: Move[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (!isPlayerPiece(board[r][c], player)) continue;
      allJumps.push(...getMultiJumps(board, player, r, c, board[r][c], [], [{ row: r, col: c }]));
    }
  }
  if (allJumps.length > 0) return allJumps;
  return getSimpleMoves(board, player);
}

function applyMove(board: Piece[][], move: Move, player: Player): Piece[][] {
  const nb = cloneBoard(board);
  const piece = nb[move.from.row][move.from.col];
  if (move.jumps) for (const j of move.jumps) nb[j.row][j.col] = Piece.EMPTY;
  nb[move.from.row][move.from.col] = Piece.EMPTY;
  nb[move.to.row][move.to.col] = piece;
  if (player === Player.RED && move.to.row === 0 && piece === Piece.RED) nb[move.to.row][move.to.col] = Piece.RED_KING;
  if (player === Player.BLACK && move.to.row === 7 && piece === Piece.BLACK) nb[move.to.row][move.to.col] = Piece.BLACK_KING;
  return nb;
}

function countPieces(board: Piece[][], player: Player): number {
  let count = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (isPlayerPiece(board[r][c], player)) count++;
    }
  }
  return count;
}

// Board evaluation for MCTS playout heuristic
function evaluate(board: Piece[][], player: Player): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p === Piece.EMPTY) continue;
      const val = isKing(p) ? 3 : 1;
      score += isPlayerPiece(p, player) ? val : -val;
    }
  }
  return score;
}

// MCTS Node
class MCTSNode {
  move: Move | null;
  parent: MCTSNode | null;
  children: MCTSNode[] = [];
  wins = 0;
  visits = 0;
  untriedMoves: Move[];
  board: Piece[][];
  player: Player; // player who will move next from this state
  rootPlayer: Player;

  constructor(board: Piece[][], player: Player, rootPlayer: Player, move: Move | null, parent: MCTSNode | null, untriedMoves: Move[]) {
    this.board = board;
    this.player = player;
    this.rootPlayer = rootPlayer;
    this.move = move;
    this.parent = parent;
    this.untriedMoves = untriedMoves;
  }

  ucb1(explorationConstant = 1.41): number {
    if (this.visits === 0) return Infinity;
    return (this.wins / this.visits) + explorationConstant * Math.sqrt(Math.log(this.parent!.visits) / this.visits);
  }

  bestChild(): MCTSNode {
    let best = this.children[0];
    let bestVal = -Infinity;
    for (const child of this.children) {
      const val = child.ucb1();
      if (val > bestVal) {
        bestVal = val;
        best = child;
      }
    }
    return best;
  }

  expand(): MCTSNode {
    const idx = Math.floor(Math.random() * this.untriedMoves.length);
    const move = this.untriedMoves.splice(idx, 1)[0];
    const newBoard = applyMove(this.board, move, this.player);
    const nextPlayer = opponentOf(this.player);
    const nextMoves = getLegalMoves(newBoard, nextPlayer);
    const child = new MCTSNode(newBoard, nextPlayer, this.rootPlayer, move, this, nextMoves);
    this.children.push(child);
    return child;
  }

  isFullyExpanded(): boolean {
    return this.untriedMoves.length === 0;
  }

  isTerminal(): boolean {
    return getLegalMoves(this.board, this.player).length === 0 ||
           countPieces(this.board, this.player) === 0;
  }
}

function simulate(board: Piece[][], player: Player, rootPlayer: Player): number {
  let currentBoard = board;
  let currentPlayer = player;
  let moveCount = 0;
  const maxSimMoves = 80;

  while (moveCount < maxSimMoves) {
    const moves = getLegalMoves(currentBoard, currentPlayer);
    if (moves.length === 0 || countPieces(currentBoard, currentPlayer) === 0) {
      // Current player lost
      return currentPlayer === rootPlayer ? 0 : 1;
    }
    const move = moves[Math.floor(Math.random() * moves.length)];
    currentBoard = applyMove(currentBoard, move, currentPlayer);
    currentPlayer = opponentOf(currentPlayer);
    moveCount++;
  }

  // Evaluate final position
  const score = evaluate(currentBoard, rootPlayer);
  if (score > 0) return 1;
  if (score < 0) return 0;
  return 0.5;
}

function backpropagate(node: MCTSNode | null, result: number): void {
  while (node !== null) {
    node.visits++;
    node.wins += result;
    // Flip result for opponent
    result = 1 - result;
    node = node.parent;
  }
}

export class MCTSStrategy implements Strategy {
  readonly name = 'MCTS';
  private simulations = 1000;

  chooseMove(state: GameState): Move {
    const moves = getLegalMoves(state.board, state.currentPlayer);
    if (moves.length === 0) throw new Error('No legal moves available');
    if (moves.length === 1) return moves[0];

    const root = new MCTSNode(
      state.board, state.currentPlayer, state.currentPlayer,
      null, null, [...moves],
    );

    for (let i = 0; i < this.simulations; i++) {
      let node = root;

      // Selection
      while (node.isFullyExpanded() && node.children.length > 0) {
        node = node.bestChild();
      }

      // Expansion
      if (!node.isTerminal() && !node.isFullyExpanded()) {
        node = node.expand();
      }

      // Simulation
      const result = simulate(node.board, node.player, state.currentPlayer);

      // Backpropagation
      backpropagate(node, result);
    }

    // Choose the child with the most visits
    let bestChild = root.children[0];
    let mostVisits = 0;
    for (const child of root.children) {
      if (child.visits > mostVisits) {
        mostVisits = child.visits;
        bestChild = child;
      }
    }

    return bestChild.move!;
  }
}
