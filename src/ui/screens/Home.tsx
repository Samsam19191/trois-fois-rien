import { useRef } from 'preact/hooks';
import { total, type Game } from '../../lib/game';
import { applyUpdate, useUpdateAvailable } from '../../platform/pwa';
import { RoundMark, Screen, t } from '../components';
import { go, useStore } from '../store';

const isIPhoneBrowser = (): boolean =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) && !(navigator as Navigator & { standalone?: boolean }).standalone && !matchMedia('(display-mode: standalone)').matches;

function summary(game: Game): string {
  const scores = game.teams.length <= 3 ? game.teams.map((team, i) => `${team.emoji} ${total(game.scores[i])}`).join('   ') : `${game.teams.length} équipes`;
  return `Manche ${game.round} sur 3   ${scores}`;
}

/** "Trois fois rien", then "blabla": three taps on the empty circle, then one on the circle with three dots. */
const SECRET = '3331';
const TAP_WITHIN = 1500;

/** Opens the secret page. Gives no sign of life before the last tap, so nobody finds it by playing with the logo. */
function useSecretTaps(): (circle: number) => void {
  const taps = useRef({ done: '', at: 0 });
  return (circle) => {
    const now = Date.now();
    const { done, at } = taps.current;
    const next = `${now - at < TAP_WITHIN ? done : ''}${circle}`.slice(-SECRET.length);
    taps.current = { done: next, at: now };
    if (next === SECRET) go('secret');
  };
}

export function Home() {
  const { game, settings } = useStore();
  const tap = useSecretTaps();
  const update = useUpdateAvailable();
  return (
    <Screen class="home">
      {update && !game && (
        <div class="banner" role="status">
          <span>{t('Une nouvelle version est prête.')}</span>
          <button type="button" class="btn small ok" onClick={applyUpdate}>{t('Mettre à jour')}</button>
        </div>
      )}
      <div class="logo">
        <div class="logo-marks" aria-hidden="true">
          <span onClick={() => tap(1)}><RoundMark round={1} size={104} /></span>
          <span onClick={() => tap(2)}><RoundMark round={2} size={80} /></span>
          <span onClick={() => tap(3)}><RoundMark round={3} size={58} /></span>
        </div>
        <h1>
          <span>Trois</span> <span>Fois</span> <span>Rien</span>
        </h1>
        {/* The exclamation mark tells whoever set up the prepared game that it is ready. */}
        <p>{t(`Les mêmes cartes, trois manches, et de moins en moins de mots${settings.prepared ? ' !' : '.'}`)}</p>
      </div>
      <div class="stack">
        {game && (
          <button type="button" class="btn big ok" onClick={() => go('partie')}>
            <span>{t('Reprendre la partie')}</span>
            <small class="keep-spaces">{summary(game)}</small>
          </button>
        )}
        <button type="button" class={game ? 'btn' : 'btn big ok'} onClick={() => go('preparation')}>{t('Nouvelle partie')}</button>
        <div class="pair">
          <button type="button" class="btn plain" onClick={() => go('regles')}>{t('Règles')}</button>
          <button type="button" class="btn plain" onClick={() => go('reglages')}>{t('Réglages')}</button>
        </div>
      </div>
      {isIPhoneBrowser() && (
        <p class="install">{t("Pour jouer en plein écran et sans réseau : touchez Partager, puis « Sur l'écran d'accueil ».")}</p>
      )}
    </Screen>
  );
}
