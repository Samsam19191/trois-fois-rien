import { slug } from './text';

/**
 * The first list of a game whose cards are known in advance, so that one team can learn them and amaze the others.
 * It stays until someone asks for new cards.
 * The order matters: a game of 20 cards uses the first 20, and so on. Each part mixes every theme, like a normal draw.
 */
export const PREPARED_IDS: string[] = [
  // 20 cards
  'Philippe Katerine', 'Boule de cristal', 'Ornithorynque', 'Le Machu Picchu', "Avoir l'estomac dans les talons",
  'OSS 117', 'Toutânkhamon', 'Kouign-amann', 'Dirty Dancing', 'Curling',
  'Croque-mort', 'Mireille Mathieu', 'Perche à selfie', "Bob l'éponge", 'Burger Quiz',
  'Les catacombes de Paris', 'Cuisses de grenouille', 'Henri VIII', 'Quand les poules auront des dents', 'Zlatan Ibrahimović',
  // 30 cards
  "Hypnotiser quelqu'un", 'Caméléon', 'Rantanplan', 'Stéphane Bern', 'Extincteur',
  'Inception', 'La tour de Pise', 'Diogène', 'Pom-pom girl', 'Moules-frites',
  // 40 cards
  'MacGyver', 'Mimie Mathy', 'Photocopieuse', 'En faire tout un fromage', 'Bohemian Rhapsody',
  'Chauve-souris', 'Le mur de Berlin', "Jeanne d'Arc", "S'endormir au cinéma", 'Torero',
  // 60 cards
  'Luciano Pavarotti', 'Machine à sous', 'Bécassine', 'Nems', 'Braquer une banque',
  'Pékin Express', 'Yannick Noah', 'Sauna', 'Hyène', 'Raquettes à neige',
  'Goldorak', 'Prendre ses jambes à son cou', 'Jul', 'Samouraï', 'Mojito',
  'Mère Teresa', 'Gladiator', 'Captain Igloo', 'Collier de perles', 'Gérard Jugnot',
].map(slug);
