// ── Tournament Runner: round-robin between all strategies ──

import { GameResult, Strategy, Player } from './types.js';
import { playGame } from './gameLoop.js';

// Import all strategies
import { RandomStrategy } from './strategies/random.js';
import { MinimaxStrategy } from './strategies/minimax.js';
import { AlphaBetaStrategy } from './strategies/alphaBeta.js';
import { MCTSStrategy } from './strategies/mcts.js';
import { IterativeDeepeningStrategy } from './strategies/iterativeDeepening.js';
import { HeuristicStrategy } from './strategies/heuristic.js';

interface StrategyRecord {
  name: string;
  wins: number;
  losses: number;
  draws: number;
  gamesPlayed: number;
}

const GAMES_PER_MATCHUP = 10;

function runTournament(): void {
  const strategies: Strategy[] = [
    new RandomStrategy(),
    new MinimaxStrategy(),
    new AlphaBetaStrategy(),
    new MCTSStrategy(),
    new IterativeDeepeningStrategy(),
    new HeuristicStrategy(),
  ];

  const records = new Map<string, StrategyRecord>();
  for (const s of strategies) {
    records.set(s.name, {
      name: s.name,
      wins: 0,
      losses: 0,
      draws: 0,
      gamesPlayed: 0,
    });
  }

  const totalMatchups =
    (strategies.length * (strategies.length - 1)) / 2;
  let matchupIndex = 0;

  for (let i = 0; i < strategies.length; i++) {
    for (let j = i + 1; j < strategies.length; j++) {
      matchupIndex++;
      const sA = strategies[i];
      const sB = strategies[j];
      console.log(
        `\n[${matchupIndex}/${totalMatchups}] ${sA.name} vs ${sB.name} (${GAMES_PER_MATCHUP} games)`,
      );

      for (let g = 0; g < GAMES_PER_MATCHUP; g++) {
        // Alternate who goes first
        const redStrategy = g % 2 === 0 ? sA : sB;
        const blackStrategy = g % 2 === 0 ? sB : sA;

        const { result } = playGame(redStrategy, blackStrategy, false);

        const recA = records.get(sA.name)!;
        const recB = records.get(sB.name)!;
        recA.gamesPlayed++;
        recB.gamesPlayed++;

        if (result === GameResult.DRAW) {
          recA.draws++;
          recB.draws++;
        } else if (result === GameResult.RED_WIN) {
          // Red = redStrategy
          const redRec = records.get(redStrategy.name)!;
          const blackRec = records.get(blackStrategy.name)!;
          redRec.wins++;
          blackRec.losses++;
        } else {
          // BLACK_WIN
          const redRec = records.get(redStrategy.name)!;
          const blackRec = records.get(blackStrategy.name)!;
          blackRec.wins++;
          redRec.losses++;
        }

        process.stdout.write('.');
      }
    }
  }

  // Print results
  console.log('\n\n══════════════════════════════════════════════════════');
  console.log('                 TOURNAMENT RESULTS');
  console.log('══════════════════════════════════════════════════════');

  const results = Array.from(records.values()).sort(
    (a, b) => b.wins / (b.gamesPlayed || 1) - a.wins / (a.gamesPlayed || 1),
  );

  console.log(
    '\n' +
    padRight('Strategy', 28) +
    padRight('W', 6) +
    padRight('L', 6) +
    padRight('D', 6) +
    padRight('Games', 8) +
    padRight('Win%', 8),
  );
  console.log('─'.repeat(62));

  for (const rec of results) {
    const winRate =
      rec.gamesPlayed > 0
        ? ((rec.wins / rec.gamesPlayed) * 100).toFixed(1)
        : '0.0';
    console.log(
      padRight(rec.name, 28) +
      padRight(String(rec.wins), 6) +
      padRight(String(rec.losses), 6) +
      padRight(String(rec.draws), 6) +
      padRight(String(rec.gamesPlayed), 8) +
      padRight(winRate + '%', 8),
    );
  }

  console.log('');
}

function padRight(str: string, len: number): string {
  return str + ' '.repeat(Math.max(0, len - str.length));
}

// Run
runTournament();
