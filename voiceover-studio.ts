import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { GoogleGenAI } from '@google/genai';

const YM_API = 'https://www.call2all.co.il/ym/api/';
const SAMPLE_RATE = 24000;

const DATA_DIR = path.resolve(process.cwd(), '.data');
const AUDIO_DIR = path.resolve(DATA_DIR, 'voiceover_audio');
const ARCHIVE_FILE = path.resolve(DATA_DIR, 'voiceover_archive.json');

export type VoiceoverMusicMode = 'auto_by_bot' | 'preset' | 'custom_prompt' | 'none';
export type VoiceoverSfxMode = 'auto_by_bot' | 'preset' | 'none';
export type VoiceoverDeployTargetType = 'welcome' | 'system_msg' | 'playfile';

export type MusicPresetId =
  | 'none'
  | 'corporate_inspiring'
  | 'warm_acoustic'
  | 'calm_piano'
  | 'festive_upbeat'
  | 'news_pulse'
  | 'gentle_ambient'
  | 'spiritual_niggun';

export type SfxPresetId =
  | 'none'
  | 'chime_soft'
  | 'broadcast_stinger'
  | 'beep_1012'
  | 'warm_swell'
  | 'chime_outro';

export interface VoiceoverMusicPreset {
  id: MusicPresetId;
  label: string;
  description: string;
  bpm: number;
  rootMidi: number;
  scaleMode: 'major' | 'minor' | 'dorian' | 'harmonic';
  brightness: number;
  warmth: number;
  pulse: number;
}

export const VOICEOVER_MUSIC_PRESETS: VoiceoverMusicPreset[] = [
  {
    id: 'corporate_inspiring',
    label: 'עסקי מעורר השראה (Corporate)',
    description: 'מנגינת רקע יוקרתית ומודרנית המתאימה למרכזיות עסקים, בנקים ומכירות.',
    bpm: 98,
    rootMidi: 57, // A3
    scaleMode: 'major',
    brightness: 0.72,
    warmth: 0.75,
    pulse: 0.35,
  },
  {
    id: 'warm_acoustic',
    label: 'אקוסטי חם ומזמין',
    description: 'צלילים חמים, נעימים ואישיים — אידיאלי לשירות לקוחות, עמותות וקהילה.',
    bpm: 84,
    rootMidi: 55, // G3
    scaleMode: 'major',
    brightness: 0.58,
    warmth: 0.9,
    pulse: 0.15,
  },
  {
    id: 'calm_piano',
    label: 'פסנתר שקט ורגוע',
    description: 'ליווי פסנתר עדין ומינימליסטי להודעות מידע, הרצאות ותוכן חינוכי.',
    bpm: 72,
    rootMidi: 53, // F3
    scaleMode: 'major',
    brightness: 0.5,
    warmth: 0.85,
    pulse: 0.08,
  },
  {
    id: 'festive_upbeat',
    label: 'חגיגי וקצבי (מבצעים / שמחות)',
    description: 'מנגינה מרוממת ומלאת אנרגיה להודעות מבצע, אירועים וכנסים.',
    bpm: 114,
    rootMidi: 60, // C4
    scaleMode: 'major',
    brightness: 0.85,
    warmth: 0.65,
    pulse: 0.5,
  },
  {
    id: 'news_pulse',
    label: 'חדשות ומבזקים (Broadcast)',
    description: 'קצב תקשורתי חד וממוקד לעדכוני חדשות, קווי נייעס והודעות דחופות.',
    bpm: 108,
    rootMidi: 52, // E3
    scaleMode: 'minor',
    brightness: 0.78,
    warmth: 0.5,
    pulse: 0.65,
  },
  {
    id: 'gentle_ambient',
    label: 'אמביינט מרגיע (המתנה)',
    description: 'כרית סאונד רכה ורגועה המתאימה להודעות ברוכים הבאים ושעות המתנה.',
    bpm: 64,
    rootMidi: 50, // D3
    scaleMode: 'dorian',
    brightness: 0.42,
    warmth: 0.92,
    pulse: 0.05,
  },
  {
    id: 'spiritual_niggun',
    label: 'ניגון רך ועדין (תורני / קהילתי)',
    description: 'ליווי מרגש ומסורתי במודוס מזרחי/חסידי עדין המתאים לשיעורי תורה והתרמות.',
    bpm: 78,
    rootMidi: 52, // E3
    scaleMode: 'harmonic',
    brightness: 0.55,
    warmth: 0.88,
    pulse: 0.18,
  },
];

export const VOICEOVER_SFX_PRESETS: Array<{ id: SfxPresetId; label: string; description: string }> = [
  { id: 'none', label: 'ללא צליל / ביפ', description: 'הקריינות מתחילה ומסתיימת ישירות' },
  { id: 'chime_soft', label: 'פעמון פתיחה יוקרתי (Chime)', description: 'צליל פתיחה הרמוני נקי ועדין' },
  { id: 'broadcast_stinger', label: 'צליל כניסה שידורי (Stinger)', description: 'צליל כניסה בולט לתחילת מהדורה או תפריט' },
  { id: 'beep_1012', label: 'ביפ הקלטה קלאסי (1012)', description: 'צליל ביפ ברור להודעות בקשה להקלטה' },
  { id: 'warm_swell', label: 'אקורד פתיחה חם', description: 'מעבר רך ומזמין לתחילת השיחה' },
  { id: 'chime_outro', label: 'צליל סיום נעים', description: 'סיומת עדינה לאחר תום הקריינות' },
];

