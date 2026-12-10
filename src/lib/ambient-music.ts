import { AmbientMusicPreset } from '@/types/staging';

export const AMBIENT_MUSIC_OPTIONS: {
  id: AmbientMusicPreset;
  label: string;
  desc: string;
}[] = [
  { id: 'none', label: 'No Music', desc: 'Voiceover or silent only' },
  {
    id: 'luxury-lounge',
    label: 'Luxury Lounge Piano',
    desc: 'Warm Rhodes-style chords ideal for condos & residences',
  },
  {
    id: 'warm-acoustic',
    label: 'Warm Acoustic Calm',
    desc: 'Soft airy acoustic pluck & pad for welcoming home tours',
  },
  {
    id: 'modern-minimal',
    label: 'Modern Minimalist',
    desc: 'Subtle contemporary architectural pulse for offices & lofts',
  },
];

// Gentle harmonic chord progressions (frequencies in Hz)
const PROGRESSIONS: Record<Exclude<AmbientMusicPreset, 'none'>, number[][]> = {
  // Cmaj9 -> Am9 -> Fmaj9 -> G6
  'luxury-lounge': [
    [130.81, 196.0, 246.94, 293.66, 329.63],
    [110.0, 164.81, 220.0, 246.94, 261.63],
    [87.31, 174.61, 220.0, 261.63, 329.63],
    [98.0, 196.0, 246.94, 293.66, 329.63],
  ],
  // Dmaj7 -> Bm7 -> Gmaj7 -> A6
  'warm-acoustic': [
    [146.83, 220.0, 277.18, 329.63, 369.99],
    [123.47, 185.0, 220.0, 293.66, 369.99],
    [98.0, 196.0, 246.94, 293.66, 369.99],
    [110.0, 164.81, 220.0, 277.18, 329.63],
  ],
  // Em9 -> Cmaj7 -> Gmaj7 -> Dsus2
  'modern-minimal': [
    [82.41, 164.81, 246.94, 293.66, 369.99],
    [130.81, 196.0, 246.94, 329.63, 392.0],
    [98.0, 196.0, 246.94, 293.66, 369.99],
    [146.83, 220.0, 293.66, 329.63, 440.0],
  ],
};

/**
 * Schedules a clean, warm procedural ambient soundtrack into a WebAudio destination.
 * Automatically ducks volume gently when voiceover narration is present.
 * Returns a stop() cleanup callback.
 */
export function startAmbientMusicBed(
  audioCtx: AudioContext,
  destination: AudioNode,
  preset: AmbientMusicPreset,
  durationSec: number,
  duckForVoice: boolean
): () => void {
  if (preset === 'none') return () => {};

  const chords = PROGRESSIONS[preset];
  const masterGain = audioCtx.createGain();
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = preset === 'modern-minimal' ? 1150 : 1450;
  filter.Q.value = 0.6;

  // Auto-duck under voiceover so narration is always front & crystal clear
  const targetVolume = duckForVoice ? 0.075 : 0.2;
  const now = audioCtx.currentTime;
  const totalDur = Math.max(4, durationSec + 2);

  masterGain.gain.setValueAtTime(0.0001, now);
  masterGain.gain.linearRampToValueAtTime(targetVolume, now + 1.2);
  masterGain.gain.setValueAtTime(targetVolume, now + Math.max(1.5, totalDur - 1.6));
  masterGain.gain.linearRampToValueAtTime(0.0001, now + totalDur);

  filter.connect(masterGain);
  masterGain.connect(destination);

  const activeOscs: OscillatorNode[] = [];
  const barLen = preset === 'modern-minimal' ? 3.2 : 3.8;
  const totalBars = Math.ceil(totalDur / barLen);

  for (let bar = 0; bar < totalBars; bar++) {
    const barStart = now + bar * barLen;
    const chord = chords[bar % chords.length];

    // 1. Soft warm pad chord
    chord.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const noteGain = audioCtx.createGain();
      osc.type = preset === 'luxury-lounge' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, barStart);

      const perNoteAmp = idx === 0 ? 0.22 : 0.12;
      noteGain.gain.setValueAtTime(0.0001, barStart);
      noteGain.gain.linearRampToValueAtTime(perNoteAmp, barStart + 0.45);
      noteGain.gain.exponentialRampToValueAtTime(
        perNoteAmp * 0.45,
        barStart + barLen - 0.15
      );
      noteGain.gain.linearRampToValueAtTime(0.0001, barStart + barLen + 0.08);

      osc.connect(noteGain);
      noteGain.connect(filter);
      osc.start(barStart);
      osc.stop(barStart + barLen + 0.12);
      activeOscs.push(osc);
    });

    // 2. Subtle gentle arpeggio shimmer notes
    const arpSteps = 4;
    const stepLen = barLen / arpSteps;
    for (let step = 0; step < arpSteps; step++) {
      const noteTime = barStart + step * stepLen + 0.1;
      if (noteTime > now + totalDur - 0.4) break;
      const baseFreq = chord[(step + 1) % chord.length];
      const arpFreq = preset === 'warm-acoustic' ? baseFreq * 2 : baseFreq * 2;

      const osc = audioCtx.createOscillator();
      const nGain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(arpFreq, noteTime);

      nGain.gain.setValueAtTime(0.0001, noteTime);
      nGain.gain.linearRampToValueAtTime(0.075, noteTime + 0.06);
      nGain.gain.exponentialRampToValueAtTime(0.0008, noteTime + stepLen * 1.15);

      osc.connect(nGain);
      nGain.connect(filter);
      osc.start(noteTime);
      osc.stop(noteTime + stepLen * 1.2);
      activeOscs.push(osc);
    }
  }

  return () => {
    try {
      const t = audioCtx.currentTime;
      masterGain.gain.cancelScheduledValues(t);
      masterGain.gain.setTargetAtTime(0.0001, t, 0.08);
    } catch {
      // ignore if closed
    }
    activeOscs.forEach((o) => {
      try {
        o.stop();
      } catch {
        // already stopped
      }
    });
  };
}
