// The tail-fold wrap and the peak measurement the check gate depends on, on synthetic WAVs.
import { describe, expect, it } from "vitest";
import { foldWrap, measure, readWav, seamStep, toDbFS, writeWav } from "../lib/wav.mjs";

/** A one-channel WAV of `frames` frames whose value follows `fn`. */
function makeWav(frames, fn, channels = 1, rate = 48000) {
  const samples = new Int16Array(frames * channels);
  for (let i = 0; i < frames; i++) for (let c = 0; c < channels; c++) samples[i * channels + c] = fn(i, c);
  return readWav(writeWav({ rate, channels, samples }));
}

describe("readWav / writeWav", () => {
  it("round-trips 48 kHz stereo PCM16", () => {
    const wav = makeWav(96, (i) => i * 3, 2);
    expect(wav.rate).toBe(48000);
    expect(wav.channels).toBe(2);
    expect(wav.bits).toBe(16);
    expect(wav.frames).toBe(96);
    expect(wav.samples[10]).toBe(15); // frame 5, left channel
  });

  it("refuses something that is not a WAV", () => {
    expect(() => readWav(Buffer.from("nope"))).toThrow(/RIFF/);
  });
});

describe("foldWrap", () => {
  it("adds the ring-out after the loop point back onto the head", () => {
    // 10 frames of loop, 4 of tail: every frame is a constant ramp of 100s.
    const wav = makeWav(14, (i) => (i < 10 ? 100 * (i + 1) : 7));
    const folded = foldWrap(wav, 10, { ceilingDb: -0.3 });
    expect(folded.frames).toBe(10);
    expect(folded.tailFrames).toBe(4);
    expect(folded.gainDb).toBe(0);
    expect(folded.samples.length).toBe(10);
    expect(folded.samples[0]).toBe(100 + 7); // head[0] + tail[0]
    expect(folded.samples[1]).toBe(200 + 7);
    expect(folded.samples[3]).toBe(400 + 7);
    expect(folded.samples[4]).toBe(500); // no tail left to add
  });

  it("adds the tail only where the head still has frames", () => {
    const pattern = [100, -100, 200, -200];
    const wav = makeWav(12, (i) => pattern[i % 4]);
    const folded = foldWrap(wav, 8, { ceilingDb: -0.3 });
    // Head frames 0-7, tail frames 8-11 = the first four of the pattern again.
    expect([...folded.samples]).toEqual([200, -200, 400, -400, 100, -100, 200, -200]);
  });

  it("scales the result down instead of clipping when the fold crosses the ceiling", () => {
    const loud = makeWav(8, () => 30000);
    const folded = foldWrap(loud, 4, { ceilingDb: -0.3 });
    const ceiling = 32768 * 10 ** (-0.3 / 20);
    expect(folded.gainDb).toBeLessThan(0);
    for (const value of folded.samples) expect(Math.abs(value)).toBeLessThanOrEqual(Math.ceil(ceiling) + 1);
    expect(measure(folded.samples).clipped).toBe(0);
  });

  it("throws rather than scale when the caller forbids gain", () => {
    const loud = makeWav(8, () => 30000);
    expect(() => foldWrap(loud, 4, { ceilingDb: -0.3, allowGain: false })).toThrow(/peaks at/);
  });

  it("refuses a loop longer than the render", () => {
    expect(() => foldWrap(makeWav(4, () => 0), 8)).toThrow(/longer|only 4/);
  });

  it("handles stereo by folding each channel", () => {
    const wav = makeWav(6, (i, c) => (i < 4 ? 100 * (c + 1) : 10), 2);
    const folded = foldWrap(wav, 4, { ceilingDb: -0.3 });
    // Two frames of tail are added to the first two frames of the head, channel by channel.
    expect([...folded.samples]).toEqual([110, 210, 110, 210, 100, 200, 100, 200]);
  });
});

describe("measure", () => {
  it("reports peak, RMS, crest and clipping in dBFS", () => {
    const stats = measure(new Int16Array([0, 16384, -16384, 32767]));
    expect(toDbFS(stats.peak / 32768)).toBeCloseTo(0, 3);
    expect(stats.clipped).toBe(1);
    expect(stats.nan).toBe(0);
    expect(stats.crest).toBeGreaterThan(0);
    expect(stats.dc).toBeGreaterThan(0);
  });

  it("calls a half-scale square wave -6 dBFS RMS", () => {
    const half = 16384;
    const stats = measure(new Int16Array(Array.from({ length: 100 }, (_, i) => (i % 2 ? half : -half))));
    expect(stats.rmsDb).toBeCloseTo(-6.02, 1);
    expect(stats.peakDb).toBeCloseTo(-6.02, 1);
  });
});

describe("seamStep", () => {
  it("sees no step in a constant signal", () => {
    const seam = seamStep(new Int16Array(400).fill(1000), 1);
    expect(seam.seam).toBe(0);
  });

  it("sees a click in a signal that jumps at the wrap", () => {
    const samples = new Int16Array(400);
    for (let i = 0; i < 400; i++) samples[i] = i % 2 ? 1 : -1;
    samples[399] = -20000;
    const seam = seamStep(samples, 1);
    expect(seam.seam).toBeCloseTo(20000 / 32768, 3);
    expect(seam.ratio).toBeGreaterThan(1);
  });
});
