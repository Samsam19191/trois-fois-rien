import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { THEME_IDS, THEMES, type ThemeId } from '../lib/cards';
import { typo } from '../lib/text';
import { total, type Game, type Round } from '../lib/game';
import { toast } from './toast';

export const t = typo;

/** The logo doubles as the round symbols: plenty of words, one word, nothing at all. */
export function RoundMark({ round, size = 48 }: { round: Round; size?: number }) {
  return (
    <svg class={`mark mark-${round}`} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <circle class="mark-disc" cx="24" cy="24" r="20.5" />
      {round === 1 && [14, 24, 34].map((x) => <circle key={x} class="mark-dot" cx={x} cy="24" r="3.6" />)}
      {round === 2 && <circle class="mark-dot" cx="24" cy="24" r="4.6" />}
    </svg>
  );
}

export function Icon({ name, size = 26 }: { name: 'back' | 'pause' | 'undo' | 'check' | 'cross' | 'next' | 'plus' | 'minus' | 'menu'; size?: number }) {
  const d = {
    back: 'M15 5l-7 7 7 7',
    pause: 'M8.5 5v14M15.5 5v14',
    undo: 'M8 5L4 9l4 4M4.5 9H14a5.5 5.5 0 010 11h-3',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    cross: 'M6 6l12 12M18 6L6 18',
    next: 'M9 5l7 7-7 7',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    menu: 'M5 7h14M5 12h14M5 17h14',
  }[name];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function TopBar({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header class="topbar">
      <button type="button" class="round-btn" aria-label="Retour" onClick={onBack}>
        <Icon name="back" />
      </button>
      <h1>{t(title)}</h1>
    </header>
  );
}

export interface Option<T> {
  value: T;
  label: string;
}

export function Segmented<T extends string | number>({ label, options, value, onChange }: { label: string; options: Option<T>[]; value: T; onChange: (v: T) => void }) {
  return (
    <div class="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}>
          {t(o.label)}
        </button>
      ))}
    </div>
  );
}

export function ThemeChips({ value, onChange }: { value: ThemeId[]; onChange: (themes: ThemeId[]) => void }) {
  const toggle = (id: ThemeId) => {
    const themes = THEME_IDS.filter((x) => (x === id ? !value.includes(x) : value.includes(x)));
    if (themes.length) onChange(themes);
    else toast('Gardez au moins un thème.');
  };
  return (
    <>
      <div class="chips">
        {THEMES.map((th) => (
          <button key={th.id} type="button" class="chip" aria-pressed={value.includes(th.id)} onClick={() => toggle(th.id)}>
            <span aria-hidden="true">{th.emoji}</span> {t(th.name)}
          </button>
        ))}
      </div>
      {value.length < THEME_IDS.length && (
        <button type="button" class="link" onClick={() => onChange([...THEME_IDS])}>{t('Tout cocher')}</button>
      )}
    </>
  );
}

export function Switch({ label, note, on, onChange }: { label: string; note?: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" class="switch-row" role="switch" aria-checked={on} aria-label={t(label)} onClick={() => onChange(!on)}>
      <span class="switch-text">
        <span>{t(label)}</span>
        {note && <small>{t(note)}</small>}
      </span>
      <span class="switch" aria-hidden="true" />
    </button>
  );
}

/** A full screen that ignores taps for a moment after it appears: a double tap on the previous screen must not press anything here. */
export function Screen({ class: extra = '', settle = 500, children }: { class?: string; settle?: number; children: ComponentChildren }) {
  const settled = useSettled(settle);
  return <main class={`screen ${extra} ${settled ? '' : 'settling'}`}>{children}</main>;
}

/** The shade behind a dialog. A tap closes it, except the second half of the double tap that opened it. */
export function Scrim({ onClose }: { onClose: () => void }) {
  const settled = useSettled(400);
  return <div class="scrim" onClick={() => settled && onClose()} />;
}

function useSettled(ms: number): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setReady(true), ms);
    return () => clearTimeout(id);
  }, []);
  return ready;
}

export function ScoreTable({ game, highlight }: { game: Game; highlight?: number }) {
  return (
    <table class="scores">
      <thead>
        <tr>
          <th scope="col">Équipe</th>
          {([1, 2, 3] as Round[]).map((r) => (
            <th key={r} scope="col" class={r > game.round ? 'later' : ''}>
              <RoundMark round={r} size={26} />
              <span class="sr">{`Manche ${r}`}</span>
            </th>
          ))}
          <th scope="col">Total</th>
        </tr>
      </thead>
      <tbody>
        {game.teams.map((team, i) => (
          <tr key={i} class={i === highlight ? 'on' : ''}>
            <th scope="row">
              <span class="team-name">
                <span class="team-dot" style={{ background: team.color }}>{team.emoji}</span>
                <span>{t(team.name)}</span>
              </span>
            </th>
            {game.scores[i].map((n, r) => (
              <td key={r} class={r + 1 > game.round ? 'later' : ''}>{r + 1 > game.round ? '·' : n}</td>
            ))}
            <td class="sum">{total(game.scores[i])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  return (
    <div class="dialog-wrap">
      <Scrim onClose={onClose} />
      <div class="dialog sheet" role="dialog" aria-modal="true" aria-label={t(title)}>
        <div class="dialog-title">{t(title)}</div>
        {children}
      </div>
    </div>
  );
}
