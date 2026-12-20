/**
 * A tape deck that plays a whole tape, or a length cut from it, round and
 * round. The loop can be sent through treatments: backwards, at another
 * speed, through a tape echo and through a rotating speaker.
 *
 * Plain TypeScript, outside Solid: the screen calls it from its handlers.
 */
import type { LoopChain } from "./lesson";
import { cutLoop, reversed } from "./loop-math";

export interface TapeDeckOptions {
  /** The tape, as one channel of samples. */
  tape: Float32Array;
  /** Other tracks, mixed to one, that can play over a loop in step with it. */
  over?: Float32Array;
  sampleRate: number;
  /** How long the end of a loop takes to fade into its start. */
  fadeSec: number;
  /** After the cut moves, the loop plays from this long before the join. */
  previewSec: number;
}

export type DeckMode = "stopped" | "tape" | "loop";

export interface TapeDeck {
  /** Plays the whole tape from where it stands. Must be called from a tap or click. */
  playTape(): void;
  /** Plays the loop from its start. Nothing happens until a cut is set. */
  playLoop(): void;
  stop(): void;
  mode(): DeckMode;
  /** The place on the tape that is heard now, in seconds, in either mode. */
  time(): number;
  /** Moves the whole tape to a position, without starting or stopping it. */
  seek(seconds: number): void;
  /** Total length of the tape in seconds. */
  duration(): number;
  /** Sets where the loop starts and ends. A loop that is playing carries on from just before its join. */
  setCut(start: number, end: number): void;
  setChain(chain: LoopChain): void;
  /** Switches the other tracks in or out over the loop. */
  setOver(on: boolean): void;
  destroy(): void;
}

/** Seconds a level takes to change, and one sound takes to give way to the next, so neither clicks. */
const GLIDE_SEC = 0.015;
/** Sources are started this far ahead, so those that play together start on the same sample. */
const START_AHEAD_SEC = 0.05;
/** The rotating speaker at full depth: how far its pitch, its loudness and its place between the ears swing. */
const SPIN_PITCH_SEC = 0.0012;
const SPIN_LOUDNESS = 0.35;
const SPIN_PAN = 0.7;

/** The sources that play together and the faders that bring them in and take them out. */
interface Voice {
  sources: AudioBufferSourceNode[];
  faders: GainNode[];
}

