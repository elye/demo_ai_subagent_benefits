import { Strategy, GameState, Move, Piece, Player } from '../types';

// ============================================================
// Iterative Deepening — alpha-beta with iterative deepening
// and a transposition table, time-limited to 2 seconds per move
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

function boardToKey(board: Piece[][]): string {
  return board.map(row => row.join('')).join('');
}

// Board evaluation with comprehensive heuristics
function evaluate(board: Piece[][], player: Player): number {
  let score = 0;
  let playerPieces = 0, oppPieces = 0;
  const opp = opponentOf(player);

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p === Piece.EMPTY) continue;

      const mine = isPlayerPiece(p, player);
      if (mine) playerPieces++; else oppPieces++;

      let val = 0;
      if (isKing(p)) {
        val = 5;
        // King centrality bonus
        const centerDist = Math.abs(r - 3.5) + Math.abs(c - 3.5);
        val += (4 - centerDist) * 0.15;
      } else {
        val = 2;
        // Advancement
        if (isPlayerPiece(p, Player.RED)) val += (7 - r) * 0.25;
        else val += r * 0.25;
        // Edge protection
        if (c === 0 || c === 7) val += 0.1;
      }

      // Mobility: count available moves for each piece
      if (mine) {
        const pieceMoves = getJumpsForPiece(board, player, r, c, p);
        val += pieceMoves.length * 0.1;
      }

      score += mine ? val : -val;
    }
  }

  // Endgame: if opponent has few pieces, be more aggressive
  if (oppPieces <= 2) score += 3;
  if (playerPieces <= 2) score -= 3;

  return score;
}

// Transposition table entry
interface TTEntry {
  depth: number;
  score: number;
  flag: 'exact' | 'lower' | 'upper';
}

class TimeoutError extends Error {
  constructor() { super('Search timed out'); }
}

function alphaBetaTT(
  board: Piece[][], player: Player, depth: number,
  alpha: number, beta: number, maximizing: boolean,
  rootPlayer: Player, tt: Map<string, TTEntry>, deadline: number,
): number {
  if (Date.now() > deadline) throw new TimeoutError();

  const key = boardToKey(board) + player + (maximizing ? 'M' : 'm');
  const ttEntry = tt.get(key);
  if (ttEntry && ttEntry.depth >= depth) {
    if (ttEntry.flag === 'exact') return ttEntry.score;
    if (ttEntry.flag === 'lower') alpha = Math.max(alpha, ttEntry.score);
    if (ttEntry.flag === 'upper') beta = Math.min(beta, ttEntry.score);
    if (alpha >= beta) return ttEntry.score;
  }

  const moves = getLegalMoves(board, player);
  if (depth === 0 || moves.length === 0) {
    if (moves.length === 0) return maximizing ? -1000 : 1000;
    return evaluate(board, rootPlayer);
  }

  let bestVal: number;
  let flag: 'exact' | 'lower' | 'upper';

  if (maximizing) {
    bestVal = -Infinity;
    flag = 'upper';
    for (const move of moves) {
      const nb = applyMoveLocal(board, move, player);
      const val = alphaBetaTT(nb, opponentOf(player), depth - 1, alpha, beta, false, rootPlayer, tt, deadline);
      if (val > bestVal) bestVal = val;
      if (val > alpha) { alpha = val; flag = 'exact'; }
      if (beta <= alpha) { flag = 'lower'; break; }
    }
  } else {
    bestVal = Infinity;
    flag = 'upper';
    for (const move of moves) {
      const nb = applyMoveLocal(board, move, player);
      const val = alphaBetaTT(nb, opponentOf(player), depth - 1, alpha, beta, true, rootPlayer, tt, deadline);
      if (val < bestVal) bestVal = val;
      if (val < beta) { beta = val; flag = 'exact'; }
      if (beta <= alpha) { flag = 'lower'; break; }
    }
  }

  tt.set(key, { depth, score: bestVal, flag });
  return bestVal;
}

export class IterativeDeepeningStrategy implements Strategy {
  readonly name = 'Iterative Deepening';
  private timeLimitMs = 2000;

  chooseMove(state: GameState): Move {
    const moves = getLegalMoves(state.board, state.currentPlayer);
    if (moves.length === 0) throw new Error('No legal moves available');
    if (moves.length === 1) return moves[0];

    const deadline = Date.now() + this.timeLimitMs;
    let bestMove = moves[0];
    const tt = new Map<string, TTEntry>();

    for (let depth = 1; depth <= 30; depth++) {
      if (Date.now() > deadline) break;

      try {
        let currentBest = moves[0];
        let currentBestVal = -Infinity;

        for (const move of moves) {
          if (Date.now() > deadline) throw new TimeoutError();
          const nb = applyMoveLocal(state.board, move, state.currentPlayer);
          const val = alphaBetaTT(
            nb, opponentOf(state.currentPlayer), depth - 1,
            -Infinity, Infinity, false, state.currentPlayer, tt, deadline,
          );
          if (val > currentBestVal) {
            currentBestVal = val;
            currentBest = move;
          }
        }

        bestMove = currentBest; // Only update if complete iteration finished
      } catch (e) {
        if (!(e instanceof TimeoutError)) throw e;
        break;
      }
    }

    return bestMove;
  }
}
