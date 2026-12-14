import { describe, expect, it } from 'vitest';
import {
  initialPlayerState,
  isPlaying,
  progressPercent,
  reduce,
  type PlayerEvent,
  type PlayerState,
} from '../portal/src/scripts/player-state.ts';

const selection = {
  slug: 'morning-haze',
  title: 'Morning Haze',
  mood: 'chill',
  cover: 'data:image/svg+xml;utf8,%3Csvg%3E%3C/svg%3E',
  durationSec: 168,
};

/** Applies events in order, the way the DOM layer does. */
function run(state: PlayerState, ...events: PlayerEvent[]): PlayerState {
  return events.reduce(reduce, state);
}

describe('player reducer', () => {
  it('starts idle with no track and no mini-player', () => {
    expect(initialPlayerState.status).toBe('idle');
    expect(initialPlayerState.slug).toBe('');
    expect(initialPlayerState.miniVisible).toBe(false);
    expect(isPlaying(initialPlayerState)).toBe(false);
  });

  it('select loads a track, shows the mini-player and resets the position', () => {
    const state = run({ ...initialPlayerState, positionSec: 42 }, { type: 'select', track: selection });
    expect(state.status).toBe('loading');
    expect(state.slug).toBe('morning-haze');
    expect(state.title).toBe('Morning Haze');
    expect(state.mood).toBe('chill');
    expect(state.durationSec).toBe(168);
    expect(state.positionSec).toBe(0);
    expect(state.miniVisible).toBe(true);
  });

  it('loading -> playing -> pause keeps the position', () => {
    const playing = run(initialPlayerState, { type: 'select', track: selection }, { type: 'playing' }, {
      type: 'time',
      positionSec: 12,
    });
    expect(playing.status).toBe('playing');
    expect(isPlaying(playing)).toBe(true);
    expect(playing.positionSec).toBe(12);
    const paused = run(playing, { type: 'pause' });
    expect(paused.status).toBe('paused');
    expect(paused.positionSec).toBe(12);
    expect(isPlaying(paused)).toBe(false);
  });

  it('ignores events that make no sense for the current state', () => {
    expect(reduce(initialPlayerState, { type: 'pause' })).toEqual(initialPlayerState);
    expect(reduce(initialPlayerState, { type: 'ended' })).toEqual(initialPlayerState);
    expect(reduce(initialPlayerState, { type: 'playing' })).toEqual(initialPlayerState);
    expect(reduce(initialPlayerState, { type: 'time', positionSec: 30 })).toEqual(initialPlayerState);
    expect(reduce(initialPlayerState, { type: 'scrub', positionSec: 30 })).toEqual(initialPlayerState);
  });

  it('ended parks at the end and stays paused', () => {
    const state = run(
      initialPlayerState,
      { type: 'select', track: selection },
      { type: 'playing' },
      { type: 'time', positionSec: 100 },
      { type: 'ended' },
    );
    expect(state.status).toBe('paused');
    expect(state.positionSec).toBe(168);
  });

  it('error zeroes the position but keeps the track', () => {
    const state = run(initialPlayerState, { type: 'select', track: selection }, { type: 'playing' }, { type: 'error' });
    expect(state.status).toBe('error');
    expect(state.slug).toBe('morning-haze');
    expect(state.positionSec).toBe(0);
  });

  it('time events clamp to the track length and never go negative', () => {
    const base = run(initialPlayerState, { type: 'select', track: selection }, { type: 'playing' });
    expect(run(base, { type: 'time', positionSec: 400 }).positionSec).toBe(168);
    expect(run(base, { type: 'time', positionSec: -3 }).positionSec).toBe(0);
    expect(run(base, { type: 'time', positionSec: Number.NaN }).positionSec).toBe(0);
  });

  it('a metadata duration from the media element wins over the catalog value', () => {
    const base = run(initialPlayerState, { type: 'select', track: selection }, { type: 'playing' });
    const state = run(base, { type: 'time', positionSec: 10, durationSec: 200 });
    expect(state.durationSec).toBe(200);
  });

  it('scrub moves the position and clamps it', () => {
    const base = run(initialPlayerState, { type: 'select', track: selection }, { type: 'playing' });
    expect(run(base, { type: 'scrub', positionSec: 90 }).positionSec).toBe(90);
    expect(run(base, { type: 'scrub', positionSec: 9000 }).positionSec).toBe(168);
  });

  it('fullscreen is an independent flag', () => {
    const on = reduce(initialPlayerState, { type: 'fullscreen', on: true });
    expect(on.fullscreen).toBe(true);
    expect(on.status).toBe('idle');
    expect(reduce(on, { type: 'fullscreen', on: false }).fullscreen).toBe(false);
  });

  it('reset forgets everything', () => {
    const state = run(
      initialPlayerState,
      { type: 'select', track: selection },
      { type: 'playing' },
      { type: 'fullscreen', on: true },
      { type: 'reset' },
    );
    expect(state).toEqual(initialPlayerState);
  });

  it('progressPercent is 0..100 and safe without a duration', () => {
    expect(progressPercent(initialPlayerState)).toBe(0);
    const base = run(initialPlayerState, { type: 'select', track: selection }, { type: 'playing' });
    expect(progressPercent(run(base, { type: 'time', positionSec: 84 }))).toBe(50);
    expect(progressPercent(run(base, { type: 'time', positionSec: 1 }))).toBeCloseTo(0.6, 1);
    expect(progressPercent(run(base, { type: 'time', positionSec: 168 }))).toBe(100);
  });
});
