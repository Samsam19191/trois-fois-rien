import { useState } from 'preact/hooks';
import { CARDS } from '../../lib/cards';
import { cardsOf, listMessage, PARTS, partTitle, redraw, type Part } from '../../lib/prepared';
import { Screen, Switch, t, ThemeChips, TopBar } from '../components';
import { go, updateSettings, useStore } from '../store';
import { toast } from '../toast';

async function send(text: string): Promise<void> {
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share({ text });
    } else {
      await navigator.clipboard.writeText(text);
      toast('Liste copiée. Collez-la dans un message.');
    }
  } catch (e) {
    // Closing the share sheet without choosing anyone is not a problem.
    if ((e as Error).name !== 'AbortError') toast("La liste n'a pas pu être envoyée.", 'error');
  }
}

/** Reached by a tap sequence on the logo (see Home). Nothing else in the game leads here or mentions it. */
export function Secret() {
  const { settings: s, played } = useStore();
  const list = cardsOf(CARDS, s.secretCards);
  // Lists replaced since this page was opened, so that a list already learnt can't be lost by a wrong tap.
  const [past, setPast] = useState<{ parts: Part[]; cards: string[] }[]>([]);
  const last = past[past.length - 1];

  const change = (parts: Part[]) => {
    setPast([...past, { parts, cards: s.secretCards }]);
    updateSettings({ secretCards: redraw(CARDS, s.secretCards, parts, s.secretThemes, played, Math.random) });
    // The cards are further down, often out of sight.
    if (parts.length > 1) toast('Nouvelle liste prête, plus bas.');
  };
  const undo = () => {
    updateSettings({ secretCards: last.cards });
    setPast(past.slice(0, -1));
  };
  const undoButton = <button type="button" class="link" onClick={undo}>{t('Annuler')}</button>;

  return (
    <Screen>
      <TopBar title="Partie secrète" onBack={() => go('accueil')} />
      <div class="scroll">
        <section class="panel">
          <Switch
            label="Piéger la prochaine partie"
            note="Elle utilisera la liste ci-dessous. Les suivantes seront normales."
            on={s.prepared}
            onChange={(prepared) => updateSettings({ prepared })}
          />
          <p class="note">{t("Tant que le piège est prêt, la petite phrase de l'accueil finit par « ! » au lieu d'un point.")}</p>
          <p class="note">{t(list.some((c) => !s.themes.includes(c.theme))
            ? 'Attention : dans « Nouvelle partie », des thèmes de cette liste sont décochés. Recochez-les, sinon des cartes inconnues compléteront la partie.'
            : 'Dans « Nouvelle partie », gardez cochés tous les thèmes de cette liste.')}</p>
        </section>
        <section class="panel">
          <h2>{t('Changer la liste')}</h2>
          <p class="note">{t('Choisissez les thèmes, puis changez toute la liste, ou une seule partie plus bas.')}</p>
          <ThemeChips value={s.secretThemes} onChange={(secretThemes) => updateSettings({ secretThemes })} />
          <div class="actions">
            <button type="button" class="btn small ok" onClick={() => change(PARTS)}>{t('Changer toute la liste')}</button>
            {last && last.parts.length > 1 && undoButton}
          </div>
          <div class="actions">
            <button type="button" class="btn small plain" onClick={() => void send(listMessage(list))}>{t('Envoyer la liste')}</button>
          </div>
        </section>
        {PARTS.map((part) => (
          <section class="panel" key={part.to}>
            <h2>{t(partTitle(part))}</h2>
            <div class="actions">
              <button type="button" class="btn small plain" onClick={() => change([part])}>{t(`Changer ces ${part.to - part.from} cartes`)}</button>
              {last && last.parts.length === 1 && last.parts[0] === part && undoButton}
            </div>
            <ol class="secret-cards">
              {list.slice(part.from, part.to).map((c, i) => (
                <li key={c.id} value={part.from + i + 1}>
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
