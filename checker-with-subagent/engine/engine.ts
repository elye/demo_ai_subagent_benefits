// ── Checkers Game Engine ──

import {
  Board,
  BOARD_SIZE,
  GameResult,
  GameState,
  Move,
  Piece,
  PieceType,
  Player,
  Position,
} from './types.js';

// ────────────────────────────────────────
// Board helpers
// ────────────────────────────────────────

export function createInitialBoard(): Board {
  const board: Board = Array.from({ length: BOARD_SIZE }, () =>
    Array(BOARD_SIZE).fill(null),
  );

  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      if ((row + col) % 2 !== 0) continue; // playable squares
      if (row < 3) {
        board[row][col] = { type: PieceType.MAN, player: Player.BLACK };
      } else if (row > 4) {
        board[row][col] = { type: PieceType.MAN, player: Player.RED };
      }
    }
  }
  return board;
}

export function cloneBoard(board: Board): Board {
  return board.map(row => row.map(cell => (cell ? { ...cell } : null)));
}

export function createInitialState(): GameState {
  return {
    board: createInitialBoard(),
    currentPlayer: Player.RED,
    moveCount: 0,
    movesSinceCapture: 0,
    moveHistory: [],
  };
}

export function cloneState(state: GameState): GameState {
  return {
    board: cloneBoard(state.board),
    currentPlayer: state.currentPlayer,
    moveCount: state.moveCount,
    movesSinceCapture: state.movesSinceCapture,
    moveHistory: [...state.moveHistory],
  };
}

// ────────────────────────────────────────
// Position helpers
// ────────────────────────────────────────

function inBounds(row: number, col: number): boolean {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

function opponent(player: Player): Player {
  return player === Player.RED ? Player.BLACK : Player.RED;
}

export { opponent };

function forwardDirections(player: Player): number[] {
  // Red moves up (decreasing row), Black moves down (increasing row)
  return player === Player.RED ? [-1] : [1];
}

function allDiagonalDirections(): [number, number][] {
  return [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
}

function moveDirs(piece: Piece): [number, number][] {
  if (piece.type === PieceType.KING) {
    return allDiagonalDirections();
  }
  const fwd = forwardDirections(piece.player);
  return fwd.flatMap(dr => [[dr, -1] as [number, number], [dr, 1] as [number, number]]);
}

// ────────────────────────────────────────
// Move generation
// ────────────────────────────────────────

/**
 * Get simple (non-jump) moves for a piece at a position.
 */
function getSimpleMoves(board: Board, pos: Position, piece: Piece): Move[] {
  const moves: Move[] = [];
  for (const [dr, dc] of moveDirs(piece)) {
    const nr = pos.row + dr;
    const nc = pos.col + dc;
    if (inBounds(nr, nc) && board[nr][nc] === null) {
      moves.push({ from: pos, to: { row: nr, col: nc } });
    }
  }
  return moves;
}

/**
 * Get jump moves for a piece at a position (recursive for multi-jumps).
 */
function getJumpMoves(
  board: Board,
  pos: Position,
  piece: Piece,
  captured: Position[] = [],
  path: Position[] = [],
): Move[] {
  const moves: Move[] = [];
  const dirs = piece.type === PieceType.KING ? allDiagonalDirections() : moveDirs(piece);

  for (const [dr, dc] of dirs) {
    const midR = pos.row + dr;
    const midC = pos.col + dc;
    const landR = pos.row + 2 * dr;
    const landC = pos.col + 2 * dc;

    if (!inBounds(landR, landC)) continue;

    const midPiece = board[midR][midC];
    if (
      midPiece &&
      midPiece.player !== piece.player &&
      !captured.some(c => c.row === midR && c.col === midC) &&
      board[landR][landC] === null &&
      !path.some(p => p.row === landR && p.col === landC)
    ) {
      const newCaptured = [...captured, { row: midR, col: midC }];
      const newPath = [...path, pos, { row: landR, col: landC }];

      // Check if the piece gets kinged mid-jump
      const shouldKing =
        piece.type === PieceType.MAN &&
        ((piece.player === Player.RED && landR === 0) ||
         (piece.player === Player.BLACK && landR === BOARD_SIZE - 1));

      const tempPiece = shouldKing ? { ...piece, type: PieceType.KING } : piece;

      // Temporarily update board for multi-jump detection
      const savedLand = board[landR][landC];
      const savedMid = board[midR][midC];
      const savedFrom = board[pos.row][pos.col];
      board[landR][landC] = tempPiece;
      board[midR][midC] = null;
      board[pos.row][pos.col] = null;

      const furtherJumps = getJumpMoves(
        board,
        { row: landR, col: landC },
        tempPiece,
        newCaptured,
        newPath,
      );

      // Restore board
      board[landR][landC] = savedLand;
      board[midR][midC] = savedMid;
      board[pos.row][pos.col] = savedFrom;

      if (furtherJumps.length > 0) {
        moves.push(...furtherJumps);
      } else {
        // Deduplicate path
        const fullPath = [...new Set(newPath.map(p => `${p.row},${p.col}`))].map(s => {
          const [r, c] = s.split(',').map(Number);
          return { row: r, col: c };
        });
        moves.push({
          from: path.length > 0 ? path[0] : pos,
          to: { row: landR, col: landC },
          jumps: newCaptured,
          path: fullPath,
        });
      }
    }
  }
  return moves;
}

/**
 * Get all legal moves for a player. If jumps are available, only jumps are
 * returned (forced capture rule).
 */
export function getLegalMoves(board: Board, player: Player): Move[] {
  const jumpMoves: Move[] = [];
  const simpleMoves: Move[] = [];

  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const piece = board[row][col];
      if (!piece || piece.player !== player) continue;

      const pos: Position = { row, col };
      const jumps = getJumpMoves(board, pos, piece);
      if (jumps.length > 0) {
        jumpMoves.push(...jumps);
      } else {
        simpleMoves.push(...getSimpleMoves(board, pos, piece));
      }
    }
  }

  // Forced capture: if any jump is available, player must jump
  return jumpMoves.length > 0 ? jumpMoves : simpleMoves;
}