export const YEMOT_SYSTEM_MESSAGE_PRESETS: Array<{ code: string; label: string; description: string }> = [
  { code: '1000', label: 'M1000 — הודעת ברוכים הבאים / פתיחת שלוחה', description: 'מושמעת בכניסה לשלוחה במקום הודעת ברירת המחדל' },
  { code: '0000', label: 'M0000 — הודעת תפריט ראשי / הנחיית מקשים', description: 'מושמעת כהודעת התפריט והקראת האפשרויות' },
  { code: '1012', label: 'M1012 — הודעת הקלטה ("הקליטו לאחר הצליל")', description: 'מחליפה את הודעת ברירת המחדל לפני הקלטה' },
  { code: '1021', label: 'M1021 — הודעת סיום / שמירת ההקלטה', description: 'מושמעת בסיום פעולה או שמירה במערכת' },
];

export interface VoiceoverArchiveItem {
  id: string;
  tenantSys: string;
  title: string;
  scriptText: string;
  purposeDescription: string;
  inputSource: 'typed' | 'mic_recorded' | 'phone_recorded';
  voiceName: string;
  voiceLabel: string;
  voiceProvider: string;
  speakingRate: number;
  expressiveness: string;
  musicMode: VoiceoverMusicMode;
  musicPreset: MusicPresetId;
  musicPrompt: string;
  musicVolume: number;
  sfxMode: VoiceoverSfxMode;
  introSfxPreset: SfxPresetId;
  outroSfxPreset: SfxPresetId;
  botDesignNote?: string;
  durationSec: number;
  audioFileName: string;
  deployedTargetType?: VoiceoverDeployTargetType;
  deployedTargetExt?: string;
  deployedSysMsgCode?: string;
  deployedRemotePath?: string;
  deployedAt?: string;
  hadPreviousBackup?: boolean;
  backupFileName?: string;
  createdAt: string;
  updatedAt: string;
}

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{4,80}$/;

function ensureStorageDirs(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(AUDIO_DIR)) fs.mkdirSync(AUDIO_DIR, { recursive: true });
}

function resolveSafeAudioPath(fileName: string): string | null {
  const clean = path.basename(String(fileName || '').trim());
  if (!clean || !/^[a-zA-Z0-9_.-]{4,100}$/.test(clean)) return null;
  const resolved = path.resolve(AUDIO_DIR, clean);
  if (!resolved.startsWith(AUDIO_DIR + path.sep)) return null;
  return resolved;
}

let archiveLoaded = false;
let archiveStore: VoiceoverArchiveItem[] = [];

function loadArchive(): VoiceoverArchiveItem[] {
  if (archiveLoaded) return archiveStore;
  archiveLoaded = true;
  ensureStorageDirs();
  try {
    if (fs.existsSync(ARCHIVE_FILE)) {
      const raw = fs.readFileSync(ARCHIVE_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) archiveStore = parsed;
    }
  } catch {
    archiveStore = [];
  }
  return archiveStore;
}

function saveArchive(): void {
  ensureStorageDirs();
  try {
    fs.writeFileSync(ARCHIVE_FILE, JSON.stringify(archiveStore.slice(0, 500), null, 2), 'utf-8');
  } catch (err) {
    console.warn('Could not persist voiceover_archive.json:', err);
  }
}

export function listVoiceoverArchiveForTenant(tenantSys: string): VoiceoverArchiveItem[] {
  const cleanSys = String(tenantSys || '').trim().replace(/\D/g, '');
  const list = loadArchive();
  return list
    .filter((item) => item.tenantSys === cleanSys)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function getVoiceoverArchiveItem(tenantSys: string, id: string): VoiceoverArchiveItem | undefined {
  const cleanSys = String(tenantSys || '').trim().replace(/\D/g, '');
  if (!SAFE_ID_REGEX.test(String(id || ''))) return undefined;
  return loadArchive().find((item) => item.id === id && item.tenantSys === cleanSys);
}

export function readVoiceoverAudioBuffer(item: VoiceoverArchiveItem): Buffer | null {
  const p = resolveSafeAudioPath(item.audioFileName);
  if (!p || !fs.existsSync(p)) return null;
  try {
    return fs.readFileSync(p);
  } catch {
    return null;
  }
}

export function deleteVoiceoverArchiveItem(tenantSys: string, id: string): boolean {
  const cleanSys = String(tenantSys || '').trim().replace(/\D/g, '');
  if (!SAFE_ID_REGEX.test(String(id || ''))) return false;
  const list = loadArchive();
  const idx = list.findIndex((i) => i.id === id && i.tenantSys === cleanSys);
  if (idx === -1) return false;
  const [removed] = list.splice(idx, 1);
  if (removed.audioFileName) {
    const p = resolveSafeAudioPath(removed.audioFileName);
    if (p && fs.existsSync(p)) {
      try { fs.unlinkSync(p); } catch {}
    }
  }
  if (removed.backupFileName) {
    const bp = resolveSafeAudioPath(removed.backupFileName);
    if (bp && fs.existsSync(bp)) {
      try { fs.unlinkSync(bp); } catch {}
    }
  }
  saveArchive();
  return true;
}

export async function normalizeAudioBufferToWav(
  inputBuf: Buffer,
  sampleRate = SAMPLE_RATE
): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    try {
      const ff = spawn('/usr/bin/ffmpeg', [
        '-hide_banner',
        '-loglevel',
        'error',
        '-i',
        'pipe:0',
        '-ar',
        String(sampleRate),
        '-ac',
        '1',
        '-c:a',
        'pcm_s16le',
        '-f',
        'wav',
        'pipe:1',
      ]);
      const chunks: Buffer[] = [];
      ff.stdout.on('data', (c: Buffer) => chunks.push(c));
      ff.on('error', (err) => reject(err));
      ff.on('close', (code) => {
        const out = Buffer.concat(chunks);
        if (code === 0 && out.length > 44) resolve(out);
        else reject(new Error(`ffmpeg exited with code ${code}`));
      });
      ff.stdin.on('error', () => {});
      ff.stdin.end(inputBuf);
    } catch (err) {
      reject(err);
    }
  });
}

