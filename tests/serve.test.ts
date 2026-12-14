import { describe, expect, it } from 'vitest';
import { audioOriginWarning } from '../tools/serve.mjs';

describe('audioOriginWarning', () => {
  it('warns when the tree points at another loopback port than the one being served', () => {
    // Exactly what `npm run test:e2e` leaves behind: a dist built for 4381.
    const html = '<button data-audio="http://127.0.0.1:4381/audio/copper-kettle-hour.mp3" data-play>';
    const warning = audioOriginWarning(html, 4321);
    expect(warning).toMatch(/built for audio on http:\/\/127\.0\.0\.1:4381/);
    expect(warning).toMatch(/Play button will do nothing/);
    expect(warning).toMatch(/npm run build/);
  });

  it('says nothing when the port matches, whatever the loopback spelling', () => {
    expect(audioOriginWarning('<a data-audio="http://localhost:4321/audio/x.mp3">', 4321)).toBeNull();
    expect(audioOriginWarning('<a data-audio="http://127.0.0.1:4321/audio/x.mp3">', 4321)).toBeNull();
  });

  it('says nothing for a real CDN origin, which is a deliberate build', () => {
    expect(audioOriginWarning('<a data-audio="https://audio.pochimusic.com/audio/x.mp3">', 4321)).toBeNull();
  });

  it('stays quiet on a page with no audio at all', () => {
    expect(audioOriginWarning('<html></html>', 4321)).toBeNull();
    expect(audioOriginWarning(undefined, 4321)).toBeNull();
  });
});
