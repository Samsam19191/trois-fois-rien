import { ROUNDS, type Round } from '../../lib/game';
import { Icon, RoundMark, Screen, t, TopBar } from '../components';
import { go } from '../store';
import { ROUND_TEXTS } from '../texts';

export function RoundRules({ round }: { round: Round }) {
  const r = ROUND_TEXTS[round];
  return (
    <ul class="rules">
      {r.dos.map((x) => (
        <li key={x} class="do"><Icon name="check" size={20} /><span>{t(x)}</span></li>
      ))}
      {r.donts.map((x) => (
        <li key={x} class="dont"><Icon name="cross" size={20} /><span><b>Interdit</b>{t(` : ${x[0].toLowerCase()}${x.slice(1)}`)}</span></li>
      ))}
    </ul>
  );
}

export function Rules() {
  return (
    <Screen>
      <TopBar title="Règles" onBack={() => go('accueil')} />
      <div class="scroll">
        <section class="panel">
          <h2>{t('Le but')}</h2>
          <p>{t("Faire deviner à votre équipe le plus de cartes possible avant la fin du chrono. On joue trois manches avec les mêmes cartes, et l'on a droit à de moins en moins de mots.")}</p>
        </section>
        <section class="panel">
          <h2>{t('Un tour')}</h2>
          <ol class="steps">
            <li>{t("Une personne de l'équipe prend le téléphone et cache l'écran à ses partenaires. Changez de personne à chaque tour.")}</li>
            <li>{t('Elle fait deviner le nom écrit en grand. Trouvé ? Un point, et la carte suivante arrive.')}</li>
            <li>{t("Trop difficile ? Elle passe. La carte retourne dans la pioche à la fin du tour.")}</li>
            <li>{t("Quand le temps est écoulé, on vérifie les cartes, puis c'est à l'équipe suivante.")}</li>
          </ol>
          <p>{t("La manche s'arrête quand toutes les cartes ont été trouvées.")}</p>
        </section>
        {ROUNDS.map((round) => (
          <section class="panel" key={round}>
            <h2 class="with-mark"><RoundMark round={round} size={34} /> {t(`Manche ${round} : ${ROUND_TEXTS[round].name}`)}</h2>
            <p>{t(ROUND_TEXTS[round].intro)}</p>
            <RoundRules round={round} />
          </section>
        ))}
        <section class="panel">
          <h2>{t('En cas de faute')}</h2>
          <p>{t("Un mot interdit a échappé à quelqu'un ? Le tour s'arrête et la carte retourne dans la pioche. Touchez Pause, puis « Faute ».")}</p>
          <h2>{t("L'indice")}</h2>
          <p>{t("Certaines cartes portent un indice en petit. Il aide la personne qui fait deviner, et elle peut s'en servir à la première manche.")}</p>
          <h2>{t('La fin')}</h2>
          <p>{t("Après la troisième manche, l'équipe qui a le plus de points gagne.")}</p>
        </section>
      </div>
    </Screen>
  );
}
