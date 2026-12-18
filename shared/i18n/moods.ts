// Per-locale mood copy. English keeps the existing ALL-CAPS chip labels from
// shared/tracks.ts (`CHILL`, `FOCUS`, …) and the existing `CHILL` -> `Chill`
// sentence form (`moodInProse`). Non-English labels are natural-case native
// script; the CSS/design rule about uppercase chips is applied per locale in
// wave 2 (not by uppercasing the translated string at runtime).
//
// shared/tracks.ts still owns the mood ids, tints and English behaviour; this
// module only adds localized copy and leaves tracks.ts untouched.

import { MOODS, MOOD_LABELS, moodInProse, type Mood } from '../tracks.ts';
import type { LocaleCode } from './locales.ts';

export interface MoodCopy {
  /** Short chip/heading label. English is ALL-CAPS (`CHILL`); others are
   *  natural-case native copy. */
  label: string;
  /** Sentence-form mood name (`Chill` in English). */
  prose: string;
}

const ENGLISH: Record<Mood, MoodCopy> = Object.fromEntries(
  MOODS.map((mood) => [mood, { label: MOOD_LABELS[mood], prose: moodInProse(MOOD_LABELS[mood]) }]),
) as Record<Mood, MoodCopy>;

export const MOOD_COPY: Record<LocaleCode, Record<Mood, MoodCopy>> = {
  en: ENGLISH,
  'zh-Hans': {
    chill: { label: '轻松', prose: '轻松' },
    focus: { label: '专注', prose: '专注' },
    happy: { label: '快乐', prose: '快乐' },
    romantic: { label: '浪漫', prose: '浪漫' },
    sad: { label: '伤感', prose: '伤感' },
    workout: { label: '运动', prose: '运动' },
    festive: { label: '节日', prose: '节日' },
    sleep: { label: '睡眠', prose: '睡眠' },
  },
  hi: {
    chill: { label: 'आराम', prose: 'आराम' },
    focus: { label: 'एकाग्रता', prose: 'एकाग्रता' },
    happy: { label: 'खुशी', prose: 'खुशी' },
    romantic: { label: 'रोमांटिक', prose: 'रोमांटिक' },
    sad: { label: 'उदास', prose: 'उदास' },
    workout: { label: 'वर्कआउट', prose: 'वर्कआउट' },
    festive: { label: 'उत्सव', prose: 'उत्सव' },
    sleep: { label: 'नींद', prose: 'नींद' },
  },
  es: {
    chill: { label: 'Relajante', prose: 'Relajante' },
    focus: { label: 'Concentración', prose: 'Concentración' },
    happy: { label: 'Felicidad', prose: 'Felicidad' },
    romantic: { label: 'Romántico', prose: 'Romántico' },
    sad: { label: 'Tristeza', prose: 'Tristeza' },
    workout: { label: 'Entrenamiento', prose: 'Entrenamiento' },
    festive: { label: 'Fiesta', prose: 'Fiesta' },
    sleep: { label: 'Sueño', prose: 'Sueño' },
  },
  fr: {
    chill: { label: 'Détente', prose: 'Détente' },
    focus: { label: 'Concentration', prose: 'Concentration' },
    happy: { label: 'Joie', prose: 'Joie' },
    romantic: { label: 'Romantique', prose: 'Romantique' },
    sad: { label: 'Tristesse', prose: 'Tristesse' },
    workout: { label: 'Sport', prose: 'Sport' },
    festive: { label: 'Fête', prose: 'Fête' },
    sleep: { label: 'Sommeil', prose: 'Sommeil' },
  },
  ar: {
    chill: { label: 'استرخاء', prose: 'استرخاء' },
    focus: { label: 'تركيز', prose: 'تركيز' },
    happy: { label: 'سعادة', prose: 'سعادة' },
    romantic: { label: 'رومانسي', prose: 'رومانسي' },
    sad: { label: 'حزن', prose: 'حزن' },
    workout: { label: 'تمرين', prose: 'تمرين' },
    festive: { label: 'احتفال', prose: 'احتفال' },
    sleep: { label: 'نوم', prose: 'نوم' },
  },
  bn: {
    chill: { label: 'রিল্যাক্স', prose: 'রিল্যাক্স' },
    focus: { label: 'মনোযোগ', prose: 'মনোযোগ' },
    happy: { label: 'আনন্দ', prose: 'আনন্দ' },
    romantic: { label: 'রোমান্টিক', prose: 'রোমান্টিক' },
    sad: { label: 'বিষণ্ণ', prose: 'বিষণ্ণ' },
    workout: { label: 'ওয়ার্কআউট', prose: 'ওয়ার্কআউট' },
    festive: { label: 'উৎসব', prose: 'উৎসব' },
    sleep: { label: 'ঘুম', prose: 'ঘুম' },
  },
  pt: {
    chill: { label: 'Relaxante', prose: 'Relaxante' },
    focus: { label: 'Foco', prose: 'Foco' },
    happy: { label: 'Alegria', prose: 'Alegria' },
    romantic: { label: 'Romântico', prose: 'Romântico' },
    sad: { label: 'Tristeza', prose: 'Tristeza' },
    workout: { label: 'Treino', prose: 'Treino' },
    festive: { label: 'Festa', prose: 'Festa' },
    sleep: { label: 'Sono', prose: 'Sono' },
  },
  ru: {
    chill: { label: 'Расслабление', prose: 'Расслабление' },
    focus: { label: 'Концентрация', prose: 'Концентрация' },
    happy: { label: 'Радость', prose: 'Радость' },
    romantic: { label: 'Романтика', prose: 'Романтика' },
    sad: { label: 'Грусть', prose: 'Грусть' },
    workout: { label: 'Тренировка', prose: 'Тренировка' },
    festive: { label: 'Праздник', prose: 'Праздник' },
    sleep: { label: 'Сон', prose: 'Сон' },
  },
  ur: {
    chill: { label: 'سکون', prose: 'سکون' },
    focus: { label: 'توجہ', prose: 'توجہ' },
    happy: { label: 'خوشی', prose: 'خوشی' },
    romantic: { label: 'رومانوی', prose: 'رومانوی' },
    sad: { label: 'اداسی', prose: 'اداسی' },
    workout: { label: 'ورزش', prose: 'ورزش' },
    festive: { label: 'تہوار', prose: 'تہوار' },
    sleep: { label: 'نیند', prose: 'نیند' },
  },
};

export function moodCopy(locale: LocaleCode, mood: Mood): MoodCopy {
  return MOOD_COPY[locale][mood] ?? MOOD_COPY.en[mood]!;
}

export function moodLabel(locale: LocaleCode, mood: Mood): string {
  return moodCopy(locale, mood).label;
}

export function moodProse(locale: LocaleCode, mood: Mood): string {
  return moodCopy(locale, mood).prose;
}
