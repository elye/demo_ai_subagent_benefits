import { Strategy, GameState, Move, Piece, Player } from '../types';

// ============================================================
// Heuristic Evaluator Strategy — weighted evaluation function
// considering piece count, kings, board control, and advancement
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

function applyMoveLocal(board: Piece[][], move: Move, player: Player): Piece[][] {
  const nb = cloneBoard(board);
  const piece = nb[move.from.row][move.from.col];
  if (move.jumps) for (const j of move.jumps) nb[j.row][j.col] = Piece.EMPTY;
  nb[move.from.row][move.from.col] = Piece.EMPTY;
  nb[move.to.row][move.to.col] = piece;
  if (player === Player.RED && move.to.row === 0 && piece === Piece.RED) nb[move.to.row][move.to.col] = Piece.RED_KING;
  if (player === Player.BLACK && move.to.row === 7 && piece === Piece.BLACK) nb[move.to.row][move.to.col] = Piece.BLACK_KING;
  return nb;
}

// ============================================================
// Comprehensive heuristic evaluation function
// ============================================================

// Weights for different evaluation components
const WEIGHTS = {
  PIECE_COUNT: 10,
  KING_VALUE: 15,
  ADVANCEMENT: 2,
  CENTER_CONTROL: 1.5,
  BACK_ROW_DEFENSE: 3,
  MOBILITY: 1,
  VULNERABILITY: -2,
  FORMATION: 1.5,
  EDGE_PENALTY: -0.5,
};

function heuristicEvaluate(board: Piece[][], player: Player): number {
  const opp = opponentOf(player);
  let score = 0;

  let myPieces = 0, myKings = 0, oppPieces = 0, oppKings = 0;
  let myAdvancement = 0, oppAdvancement = 0;
  let myCenterControl = 0, oppCenterControl = 0;
  let myBackRow = 0, oppBackRow = 0;
  let myEdge = 0, oppEdge = 0;

  // Center squares have higher value
  const centerWeight = [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 1, 1, 1, 1, 0, 0],
    [0, 1, 2, 2, 2, 2, 1, 0],
    [0, 1, 2, 3, 3, 2, 1, 0],
    [0, 1, 2, 3, 3, 2, 1, 0],
    [0, 1, 2, 2, 2, 2, 1, 0],
    [0, 0, 1, 1, 1, 1, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p === Piece.EMPTY) continue;

      const mine = isPlayerPiece(p, player);

      if (mine) {
        if (isKing(p)) myKings++;
        else myPieces++;
      } else {
        if (isKing(p)) oppKings++;
        else oppPieces++;
      }

      // Advancement (how far pieces have progressed)
      if (!isKing(p)) {
        if (mine) {
          if (isPlayerPiece(p, Player.RED)) myAdvancement += 7 - r;
          else myAdvancement += r;
        } else {
          if (isPlayerPiece(p, Player.RED)) oppAdvancement += 7 - r;
          else oppAdvancement += r;
        }
      }

      // Center control
      if (mine) myCenterControl += centerWeight[r][c];
      else oppCenterControl += centerWeight[r][c];

      // Back row defense (important early/mid game)
      if (mine) {
        if (isPlayerPiece(p, Player.RED) && r === 7) myBackRow++;
        if (isPlayerPiece(p, Player.BLACK) && r === 0) myBackRow++;
      } else {
        if (isPlayerPiece(p, Player.RED) && r === 7) oppBackRow++;
        if (isPlayerPiece(p, Player.BLACK) && r === 0) oppBackRow++;
      }

      // Edge penalty
      if (c === 0 || c === 7) {
        if (mine) myEdge++;
        else oppEdge++;
      }
    }
  }

  // Piece count score
  score += WEIGHTS.PIECE_COUNT * (myPieces - oppPieces);
  score += WEIGHTS.KING_VALUE * (myKings - oppKings);

  // Advancement score
  score += WEIGHTS.ADVANCEMENT * (myAdvancement - oppAdvancement);

  // Center control
  score += WEIGHTS.CENTER_CONTROL * (myCenterControl - oppCenterControl);

  // Back row defense
  score += WEIGHTS.BACK_ROW_DEFENSE * (myBackRow - oppBackRow);

  // Edge penalty
  score += WEIGHTS.EDGE_PENALTY * (myEdge - oppEdge);

  // Mobility (number of legal moves)
  const myMobility = getLegalMoves(board, player).length;
  const oppMobility = getLegalMoves(board, opp).length;
  score += WEIGHTS.MOBILITY * (myMobility - oppMobility);

  // If opponent has no moves, that's a win
  if (oppMobility === 0 || (oppPieces + oppKings) === 0) score += 500;
  if (myMobility === 0 || (myPieces + myKings) === 0) score -= 500;

  // Formation bonus: pieces that protect each other
  let myFormation = 0, oppFormation = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p === Piece.EMPTY) continue;
      const mine = isPlayerPiece(p, player);
      // Check if piece is supported by friendly pieces diagonally behind
      for (const dc of [-1, 1]) {
        const backR = mine ? (isPlayerPiece(p, Player.RED) ? r + 1 : r - 1) : (isPlayerPiece(p, Player.RED) ? r + 1 : r - 1);
        const backC = c + dc;
        if (inBounds(backR, backC)) {
          const supporter = board[backR][backC];
          if (supporter !== Piece.EMPTY && isPlayerPiece(supporter, player) === mine) {
            if (mine) myFormation++;
            else oppFormation++;
          }
        }
      }
    }
  }
  score += WEIGHTS.FORMATION * (myFormation - oppFormation);

  return score;
}

// Alpha-beta search using the heuristic evaluation
function alphaBeta(
  board: Piece[][], player: Player, depth: number,
  alpha: number, beta: number, maximizing: boolean, rootPlayer: Player,
): number {
  const moves = getLegalMoves(board, player);
  if (depth === 0 || moves.length === 0) {
    if (moves.length === 0) return maximizing ? -10000 : 10000;
    return heuristicEvaluate(board, rootPlayer);
  }

  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      const nb = applyMoveLocal(board, move, player);
      const val = alphaBeta(nb, opponentOf(player), depth - 1, alpha, beta, false, rootPlayer);
      best = Math.max(best, val);
      alpha = Math.max(alpha, val);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of moves) {
      const nb = applyMoveLocal(board, move, player);
      const val = alphaBeta(nb, opponentOf(player), depth - 1, alpha, beta, true, rootPlayer);
      best = Math.min(best, val);
      beta = Math.min(beta, val);
      if (beta <= alpha) break;
    }
    return best;
  }
}

export class HeuristicStrategy implements Strategy {
  readonly name = 'Heuristic Evaluator';
  private depth = 5;

  chooseMove(state: GameState): Move {
    const moves = getLegalMoves(state.board, state.currentPlayer);
    if (moves.length === 0) throw new Error('No legal moves available');
    if (moves.length === 1) return moves[0];

    let bestMove = moves[0];
    let bestVal = -Infinity;

    for (const move of moves) {
      const nb = applyMoveLocal(state.board, move, state.currentPlayer);
      const val = alphaBeta(nb, opponentOf(state.currentPlayer), this.depth - 1, -Infinity, Infinity, false, state.currentPlayer);
      if (val > bestVal) {
        bestVal = val;
        bestMove = move;
      }
    }
    return bestMove;
  }
}