function decodeWavPcmToFloat32(wavBuf: Buffer): Float32Array {
  // Scan RIFF chunks to find 'data' safely
  let offset = 12;
  let dataStart = 44;
  let dataLen = Math.max(0, wavBuf.length - 44);
  while (offset + 8 <= wavBuf.length) {
    const chunkId = wavBuf.subarray(offset, offset + 4).toString('ascii');
    const chunkSize = wavBuf.readUInt32LE(offset + 4);
    if (chunkId === 'data') {
      dataStart = offset + 8;
      dataLen = Math.min(chunkSize, wavBuf.length - dataStart);
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  const sampleCount = Math.floor(dataLen / 2);
  const out = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    out[i] = wavBuf.readInt16LE(dataStart + i * 2) / 32768;
  }
  return out;
}

function encodeFloat32ToWav(samples: Float32Array, sampleRate = SAMPLE_RATE): Buffer {
  const numSamples = samples.length;
  const byteSize = numSamples * 2;
  const buf = Buffer.alloc(44 + byteSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + byteSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(byteSize, 40);
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  return buf;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function buildChordProgression(
  rootMidi: number,
  scaleMode: 'major' | 'minor' | 'dorian' | 'harmonic'
): number[][] {
  if (scaleMode === 'minor') {
    return [
      [rootMidi, rootMidi + 3, rootMidi + 7],
      [rootMidi - 4, rootMidi, rootMidi + 3],
      [rootMidi - 2, rootMidi + 2, rootMidi + 5],
      [rootMidi - 5, rootMidi - 1, rootMidi + 2],
    ];
  }
  if (scaleMode === 'dorian') {
    return [
      [rootMidi, rootMidi + 3, rootMidi + 7],
      [rootMidi + 5, rootMidi + 9, rootMidi + 12],
      [rootMidi - 2, rootMidi + 2, rootMidi + 5],
      [rootMidi, rootMidi + 3, rootMidi + 7],
    ];
  }
  if (scaleMode === 'harmonic') {
    return [
      [rootMidi, rootMidi + 3, rootMidi + 7],
      [rootMidi + 5, rootMidi + 8, rootMidi + 12],
      [rootMidi + 1, rootMidi + 5, rootMidi + 8],
      [rootMidi, rootMidi + 3, rootMidi + 7],
    ];
  }
  // Major I - V - vi - IV
  return [
    [rootMidi, rootMidi + 4, rootMidi + 7],
    [rootMidi - 5, rootMidi - 1, rootMidi + 2],
    [rootMidi - 3, rootMidi, rootMidi + 4],
    [rootMidi - 7, rootMidi - 3, rootMidi],
  ];
}

function synthesizeMusicBedPcm(
  durationSec: number,
  params: {
    bpm: number;
    rootMidi: number;
    scaleMode: 'major' | 'minor' | 'dorian' | 'harmonic';
    brightness: number;
    warmth: number;
    pulse: number;
  },
  sampleRate = SAMPLE_RATE
): Float32Array {
  const totalSamples = Math.max(1, Math.floor(durationSec * sampleRate));
  const out = new Float32Array(totalSamples);
  const beatSec = 60 / Math.max(55, Math.min(140, params.bpm || 90));
  const barSec = beatSec * 4;
  const chords = buildChordProgression(params.rootMidi || 57, params.scaleMode || 'major');
  const fadeOutSamples = Math.floor(Math.min(1.2, durationSec * 0.25) * sampleRate);
  const fadeInSamples = Math.floor(Math.min(0.45, durationSec * 0.15) * sampleRate);

  let lpPrev = 0;
  const cutoffAlpha = 0.08 + params.brightness * 0.22;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const barIdx = Math.floor(t / barSec) % chords.length;
    const barProgress = (t % barSec) / barSec;
    const chord = chords[barIdx];

    // Smooth crossfade pad envelope per bar
    const padEnv =
      Math.min(1, barProgress * 10) * Math.min(1, (1 - barProgress) * 10 + 0.15);

    // Warm harmonic pad (root + 3rd + 5th + octave shimmer)
    let sample = 0;
    for (let c = 0; c < chord.length; c++) {
      const f = midiToFreq(chord[c]);
      sample += Math.sin(2 * Math.PI * f * t) * (0.22 * params.warmth);
      sample += Math.sin(2 * Math.PI * (f * 2) * t) * (0.07 * params.brightness);
    }

    // Bass foundation (octave below root)
    const bassFreq = midiToFreq(chord[0] - 12);
    sample += Math.sin(2 * Math.PI * bassFreq * t) * 0.24 * params.warmth;

    // Gentle arpeggio pluck every half-beat
    const stepDur = beatSec * 0.5;
    const stepIdx = Math.floor(t / stepDur);
    const stepT = t % stepDur;
    const arpNote = chord[stepIdx % chord.length] + 12;
    const arpEnv = Math.exp(-stepT * (6.5 - params.warmth * 2.0));
    const arpFreq = midiToFreq(arpNote);
    sample +=
      (Math.sin(2 * Math.PI * arpFreq * t) +
        0.35 * Math.sin(2 * Math.PI * arpFreq * 2 * t)) *
      arpEnv *
      (0.14 + 0.12 * params.brightness);

    // Subtle soft percussive pulse on quarter notes if pulse > 0.2
    if (params.pulse > 0.18) {
      const beatT = t % beatSec;
      const kickEnv = Math.exp(-beatT * 24);
      const kickFreq = 65 + 45 * Math.exp(-beatT * 35);
      sample += Math.sin(2 * Math.PI * kickFreq * beatT) * kickEnv * 0.22 * params.pulse;
    }

    sample *= padEnv;

    // Gentle single-pole lowpass for plush warmth
    lpPrev = lpPrev + cutoffAlpha * (sample - lpPrev);

    // Overall bed fade-in / fade-out
    let masterEnv = 1;
    if (i < fadeInSamples) masterEnv *= i / Math.max(1, fadeInSamples);
    if (i > totalSamples - fadeOutSamples) {
      masterEnv *= Math.max(0, (totalSamples - i) / Math.max(1, fadeOutSamples));
    }
    out[i] = lpPrev * masterEnv;
  }

  return out;
}

function synthesizeSfxPcm(preset: SfxPresetId, sampleRate = SAMPLE_RATE): Float32Array {
  if (!preset || preset === 'none') return new Float32Array(0);

  if (preset === 'beep_1012') {
    const dur = 0.42;
    const len = Math.floor(dur * sampleRate);
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const env = Math.min(1, t / 0.015) * Math.min(1, (dur - t) / 0.04);
      out[i] = Math.sin(2 * Math.PI * 1000 * t) * 0.42 * env;
    }
    return out;
  }

  if (preset === 'broadcast_stinger') {
    const dur = 0.85;
    const len = Math.floor(dur * sampleRate);
    const out = new Float32Array(len);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      let val = 0;
      notes.forEach((f, idx) => {
        const nt = t - idx * 0.1;
        if (nt >= 0) {
          const env = Math.min(1, nt / 0.012) * Math.exp(-nt * 4.5);
          val += (Math.sin(2 * Math.PI * f * nt) + 0.3 * Math.sin(2 * Math.PI * f * 2 * nt)) * env;
        }
      });
      out[i] = val * 0.25;
    }
    return out;
  }

  if (preset === 'warm_swell') {
    const dur = 0.95;
    const len = Math.floor(dur * sampleRate);
    const out = new Float32Array(len);
    const freqs = [261.63, 329.63, 392.0, 523.25];
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const env = Math.sin((Math.PI * t) / dur);
      let s = 0;
      for (const f of freqs) s += Math.sin(2 * Math.PI * f * t);
      out[i] = (s / freqs.length) * env * 0.38;
    }
    return out;
  }

  if (preset === 'chime_outro') {
    const dur = 0.9;
    const len = Math.floor(dur * sampleRate);
    const out = new Float32Array(len);
    const notes = [659.25, 523.25];
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      let val = 0;
      notes.forEach((f, idx) => {
        const nt = t - idx * 0.18;
        if (nt >= 0) {
          const env = Math.min(1, nt / 0.01) * Math.exp(-nt * 4.0);
          val += Math.sin(2 * Math.PI * f * nt) * env;
        }
      });
      out[i] = val * 0.3;
    }
    return out;
  }

  // Default: chime_soft
  const dur = 0.78;
  const len = Math.floor(dur * sampleRate);
  const out = new Float32Array(len);
  const notes = [587.33, 880.0]; // D5 -> A5
  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    let val = 0;
    notes.forEach((f, idx) => {
      const nt = t - idx * 0.14;
      if (nt >= 0) {
        const env = Math.min(1, nt / 0.01) * Math.exp(-nt * 4.5);
        val += (Math.sin(2 * Math.PI * f * nt) + 0.25 * Math.sin(2 * Math.PI * f * 2 * nt)) * env;
      }
    });
    out[i] = val * 0.3;
  }
  return out;
}

