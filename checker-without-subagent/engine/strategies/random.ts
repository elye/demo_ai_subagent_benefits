import { Strategy, GameState, Move, Piece, Player } from '../types';

// ============================================================
// Random Strategy — picks a random legal move
// ============================================================

function getLegalMovesLocal(board: Piece[][], player: Player): Move[] {
  const jumps = getJumpMovesLocal(board, player);
  if (jumps.length > 0) return jumps;
  return getSimpleMovesLocal(board, player);
}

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

function moveDirs(piece: Piece, player: Player): number[] {
  if (isKing(piece)) return [-1, 1];
  return player === Player.RED ? [-1] : [1];
}

function getSimpleMovesLocal(board: Piece[][], player: Player): Move[] {
  const moves: Move[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!isPlayerPiece(piece, player)) continue;
      const rowDirs = moveDirs(piece, player);
      for (const dr of rowDirs) {
        for (const dc of [-1, 1]) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(nr, nc) || board[nr][nc] !== Piece.EMPTY) continue;
          moves.push({
            from: { row: r, col: c },
            to: { row: nr, col: nc },
            jumps: [],
            path: [{ row: r, col: c }, { row: nr, col: nc }],
          });
        }
      }
    }
  }
  return moves;
}

function getJumpsForPiece(board: Piece[][], player: Player, row: number, col: number, piece: Piece): Move[] {
  const jumps: Move[] = [];
  const rowDirs = moveDirs(piece, player);
  for (const dr of rowDirs) {
    for (const dc of [-1, 1]) {
      const midR = row + dr, midC = col + dc;
      const endR = row + 2 * dr, endC = col + 2 * dc;
      if (!inBounds(endR, endC)) continue;
      if (board[midR][midC] === Piece.EMPTY || isPlayerPiece(board[midR][midC], player)) continue;
      if (board[endR][endC] !== Piece.EMPTY) continue;
      jumps.push({
        from: { row, col },
        to: { row: endR, col: endC },
        jumps: [{ row: midR, col: midC }],
        path: [{ row, col }, { row: endR, col: endC }],
      });
    }
  }
  return jumps;
}

function cloneBoard(board: Piece[][]): Piece[][] {
  return board.map(r => [...r]);
}

function getMultiJumps(
  board: Piece[][], player: Player, row: number, col: number,
  piece: Piece, jumped: { row: number; col: number }[], path: { row: number; col: number }[],
): Move[] {
  let currentPiece = piece;
  if (row === 0 && player === Player.RED && piece === Piece.RED) currentPiece = Piece.RED_KING;
  if (row === 7 && player === Player.BLACK && piece === Piece.BLACK) currentPiece = Piece.BLACK_KING;
  if (currentPiece !== piece && jumped.length > 0) {
    return [{ from: path[0], to: { row, col }, jumps: [...jumped], path: [...path] }];
  }

  const nexts = getJumpsForPiece(board, player, row, col, currentPiece)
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
    results.push(...getMultiJumps(nb, player, nj.to.row, nj.to.col, currentPiece,
      [...jumped, nj.jumps![0]], [...path, nj.to]));
  }
  return results;
}

function getJumpMovesLocal(board: Piece[][], player: Player): Move[] {
  const allJumps: Move[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (!isPlayerPiece(board[r][c], player)) continue;
      allJumps.push(...getMultiJumps(board, player, r, c, board[r][c], [], [{ row: r, col: c }]));
    }
  }
  return allJumps;
}

// Board evaluation (simple piece count - minimal for random)
function evaluate(board: Piece[][], player: Player): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p === Piece.EMPTY) continue;
      const val = isKing(p) ? 2 : 1;
      score += isPlayerPiece(p, player) ? val : -val;
    }
  }
  return score;
}

export class RandomStrategy implements Strategy {
  readonly name = 'Random';

  chooseMove(state: GameState): Move {
    const moves = getLegalMovesLocal(state.board, state.currentPlayer);
    if (moves.length === 0) throw new Error('No legal moves available');
    return moves[Math.floor(Math.random() * moves.length)];
  }
}
