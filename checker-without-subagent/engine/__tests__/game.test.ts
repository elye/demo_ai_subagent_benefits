import { describe, it, expect } from 'vitest';
import { playGame } from '../../engine/game';
import { RandomStrategy } from '../../engine/strategies/random';
import { Player } from '../../engine/types';

describe('Game Engine', () => {
  it('should run a full game to completion', () => {
    const red = new RandomStrategy();
    const black = new RandomStrategy();

    const { result, finalState } = playGame(red, black, { maxMoves: 200 });

    expect(result).toBeDefined();
    expect(result.totalMoves).toBeGreaterThan(0);
    expect(['no_moves', 'no_pieces', 'draw_by_move_limit', 'draw_by_repetition']).toContain(result.reason);

    if (result.winner !== null) {
      expect([Player.RED, Player.BLACK]).toContain(result.winner);
    }

    expect(finalState).toBeDefined();
    expect(finalState.moveHistory.length).toBe(finalState.moveCount);
  });

  it('should track move history correctly', () => {
    const red = new RandomStrategy();
    const black = new RandomStrategy();

    const { finalState } = playGame(red, black, { maxMoves: 50 });

    expect(finalState.moveHistory.length).toBe(finalState.moveCount);
    for (const move of finalState.moveHistory) {
      expect(move.from).toBeDefined();
      expect(move.to).toBeDefined();
      expect(move.from.row).toBeGreaterThanOrEqual(0);
      expect(move.from.row).toBeLessThan(8);
      expect(move.to.row).toBeGreaterThanOrEqual(0);
      expect(move.to.row).toBeLessThan(8);
    }
  });

  it('should call onMove callback', () => {
    const red = new RandomStrategy();
    const black = new RandomStrategy();
    let callCount = 0;

    playGame(red, black, {
      maxMoves: 10,
      onMove: () => { callCount++; },
    });

    expect(callCount).toBeGreaterThan(0);
  });
});