export async function planVoiceoverAudioDesign(params: {
  scriptText: string;
  purposeDescription: string;
  musicMode: VoiceoverMusicMode;
  musicPreset: MusicPresetId;
  musicPrompt: string;
  sfxMode: VoiceoverSfxMode;
  introSfxPreset: SfxPresetId;
  outroSfxPreset: SfxPresetId;
  apiKey?: string;
}): Promise<{
  chosenPreset: VoiceoverMusicPreset | null;
  introSfx: SfxPresetId;
  outroSfx: SfxPresetId;
  customSynthParams?: {
    bpm: number;
    rootMidi: number;
    scaleMode: 'major' | 'minor' | 'dorian' | 'harmonic';
    brightness: number;
    warmth: number;
    pulse: number;
  };
  reasoningHe: string;
}> {
  const {
    scriptText,
    purposeDescription,
    musicMode,
    musicPreset,
    musicPrompt,
    sfxMode,
    introSfxPreset,
    outroSfxPreset,
    apiKey,
  } = params;

  const needAiMusic = musicMode === 'auto_by_bot' || (musicMode === 'custom_prompt' && musicPrompt.trim().length > 0);
  const needAiSfx = sfxMode === 'auto_by_bot';

  let aiPick: any = null;
  if ((needAiMusic || needAiSfx) && apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `You are a Hebrew IVR audio producer for "טלבוט" (Talbot).
Analyze the announcer script, the purpose description, and any user-requested music description, and select the best background music profile and sound-effects (chimes/beeps).

SCRIPT:
"""${scriptText.slice(0, 600)}"""

PURPOSE:
"""${(purposeDescription || 'הודעת מערכת כללית').slice(0, 400)}"""

CUSTOM MUSIC REQUEST (if any):
"""${(musicPrompt || '').slice(0, 300)}"""

Available music presets: corporate_inspiring, warm_acoustic, calm_piano, festive_upbeat, news_pulse, gentle_ambient, spiritual_niggun, none.
Available SFX presets: none, chime_soft, broadcast_stinger, beep_1012, warm_swell, chime_outro.
Note: If purpose asks to record a message ("הקלטה" / "השאירו הודעה"), prefer outroSfx="beep_1012".

Reply ONLY with JSON:
{
  "musicStyle": "preset id above",
  "bpm": number (64..120),
  "rootMidi": number (48..64),
  "scaleMode": "major" | "minor" | "dorian" | "harmonic",
  "brightness": number (0.3..0.9),
  "warmth": number (0.4..0.95),
  "pulse": number (0.05..0.65),
  "introSfx": "sfx id above",
  "outroSfx": "sfx id above",
  "reasoningHe": "משפט קצר בעברית המסביר למה המנגינה והצלילים הותאמו במיוחד לקריינות זו"
}`;
      const res = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: { responseMimeType: 'application/json' },
      });
      const raw = (res.text || '{}').replace(/```json/gi, '').replace(/```/g, '').trim();
      aiPick = JSON.parse(raw);
    } catch {
      aiPick = null;
    }
  }

  // Heuristic deterministic fallback if AI unavailable or skipped
  const combinedHint = `${purposeDescription} ${musicPrompt} ${scriptText}`;
  let chosenPreset: VoiceoverMusicPreset | null = null;
  if (musicMode === 'none' || (musicMode === 'preset' && musicPreset === 'none')) {
    chosenPreset = null;
  } else if (musicMode === 'preset') {
    chosenPreset = VOICEOVER_MUSIC_PRESETS.find((p) => p.id === musicPreset) || VOICEOVER_MUSIC_PRESETS[0];
  } else {
    const aiStyleId = String(aiPick?.musicStyle || '') as MusicPresetId;
    const fromAi = VOICEOVER_MUSIC_PRESETS.find((p) => p.id === aiStyleId);
    if (fromAi) {
      chosenPreset = fromAi;
    } else if (/תורה|שיעור|הלכה|צדקה|תהילים|קודש/i.test(combinedHint)) {
      chosenPreset = VOICEOVER_MUSIC_PRESETS.find((p) => p.id === 'spiritual_niggun')!;
    } else if (/חדשות|מבזק|עדכון|דחוף|דיווח/i.test(combinedHint)) {
      chosenPreset = VOICEOVER_MUSIC_PRESETS.find((p) => p.id === 'news_pulse')!;
    } else if (/מבצע|שמחה|אירוע|הזמנה|חגיג/i.test(combinedHint)) {
      chosenPreset = VOICEOVER_MUSIC_PRESETS.find((p) => p.id === 'festive_upbeat')!;
    } else if (/שקט|רגוע|לילה|שינה|רוגע|הרצאה/i.test(combinedHint)) {
      chosenPreset = VOICEOVER_MUSIC_PRESETS.find((p) => p.id === 'calm_piano')!;
    } else if (/ברוכים|המתנה|פתיחה|נציג|שירות/i.test(combinedHint)) {
      chosenPreset = VOICEOVER_MUSIC_PRESETS.find((p) => p.id === 'warm_acoustic')!;
    } else {
      chosenPreset = VOICEOVER_MUSIC_PRESETS.find((p) => p.id === 'corporate_inspiring')!;
    }
  }

  const customSynthParams =
    musicMode === 'custom_prompt' && aiPick && chosenPreset
      ? {
          bpm: Math.max(60, Math.min(125, Number(aiPick.bpm) || chosenPreset.bpm)),
          rootMidi: Math.max(46, Math.min(64, Number(aiPick.rootMidi) || chosenPreset.rootMidi)),
          scaleMode: (['major', 'minor', 'dorian', 'harmonic'].includes(aiPick.scaleMode)
            ? aiPick.scaleMode
            : chosenPreset.scaleMode) as 'major' | 'minor' | 'dorian' | 'harmonic',
          brightness: Math.max(0.25, Math.min(0.95, Number(aiPick.brightness) || chosenPreset.brightness)),
          warmth: Math.max(0.3, Math.min(0.95, Number(aiPick.warmth) || chosenPreset.warmth)),
          pulse: Math.max(0.05, Math.min(0.7, Number(aiPick.pulse) || chosenPreset.pulse)),
        }
      : undefined;

  let introSfx: SfxPresetId = 'none';
  let outroSfx: SfxPresetId = 'none';
  if (sfxMode === 'preset') {
    introSfx = introSfxPreset;
    outroSfx = outroSfxPreset;
  } else if (sfxMode === 'auto_by_bot') {
    if (/הקלט|לאחר הצליל|השאירו הודעה|ביפ/i.test(combinedHint)) {
      introSfx = 'chime_soft';
      outroSfx = 'beep_1012';
    } else if (aiPick?.introSfx) {
      introSfx = aiPick.introSfx;
      outroSfx = aiPick.outroSfx || 'none';
    } else if (/תפריט|שלום|ברוכים/i.test(combinedHint)) {
      introSfx = 'warm_swell';
      outroSfx = 'chime_outro';
    } else {
      introSfx = 'chime_soft';
      outroSfx = 'none';
    }
  }

  const reasoningHe =
    String(aiPick?.reasoningHe || '').trim() ||
    (chosenPreset
      ? `הותאמה מנגינת ${chosenPreset.label} לפי אופי הקריינות${introSfx !== 'none' ? ' בתוספת צליל מעבר תואם' : ''}.`
      : 'קריינות אולפנית נקייה ללא מוזיקת רקע.');

  return { chosenPreset, introSfx, outroSfx, customSynthParams, reasoningHe };
}

