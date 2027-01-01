import activites from '../cards/activites.txt?raw';
import animaux from '../cards/animaux.txt?raw';
import ecrans from '../cards/ecrans.txt?raw';
import expressions from '../cards/expressions.txt?raw';
import histoire from '../cards/histoire.txt?raw';
import lieux from '../cards/lieux.txt?raw';
import metiers from '../cards/metiers.txt?raw';
import objets from '../cards/objets.txt?raw';
import personnages from '../cards/personnages.txt?raw';
import table from '../cards/table.txt?raw';
import vedettes from '../cards/vedettes.txt?raw';
import { parseCards, type Level } from './parse';

export { parseCards, type Level };

/** What a card needs on screen. Games keep their own copy, so an app update can never break a game in progress. */
export interface GameCard {
  id: string;
  text: string;
  /** Who or what it is. Never shown during a game: reading it out loud would give the answer away. */
  hint: string;
  theme: ThemeId;
}

export interface Card extends GameCard {
  level: Level;
}

const SOURCES = { vedettes, personnages, histoire, ecrans, lieux, animaux, objets, table, metiers, activites, expressions };
export type ThemeId = keyof typeof SOURCES;

export interface Theme {
  id: ThemeId;
  name: string;
  /** Shown on the card itself, in the singular. */
  label: string;
  emoji: string;
}

export const THEMES: Theme[] = [
  { id: 'vedettes', name: 'Vedettes', label: 'Vedette', emoji: '🎤' },
  { id: 'personnages', name: 'Personnages', label: 'Personnage', emoji: '🦸' },
  { id: 'histoire', name: 'Histoire et arts', label: 'Histoire et arts', emoji: '🏛️' },
  { id: 'ecrans', name: 'Films, télé et chansons', label: 'Film, télé ou chanson', emoji: '🎬' },
  { id: 'lieux', name: 'Lieux', label: 'Lieu', emoji: '🗺️' },
  { id: 'animaux', name: 'Animaux', label: 'Animal', emoji: '🐸' },
  { id: 'objets', name: 'Objets', label: 'Objet', emoji: '🧳' },
  { id: 'table', name: 'À table', label: 'À table', emoji: '🥐' },
  { id: 'metiers', name: 'Métiers et rôles', label: 'Métier ou rôle', emoji: '👩‍🚒' },
  { id: 'activites', name: 'Sports et activités', label: 'Sport ou activité', emoji: '🤸' },
  { id: 'expressions', name: 'Expressions et fêtes', label: 'Expression ou fête', emoji: '💬' },
];

export const THEME_IDS: ThemeId[] = THEMES.map((t) => t.id);

export const themeOf = (id: ThemeId): Theme => THEMES.find((t) => t.id === id) ?? THEMES[0];

export const CARDS: Card[] = THEME_IDS.flatMap((id) => parseCards(id, SOURCES[id]));
