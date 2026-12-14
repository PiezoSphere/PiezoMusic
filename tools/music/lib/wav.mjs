// PCM16 WAV in and out, the tail-fold wrap, and the peak measurement the check gate uses.
// No dependencies: the renderer writes 48 kHz stereo PCM16, and so does this.

/**
 * Parses a RIFF/WAVE file with 16-bit PCM samples.
 *
 * @param {Buffer} buffer
 * @returns {{rate: number, channels: number, bits: number, frames: number,
 *            samples: Int16Array}}
 */
export function readWav(buffer) {
  if (buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WAVE")
    throw new Error("not a RIFF/WAVE file");
  let offset = 12;
  let rate = 0;
  let channels = 0;
  let bits = 0;
  let format = 0;
  let dataOffset = -1;
  let dataLength = 0;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    if (id === "fmt ") {
      format = buffer.readUInt16LE(offset + 8);
      channels = buffer.readUInt16LE(offset + 10);
      rate = buffer.readUInt32LE(offset + 12);
      bits = buffer.readUInt16LE(offset + 22);
    } else if (id === "data") {
      dataOffset = offset + 8;
      dataLength = Math.min(size, buffer.length - dataOffset);
      break;
    }
    offset += 8 + size + (size % 2);
  }
  if (dataOffset < 0) throw new Error("no data chunk");
  if (format !== 1 || bits !== 16)
    throw new Error(`expected 16-bit PCM, got format ${format} with ${bits} bits`);
  return {
    rate,
    channels,
    bits,
    frames: Math.floor(dataLength / (channels * 2)),
    samples: new Int16Array(
      buffer.buffer.slice(
        buffer.byteOffset + dataOffset,
        buffer.byteOffset + dataOffset + dataLength,
      ),
    ),
  };
}

/** Wraps 16-bit samples and a shape back into a canonical 44-byte-header WAV. */
export function writeWav({ rate, channels, samples }) {
  const bytes = samples.length * 2;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + bytes, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * channels * 2, 28);
  header.writeUInt16LE(channels * 2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(bytes, 40);
  const body = Buffer.alloc(bytes);
  for (let i = 0; i < samples.length; i++) body.writeInt16LE(samples[i], i * 2);
  return Buffer.concat([header, body]);
}

/** Amplitude of a sample value as dBFS (`0` = full scale). */
export const toDbFS = (amplitude) => 20 * Math.log10(amplitude || 1e-12);

/**
 * Peak, RMS and the count of full-scale samples of a 16-bit buffer.
 *
 * @param {Int16Array} samples
 * @returns {{peak: number, peakDb: number, rms: number, rmsDb: number, crest: number,
 *            clipped: number, nan: number, dc: number}}
 */
export function measure(samples) {
  let peak = 0;
  let sum = 0;
  let dc = 0;
  let clipped = 0;
  let nan = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    if (!Number.isFinite(v)) nan++;
    const a = Math.abs(v);
    if (a > peak) peak = a;
    if (a >= 32767) clipped++;
    const f = v / 32768;
    sum += f * f;
    dc += f;
  }
  const n = Math.max(1, samples.length);
  const rms = Math.sqrt(sum / n);
  const peakDb = toDbFS(peak / 32768);
  return {
    peak,
    peakDb,
    rms,
    rmsDb: toDbFS(rms),
    crest: peakDb - toDbFS(rms),
    clipped,
    nan,
    dc: dc / n,
  };
}

/**
 * Folds a render's ring-out back onto its head, so the file loops without a gap.
 *
 * `loopFrames` frames of music are kept; everything after them (the tail that rang out
 * past the loop) is added onto the head sample by sample, which continues the decay across
 * the wrap exactly as a player would if it never stopped. The sum is done in floating point
 * and scaled down if it would cross the ceiling, so the fold never clips.
 *
 * @param {{samples: Int16Array, channels: number, rate: number}} wav
 * @param {number} loopFrames frames of loop to keep (bars × 240 / bpm × rate)
 * @param {{ceilingDb?: number, allowGain?: boolean}} [options]
 *   `ceilingDb` is the highest peak the result may have (−0.3 dBFS by default, the check
 *   gate's limit); `allowGain: false` throws instead of scaling the result down.
 * @returns {{samples: Int16Array, frames: number, tailFrames: number, gainDb: number}}
 */
export function foldWrap(wav, loopFrames, options = {}) {
  const { ceilingDb = -0.3, allowGain = true } = options;
  const { samples, channels } = wav;
  const total = Math.floor(samples.length / channels);
  if (!Number.isFinite(loopFrames) || loopFrames <= 0)
    throw new Error(`bad loop length: ${loopFrames} frames`);
  if (loopFrames > total)
    throw new Error(
      `loop is ${loopFrames} frames but the render is only ${total}: press for a longer render`,
    );
  const tailFrames = total - loopFrames;
  const sum = new Float64Array(loopFrames * channels);
  for (let i = 0; i < loopFrames * channels; i++) sum[i] = samples[i];
  for (let i = 0; i < tailFrames * channels; i++) sum[i] += samples[loopFrames * channels + i];

  let peak = 0;
  for (let i = 0; i < sum.length; i++) {
    const a = Math.abs(sum[i]);
    if (a > peak) peak = a;
  }
  const ceiling = 32768 * 10 ** (ceilingDb / 20);
  let gain = 1;
  if (peak > ceiling) {
    if (!allowGain)
      throw new Error(
        `the folded loop peaks at ${toDbFS(peak / 32768).toFixed(2)} dBFS, over the ` +
          `${ceilingDb} dBFS ceiling: lower the master gain or the ceiling in the song`,
      );
    gain = ceiling / peak;
  }
  const out = new Int16Array(sum.length);
  for (let i = 0; i < sum.length; i++) {
    const v = Math.round(sum[i] * gain);
    out[i] = v > 32767 ? 32767 : v < -32768 ? -32768 : v;
  }
  return { samples: out, frames: loopFrames, tailFrames, gainDb: toDbFS(gain) };
}

/**
 * A click test for the loop seam: the step across the join, against the steps inside it.
 * A wrap that is right has a seam no bigger than the music around it.
 *
 * @returns {{seam: number, typical: number, ratio: number}} amplitudes in 0…1
 */
export function seamStep(samples, channels) {
  const frames = Math.floor(samples.length / channels);
  if (frames < 4) return { seam: 0, typical: 0, ratio: 1 };
  let seam = 0;
  for (let c = 0; c < channels; c++)
    seam = Math.max(seam, Math.abs(samples[c] - samples[(frames - 1) * channels + c]) / 32768);
  // The typical step: the median of the first and last 200 frames' steps.
  const steps = [];
  for (let i = 1; i < Math.min(200, frames); i++)
    steps.push(Math.abs(samples[i * channels] - samples[(i - 1) * channels]) / 32768);
  for (let i = Math.max(1, frames - 200); i < frames; i++)
    steps.push(Math.abs(samples[i * channels] - samples[(i - 1) * channels]) / 32768);
  steps.sort((a, b) => a - b);
  const typical = steps[Math.floor(steps.length * 0.5)] ?? 0;
  return { seam, typical, ratio: typical > 0 ? seam / typical : 1 };
}