export async function produceMixedVoiceoverWav(params: {
  speechAudioBuf: Buffer;
  musicPreset: VoiceoverMusicPreset | null;
  customSynthParams?: {
    bpm: number;
    rootMidi: number;
    scaleMode: 'major' | 'minor' | 'dorian' | 'harmonic';
    brightness: number;
    warmth: number;
    pulse: number;
  };
  musicVolume?: number;
  introSfx: SfxPresetId;
  outroSfx: SfxPresetId;
}): Promise<{ wavBuf: Buffer; durationSec: number }> {
  const speechWav = await normalizeAudioBufferToWav(params.speechAudioBuf, SAMPLE_RATE);
  const speechPcm = decodeWavPcmToFloat32(speechWav);

  const introPcm = synthesizeSfxPcm(params.introSfx, SAMPLE_RATE);
  const outroPcm = synthesizeSfxPcm(params.outroSfx, SAMPLE_RATE);

  const hasMusic = Boolean(params.musicPreset);
  const preSpeechPadSamples =
    introPcm.length > 0 ? introPcm.length - Math.floor(0.15 * SAMPLE_RATE) : hasMusic ? Math.floor(0.45 * SAMPLE_RATE) : Math.floor(0.1 * SAMPLE_RATE);
  const safePrePad = Math.max(Math.floor(0.1 * SAMPLE_RATE), preSpeechPadSamples);
  const postSpeechTailSamples =
    outroPcm.length > 0 ? outroPcm.length + Math.floor(0.18 * SAMPLE_RATE) : hasMusic ? Math.floor(0.95 * SAMPLE_RATE) : Math.floor(0.15 * SAMPLE_RATE);

  const totalSamples = safePrePad + speechPcm.length + postSpeechTailSamples;
  const durationSec = totalSamples / SAMPLE_RATE;
  const mix = new Float32Array(totalSamples);

  // Place speech track
  for (let i = 0; i < speechPcm.length; i++) {
    mix[safePrePad + i] += speechPcm[i];
  }

  // Place intro SFX
  for (let i = 0; i < introPcm.length && i < totalSamples; i++) {
    mix[i] += introPcm[i] * 0.78;
  }

  // Place outro SFX right after speech ends
  const outroStart = safePrePad + speechPcm.length + Math.floor(0.08 * SAMPLE_RATE);
  for (let i = 0; i < outroPcm.length && outroStart + i < totalSamples; i++) {
    mix[outroStart + i] += outroPcm[i] * 0.78;
  }

  // Mix music bed with smooth automatic voice-envelope ducking
  if (params.musicPreset) {
    const synthCfg = params.customSynthParams || params.musicPreset;
    const musicPcm = synthesizeMusicBedPcm(durationSec, synthCfg, SAMPLE_RATE);
    const baseGain = Math.max(0.06, Math.min(0.55, Number(params.musicVolume) || 0.24));

    let duckSmooth = 1.0;
    const winSamples = Math.floor(0.02 * SAMPLE_RATE);
    for (let i = 0; i < totalSamples; i++) {
      // Estimate instantaneous speech presence at position i
      const spIdx = i - safePrePad;
      let speechEnergy = 0;
      if (spIdx >= 0 && spIdx < speechPcm.length) {
        // Compute quick local peak
        const a = Math.abs(speechPcm[spIdx]);
        speechEnergy = a > 0.025 ? 1 : 0;
      }
      const targetDuck = speechEnergy > 0.5 ? 0.24 : 1.0;
      const coeff = targetDuck < duckSmooth ? 0.008 : 0.0009; // fast duck down, smooth release
      duckSmooth = duckSmooth + (targetDuck - duckSmooth) * coeff;

      // Also avoid full loudness in very small winSamples edge
      if (i % winSamples === 0 && spIdx >= 0 && spIdx < speechPcm.length) {
        let rms = 0;
        const end = Math.min(speechPcm.length, spIdx + winSamples);
        for (let k = spIdx; k < end; k++) rms += speechPcm[k] * speechPcm[k];
        rms = Math.sqrt(rms / Math.max(1, end - spIdx));
        if (rms > 0.02) duckSmooth = Math.min(duckSmooth, 0.28);
      }

      mix[i] += musicPcm[i] * baseGain * duckSmooth;
    }
  }

  // Peak normalization to -1.5 dBFS (0.84) to prevent clipping cleanly
  let peak = 0;
  for (let i = 0; i < totalSamples; i++) {
    const a = Math.abs(mix[i]);
    if (a > peak) peak = a;
  }
  if (peak > 0.84) {
    const scale = 0.84 / peak;
    for (let i = 0; i < totalSamples; i++) mix[i] *= scale;
  }

  return {
    wavBuf: encodeFloat32ToWav(mix, SAMPLE_RATE),
    durationSec: Number(durationSec.toFixed(1)),
  };
}

