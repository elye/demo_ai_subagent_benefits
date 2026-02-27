import { Strategy, Player } from './types';
import { playGame } from './game';
import {
  RandomStrategy,
  MinimaxStrategy,
  AlphaBetaStrategy,
  MCTSStrategy,
  IterativeDeepeningStrategy,
  HeuristicStrategy,
} from './strategies';

// ============================================================
// Tournament Mode — Round-robin
// Every strategy plays every other strategy 10 times
// (alternating who goes first)
// ============================================================

interface TournamentResult {
  strategy: string;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  gamesPlayed: number;
}

function createAllStrategies(): Strategy[] {
  return [
    new RandomStrategy(),
    new MinimaxStrategy(),
    new AlphaBetaStrategy(),
    new MCTSStrategy(),
    new IterativeDeepeningStrategy(),
    new HeuristicStrategy(),
  ];
}

function runTournament(): void {
  const strategies = createAllStrategies();
  const results = new Map<string, { wins: number; losses: number; draws: number }>();

  for (const s of strategies) {
    results.set(s.name, { wins: 0, losses: 0, draws: 0 });
  }

  const totalMatchups = (strategies.length * (strategies.length - 1)) / 2;
  const gamesPerMatchup = 10;
  let matchupCount = 0;

  console.log(`\n🏆 Checkers Tournament — Round Robin`);
  console.log(`${strategies.length} strategies, ${gamesPerMatchup} games per matchup`);
  console.log(`Total matchups: ${totalMatchups}, Total games: ${totalMatchups * gamesPerMatchup}\n`);
  console.log('─'.repeat(60));

  for (let i = 0; i < strategies.length; i++) {
    for (let j = i + 1; j < strategies.length; j++) {
      matchupCount++;
      const s1 = strategies[i];
      const s2 = strategies[j];

      console.log(`\n[${matchupCount}/${totalMatchups}] ${s1.name} vs ${s2.name}`);

      let s1Wins = 0, s2Wins = 0, draws = 0;

      for (let g = 0; g < gamesPerMatchup; g++) {
        // Alternate who goes first
        const redStrategy = g % 2 === 0 ? s1 : s2;
        const blackStrategy = g % 2 === 0 ? s2 : s1;

        try {
          const { result } = playGame(redStrategy, blackStrategy, { maxMoves: 200 });

          if (result.winner === null) {
            draws++;
          } else if (result.winner === Player.RED) {
            if (redStrategy === s1) s1Wins++;
            else s2Wins++;
          } else {
            if (blackStrategy === s1) s1Wins++;
            else s2Wins++;
          }

          process.stdout.write(result.winner === null ? '.' :
            (result.winner === Player.RED ? (redStrategy === s1 ? '1' : '2') : (blackStrategy === s1 ? '1' : '2')));
        } catch (e) {
          console.error(`  Error in game ${g + 1}: ${e}`);
          draws++;
        }
      }

      console.log(`  → ${s1.name}: ${s1Wins}W | ${s2.name}: ${s2Wins}W | Draws: ${draws}`);

      const r1 = results.get(s1.name)!;
      const r2 = results.get(s2.name)!;
      r1.wins += s1Wins;
      r1.losses += s2Wins;
      r1.draws += draws;
      r2.wins += s2Wins;
      r2.losses += s1Wins;
      r2.draws += draws;
    }
  }

  // Print results table
  console.log('\n' + '═'.repeat(75));
  console.log('  TOURNAMENT RESULTS');
  console.log('═'.repeat(75));

  const tableData: TournamentResult[] = strategies.map(s => {
    const r = results.get(s.name)!;
    const gamesPlayed = r.wins + r.losses + r.draws;
    return {
      strategy: s.name,
      wins: r.wins,
      losses: r.losses,
      draws: r.draws,
      winRate: gamesPlayed > 0 ? (r.wins / gamesPlayed) * 100 : 0,
      gamesPlayed,
    };
  });

  // Sort by win rate
  tableData.sort((a, b) => b.winRate - a.winRate);

  console.log(`\n  ${'Strategy'.padEnd(25)} ${'W'.padStart(4)} ${'L'.padStart(4)} ${'D'.padStart(4)} ${'Games'.padStart(6)} ${'Win%'.padStart(7)}`);
  console.log('  ' + '─'.repeat(55));

  for (const row of tableData) {
    console.log(
      `  ${row.strategy.padEnd(25)} ${String(row.wins).padStart(4)} ${String(row.losses).padStart(4)} ${String(row.draws).padStart(4)} ${String(row.gamesPlayed).padStart(6)} ${row.winRate.toFixed(1).padStart(6)}%`,
    );
  }

  console.log('\n' + '═'.repeat(75));
}

runTournament();
