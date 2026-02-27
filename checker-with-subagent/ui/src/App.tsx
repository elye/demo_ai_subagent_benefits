import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  Board,
  BOARD_SIZE,
  GameResult,
  GameState,
  Move,
  Piece,
  PieceType,
  Player,
  Strategy,
} from '@engine/types';
import {
  createInitialState,
  getLegalMoves,
  applyMove,
  checkGameResult,
} from '@engine/engine';
import { RandomStrategy } from '@engine/strategies/random';
import { MinimaxStrategy } from '@engine/strategies/minimax';
import { AlphaBetaStrategy } from '@engine/strategies/alphaBeta';
import { MCTSStrategy } from '@engine/strategies/mcts';
import { IterativeDeepeningStrategy } from '@engine/strategies/iterativeDeepening';
import { HeuristicStrategy } from '@engine/strategies/heuristic';
import './App.css';

// ── Strategy registry ──
const STRATEGIES: Record<string, () => Strategy> = {
  Random: () => new RandomStrategy(),
  Minimax: () => new MinimaxStrategy(),
  'Alpha-Beta': () => new AlphaBetaStrategy(),
  MCTS: () => new MCTSStrategy(),
  'Iterative Deepening': () => new IterativeDeepeningStrategy(),
  Heuristic: () => new HeuristicStrategy(),
};

const STRATEGY_NAMES = Object.keys(STRATEGIES);

function posKey(row: number, col: number): string {
  return `${row},${col}`;
}