export function saveVoiceoverToArchive(params: {
  id?: string;
  tenantSys: string;
  title: string;
  scriptText: string;
  purposeDescription: string;
  inputSource: 'typed' | 'mic_recorded' | 'phone_recorded';
  voiceName: string;
  voiceLabel: string;
  voiceProvider: string;
  speakingRate: number;
  expressiveness: string;
  musicMode: VoiceoverMusicMode;
  musicPreset: MusicPresetId;
  musicPrompt: string;
  musicVolume: number;
  sfxMode: VoiceoverSfxMode;
  introSfxPreset: SfxPresetId;
  outroSfxPreset: SfxPresetId;
  botDesignNote?: string;
  durationSec: number;
  wavBuf: Buffer;
}): VoiceoverArchiveItem {
  ensureStorageDirs();
  const list = loadArchive();
  const cleanSys = String(params.tenantSys || '').trim().replace(/\D/g, '');
  const nowIso = new Date().toISOString();

  const existingIdx =
    params.id && SAFE_ID_REGEX.test(params.id)
      ? list.findIndex((i) => i.id === params.id && i.tenantSys === cleanSys)
      : -1;

  const itemId =
    existingIdx >= 0 ? list[existingIdx].id : `vo_${Date.now()}_${randomUUID().slice(0, 6)}`;
  const audioFileName = `${itemId}.wav`;
  const audioPath = resolveSafeAudioPath(audioFileName);
  if (!audioPath) throw new Error('Invalid archive audio path');
  fs.writeFileSync(audioPath, params.wavBuf);

  const prev = existingIdx >= 0 ? list[existingIdx] : undefined;
  const item: VoiceoverArchiveItem = {
    id: itemId,
    tenantSys: cleanSys,
    title: String(params.title || params.scriptText.slice(0, 42) || 'קריינות חכמה').trim(),
    scriptText: params.scriptText,
    purposeDescription: params.purposeDescription,
    inputSource: params.inputSource,
    voiceName: params.voiceName,
    voiceLabel: params.voiceLabel,
    voiceProvider: params.voiceProvider,
    speakingRate: params.speakingRate,
    expressiveness: params.expressiveness,
    musicMode: params.musicMode,
    musicPreset: params.musicPreset,
    musicPrompt: params.musicPrompt,
    musicVolume: params.musicVolume,
    sfxMode: params.sfxMode,
    introSfxPreset: params.introSfxPreset,
    outroSfxPreset: params.outroSfxPreset,
    botDesignNote: params.botDesignNote,
    durationSec: params.durationSec,
    audioFileName,
    deployedTargetType: prev?.deployedTargetType,
    deployedTargetExt: prev?.deployedTargetExt,
    deployedSysMsgCode: prev?.deployedSysMsgCode,
    deployedRemotePath: prev?.deployedRemotePath,
    deployedAt: prev?.deployedAt,
    hadPreviousBackup: prev?.hadPreviousBackup,
    backupFileName: prev?.backupFileName,
    createdAt: prev?.createdAt || nowIso,
    updatedAt: nowIso,
  };

  if (existingIdx >= 0) {
    list[existingIdx] = item;
  } else {
    list.unshift(item);
  }
  saveArchive();
  return item;
}

