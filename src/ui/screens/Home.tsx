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

export function Home() {
  const { game } = useStore();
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
          <RoundMark round={1} size={104} />
          <RoundMark round={2} size={80} />
          <RoundMark round={3} size={58} />
        </div>
        <h1>
          <span>Trois</span> <span>Fois</span> <span>Rien</span>
        </h1>
        <p>{t('Les mêmes cartes, trois manches, et de moins en moins de mots.')}</p>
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
