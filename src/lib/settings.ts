import { THEME_IDS, type Level, type ThemeId } from './cards';
import type { Team } from './game';

export const SKINS = ['acidule', 'neon', 'cabaret', 'ardoise'] as const;
export type Skin = (typeof SKINS)[number];

export const SECONDS = [30, 45, 60] as const;
export const COUNTS = [20, 30, 40, 60] as const;
export const MIN_TEAMS = 2;
export const NAME_MAX = 16;

export const DEFAULT_TEAMS: Team[] = [
  { name: 'Les Citrons', emoji: '🍋', color: '#ffe14d' },
  { name: 'Les Fraises', emoji: '🍓', color: '#ff7a8a' },
  { name: 'Les Avocats', emoji: '🥑', color: '#8fdc6b' },
  { name: 'Les Myrtilles', emoji: '🫐', color: '#7fa8ff' },
  { name: 'Les Carottes', emoji: '🥕', color: '#ffa550' },
  { name: 'Les Raisins', emoji: '🍇', color: '#c79bff' },
];

export interface Settings {
  skin: Skin;
  sound: boolean;
  evenWhenSilent: boolean;
  seconds: number;
  count: number;
  level: Level;
  themes: ThemeId[];
  teamCount: number;
  /** One name per default team; an empty name means "use the default". */
  names: string[];
  /** Number of games started on this phone. */
  games: number;
  /** The next game uses the cards of lib/prepared.ts. */
  prepared: boolean;
}

export const defaultSettings = (): Settings => ({
  skin: 'acidule',
  sound: true,
  evenWhenSilent: true,
  seconds: 30,
  count: 40,
  level: 'normal',
  themes: [...THEME_IDS],
  teamCount: 2,
  names: DEFAULT_TEAMS.map(() => ''),
  games: 0,
  prepared: false,
});

const oneOf = <T>(value: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(value as T) ? (value as T) : fallback);
const bool = (value: unknown, fallback: boolean): boolean => (typeof value === 'boolean' ? value : fallback);

/** Accepts anything read from storage and replaces what is missing or damaged with the default value. */
export function cleanSettings(raw: unknown): Settings {
  const d = defaultSettings();
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Settings, unknown>>;
  const themes = Array.isArray(r.themes) ? THEME_IDS.filter((id) => (r.themes as unknown[]).includes(id)) : d.themes;
  const names = Array.isArray(r.names) ? r.names : [];
  return {
    skin: oneOf(r.skin, SKINS, d.skin),
    sound: bool(r.sound, d.sound),
    evenWhenSilent: bool(r.evenWhenSilent, d.evenWhenSilent),
    seconds: oneOf<number>(r.seconds, SECONDS, d.seconds),
    count: oneOf<number>(r.count, COUNTS, d.count),
    level: oneOf<Level>(r.level, ['facile', 'normal'], d.level),
    themes: themes.length ? themes : d.themes,
    teamCount: oneOf<number>(r.teamCount, [2, 3, 4, 5, 6], d.teamCount),
    names: d.names.map((_, i) => (typeof names[i] === 'string' ? (names[i] as string).slice(0, NAME_MAX) : '')),
    games: typeof r.games === 'number' && Number.isInteger(r.games) && r.games >= 0 ? r.games : 0,
    prepared: bool(r.prepared, d.prepared),
  };
}

export function teamsOf(s: Pick<Settings, 'teamCount' | 'names'>): Team[] {
  return DEFAULT_TEAMS.slice(0, s.teamCount).map((t, i) => ({ ...t, name: s.names[i]?.trim() || t.name }));
}