async function yemotLoginToken(sys: string, secret: string): Promise<string> {
  const cleanSys = String(sys || '').trim().replace(/\D/g, '');
  const cleanSecret = String(secret || '').trim();
  if (!cleanSys || !cleanSecret) throw new Error('חסרים פרטי התחברות לימות המשיח');

  if (cleanSecret.length > 25 || /[._-]/.test(cleanSecret)) {
    const r = await fetch(`${YM_API}GetSession?token=${encodeURIComponent(cleanSecret)}`, {
      signal: AbortSignal.timeout(7000),
    });
    const j = (await r.json().catch(() => ({}))) as any;
    if (j.responseStatus === 'OK') return j.token || cleanSecret;
  }

  const rLogin = await fetch(
    `${YM_API}Login?username=${encodeURIComponent(cleanSys)}&password=${encodeURIComponent(cleanSecret)}`,
    { signal: AbortSignal.timeout(7000) }
  );
  const jLogin = (await rLogin.json().catch(() => ({}))) as any;
  if (jLogin.responseStatus === 'OK') return jLogin.token || `${cleanSys}:${cleanSecret}`;

  return `${cleanSys}:${cleanSecret}`;
}

async function ymJson(tok: string, action: string, params: Record<string, string>) {
  const qs = new URLSearchParams({ token: tok, ...params }).toString();
  const r = await fetch(`${YM_API}${action}?${qs}`, { signal: AbortSignal.timeout(8000) });
  return r.json().catch(() => ({ responseStatus: 'ERROR' }));
}

async function ymEnsureDirs(tok: string, folderPath: string, ensurePlayfile = false): Promise<void> {
  const clean = folderPath.replace(/^ivr2:\/?/, '').replace(/^\/+|\/+$/g, '').trim();
  if (!clean) return;
  const parts = clean.split('/').filter(Boolean);
  let cur = '';
  for (let i = 0; i < parts.length; i++) {
    cur = cur ? `${cur}/${parts[i]}` : parts[i];
    const dir = await ymJson(tok, 'GetIVR2Dir', { path: `ivr2:/${cur}` });
    const isLast = i === parts.length - 1;
    if (dir.responseStatus !== 'OK') {
      await ymJson(tok, 'UpdateExtension', {
        path: `ivr2:/${cur}`,
        type: isLast && ensurePlayfile ? 'playfile' : 'menu',
        title: `שלוחה ${parts[i]}`,
      });
    } else if (isLast && ensurePlayfile) {
      const ini = await ymJson(tok, 'GetTextFile', { path: `ivr2:/${cur}/ext.ini` });
      const contents = typeof ini?.contents === 'string' ? ini.contents : '';
      if (!/type\s*=\s*playfile/i.test(contents)) {
        const lines = contents
          .split(/\r?\n/)
          .filter((l: string) => l.trim() && !/^type\s*=/i.test(l));
        lines.unshift('type=playfile');
        const body = new URLSearchParams({
          token: tok,
          what: `ivr2:/${cur}/ext.ini`,
          contents: lines.join('\n') + '\n',
        }).toString();
        await fetch(`${YM_API}UploadTextFile`, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body,
        });
      }
    }
  }
}

async function ymDownloadFile(tok: string, remotePath: string): Promise<Buffer | null> {
  try {
    const qs = new URLSearchParams({ token: tok, path: remotePath }).toString();
    const res = await fetch(`${YM_API}DownloadFile?${qs}`, { signal: AbortSignal.timeout(7000) });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 200 && buf[0] !== 0x7b) return buf;
  } catch {}
  return null;
}

async function ymUploadAudio(tok: string, remotePath: string, buf: Buffer): Promise<void> {
  const form = new FormData();
  form.append('token', tok);
  form.append('path', remotePath);
  form.append('convertAudio', '1');
  form.append('file', new Blob([new Uint8Array(buf)], { type: 'audio/wav' }), 'voiceover.wav');
  const res = await fetch(`${YM_API}UploadFile`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(12000),
  });
  const j = (await res.json().catch(() => ({}))) as any;
  if (j.responseStatus && j.responseStatus !== 'OK') {
    throw new Error(j.message || 'העלאת קובץ השמע לימות המשיח נכשלה');
  }
}