export function createTapeDeck(context: AudioContext, options: TapeDeckOptions): TapeDeck {
  const { tape, over, sampleRate } = options;
  const length = tape.length / sampleRate;

  const bufferOf = (samples: Float32Array): AudioBuffer => {
    const buffer = context.createBuffer(1, Math.max(1, samples.length), sampleRate);
    buffer.getChannelData(0).set(samples);
    return buffer;
  };
  const wholeTape = bufferOf(tape);

  // A limiter in case the echo pushes the sound past full scale. It acts on peaks only.
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.1;
  limiter.connect(context.destination);

  // The tape goes through the echo, then the rotating speaker. With the plain chain both pass it unchanged.
  const input = context.createGain();
  const echoSend = context.createGain();
  const echoDelay = context.createDelay(2);
  const echoBack = context.createGain();
  const spinDelay = context.createDelay(0.05);
  const spinLoudness = context.createGain();
  const spinPan = context.createStereoPanner();
  echoSend.gain.value = 0;
  echoBack.gain.value = 0;
  spinDelay.delayTime.value = 0;
  input.connect(spinDelay);
  input.connect(echoSend).connect(echoDelay).connect(spinDelay);
  echoDelay.connect(echoBack).connect(echoDelay);
  spinDelay.connect(spinLoudness).connect(spinPan).connect(limiter);

  // One turning speaker moves the pitch, the loudness and the place of the sound together.
  const turning = context.createOscillator();
  const pitchSwing = context.createGain();
  const loudnessSwing = context.createGain();
  const panSwing = context.createGain();
  for (const swing of [pitchSwing, loudnessSwing, panSwing]) swing.gain.value = 0;
  turning.connect(pitchSwing).connect(spinDelay.delayTime);
  turning.connect(loudnessSwing).connect(spinLoudness.gain);
  turning.connect(panSwing).connect(spinPan.pan);
  turning.start();

  // The other tracks miss the treatments: they are the band, playing along.
  const overFader = context.createGain();
  overFader.gain.value = 0;
  overFader.connect(limiter);

  let mode: DeckMode = "stopped";
  let voice: Voice | undefined;
  /** Where the whole tape stands while it is not playing, in seconds. */
  let position = 0;
  /** The clock time at which the whole tape's position 0 was, or would have been, playing. */
  let tapeZeroAt = 0;
  /** The clock time at which the loop began, or would have. */
  let loopZeroAt = 0;
  let cut: { start: number; end: number } | undefined;
  let chain: LoopChain | undefined;

  const glide = (param: AudioParam, value: number) => {
    param.cancelScheduledValues(context.currentTime);
    param.setTargetAtTime(value, context.currentTime, GLIDE_SEC);
  };

  /** The clock time of the sound that is leaving the speakers now. */
  const heardNow = () => context.currentTime - (context.outputLatency || context.baseLatency || 0);
  const wrap = (seconds: number, round: number) => ((seconds % round) + round) % round;
  const rate = () => chain?.rate ?? 1;
  const cutLength = () => (cut ? cut.end - cut.start : 0);

  /** Fades the sound that is playing out, then stops it. */
  const release = () => {
    const old = voice;
    voice = undefined;
    if (!old) return;
    for (const fader of old.faders) glide(fader.gain, 0);
    for (const source of old.sources) source.stop(context.currentTime + GLIDE_SEC * 6);
    setTimeout(() => old.faders.forEach((fader) => fader.disconnect()), 1000);
  };

  /** A looping source of some samples, started at a clock time from an offset in seconds. */
  const sourceOf = (buffer: AudioBuffer, into: AudioNode, at: number, offset: number, speed = 1) => {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = speed;
    source.connect(into);
    source.start(at, wrap(offset, buffer.duration));
    return source;
  };

  const fadeIn = (into: AudioNode): GainNode => {
    const fader = context.createGain();
    fader.gain.value = 0;
    fader.connect(into);
    glide(fader.gain, 1);
    return fader;
  };

  const startTape = () => {
    release();
    const at = context.currentTime + START_AHEAD_SEC;
    const fader = fadeIn(input);
    voice = { faders: [fader], sources: [sourceOf(wholeTape, fader, at, position)] };
    tapeZeroAt = at - position;
  };

  /**
   * Starts the loop, `elapsed` seconds into its playing. The treated tape may
   * run at another speed. The other tracks never do, so at half speed they go
   * round twice for the tape's once.
   */
  const startLoop = (elapsed: number) => {
    if (!cut) return;
    release();
    const at = context.currentTime + START_AHEAD_SEC;
    const samples = cutLoop(tape, sampleRate, cut.start, cut.end, options.fadeSec);
    const fader = fadeIn(input);
    const faders = [fader];
    const sources = [
      sourceOf(bufferOf(chain?.reverse ? reversed(samples) : samples), fader, at, elapsed * rate(), rate()),
    ];
    if (over) {
      const band = context.createGain();
      band.gain.value = 0;
      band.connect(overFader);
      glide(band.gain, 1);
      const samplesOver = cutLoop(over, sampleRate, cut.start, cut.end, options.fadeSec);
      sources.push(sourceOf(bufferOf(samplesOver), band, at, elapsed));
      faders.push(band);
    }
    voice = { faders, sources };
    loopZeroAt = at - elapsed;
  };

  const tapeTime = () => wrap(Math.max(0, heardNow() - tapeZeroAt), length);

  return {
    playTape() {
      if (mode === "tape") return;
      if (context.state !== "running") void context.resume();
      mode = "tape";
      startTape();
    },
    playLoop() {
      if (mode === "loop" || !cut) return;
      if (context.state !== "running") void context.resume();
      if (mode === "tape") position = tapeTime();
      mode = "loop";
      startLoop(0);
    },
    stop() {
      if (mode === "tape") position = tapeTime();
      mode = "stopped";
      release();
    },
    mode: () => mode,
    time() {
      if (mode === "tape") return tapeTime();
      if (mode === "loop" && cut) {
        const into = wrap(Math.max(0, heardNow() - loopZeroAt) * rate(), cutLength());
        return chain?.reverse ? cut.end - into : cut.start + into;
      }
      return position;
    },
    seek(seconds) {
      position = wrap(seconds, length);
      if (mode === "tape") startTape();
    },
    duration: () => length,
    setCut(start, end) {
      const moved = !cut || cut.start !== start || cut.end !== end;
      cut = { start, end };
      if (mode !== "loop" || !moved) return;
      // Just before the join, so a moved end is heard at once and not a bar later.
      startLoop(Math.max(0, cutLength() - options.previewSec) / rate());
    },
    setChain(next) {
      const restart = mode === "loop" && (next.reverse !== chain?.reverse || next.rate !== chain?.rate);
      chain = next;
      glide(echoSend.gain, next.echo);
      glide(echoBack.gain, next.echo > 0 ? next.echoFeedback : 0);
      glide(echoDelay.delayTime, next.echoSec);
      glide(turning.frequency, next.spinHz);
      // The delay sits at the depth of its swing, so with no swing there is no delay.
      glide(spinDelay.delayTime, next.spin * SPIN_PITCH_SEC);
      glide(pitchSwing.gain, next.spin * SPIN_PITCH_SEC);
      glide(loudnessSwing.gain, next.spin * SPIN_LOUDNESS);
      glide(panSwing.gain, next.spin * SPIN_PAN);
      // The other tracks carry on from where they are, and the tape joins them.
      if (restart) startLoop(Math.max(0, context.currentTime - loopZeroAt));
    },
    setOver(on) {
      glide(overFader.gain, on ? 1 : 0);
    },
    destroy() {
      mode = "stopped";
      release();
      turning.stop();
      limiter.disconnect();
    },
  };
}
