import { Piece, Player, Position, Move, GameState } from './types';

// ============================================================
// Board creation & cloning
// ============================================================

export function createInitialBoard(): Piece[][] {
  const board: Piece[][] = Array.from({ length: 8 }, () => Array(8).fill(Piece.EMPTY));

  // Black pieces on rows 0-2 (top)
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        board[r][c] = Piece.BLACK;
      }
    }
  }

  // Red pieces on rows 5-7 (bottom)
  for (let r = 5; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        board[r][c] = Piece.RED;
      }
    }
  }

  return board;
}

export function cloneBoard(board: Piece[][]): Piece[][] {
  return board.map(row => [...row]);
}

export function createInitialState(): GameState {
  return {
    board: createInitialBoard(),
    currentPlayer: Player.RED,
    moveCount: 0,
    moveHistory: [],
  };
}

// ============================================================
// Helpers
// ============================================================

export function isPlayerPiece(piece: Piece, player: Player): boolean {
  if (player === Player.RED) return piece === Piece.RED || piece === Piece.RED_KING;
  return piece === Piece.BLACK || piece === Piece.BLACK_KING;
}

export function isKing(piece: Piece): boolean {
  return piece === Piece.RED_KING || piece === Piece.BLACK_KING;
}

export function opponent(player: Player): Player {
  return player === Player.RED ? Player.BLACK : Player.RED;
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

// Forward directions for each player (row deltas)
function forwardDirs(player: Player): number[] {
  // RED starts at bottom (rows 5-7), moves up (negative row delta)
  // BLACK starts at top (rows 0-2), moves down (positive row delta)
  return player === Player.RED ? [-1] : [1];
}

function allDirs(): number[] {
  return [-1, 1];
}

function moveDirs(piece: Piece, player: Player): number[] {
  return isKing(piece) ? allDirs() : forwardDirs(player);
}

// ============================================================
// Move generation
// ============================================================

function getJumpsForPiece(
  board: Piece[][],
  player: Player,
  pos: Position,
  piece: Piece,
): Move[] {
  const jumps: Move[] = [];
  const rowDirs = moveDirs(piece, player);
  const colDirs = [-1, 1];

  for (const dr of rowDirs) {
    for (const dc of colDirs) {
      const midR = pos.row + dr;
      const midC = pos.col + dc;
      const endR = pos.row + 2 * dr;
      const endC = pos.col + 2 * dc;

      if (!inBounds(endR, endC)) continue;
      const midPiece = board[midR][midC];
      if (midPiece === Piece.EMPTY) continue;
      if (isPlayerPiece(midPiece, player)) continue;
      if (board[endR][endC] !== Piece.EMPTY) continue;

      jumps.push({
        from: pos,
        to: { row: endR, col: endC },
        jumps: [{ row: midR, col: midC }],
        path: [pos, { row: endR, col: endC }],
      });
    }
  }
  return jumps;
}

function getMultiJumps(
  board: Piece[][],
  player: Player,
  pos: Position,
  piece: Piece,
  jumpedSoFar: Position[],
  pathSoFar: Position[],
): Move[] {
  // Determine the piece type after potential kinging
  let currentPiece = piece;
  if (pos.row === 0 && player === Player.RED && piece === Piece.RED) {
    currentPiece = Piece.RED_KING;
  }
  if (pos.row === 7 && player === Player.BLACK && piece === Piece.BLACK) {
    currentPiece = Piece.BLACK_KING;
  }

  // Check if piece was just kinged — if so, turn ends (standard tournament rules)
  if (currentPiece !== piece && jumpedSoFar.length > 0) {
    return [{
      from: pathSoFar[0],
      to: pos,
      jumps: [...jumpedSoFar],
      path: [...pathSoFar],
    }];
  }

  const nextJumps = getJumpsForPiece(board, player, pos, currentPiece);
  // Filter out positions we've already jumped
  const validNext = nextJumps.filter(j => {
    const jumped = j.jumps![0];
    return !jumpedSoFar.some(p => p.row === jumped.row && p.col === jumped.col);
  });

  if (validNext.length === 0) {
    if (jumpedSoFar.length === 0) return [];
    return [{
      from: pathSoFar[0],
      to: pos,
      jumps: [...jumpedSoFar],
      path: [...pathSoFar],
    }];
  }

  const results: Move[] = [];
  for (const nj of validNext) {
    const jumped = nj.jumps![0];
    const newBoard = cloneBoard(board);
    newBoard[jumped.row][jumped.col] = Piece.EMPTY;
    newBoard[nj.to.row][nj.to.col] = newBoard[pos.row][pos.col];
    newBoard[pos.row][pos.col] = Piece.EMPTY;

    const sub = getMultiJumps(
      newBoard,
      player,
      nj.to,
      currentPiece,
      [...jumpedSoFar, jumped],
      [...pathSoFar, nj.to],
    );
    results.push(...sub);
  }
  return results;
}

export function getSimpleMoves(board: Piece[][], player: Player): Move[] {
  const moves: Move[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!isPlayerPiece(piece, player)) continue;

      const rowDirs = moveDirs(piece, player);
      const colDirs = [-1, 1];
      for (const dr of rowDirs) {
        for (const dc of colDirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          if (board[nr][nc] !== Piece.EMPTY) continue;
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

export function getJumpMoves(board: Piece[][], player: Player): Move[] {
  const allJumps: Move[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!isPlayerPiece(piece, player)) continue;

      const jumps = getMultiJumps(
        board,
        player,
        { row: r, col: c },
        piece,
        [],
        [{ row: r, col: c }],
      );
      allJumps.push(...jumps);
    }
  }
  return allJumps;
}

export function getLegalMoves(board: Piece[][], player: Player): Move[] {
  // Jumps are mandatory in standard checkers
  const jumps = getJumpMoves(board, player);
  if (jumps.length > 0) return jumps;
  return getSimpleMoves(board, player);
}

// ============================================================
// Applying moves
// ============================================================

export function applyMove(board: Piece[][], move: Move, player: Player): Piece[][] {
  const newBoard = cloneBoard(board);
  const piece = newBoard[move.from.row][move.from.col];

  // Remove captured pieces
  if (move.jumps) {
    for (const j of move.jumps) {
      newBoard[j.row][j.col] = Piece.EMPTY;
    }
  }

  // Move piece
  newBoard[move.from.row][move.from.col] = Piece.EMPTY;
  newBoard[move.to.row][move.to.col] = piece;

  // King promotion
  if (player === Player.RED && move.to.row === 0 && piece === Piece.RED) {
    newBoard[move.to.row][move.to.col] = Piece.RED_KING;
  }
  if (player === Player.BLACK && move.to.row === 7 && piece === Piece.BLACK) {
    newBoard[move.to.row][move.to.col] = Piece.BLACK_KING;
  }

  return newBoard;
}

export function applyMoveToState(state: GameState, move: Move): GameState {
  const newBoard = applyMove(state.board, move, state.currentPlayer);
  return {
    board: newBoard,
    currentPlayer: opponent(state.currentPlayer),
    moveCount: state.moveCount + 1,
    moveHistory: [...state.moveHistory, move],
  };
}

// ============================================================
// Game status checks
// ============================================================

export function countPieces(board: Piece[][], player: Player): number {
  let count = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (isPlayerPiece(board[r][c], player)) count++;
    }
  }
  return count;
}

export function isGameOver(state: GameState): boolean {
  if (countPieces(state.board, state.currentPlayer) === 0) return true;
  if (getLegalMoves(state.board, state.currentPlayer).length === 0) return true;
  if (state.moveCount >= 200) return true; // draw by move limit
  return false;
}

export function getGameResult(state: GameState): import('./types').GameResult | null {
  if (countPieces(state.board, state.currentPlayer) === 0) {
    return {
      winner: opponent(state.currentPlayer),
      reason: 'no_pieces',
      totalMoves: state.moveCount,
    };
  }
  if (getLegalMoves(state.board, state.currentPlayer).length === 0) {
    return {
      winner: opponent(state.currentPlayer),
      reason: 'no_moves',
      totalMoves: state.moveCount,
    };
  }
  if (state.moveCount >= 200) {
    return {
      winner: null,
      reason: 'draw_by_move_limit',
      totalMoves: state.moveCount,
    };
  }
  return null;
}

// ============================================================
// Board serialization (for transposition tables, etc.)
// ============================================================

export function boardToString(board: Piece[][]): string {
  return board.map(row => row.join('')).join('');
}