export default function App() {
  const [state, setState] = useState<GameState>(createInitialState());
  const [redStratName, setRedStratName] = useState('Random');
  const [blackStratName, setBlackStratName] = useState('Minimax');
  const [isPlaying, setIsPlaying] = useState(false);
  const [gameResult, setGameResult] = useState<GameResult | null>(null);
  const [selectedPos, setSelectedPos] = useState<{ row: number; col: number } | null>(null);
  const [legalMovesForSelected, setLegalMovesForSelected] = useState<Move[]>([]);
  const [speed, setSpeed] = useState(300); // ms between moves

  const isPlayingRef = useRef(false);
  const moveHistoryRef = useRef<HTMLDivElement>(null);

  // Scroll move history to bottom
  useEffect(() => {
    if (moveHistoryRef.current) {
      moveHistoryRef.current.scrollTop = moveHistoryRef.current.scrollHeight;
    }
  }, [state.moveHistory.length]);

  const handleReset = useCallback(() => {
    isPlayingRef.current = false;
    setIsPlaying(false);
    setState(createInitialState());
    setGameResult(null);
    setSelectedPos(null);
    setLegalMovesForSelected([]);
  }, []);

  const stepGame = useCallback(
    (currentState: GameState): GameState | null => {
      const result = checkGameResult(currentState);
      if (result !== null) {
        setGameResult(result);
        setIsPlaying(false);
        isPlayingRef.current = false;
        return null;
      }

      const stratName =
        currentState.currentPlayer === Player.RED ? redStratName : blackStratName;
      const strategy = STRATEGIES[stratName]();
      const move = strategy.pickMove(currentState, currentState.currentPlayer);
      const newState = applyMove(currentState, move);
      return newState;
    },
    [redStratName, blackStratName],
  );

  const handlePlay = useCallback(() => {
    if (gameResult) return;
    setIsPlaying(true);
    isPlayingRef.current = true;
    setSelectedPos(null);
    setLegalMovesForSelected([]);

    const runLoop = (s: GameState) => {
      if (!isPlayingRef.current) return;
      const newState = stepGame(s);
      if (newState) {
        setState(newState);
        setTimeout(() => runLoop(newState), speed);
      }
    };

    // Use a small delay to let React update
    setTimeout(() => runLoop(state), 50);
  }, [state, stepGame, gameResult, speed]);

  const handlePause = useCallback(() => {
    isPlayingRef.current = false;
    setIsPlaying(false);
  }, []);

  const handleStep = useCallback(() => {
    if (gameResult) return;
    const newState = stepGame(state);
    if (newState) {
      setState(newState);
    }
  }, [state, stepGame, gameResult]);

  // ── Board click handling (for highlighting legal moves) ──
  const handleCellClick = useCallback(
    (row: number, col: number) => {
      if (isPlaying) return;

      // If a cell is selected and user clicks a legal move destination
      if (selectedPos) {
        const targetMove = legalMovesForSelected.find(
          m => m.to.row === row && m.to.col === col,
        );
        if (targetMove) {
          const newState = applyMove(state, targetMove);
          setState(newState);
          setSelectedPos(null);
          setLegalMovesForSelected([]);

          // Check game result
          const result = checkGameResult(newState);
          if (result) setGameResult(result);
          return;
        }
      }

      // Select a piece
      const piece = state.board[row][col];
      if (piece && piece.player === state.currentPlayer) {
        setSelectedPos({ row, col });
        const allMoves = getLegalMoves(state.board, state.currentPlayer);
        const pieceMoves = allMoves.filter(
          m => m.from.row === row && m.from.col === col,
        );
        setLegalMovesForSelected(pieceMoves);
      } else {
        setSelectedPos(null);
        setLegalMovesForSelected([]);
      }
    },
    [state, selectedPos, legalMovesForSelected, isPlaying],
  );

  // Highlight sets
  const legalDestinations = new Set(
    legalMovesForSelected.map(m => posKey(m.to.row, m.to.col)),
  );
  const selectedKey = selectedPos ? posKey(selectedPos.row, selectedPos.col) : null;

  // Build move history display
  const moveHistoryItems = state.moveHistory.map((m, i) => {
    const playerLabel = i % 2 === 0 ? 'R' : 'B';
    const jumpInfo = m.jumps && m.jumps.length > 0 ? ` ×${m.jumps.length}` : '';
    return (
      <div key={i} className="move-entry">
        <span className="move-num">{i + 1}.</span>
        <span className={`move-player ${playerLabel === 'R' ? 'red' : 'black'}`}>
          {playerLabel}
        </span>
        <span className="move-detail">
          ({m.from.row},{m.from.col})→({m.to.row},{m.to.col}){jumpInfo}
        </span>
      </div>
    );
  });

  return (
    <div className="app">
      <header className="app-header">
        <h1>♟ Checkers AI Arena</h1>
      </header>

      <div className="main-layout">
        {/* Left panel: controls */}
        <div className="controls-panel">
          <div className="control-group">
            <label>Red Player (moves first)</label>
            <select
              value={redStratName}
              onChange={e => setRedStratName(e.target.value)}
              disabled={isPlaying}
            >
              {STRATEGY_NAMES.map(n => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>

          <div className="control-group">
            <label>Black Player</label>
            <select
              value={blackStratName}
              onChange={e => setBlackStratName(e.target.value)}
              disabled={isPlaying}
            >
              {STRATEGY_NAMES.map(n => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>

          <div className="control-group">
            <label>Speed (ms/move): {speed}</label>
            <input
              type="range"
              min={50}
              max={2000}
              step={50}
              value={speed}
              onChange={e => setSpeed(Number(e.target.value))}
            />
          </div>

          <div className="button-row">
            {!isPlaying ? (
              <button className="btn btn-play" onClick={handlePlay} disabled={!!gameResult}>
                ▶ Play
              </button>
            ) : (
              <button className="btn btn-pause" onClick={handlePause}>
                ⏸ Pause
              </button>
            )}
            <button className="btn btn-step" onClick={handleStep} disabled={isPlaying || !!gameResult}>
              ⏭ Step
            </button>
            <button className="btn btn-reset" onClick={handleReset}>
              ↺ Reset
            </button>
          </div>

          <div className="status">
            {gameResult ? (
              <div className="game-over">
                {gameResult === GameResult.DRAW
                  ? 'Draw!'
                  : gameResult === GameResult.RED_WIN
                  ? '🔴 Red Wins!'
                  : '⚫ Black Wins!'}
              </div>
            ) : (
              <div className="current-turn">
                Turn: {state.currentPlayer === Player.RED ? '🔴 Red' : '⚫ Black'}
                {' · '}Move #{state.moveCount + 1}
              </div>
            )}
          </div>

          <div className="piece-count">
            <span className="red-count">
              🔴 {countPlayerPieces(state.board, Player.RED)}
            </span>
            <span className="black-count">
              ⚫ {countPlayerPieces(state.board, Player.BLACK)}
            </span>
          </div>
        </div>

        {/* Center: board */}
        <div className="board-container">
          <div className="board">
            {state.board.map((row, r) =>
              row.map((cell, c) => {
                const isDark = (r + c) % 2 === 0;
                const key = posKey(r, c);
                const isSelected = key === selectedKey;
                const isLegalDest = legalDestinations.has(key);

                let cellClass = `cell ${isDark ? 'dark' : 'light'}`;
                if (isSelected) cellClass += ' selected';
                if (isLegalDest) cellClass += ' legal-dest';

                return (
                  <div
                    key={key}
                    className={cellClass}
                    onClick={() => handleCellClick(r, c)}
                  >
                    {cell && (
                      <div
                        className={`piece ${cell.player} ${cell.type === PieceType.KING ? 'king' : ''}`}
                        draggable={false}
                      >
                        {cell.type === PieceType.KING && <span className="crown">♔</span>}
                      </div>
                    )}
                    {isLegalDest && !cell && <div className="legal-dot" />}
                  </div>
                );
              }),
            )}
          </div>
        </div>

        {/* Right panel: move history */}
        <div className="history-panel">
          <h3>Move History</h3>
          <div className="move-list" ref={moveHistoryRef}>
            {moveHistoryItems.length === 0 ? (
              <div className="no-moves">No moves yet</div>
            ) : (
              moveHistoryItems
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function countPlayerPieces(board: Board, player: Player): string {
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
  return kings > 0 ? `${men}+${kings}K` : `${men}`;
}
