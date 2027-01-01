import { Component, type ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { configureSound, releaseAudio, unlockAudio } from '../platform/sound';
import { nudgeKeepAwake, setKeepAwake, useWakeStatus } from '../platform/wakelock';
import { Screen, t } from './components';
import { DialogHost } from './dialog';
import { GameScreen } from './screens/Game';
import { Home } from './screens/Home';
import { Rules } from './screens/Rules';
import { Secret } from './screens/Secret';
import { SettingsScreen } from './screens/Settings';
import { Setup } from './screens/Setup';
import { abandonGame, getState, pauseNow, useStore } from './store';
import { SCREEN_MAY_SLEEP } from './texts';
import { toast as showToast, useToast } from './toast';

/** If a game can't be displayed, offers a way out instead of a blank screen that would come back at every launch. */
class Rescue extends Component<{ children: ComponentChildren }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const restart = () => {
      abandonGame();
      this.setState({ failed: false });
    };
    return (
      <Screen class="pause">
        <h1>Oups !</h1>
        <p class="lead">{t("Cette partie ne peut plus s'afficher. Désolé !")}</p>
        <button type="button" class="btn big ok" onClick={restart}>{t("Retour à l'accueil")}</button>
      </Screen>
    );
  }
}

export function App() {
  const { screen, settings, game } = useStore();
  const toast = useToast();
  const tone = screen === 'partie' && game && game.phase !== 'fin' ? `m${game.round}` : 'accueil';
  const inGame = screen === 'partie' && !!game && game.phase !== 'fin';

  configureSound(settings);

  useEffect(() => setKeepAwake(inGame), [inGame]);
  useEffect(() => {
    if (screen !== 'partie') releaseAudio();
  }, [screen]);

  // If the screen can't be kept on, say what to do at the handover, when nobody is racing the clock. Once is enough.
  const wake = useWakeStatus();
  const warned = useRef(false);
  const cannotStayOn = inGame && game.phase === 'passage' && (wake === 'failed' || wake === 'unsupported');
  useEffect(() => {
    if (!cannotStayOn || warned.current) return;
    warned.current = true;
    showToast(SCREEN_MAY_SLEEP, 'info', 9000);
  }, [cannotStayOn]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.skin = settings.skin;
    root.dataset.tone = tone;
    const background = getComputedStyle(root).getPropertyValue('--status').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
  }, [settings.skin, tone]);

  useEffect(() => {
    const onTap = () => {
      // Only during a game: taking over the sound stops the music playing on the phone.
      if (getState().screen === 'partie') unlockAudio();
      nudgeKeepAwake();
    };
    // Locking the phone, a call or another app stops the clock at once.
    const onHide = () => document.visibilityState === 'hidden' && pauseNow();
    document.addEventListener('click', onTap, true);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', pauseNow);
    return () => {
      document.removeEventListener('click', onTap, true);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', pauseNow);
    };
  }, []);

  return (
    <>
      <div class="status-strip" aria-hidden="true" />
      {screen === 'accueil' && <Home />}
      {screen === 'preparation' && <Setup />}
      {screen === 'regles' && <Rules />}
      {screen === 'reglages' && <SettingsScreen />}
      {screen === 'secret' && <Secret />}
      {screen === 'partie' && <Rescue><GameScreen /></Rescue>}
      <DialogHost />
      {/* Never over the clock and the card during a turn. */}
      {toast && !(screen === 'partie' && game?.phase === 'tour') && <div key={toast.id} class={`toast ${toast.tone}`} role="status">{t(toast.message)}</div>}
    </>
  );
}
