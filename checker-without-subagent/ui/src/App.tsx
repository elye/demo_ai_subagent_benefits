import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  Piece,
  Player,
  Move,
  GameState,
  Strategy,
  createInitialState,
  getLegalMoves,
  applyMoveToState,
  isGameOver,
  getGameResult,
  countPieces,
  isPlayerPiece,
  isKing,
  STRATEGY_OPTIONS,
} from './gameEngine';

// ============================================================
// Board Component
// ============================================================

interface BoardProps {
  state: GameState;
  selectedPos: { row: number; col: number } | null;
  legalMoveTargets: Move[];
  lastMove: Move | null;
  gameOverResult: ReturnType<typeof getGameResult>;
  onCellClick: (row: number, col: number) => void;
  onDragStart: (row: number, col: number) => void;
  onDrop: (row: number, col: number) => void;
}

function Board({
  state,
  selectedPos,
  legalMoveTargets,
  lastMove,
  gameOverResult,
  onCellClick,
  onDragStart,
  onDrop,
}: BoardProps) {
  const isHighlighted = (r: number, c: number) =>
    legalMoveTargets.some(m => m.to.row === r && m.to.col === c);

  const isSelected = (r: number, c: number) =>
    selectedPos?.row === r && selectedPos?.col === c;

  const isLastMoveFrom = (r: number, c: number) =>
    lastMove?.from.row === r && lastMove?.from.col === c;

  const isLastMoveTo = (r: number, c: number) =>
    lastMove?.to.row === r && lastMove?.to.col === c;

  const getPieceClass = (piece: Piece) => {
    const classes = ['piece'];
    if (piece === Piece.RED || piece === Piece.RED_KING) classes.push('red');
    if (piece === Piece.BLACK || piece === Piece.BLACK_KING) classes.push('black');
    if (piece === Piece.RED_KING || piece === Piece.BLACK_KING) classes.push('king');
    return classes.join(' ');
  };

  return (
    <div className="board-container">
      <div className="board">
        {state.board.map((row, r) =>
          row.map((piece, c) => {
            const isDark = (r + c) % 2 === 1;
            const cellClasses = [
              'cell',
              isDark ? 'dark' : 'light',
              isHighlighted(r, c) ? 'highlight' : '',
              isSelected(r, c) ? 'selected' : '',
              isLastMoveFrom(r, c) ? 'last-move-from' : '',
              isLastMoveTo(r, c) ? 'last-move-to' : '',
            ].filter(Boolean).join(' ');

            return (
              <div
                key={`${r}-${c}`}
                className={cellClasses}
                onClick={() => onCellClick(r, c)}
                onDragOver={(e) => { e.preventDefault(); }}
                onDrop={(e) => { e.preventDefault(); onDrop(r, c); }}
              >
                {piece !== Piece.EMPTY && (
                  <div
                    className={getPieceClass(piece)}
                    draggable
                    onDragStart={() => onDragStart(r, c)}
                  />
                )}
                {isHighlighted(r, c) && piece === Piece.EMPTY && (
                  <div className="move-dot" />
                )}
              </div>
            );
          }),
        )}
      </div>
      {gameOverResult && (
        <div className="game-over-overlay">
          <div className="game-over-message">
            <h2>{gameOverResult.winner ? `${gameOverResult.winner} Wins!` : 'Draw!'}</h2>
            <p>
              {gameOverResult.reason === 'no_pieces' && 'All opponent pieces captured'}
              {gameOverResult.reason === 'no_moves' && 'Opponent has no legal moves'}
              {gameOverResult.reason === 'draw_by_move_limit' && 'Move limit reached (200 moves)'}
            </p>
            <p style={{ marginTop: 8, color: '#888' }}>
              Total moves: {gameOverResult.totalMoves}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// MoveHistory Component
// ============================================================

function posToNotation(row: number, col: number): string {
  return `${String.fromCharCode(97 + col)}${8 - row}`;
}

function moveToString(move: Move): string {
  const from = posToNotation(move.from.row, move.from.col);
  const to = posToNotation(move.to.row, move.to.col);
  const isJump = move.jumps && move.jumps.length > 0;
  return `${from}${isJump ? 'x' : '-'}${to}`;
}

interface MoveHistoryProps {
  moves: Move[];
}

function MoveHistory({ moves }: MoveHistoryProps) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [moves.length]);

  return (
    <div className="move-history">
      <h2>Move History</h2>
      <div className="move-list" ref={listRef}>
        {moves.map((move, i) => (
          <div key={i} className="move-entry">
            <span className="move-number">{i + 1}.</span>
            <span className={`move-text ${i % 2 === 0 ? 'red' : 'black'}`}>
              {moveToString(move)}
            </span>
          </div>
        ))}
        {moves.length === 0 && (
          <div style={{ color: '#555', fontStyle: 'italic', padding: '8px' }}>
            No moves yet
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// App Component
// ============================================================

export default function App() {
  const [gameState, setGameState] = useState<GameState>(createInitialState);
  const [redStrategyIdx, setRedStrategyIdx] = useState(0);
  const [blackStrategyIdx, setBlackStrategyIdx] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(300); // ms between moves
  const [selectedPos, setSelectedPos] = useState<{ row: number; col: number } | null>(null);
  const [legalMoveTargets, setLegalMoveTargets] = useState<Move[]>([]);

  const playingRef = useRef(false);
  const gameStateRef = useRef(gameState);

  useEffect(() => { gameStateRef.current = gameState; }, [gameState]);
  useEffect(() => { playingRef.current = playing; }, [playing]);

  const gameOverResult = isGameOver(gameState) ? getGameResult(gameState) : null;
  const lastMove = gameState.moveHistory.length > 0
    ? gameState.moveHistory[gameState.moveHistory.length - 1]
    : null;

  const makeAIMove = useCallback(() => {
    const state = gameStateRef.current;
    if (isGameOver(state)) {
      setPlaying(false);
      return;
    }

    const strategyIdx = state.currentPlayer === Player.RED ? redStrategyIdx : blackStrategyIdx;
    const strategy = STRATEGY_OPTIONS[strategyIdx].create();

    // Use setTimeout to not block UI
    setTimeout(() => {
      try {
        const move = strategy.chooseMove(state);
        const newState = applyMoveToState(state, move);
        setGameState(newState);
        setSelectedPos(null);
        setLegalMoveTargets([]);
      } catch (e) {
        console.error('Strategy error:', e);
        setPlaying(false);
      }
    }, 0);
  }, [redStrategyIdx, blackStrategyIdx]);

  // Auto-play loop
  useEffect(() => {
    if (!playing || gameOverResult) return;

    const timer = setTimeout(() => {
      if (playingRef.current && !isGameOver(gameStateRef.current)) {
        makeAIMove();
      }
    }, speed);

    return () => clearTimeout(timer);
  }, [playing, gameState, speed, makeAIMove, gameOverResult]);

  const handlePlay = () => {
    if (gameOverResult) return;
    setPlaying(true);
  };

  const handlePause = () => {
    setPlaying(false);
  };

  const handleStep = () => {
    if (gameOverResult) return;
    setPlaying(false);
    makeAIMove();
  };

  const handleReset = () => {
    setPlaying(false);
    setGameState(createInitialState());
    setSelectedPos(null);
    setLegalMoveTargets([]);
  };

  const handleCellClick = (row: number, col: number) => {
    if (playing || gameOverResult) return;

    const piece = gameState.board[row][col];

    // If clicking on a highlighted target, make the move
    if (selectedPos && legalMoveTargets.some(m => m.to.row === row && m.to.col === col)) {
      const move = legalMoveTargets.find(m => m.to.row === row && m.to.col === col)!;
      const newState = applyMoveToState(gameState, move);
      setGameState(newState);
      setSelectedPos(null);
      setLegalMoveTargets([]);
      return;
    }

    // If clicking on own piece, select it and show legal moves
    if (piece !== Piece.EMPTY && isPlayerPiece(piece, gameState.currentPlayer)) {
      setSelectedPos({ row, col });
      const allLegal = getLegalMoves(gameState.board, gameState.currentPlayer);
      const pieceMoves = allLegal.filter(m => m.from.row === row && m.from.col === col);
      setLegalMoveTargets(pieceMoves);
      return;
    }

    // Deselect
    setSelectedPos(null);
    setLegalMoveTargets([]);
  };

  const handleDragStart = (row: number, col: number) => {
    if (playing || gameOverResult) return;
    const piece = gameState.board[row][col];
    if (piece !== Piece.EMPTY && isPlayerPiece(piece, gameState.currentPlayer)) {
      setSelectedPos({ row, col });
      const allLegal = getLegalMoves(gameState.board, gameState.currentPlayer);
      const pieceMoves = allLegal.filter(m => m.from.row === row && m.from.col === col);
      setLegalMoveTargets(pieceMoves);
    }
  };

  const handleDrop = (row: number, col: number) => {
    if (playing || gameOverResult || !selectedPos) return;
    const move = legalMoveTargets.find(m => m.to.row === row && m.to.col === col);
    if (move) {
      const newState = applyMoveToState(gameState, move);
      setGameState(newState);
    }
    setSelectedPos(null);
    setLegalMoveTargets([]);
  };

  const redCount = countPieces(gameState.board, Player.RED);
  const blackCount = countPieces(gameState.board, Player.BLACK);

  return (
    <div className="app">
      <header className="app-header">
        <h1>Checkers AI</h1>
        <p>Select strategies and watch AI play, or click pieces to play manually</p>
      </header>

      <div className="app-content">
        {/* Controls Panel */}
        <div className="controls-panel">
          <h2>Game Controls</h2>

          <div className="control-group">
            <label>Red Player (bottom)</label>
            <select
              value={redStrategyIdx}
              onChange={e => setRedStrategyIdx(Number(e.target.value))}
              disabled={playing}
            >
              {STRATEGY_OPTIONS.map((s, i) => (
                <option key={i} value={i}>{s.label}</option>
              ))}
            </select>
          </div>

          <div className="control-group">
            <label>Black Player (top)</label>
            <select
              value={blackStrategyIdx}
              onChange={e => setBlackStrategyIdx(Number(e.target.value))}
              disabled={playing}
            >
              {STRATEGY_OPTIONS.map((s, i) => (
                <option key={i} value={i}>{s.label}</option>
              ))}
            </select>
          </div>

          <div className="button-group">
            {!playing ? (
              <button className="btn btn-play" onClick={handlePlay} disabled={!!gameOverResult}>
                ▶ Play
              </button>
            ) : (
              <button className="btn btn-pause" onClick={handlePause}>
                ⏸ Pause
              </button>
            )}
            <button className="btn btn-step" onClick={handleStep} disabled={playing || !!gameOverResult}>
              ⏭ Step
            </button>
            <button className="btn btn-reset" onClick={handleReset}>
              ↺ Reset
            </button>
          </div>

          <div className="speed-control">
            <label>Speed: {speed}ms/move</label>
            <input
              type="range"
              min={50}
              max={2000}
              step={50}
              value={speed}
              onChange={e => setSpeed(Number(e.target.value))}
            />
          </div>

          <div className="game-status">
            <div className="status-label">Current Turn</div>
            <div className={`status-value ${gameState.currentPlayer.toLowerCase()}`}>
              {gameState.currentPlayer}
            </div>
            <div className="piece-count">
              <span style={{ color: '#e94560' }}>Red: {redCount}</span>
              <span style={{ color: '#aaa' }}>Black: {blackCount}</span>
            </div>
            <div style={{ marginTop: 8, fontSize: '0.75rem', color: '#666' }}>
              Move #{gameState.moveCount}
            </div>
          </div>
        </div>

        {/* Board */}
        <Board
          state={gameState}
          selectedPos={selectedPos}
          legalMoveTargets={legalMoveTargets}
          lastMove={lastMove}
          gameOverResult={gameOverResult}
          onCellClick={handleCellClick}
          onDragStart={handleDragStart}
          onDrop={handleDrop}
        />

        {/* Move History */}
        <MoveHistory moves={gameState.moveHistory} />
      </div>
    </div>
  );
}
