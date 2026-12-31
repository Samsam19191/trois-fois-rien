import { useEffect } from 'preact/hooks';
import { configureSound, unlockAudio } from '../platform/sound';
import { nudgeKeepAwake, setKeepAwake } from '../platform/wakelock';
import { t } from './components';
import { DialogHost } from './dialog';
import { GameScreen } from './screens/Game';
import { Home } from './screens/Home';
import { Rules } from './screens/Rules';
import { SettingsScreen } from './screens/Settings';
import { Setup } from './screens/Setup';
import { pauseNow, useStore } from './store';
import { useToast } from './toast';

export function App() {
  const { screen, settings, game } = useStore();
  const toast = useToast();
  const tone = screen === 'partie' && game && game.phase !== 'fin' ? `m${game.round}` : 'accueil';
  const inGame = screen === 'partie' && !!game && game.phase !== 'fin';

  configureSound(settings);

  useEffect(() => setKeepAwake(inGame), [inGame]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.skin = settings.skin;
    root.dataset.tone = tone;
    const background = getComputedStyle(root).getPropertyValue('--status').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
  }, [settings.skin, tone]);

  useEffect(() => {
    const onTap = () => {
      unlockAudio();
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
      {screen === 'partie' && <GameScreen />}
      <DialogHost />
      {toast && <div key={toast.id} class={`toast ${toast.tone}`} role="status">{t(toast.message)}</div>}
    </>
  );
}
