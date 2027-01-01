import { CARDS, THEME_IDS } from '../../lib/cards';
import { preparedCards } from '../../lib/prepared';
import { COUNTS } from '../../lib/settings';
import { Screen, Switch, t, TopBar } from '../components';
import { go, updateSettings, useStore } from '../store';

const ALL = preparedCards(CARDS);
const PARTS = COUNTS.map((count, i) => ({ count, from: i ? COUNTS[i - 1] : 0 }));

/** Reached by a tap sequence on the logo (see Home). Nothing else in the game leads here or mentions it. */
export function Secret() {
  const { settings: s } = useStore();
  return (
    <Screen>
      <TopBar title="Partie secrète" onBack={() => go('accueil')} />
      <div class="scroll">
        <section class="panel">
          <Switch
            label="Piéger la prochaine partie"
            note="Elle utilisera les cartes ci-dessous. Les suivantes seront normales."
            on={s.prepared}
            onChange={(prepared) => updateSettings({ prepared })}
          />
          <p class="note">{t("Tant que le piège est prêt, la petite phrase de l'accueil finit par « ! » au lieu d'un point.")}</p>
          <p class="note">{t(s.themes.length < THEME_IDS.length
            ? 'Attention : des thèmes sont décochés. Recochez-les tous, sinon des cartes inconnues compléteront la partie.'
            : 'Gardez tous les thèmes cochés, sinon des cartes inconnues compléteront la partie.')}</p>
        </section>
        {PARTS.map(({ count, from }) => (
          <section class="panel" key={count}>
            <h2>{t(from ? `En plus, à partir de ${count} cartes` : 'Dans toutes les parties')}</h2>
            <ol class="secret-cards" start={from + 1}>
              {ALL.slice(from, count).map((c, i) => (
                <li key={c.id} value={from + i + 1}>
                  <span>{c.text}{c.hint && <small>{c.hint}</small>}</span>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </Screen>
  );
}
