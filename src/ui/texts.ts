import type { Round } from '../lib/game';
import type { Skin } from '../lib/settings';

export interface RoundTexts {
  name: string;
  /** Shown on the handover screen, as a reminder. */
  reminder: string;
  intro: string;
  dos: string[];
  donts: string[];
  tip: string;
}

export const ROUND_TEXTS: Record<Round, RoundTexts> = {
  1: {
    name: 'Blabla',
    reminder: 'Parlez librement, sans prononcer les mots à deviner.',
    intro: 'Faites deviner chaque carte en parlant autant que vous voulez.',
    dos: ["L'équipe peut proposer autant de réponses qu'elle veut.", 'Vous bloquez ? Passez : la carte reviendra plus tard.'],
    donts: ['Dire un mot à deviner, même en partie ou traduit.', 'Épeler ou donner des lettres.'],
    tip: "L'indice en petit est permis. Et écoutez les autres équipes : les mêmes cartes reviennent aux manches 2 et 3.",
  },
  2: {
    name: 'Un seul mot',
    reminder: 'Un seul mot par carte, une seule réponse.',
    intro: 'Les mêmes cartes reviennent, mais vous ne dites plus qu\'un seul mot pour chacune.',
    dos: ['Choisissez bien ce mot. Vous pouvez le répéter.', "L'équipe n'a droit qu'à une réponse par carte. Raté ? Passez."],
    donts: ['Dire un mot à deviner.', 'Faire des gestes ou des bruitages.'],
    tip: 'Reprenez une idée entendue à la première manche : elle suffit souvent.',
  },
  3: {
    name: 'Plus un mot',
    reminder: 'Mimez sans parler, une seule réponse.',
    intro: 'Toujours les mêmes cartes, mais maintenant, il faut les mimer.',
    dos: ['Levez-vous et exagérez ! Les bruitages sont permis.', "L'équipe n'a droit qu'à une réponse par carte. Raté ? Passez."],
    donts: ['Parler, même tout bas.', 'Fredonner une chanson.'],
    tip: "Gardez le téléphone dans une main, l'écran tourné vers vous.",
  },
};

export const SCREEN_MAY_SLEEP = "L'écran risque de s'éteindre. Réglez le verrouillage automatique de l'iPhone sur « Jamais » pendant la partie.";

export const SKIN_TEXTS: Record<Skin, { name: string }> = {
  acidule: { name: 'Acidulé' },
  neon: { name: 'Néon' },
  cabaret: { name: 'Cabaret' },
  ardoise: { name: 'Ardoise' },
};
