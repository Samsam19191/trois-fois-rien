import { CARDS, THEME_IDS, THEMES, type Level, type ThemeId } from '../../lib/cards';
import { eligible, unseenCount } from '../../lib/draw';
import { COUNTS, DEFAULT_TEAMS, MIN_TEAMS, NAME_MAX, SECONDS } from '../../lib/settings';
import { plural } from '../../lib/text';
import { Icon, Segmented, t, TopBar } from '../components';
import { confirmDialog } from '../dialog';
import { go, newGame, updateSettings, useStore } from '../store';
import { toast } from '../toast';

export function Setup() {
  const { settings: s, game, played } = useStore();
  const available = eligible(CARDS, s).length;
  const unseen = unseenCount(CARDS, s, played);
  const count = Math.min(s.count, available);
  const minutes = Math.ceil((count * 0.75) / 5) * 5;

  const toggleTheme = (id: ThemeId) => {
    const themes = THEME_IDS.filter((x) => (x === id ? !s.themes.includes(x) : s.themes.includes(x)));
    if (themes.length) updateSettings({ themes });
    else toast('Gardez au moins un thème.');
  };

  const start = async () => {
    if (game && !(await confirmDialog({ title: t('Remplacer la partie en cours ?'), message: t('Ses scores seront perdus.'), confirmLabel: t('Remplacer'), danger: true }))) return;
    newGame();
  };

  return (
    <main class="screen">
      <TopBar title="Nouvelle partie" onBack={() => go('accueil')} />
      <div class="scroll">
        <section class="panel">
          <h2>{t('Équipes')}</h2>
          <p class="note">{t('Au moins deux personnes par équipe. Touchez un nom pour le changer.')}</p>
          <ul class="teams">
            {DEFAULT_TEAMS.slice(0, s.teamCount).map((team, i) => (
              <li key={i}>
                <span class="team-dot" style={{ background: team.color }}>{team.emoji}</span>
                <input
                  type="text"
                  value={s.names[i]}
                  placeholder={t(team.name)}
                  maxLength={NAME_MAX}
                  aria-label={t(`Nom de l'équipe ${i + 1}`)}
                  autocomplete="off"
                  autocorrect="off"
                  spellcheck={false}
                  enterkeyhint="done"
                  onInput={(e) => updateSettings({ names: s.names.map((n, j) => (j === i ? e.currentTarget.value : n)) })}
                  onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                />
              </li>
            ))}
          </ul>
          <div class="stepper">
            <button type="button" class="round-btn" aria-label={t('Retirer une équipe')} disabled={s.teamCount <= MIN_TEAMS} onClick={() => updateSettings({ teamCount: s.teamCount - 1 })}>
              <Icon name="minus" />
            </button>
            <span>{plural(s.teamCount, 'équipe')}</span>
            <button type="button" class="round-btn" aria-label={t('Ajouter une équipe')} disabled={s.teamCount >= DEFAULT_TEAMS.length} onClick={() => updateSettings({ teamCount: s.teamCount + 1 })}>
              <Icon name="plus" />
            </button>
          </div>
        </section>

        <section class="panel">
          <h2>{t('Nombre de cartes')}</h2>
          <Segmented label={t('Nombre de cartes')} options={COUNTS.map((n) => ({ value: n as number, label: String(n) }))} value={s.count} onChange={(v) => updateSettings({ count: v })} />
          <p class="note">{t(`Environ ${minutes} min de jeu.`)}</p>
          <h2>{t('Chrono')}</h2>
          <Segmented label={t('Chrono')} options={SECONDS.map((n) => ({ value: n as number, label: `${n} s` }))} value={s.seconds} onChange={(v) => updateSettings({ seconds: v })} />
          <h2>{t('Difficulté')}</h2>
          <Segmented<Level>
            label={t('Difficulté')}
            options={[{ value: 'facile', label: 'Facile' }, { value: 'normal', label: 'Normale' }]}
            value={s.level}
            onChange={(v) => updateSettings({ level: v })}
          />
          <p class="note">{t(s.level === 'facile' ? 'Seulement les cartes les plus connues, idéal avec des enfants.' : 'Toutes les cartes, des plus connues aux plus corsées.')}</p>
        </section>

        <section class="panel">
          <h2>{t('Thèmes des cartes')}</h2>
          <div class="chips">
            {THEMES.map((th) => (
              <button key={th.id} type="button" class="chip" aria-pressed={s.themes.includes(th.id)} onClick={() => toggleTheme(th.id)}>
                <span aria-hidden="true">{th.emoji}</span> {t(th.name)}
              </button>
            ))}
          </div>
          {s.themes.length < THEME_IDS.length && (
            <button type="button" class="link" onClick={() => updateSettings({ themes: [...THEME_IDS] })}>{t('Tout cocher')}</button>
          )}
          <p class="note">{t(available < s.count ? `Ces choix ne donnent que ${plural(available, 'carte')}.` : `Encore ${plural(unseen, 'carte jamais vue', 'cartes jamais vues')} sur ce téléphone.`)}</p>
        </section>
      </div>
      <footer class="bottom">
        <button type="button" class="btn big ok" onClick={() => void start()}>{t('Commencer')}</button>
      </footer>
    </main>
  );
}
