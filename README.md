# Checker Engine: Subagent vs Non-Subagent Comparison

This project demonstrates the effectiveness of using subagents for parallel development by creating identical checkers game engines using two different approaches:

- **`checker-with-subagent/`** - AI agent uses subagents to develop components in parallel
- **`checker-without-subagent/`** - AI agent develops all components sequentially

Both folders contain fully functional implementations of the same checkers game with identical features and capabilities.

## Project Overview

A complete checkers game implementation featuring:

### Game Engine
- 8x8 board with standard checkers rules
- Move validation, jumps, multi-jumps, and kinging
- Strategy interface for AI implementations

### 6 AI Strategies
1. **Random** - Picks random legal moves
2. **Minimax** - Standard minimax algorithm, depth 4
3. **Alpha-Beta Pruning** - Minimax with alpha-beta pruning, depth 6
4. **Monte Carlo Tree Search (MCTS)** - 1000 simulations per move
5. **Iterative Deepening** - Alpha-beta with transposition table, 2-second time limit
6. **Heuristic Evaluator** - Weighted evaluation (piece count, kings, board control, advancement)

### Web UI (React + Vite)
- Visual 8x8 board with draggable pieces
- Strategy selection dropdowns
- Play/Pause/Reset controls
- Move history sidebar
- Legal move highlighting

### Tournament Mode
- Round-robin format: every strategy vs every other (10 times each)
- Alternating first player
- Win/loss/draw statistics with win rates

## Prompts Used

### With Subagent Prompt
```
Use subagents to develop the 6 AI strategies in parallel. The main agent should build the game engine, define the Strategy interface, create the UI, and set up the tournament runner. Delegate each individual strategy implementation and its unit tests to a separate subagent. Each subagent should create its files directly and respond only with a confirmation when done - do not return the full source code.

[+ rest of specification below]
```

### Without Subagent Prompt
```
Create a checkers game from scratch with a web UI and 6 AI strategies.

[Complete specification...]

Game Engine (/engine):
- Checkers board representation (8x8) with standard rules: moves, jumps, multi-jumps, kinging
- A Strategy interface that all AI strategies must implement
- Game loop that takes two strategies and plays them against each other

6 AI Strategies (each in its own file under /engine/strategies/):
- Random - picks a random legal move
- Minimax - standard minimax, depth 4
- Alpha-Beta Pruning - minimax with alpha-beta, depth 6
- Monte Carlo Tree Search (MCTS) - 1000 simulations per move
- Iterative Deepening - alpha-beta with iterative deepening and a transposition table, time-limited to 2 seconds per move
- Heuristic Evaluator - weighted evaluation function considering piece count, kings, board control, and piece advancement

Each strategy file should include a board evaluation function appropriate to its approach. Strategies must be self-contained - no shared utils between strategies.

Unit Tests (/engine/__tests__/):
- One test file per strategy verifying: it returns a legal move, it implements the Strategy interface, and it handles edge cases (forced jumps, endgame positions)
- A test for the game engine verifying a full game runs to completion

Web UI (/ui - React + Vite):
- Visual 8x8 board with draggable pieces
- Dropdown selectors to pick a strategy for Player 1 and Player 2
- Play/Pause/Reset controls
- Move history sidebar
- Highlight legal moves on piece selection

Tournament Mode (/engine/tournament.ts):
- Round-robin: every strategy plays every other strategy 10 times (alternating who goes first)
- Output a results table with wins, losses, draws, and win rate for each strategy
- Runnable via npm run tournament from the root

Use TypeScript throughout. Include a root package.json with scripts for: dev (run UI), test (run all tests), and tournament (run round-robin).
```

## Results Comparison

### With Subagent Approach
- **Time**: 4 minutes 32 seconds
- **Context Used**: 32%
- **Approach**: Main agent orchestrates, 6 subagents work in parallel on strategy implementations

### Without Subagent Approach
- **Time**: 9 minutes
- **Context Used**: 48%
- **Approach**: Single agent develops all components sequentially

## Key Benefits Demonstrated

1. **50% Faster** - Parallel subagent development is 2x faster than sequential development
2. **Lower Context Usage** - Delegating tasks keeps context efficient (32% vs 48%)
3. **Better Scalability** - As task complexity grows, parallel execution saves significantly more time
4. **Cleaner Delegation** - Subagents focus on specific tasks, reducing overall cognitive load

## Subagent Best Practices Applied

The special prompt for the subagent approach demonstrates several key techniques for maximizing subagent effectiveness:

### 1. **Parallel Task Delegation**
Instead of implementing strategies sequentially, the prompt delegates all 6 AI strategies to separate subagents that work simultaneously. This is the primary driver of the 2x speed improvement.

```
Delegate each individual strategy implementation and its unit tests to a separate subagent.
```

### 2. **Clear Role Separation**
The prompt explicitly defines what the **main agent** handles versus what **subagents** handle:

**Main Agent Responsibilities:**
- Build the game engine core
- Define the Strategy interface
- Create the web UI
- Set up the tournament runner
- Coordinate overall project structure

**Subagent Responsibilities:**
- Implement individual AI strategies (6 parallel tasks)
- Create unit tests for their assigned strategy
- Work independently without interfering with other components

### 3. **Minimize Output**
A critical optimization: subagents are instructed to respond only with confirmation when done, not return full source code:

```
Each subagent should create its files directly and respond only with a confirmation 
when done - do not return the full source code.
```

**Why this matters:**
- Reduces token overhead from repeated code transmission
- Speeds up communication (confirmation messages are tiny)
- Prevents context bloat from redundant code echoing
- Allows focus on task coordination rather than verification

### 4. **Independent, Self-Contained Work Items**
Each strategy implementation is:
- **Isolated** - no shared utilities between strategies
- **Complete** - includes its own evaluation function
- **Testable** - each has dedicated unit tests
- **Verifiable** - confirmation of completion is sufficient verification

This independence allows true parallelization without coordination overhead between subagents.

### 5. **Smart Bottleneck Avoidance**
By having the main agent handle the shared infrastructure (engine, interface, tournament) while subagents work on isolated strategies, there are no blocking dependencies. The main agent can proceed with UI and engine work while subagents develop strategies in parallel.

## Why This Approach Works

The combination of these techniques results in:

| Aspect | Impact |
|--------|--------|
| **Parallel execution** | 6 strategies developed simultaneously instead of sequentially |
| **Minimal communication overhead** | Confirmations instead of full code reviews |
| **Clear ownership** | Each subagent owns one strategy, reducing coordination meetings |
| **Reduced context pressure** | 32% context vs 48% by offloading repetitive tasks |
| **Predictable scheduling** | Longest task determines total time, not sum of all tasks |

## Running the Projects

### Setup
```bash
cd checker-with-subagent    # or checker-without-subagent
npm install
cd ui && npm install && cd ..
```

### Development
```bash
npm run dev        # Start UI development server
```

### Testing
```bash
npm test          # Run all unit tests
```

### Tournament
```bash
npm run tournament # Run round-robin tournament
```

## Conclusion

Both implementations are functionally identical, validating that using subagents doesn't compromise code quality while significantly improving development efficiency. Subagents excel at parallelizing independent work items, making them ideal for projects with multiple similar components that can be developed simultaneously.
