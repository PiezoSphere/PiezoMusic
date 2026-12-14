// Pure player state, no DOM. The DOM wiring lives in player.ts; keeping the
// transitions here means the queue/status rules are unit-tested instead of being
// discovered by tapping a phone.
//
// ADR-009 (one audio element survives navigation) is still unproven on iOS. The
// state is deliberately reconstructible from the <audio> element itself, so a
// re-run player.ts after a view transition can rebuild what is playing instead
// of losing it: nothing important lives only in this module.

export type PlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export interface PlayerState {
  status: PlaybackStatus;
  slug: string;
  title: string;
  mood: string;
  cover: string;
  durationSec: number;
  positionSec: number;
  /** The mini-player appears after the first Play tap and stays. */
  miniVisible: boolean;
  fullscreen: boolean;
}

export const initialPlayerState: PlayerState = {
  status: 'idle',
  slug: '',
  title: '',
  mood: '',
  cover: '',
  durationSec: 0,
  positionSec: 0,
  miniVisible: false,
  fullscreen: false,
};

export interface TrackSelection {
  slug: string;
  title: string;
  mood: string;
  cover: string;
  durationSec: number;
}

export type PlayerEvent =
  | { type: 'select'; track: TrackSelection }
  | { type: 'loading' }
  | { type: 'playing' }
  | { type: 'pause' }
  | { type: 'ended' }
  | { type: 'error' }
  | { type: 'time'; positionSec: number; durationSec?: number }
  | { type: 'scrub'; positionSec: number }
  | { type: 'fullscreen'; on: boolean }
  | { type: 'reset' };

function clampPosition(seconds: number, durationSec: number): number {
  if (!Number.isFinite(seconds) || seconds < 0) return 0;
  if (durationSec > 0) return Math.min(seconds, durationSec);
  return seconds;
}

function isActive(state: PlayerState): boolean {
  return state.status === 'playing' || state.status === 'loading' || state.status === 'paused';
}

export function reduce(state: PlayerState, event: PlayerEvent): PlayerState {
  switch (event.type) {
    case 'select': {
      const track = event.track;
      return {
        ...state,
        status: 'loading',
        slug: track.slug,
        title: track.title,
        mood: track.mood,
        cover: track.cover,
        durationSec: track.durationSec > 0 ? track.durationSec : 0,
        positionSec: 0,
        miniVisible: true,
      };
    }
    case 'loading':
      return isActive(state) ? { ...state, status: 'loading' } : state;
    case 'playing':
      return state.slug ? { ...state, status: 'playing', miniVisible: true } : state;
    case 'pause':
      return isActive(state) ? { ...state, status: 'paused' } : state;
    case 'ended':
      return isActive(state)
        ? { ...state, status: 'paused', positionSec: state.durationSec }
        : state;
    case 'error':
      return state.slug ? { ...state, status: 'error', positionSec: 0 } : state;
    case 'time': {
      if (!isActive(state)) return state;
      const durationSec = event.durationSec && event.durationSec > 0 ? event.durationSec : state.durationSec;
      return { ...state, durationSec, positionSec: clampPosition(event.positionSec, durationSec) };
    }
    case 'scrub':
      return isActive(state) ? { ...state, positionSec: clampPosition(event.positionSec, state.durationSec) } : state;
    case 'fullscreen':
      return { ...state, fullscreen: event.on };
    case 'reset':
      return { ...initialPlayerState };
    default:
      return state;
  }
}

/** Progress as a 0-100 number for the scrubber and the mini progress bar. */
export function progressPercent(state: PlayerState): number {
  if (state.durationSec <= 0) return 0;
  const percent = (state.positionSec / state.durationSec) * 100;
  return Math.max(0, Math.min(100, Math.round(percent * 10) / 10));
}

export function isPlaying(state: PlayerState): boolean {
  return state.status === 'playing';
}
