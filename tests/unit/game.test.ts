import { describe, expect, it } from 'vitest';
import {
  answer, backToTurn, callFoul, closeRound, confirmReview, createGame, endTurn, pauseTurn, recoverTurn, reopenReview, resumeTurn, shownCards, standings, startRound,
  startTurn, tick, timeLeft, toggleAttempt, total, toughestCard, undoAnswer, type Game,
} from '../../src/lib/game';
import { cardList, confirm, newGame, playing, playTurn, seeded, T0, TEAMS } from './helpers';

const sorted = (ids: string[]) => [...ids].sort();

describe('starting a game', () => {
  it('opens on the rules of round 1 with every card in the pile and no points', () => {
    const g = newGame(6, 3);
    expect(g).toMatchObject({ phase: 'manche', round: 1, team: 0, turn: null, review: null });
    expect(sorted(g.pile)).toEqual(sorted(g.cards.map((c) => c.id)));
    expect(g.scores).toEqual([[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
  });

  it('lets a chosen team start', () => {
    expect(createGame({ number: 1, seconds: 30, teams: TEAMS, cards: cardList(4), firstTeam: 4 }, T0, seeded(1)).team).toBe(1);
  });

  it('shows no card before the player says they are ready', () => {
    const g = startRound(newGame());
    expect(g.phase).toBe('passage');
    expect(g.turn).toBeNull();
    expect(shownCards(g)).toEqual([]);
  });
});

describe('during a turn', () => {
  it('scores found cards, sets passed cards aside, and allows passing in every round', () => {
    for (const round of [1, 2, 3] as const) {
      const g = { ...playing(), round };
      const [a, b, c] = g.turn!.queue;
      const s = answer(answer(g, false, T0 + 1000), true, T0 + 2000);
      expect(s.turn!.log).toEqual([{ card: a, found: false }, { card: b, found: true }]);
      expect(s.turn!.queue[0]).toBe(c);
      expect(s.turn!.queue).not.toContain(a);
    }
  });

  it('undoes answers one by one, back to the first card', () => {
    const g = playing();
    const s = answer(answer(g, true, T0 + 1000), false, T0 + 2000);
    const back = undoAnswer(undoAnswer(s));
    expect(back.turn!.queue).toEqual(g.turn!.queue);
    expect(back.turn!.log).toEqual([]);
    expect(undoAnswer(back)).toBe(back);
  });

  it('keeps the clock running when an answer is undone', () => {
    const s = undoAnswer(answer(playing(), true, T0 + 4000));
    expect(timeLeft(s.turn!, T0 + 5000)).toBe(25_000);
  });

  it('counts time from timestamps, whatever happens in between', () => {
    expect(timeLeft(playing().turn!, T0 + 29_999)).toBe(1);
    expect(timeLeft(playing().turn!, T0 + 90_000)).toBe(0);
  });

  it('ends when time is up and keeps the card on screen as not found', () => {
    const g = answer(playing(), true, T0 + 1000);
    const onScreen = g.turn!.queue[0];
    const s = tick(g, T0 + 30_000);
    expect(s.phase).toBe('verification');
    expect(s.review).toMatchObject({ end: 'temps', last: 1 });
    expect(s.review!.attempts[1]).toEqual({ card: onScreen, found: false });
  });

  it('does not count a tap made after the end', () => {
    const s = answer(playing(), true, T0 + 30_000);
    expect(s.phase).toBe('verification');
    expect(s.review!.attempts).toEqual([{ card: expect.any(String), found: false }]);
  });

  it('ends as soon as every card has been shown, without a card left on screen', () => {
    const s = playTurn(startRound(newGame(3)), [true, false, true]);
    expect(s.review).toMatchObject({ end: 'pioche', last: null });
    expect(s.review!.attempts).toHaveLength(3);
  });

  it('stops on a foul and gives the card back', () => {
    const g = playing();
    const s = callFoul(g, T0 + 3000);
    expect(s.review).toMatchObject({ end: 'faute', last: 0 });
    expect(confirm(s).pile).toContain(g.turn!.queue[0]);
  });

  it('can undo a foul, or the answer that ended the turn, with the time that was left', () => {
    const g = answer(playing(2), true, T0 + 1000);
    const afterFoul = backToTurn(callFoul(g, T0 + 4000), T0 + 60_000);
    expect(afterFoul).toMatchObject({ phase: 'tour', review: null, turn: { clock: { state: 'paused', left: 26_000 }, queue: g.turn!.queue, log: g.turn!.log } });
    const afterLast = backToTurn(answer(g, false, T0 + 5000), T0 + 60_000);
    expect(afterLast).toMatchObject({ phase: 'tour', review: null, turn: { clock: { state: 'paused', left: 25_000 }, queue: g.turn!.queue, log: g.turn!.log } });
    // The foul was called from the pause screen: the time does not move either.
    expect(backToTurn(callFoul(pauseTurn(g, T0 + 2000), T0 + 9000), T0).turn!.clock).toEqual({ state: 'paused', left: 28_000 });
  });

  it('cannot go back once the time ran out', () => {
    const s = tick(playing(), T0 + 30_000);
    expect(s.review!.end).toBe('temps');
    expect(backToTurn(s, T0 + 31_000)).toBe(s);
  });
});

describe('pausing and coming back', () => {
  it('stops the clock and starts it again with the same time left', () => {
    const p = pauseTurn(playing(), T0 + 12_000);
    expect(timeLeft(p.turn!, T0 + 500_000)).toBe(18_000);
    const r = resumeTurn(p, T0 + 600_000);
    expect(timeLeft(r.turn!, T0 + 601_000)).toBe(17_000);
  });

  it('ignores answers while paused', () => {
    const p = pauseTurn(playing(), T0 + 1000);
    expect(answer(p, true, T0 + 2000)).toBe(p);
  });

  it('gives back the time spent closed after an abrupt stop', () => {
    const g = tick(playing(), T0 + 10_000);
    const r = recoverTurn(JSON.parse(JSON.stringify(g)) as Game);
    expect(r.turn!.clock).toEqual({ state: 'paused', left: 20_000 });
  });

  it('never gives more than a full turn, even if the phone clock was changed', () => {
    const g = playing();
    const odd = { ...g, turn: { ...g.turn!, clock: { state: 'running' as const, endsAt: T0 + 30_000, beat: T0 - 999_999 } } };
    expect(recoverTurn(odd).turn!.clock).toEqual({ state: 'paused', left: 30_000 });
  });

  it('ends the turn when resumed with no time left', () => {
    const p = pauseTurn(playing(), T0 + 30_000);
    expect(resumeTurn(p, T0 + 40_000).phase).toBe('verification');
  });
});

describe('checking a turn', () => {
  it('lets a wrong tap be fixed both ways before counting', () => {
    const s = playTurn(startRound(newGame(3)), [true, false, true]);
    const fixed = confirm(toggleAttempt(toggleAttempt(s, 0), 1));
    expect(fixed.scores[0]).toEqual([2, 0, 0]);
    expect(fixed.pile).toEqual([s.review!.attempts[0].card]);
  });

  it('counts a card guessed right on the buzzer once it is ticked', () => {
    const s = tick(playing(), T0 + 30_000);
    expect(confirm(toggleAttempt(s, 0)).scores[0][0]).toBe(1);
  });

  it('moves to the next team and goes around', () => {
    let g = startRound(newGame(9, 3));
    const order: number[] = [];
    for (let i = 0; i < 4; i++) {
      order.push(g.team);
      g = confirm(endTurn(startTurn(g, T0), 'temps', T0 + 30_000));
    }
    expect(order).toEqual([0, 1, 2, 0]);
  });

  it('puts missed cards back for the next team', () => {
    const s = confirm(playTurn(startRound(newGame(3)), [false, true, false]));
    expect(s.phase).toBe('passage');
    expect(s.pile).toHaveLength(2);
    expect(s.team).toBe(1);
  });

  it('can reopen the last check until somebody plays, with the score put back', () => {
    const reviewed = playTurn(startRound(newGame(4)), [true, true, false, true]);
    const next = confirm(reviewed);
    const back = reopenReview(next);
    expect(back).toMatchObject({ phase: 'verification', team: 0, scores: [[0, 0, 0], [0, 0, 0]] });
    expect(back.review).toEqual(reviewed.review);
    expect(confirm(toggleAttempt(back, 0)).scores[0][0]).toBe(2);
    const started = startTurn(next, T0);
    expect(reopenReview(started)).toBe(started);
  });

  it('can reopen a check that ended the round by mistake', () => {
    const over = confirm(playTurn(startRound(newGame(2)), [true, true]));
    expect(over.phase).toBe('bilan');
    const again = confirm(toggleAttempt(reopenReview(over), 1));
    expect(again.phase).toBe('passage');
    expect(again.pile).toHaveLength(1);
  });
});

describe('rounds', () => {
  const finishRound = (g: Game): Game => {
    let s = startRound(g);
    while (s.phase === 'passage') s = confirm(playTurn(s, s.pile.map(() => true)));
    return s;
  };

  it('plays the same cards in all three rounds, then ends', () => {
    let g = newGame(5);
    const ids = sorted(g.pile);
    for (const round of [1, 2, 3]) {
      expect(g).toMatchObject({ phase: 'manche', round });
      expect(sorted(g.pile)).toEqual(ids);
      g = closeRound(finishRound(g), T0, seeded(round));
    }
    expect(g.phase).toBe('fin');
    expect(g.scores.flat().reduce((a, b) => a + b, 0)).toBe(15);
  });

  it('lets the next team start the next round', () => {
    const g = closeRound(finishRound(newGame(5)), T0, seeded(3));
    expect(g).toMatchObject({ round: 2, team: 1 });
  });

  it('always adds up: each card scores exactly once per round, in random games', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const rng = seeded(seed);
      const teams = 2 + (seed % 2);
      let g = newGame(4 + (seed % 9), teams);
      let guard = 0;
      while (g.phase !== 'fin') {
        expect(guard++).toBeLessThan(5000);
        if (g.phase === 'manche') g = startRound(g);
        else if (g.phase === 'passage') g = startTurn(g, T0);
        else if (g.phase === 'tour') {
          const r = rng();
          if (r < 0.5) g = answer(g, true, T0 + 1);
          else if (r < 0.7) g = answer(g, false, T0 + 1);
          else if (r < 0.8) g = undoAnswer(g);
          else if (r < 0.9) g = resumeTurn(pauseTurn(g, T0 + 1), T0 + 1);
          else g = endTurn(g, r < 0.95 ? 'temps' : 'faute', T0 + 1);
        } else if (g.phase === 'verification') {
          if (rng() < 0.2) g = toggleAttempt(g, 0);
          g = confirmReview(g, T0, rng);
          if (rng() < 0.1) g = confirmReview(reopenReview(g), T0, rng);
        } else {
          expect(g.scores.reduce((sum, s) => sum + s[g.round - 1], 0)).toBe(g.cards.length);
          g = closeRound(g, T0, rng);
        }
      }
      expect(g.scores.reduce((sum, s) => sum + total(s), 0)).toBe(g.cards.length * 3);
    }
  });
});

describe('results', () => {
  it('ranks teams and shares the rank on a tie', () => {
    expect(standings({ scores: [[1, 2, 3], [5, 5, 0], [4, 3, 3]] })).toEqual([
      { team: 1, total: 10, rank: 1 },
      { team: 2, total: 10, rank: 1 },
      { team: 0, total: 6, rank: 3 },
    ]);
  });

  it('remembers the best turn and the card that resisted most', () => {
    let g = startRound(newGame(4));
    g = confirm(playTurn(g, [true, true, false, false]));
    expect(g.bestTurn).toEqual({ team: 0, round: 1, found: 2 });
    expect(toughestCard(g)).toBeNull();
    g = confirm(playTurn(g, [false, true]));
    expect(g.bestTurn).toEqual({ team: 0, round: 1, found: 2 });
    expect(toughestCard(g)).toEqual({ card: expect.objectContaining({ id: g.pile[0] }), misses: 2 });
  });

  it('reports the cards that were really shown, not the ones still hidden', () => {
    const g = answer(playing(5), true, T0 + 1000);
    expect(shownCards(g)).toEqual([g.turn!.log[0].card, g.turn!.queue[0]]);
  });
});
