import { CARDS } from '../../lib/cards';
import { SKINS } from '../../lib/settings';
import { number, plural } from '../../lib/text';
import { applyUpdate, useUpdateAvailable } from '../../platform/pwa';
import { sounds, unlockAudio } from '../../platform/sound';
import { RoundMark, Screen, Switch, t, TopBar } from '../components';
import { confirmDialog } from '../dialog';
import { forgetPlayed, go, updateSettings, useStore } from '../store';
import { SKIN_TEXTS } from '../texts';
import { toast } from '../toast';

export function SettingsScreen() {
  const { settings: s, played } = useStore();
  const update = useUpdateAvailable();
  const seen = CARDS.filter((c) => played[c.id]).length;

  const reset = async () => {
    const ok = await confirmDialog({ title: t('Remélanger toutes les cartes ?'), message: t('Les cartes déjà vues pourront revenir dès la prochaine partie.'), confirmLabel: t('Remélanger') });
    if (!ok) return;
    forgetPlayed();
    toast('Toutes les cartes sont de retour dans la boîte.');
  };

  const testSound = () => {
    unlockAudio();
    sounds.timeUp();
  };

  return (
    <Screen>
      <TopBar title="Réglages" onBack={() => go('accueil')} />
      <div class="scroll">
        <section class="panel">
          <h2>{t('Ambiance')}</h2>
          <div class="skins" role="radiogroup" aria-label="Ambiance">
            {SKINS.map((skin) => (
              <button key={skin} type="button" role="radio" aria-checked={s.skin === skin} class="skin" data-skin={skin} onClick={() => updateSettings({ skin })}>
                <span class="skin-marks" aria-hidden="true"><RoundMark round={1} size={34} /><RoundMark round={2} size={28} /><RoundMark round={3} size={22} /></span>
                {SKIN_TEXTS[skin].name}
              </button>
            ))}
          </div>
        </section>
        <section class="panel">
          <h2>{t('Sons')}</h2>
          <Switch label="Sons du jeu" on={s.sound} onChange={(sound) => updateSettings({ sound })} />
          {s.sound && (
            <Switch
              label="Même en mode silencieux"
              note="La musique du téléphone s'arrête pendant la partie."
              on={s.evenWhenSilent}
              onChange={(evenWhenSilent) => updateSettings({ evenWhenSilent })}
            />
          )}
          {s.sound && <button type="button" class="btn small plain" onClick={testSound}>{t('Écouter la sonnerie de fin')}</button>}
        </section>
        <section class="panel">
          <h2>{t('Cartes')}</h2>
          <p>{t(`${plural(seen, 'carte déjà vue', 'cartes déjà vues')} sur ${number(CARDS.length)}. Les cartes jamais vues sortent toujours en premier.`)}</p>
          <button type="button" class="btn small plain" disabled={!seen} onClick={() => void reset()}>{t('Remélanger toutes les cartes')}</button>
        </section>
        <section class="panel">
          <h2>{t("L'application")}</h2>
          <p>{t(`Version du ${__APP_VERSION__}`)}</p>
          {update && <button type="button" class="btn small ok" onClick={applyUpdate}>{t('Installer la nouvelle version')}</button>}
          <p class="note">{t('Tout reste sur ce téléphone. Le chrono, les cartes et les thèmes se choisissent au début de chaque partie.')}</p>
        </section>
      </div>
    </Screen>
  );
}