// ────────────────────────────────────────
// Apply move
// ────────────────────────────────────────

export function applyMove(state: GameState, move: Move): GameState {
  const newBoard = cloneBoard(state.board);
  const piece = newBoard[move.from.row][move.from.col]!;

  // Move the piece
  newBoard[move.from.row][move.from.col] = null;

  // Remove captured pieces
  let isCapture = false;
  if (move.jumps && move.jumps.length > 0) {
    isCapture = true;
    for (const cap of move.jumps) {
      newBoard[cap.row][cap.col] = null;
    }
  }

  // King promotion
  const shouldKing =
    piece.type === PieceType.MAN &&
    ((piece.player === Player.RED && move.to.row === 0) ||
     (piece.player === Player.BLACK && move.to.row === BOARD_SIZE - 1));

  newBoard[move.to.row][move.to.col] = shouldKing
    ? { type: PieceType.KING, player: piece.player }
    : { ...piece };

  return {
    board: newBoard,
    currentPlayer: opponent(state.currentPlayer),
    moveCount: state.moveCount + 1,
    movesSinceCapture: isCapture ? 0 : state.movesSinceCapture + 1,
    moveHistory: [...state.moveHistory, move],
  };
}

// ────────────────────────────────────────
// Game result detection
// ────────────────────────────────────────

export function checkGameResult(state: GameState): GameResult | null {
  const redMoves = getLegalMoves(state.board, Player.RED);
  const blackMoves = getLegalMoves(state.board, Player.BLACK);

  // Count pieces
  let redCount = 0;
  let blackCount = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const p = state.board[r][c];
      if (p) {
        if (p.player === Player.RED) redCount++;
        else blackCount++;
      }
    }
  }

  if (redCount === 0 || (state.currentPlayer === Player.RED && redMoves.length === 0)) {
    return GameResult.BLACK_WIN;
  }
  if (blackCount === 0 || (state.currentPlayer === Player.BLACK && blackMoves.length === 0)) {
    return GameResult.RED_WIN;
  }

  // Draw by 100 moves without capture (similar to 50-move rule in chess)
  if (state.movesSinceCapture >= 100) {
    return GameResult.DRAW;
  }

  // Draw by excessive total moves
  if (state.moveCount >= 500) {
    return GameResult.DRAW;
  }

  return null;
}

// ────────────────────────────────────────
// Utility: validate a move is legal
// ────────────────────────────────────────

export function isLegalMove(board: Board, player: Player, move: Move): boolean {
  const legalMoves = getLegalMoves(board, player);
  return legalMoves.some(
    m =>
      m.from.row === move.from.row &&
      m.from.col === move.from.col &&
      m.to.row === move.to.row &&
      m.to.col === move.to.col,
  );
}

// ────────────────────────────────────────
// Count pieces helper
// ────────────────────────────────────────

export function countPieces(board: Board, player: Player): { men: number; kings: number } {
  let men = 0;
  let kings = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const p = board[r][c];
      if (p && p.player === player) {
        if (p.type === PieceType.KING) kings++;
        else men++;
      }
    }
  }
  return { men, kings };
}