export async function deployVoiceoverToYemot(params: {
  sys: string;
  secret: string;
  item: VoiceoverArchiveItem;
  targetType: VoiceoverDeployTargetType;
  targetExt?: string;
  sysMsgCode?: string;
}): Promise<{ item: VoiceoverArchiveItem; remotePath: string; message: string }> {
  const wavBuf = readVoiceoverAudioBuffer(params.item);
  if (!wavBuf || wavBuf.length < 200) {
    throw new Error('קובץ השמע של הקריינות לא נמצא במאגר');
  }

  const tok = await yemotLoginToken(params.sys, params.secret);
  const cleanExt = String(params.targetExt || '')
    .replace(/^ivr2:\/?/i, '')
    .replace(/^\/+|\/+$/g, '')
    .trim();

  let remotePath = '';
  if (params.targetType === 'welcome') {
    if (cleanExt) await ymEnsureDirs(tok, cleanExt, false);
    remotePath = cleanExt ? `ivr2:/${cleanExt}/M1000.wav` : 'ivr2:/M1000.wav';
  } else if (params.targetType === 'system_msg') {
    const cleanCode = String(params.sysMsgCode || '0000').replace(/\D/g, '') || '0000';
    if (cleanExt) await ymEnsureDirs(tok, cleanExt, false);
    remotePath = cleanExt ? `ivr2:/${cleanExt}/M${cleanCode}.wav` : `ivr2:/M${cleanCode}.wav`;
  } else {
    // playfile extension
    const playExt = cleanExt || '3';
    await ymEnsureDirs(tok, playExt, true);
    const dir = await ymJson(tok, 'GetIVR2Dir', { path: `ivr2:/${playExt}` });
    const files: any[] = Array.isArray(dir?.files) ? dir.files : [];
    let maxIdx = -1;
    for (const f of files) {
      const n = String(typeof f === 'string' ? f : f?.name || f?.file || '').trim();
      const m = /^(\d+)\.(?:wav|mp3|ogg|slin)$/i.exec(n);
      if (m) {
        const idx = parseInt(m[1], 10);
        if (Number.isFinite(idx) && idx > maxIdx) maxIdx = idx;
      }
    }
    const nextFile = String(maxIdx + 1).padStart(3, '0') + '.wav';
    remotePath = `ivr2:/${playExt}/${nextFile}`;
  }

  // Backup existing override file before replacing Mxxxx.wav
  let hadPrev = false;
  let backupFileName: string | undefined = undefined;
  if (params.targetType !== 'playfile') {
    const prevBuf = await ymDownloadFile(tok, remotePath);
    if (prevBuf && prevBuf.length > 200) {
      hadPrev = true;
      backupFileName = `${params.item.id}_prev.wav`;
      const bp = resolveSafeAudioPath(backupFileName);
      if (bp) fs.writeFileSync(bp, prevBuf);
    }
  }

  await ymUploadAudio(tok, remotePath, wavBuf);

  const list = loadArchive();
  const idx = list.findIndex((i) => i.id === params.item.id && i.tenantSys === params.item.tenantSys);
  const updated: VoiceoverArchiveItem = {
    ...params.item,
    deployedTargetType: params.targetType,
    deployedTargetExt: cleanExt || 'root',
    deployedSysMsgCode: params.targetType === 'welcome' ? '1000' : params.sysMsgCode,
    deployedRemotePath: remotePath,
    deployedAt: new Date().toISOString(),
    hadPreviousBackup: hadPrev,
    backupFileName,
    updatedAt: new Date().toISOString(),
  };
  if (idx >= 0) {
    list[idx] = updated;
    saveArchive();
  }

  const label =
    params.targetType === 'welcome'
      ? `הודעת ברוכים הבאים (${cleanExt ? `שלוחה ${cleanExt}` : 'ראשי'})`
      : params.targetType === 'system_msg'
      ? `הודעת מערכת M${params.sysMsgCode || '0000'} (${cleanExt ? `שלוחה ${cleanExt}` : 'ראשי'})`
      : `שלוחת השמעת קבצים ${cleanExt || '3'}`;

  return {
    item: updated,
    remotePath,
    message: `הקריינות הועלתה בהצלחה אל ${label} (${remotePath}). ניתן בכל עת להחזיר למצב הקודם או לברירת המחדל.`,
  };
}

export async function restoreVoiceoverOnYemot(params: {
  sys: string;
  secret: string;
  item: VoiceoverArchiveItem;
}): Promise<{ item: VoiceoverArchiveItem; message: string }> {
  if (!params.item.deployedRemotePath) {
    throw new Error('קריינות זו לא הועלתה עדיין לשלוחה בימות המשיח');
  }
  const tok = await yemotLoginToken(params.sys, params.secret);
  const targetPath = params.item.deployedRemotePath;

  let restoredMsg = '';
  if (params.item.hadPreviousBackup && params.item.backupFileName) {
    const bp = resolveSafeAudioPath(params.item.backupFileName);
    if (bp && fs.existsSync(bp)) {
      const prevBuf = fs.readFileSync(bp);
      await ymUploadAudio(tok, targetPath, prevBuf);
      restoredMsg = `שוחזר הקובץ המקורי שהיה לפני כן בנתיב ${targetPath}.`;
    }
  }

  if (!restoredMsg) {
    await ymJson(tok, 'FileAction', {
      action: 'delete',
      what: targetPath,
      path: targetPath,
    });
    restoredMsg =
      params.item.deployedTargetType === 'playfile'
        ? `הקובץ הוסר משלוחת ההשמעה (${targetPath}).`
        : `הודעת הקריינות הוסרה (${targetPath}), והשלוחה חזרה אוטומטית להודעת המערכת המובנית של ימות המשיח.`;
  }

  const list = loadArchive();
  const idx = list.findIndex((i) => i.id === params.item.id && i.tenantSys === params.item.tenantSys);
  const updated: VoiceoverArchiveItem = {
    ...params.item,
    deployedRemotePath: undefined,
    deployedTargetType: undefined,
    deployedTargetExt: undefined,
    deployedSysMsgCode: undefined,
    deployedAt: undefined,
    updatedAt: new Date().toISOString(),
  };
  if (idx >= 0) {
    list[idx] = updated;
    saveArchive();
  }

  return { item: updated, message: restoredMsg };
}
