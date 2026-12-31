import { useEffect, useRef, useState } from 'preact/hooks';
import { themeOf } from '../../lib/cards';
import {
  answer, backToTurn, callFoul, cardOf, closeRound, confirmReview, reopenReview, resumeTurn, standings, startRound, startTurn, tick, timeLeft, toggleAttempt,
  toughestCard, undoAnswer, type Game, type Phase,
} from '../../lib/game';
import { nameSize, plural } from '../../lib/text';
import { sounds } from '../../platform/sound';
import { useWakeStatus } from '../../platform/wakelock';
import { Icon, RoundMark, ScoreTable, Screen, Sheet, Switch, t } from '../components';
import { getState, leaveGame, newGame, pauseNow, play, updateSettings, useStore } from '../store';
import { ROUND_TEXTS, SCREEN_MAY_SLEEP } from '../texts';
import { RoundRules } from './Rules';

const TIME_UP_MS = 1600;
/** Ignored right after an answer, so a double tap can't also answer the next card. */
const TAP_GAP_MS = 450;

export function GameScreen() {
  const { game } = useStore();
  const timeUp = useTimeUp(game);
  if (!game) return null;
  return (
    <>
      {game.phase === 'manche' && <RoundIntro key={game.round} game={game} />}
      {game.phase === 'passage' && <Handover key={`${game.round}-${game.team}-${game.pile.length}`} game={game} />}
      {game.phase === 'tour' && <TurnScreen game={game} />}
      {game.phase === 'verification' && <ReviewScreen game={game} />}
      {game.phase === 'bilan' && <RoundEnd game={game} />}
      {game.phase === 'fin' && <Final game={game} />}
      {timeUp && (
        <div class="time-up" role="alert">
          <span>{t('Temps')}</span>
          <span>{t('écoulé !')}</span>
        </div>
      )}
    </>
  );
}

/** True for a moment after the clock runs out: a full-screen signal that also swallows late taps. */
function useTimeUp(game: Game | null): boolean {
  const [on, setOn] = useState(false);
  const before = useRef<Phase | undefined>(game?.phase);
  const phase = game?.phase;
  const byTime = game?.review?.end === 'temps';
  useEffect(() => {
    const justEnded = before.current === 'tour' && phase === 'verification' && byTime;
    before.current = phase;
    if (!justEnded) return;
    sounds.timeUp();
    setOn(true);
    const id = setTimeout(() => setOn(false), TIME_UP_MS);
    return () => {
      clearTimeout(id);
      setOn(false);
    };
  }, [phase]);
  return on;
}

function RoundIntro({ game }: { game: Game }) {
  const r = ROUND_TEXTS[game.round];
  return (
    <Screen>
      <GameBar />
      <div class="scroll intro">
        <RoundMark round={game.round} size={112} />
        <p class="kicker">{t(`Manche ${game.round} sur 3`)}</p>
        <h1>{t(r.name)}</h1>
        <p class="lead">{t(r.intro)}</p>
        <section class="panel">
          <RoundRules round={game.round} />
        </section>
        <p class="tip">{t(r.tip)}</p>
      </div>
      <footer class="bottom">
        <button type="button" class="btn big ok" onClick={() => play(startRound)}>{t("C'est compris")}</button>
      </footer>
    </Screen>
  );
}

function Handover({ game }: { game: Game }) {
  const team = game.teams[game.team];
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (count === null) return;
    if (count === 0) {
      sounds.go();
      play((g) => startTurn(g, Date.now()));
      return;
    }
    sounds.countdown();
    const id = setTimeout(() => setCount(count - 1), 700);
    return () => clearTimeout(id);
  }, [count]);

  // Leaving the app during "3, 2, 1" cancels it: nobody would see the first card.
  useEffect(() => {
    const cancel = () => document.visibilityState === 'hidden' && setCount(null);
    document.addEventListener('visibilitychange', cancel);
    return () => document.removeEventListener('visibilitychange', cancel);
  }, []);

  if (count !== null) {
    return (
      <main class="screen countdown" aria-live="assertive">
        <span key={count}>{count || ''}</span>
        <p>{t("Cachez l'écran à votre équipe")}</p>
      </main>
    );
  }
  return (
    <Screen>
      <GameBar />
      <div class="handover">
        <p class="kicker">{t("Passez le téléphone à l'équipe")}</p>
        <div class="team-big" style={{ '--team': team.color }}>
          <span class="team-emoji" aria-hidden="true">{team.emoji}</span>
          <h1>{t(team.name)}</h1>
        </div>
        <p class="lead">{t('Une nouvelle personne fait deviner.')}</p>
        <div class="reminder">
          <RoundMark round={game.round} size={44} />
          <div>
            <b>{t(`Manche ${game.round} : ${ROUND_TEXTS[game.round].name}`)}</b>
            <span>{t(ROUND_TEXTS[game.round].reminder)}</span>
          </div>
        </div>
        <p class="note">{game.pile.length === 1 ? t('Il reste 1 carte à trouver.') : t(`Il reste ${game.pile.length} cartes à trouver.`)}</p>
      </div>
      <footer class="bottom">
        <button type="button" class="btn big ok" onClick={() => setCount(3)}>{t("C'est parti !")}</button>
        {game.before && (
          <button type="button" class="link" onClick={() => play(reopenReview)}>{t('Corriger le tour précédent')}</button>
        )}
      </footer>
    </Screen>
  );
}

function GameBar() {
  const { game } = useStore();
  const [open, setOpen] = useState(false);
  if (!game) return null;
  return (
    <header class="gamebar">
      <div class="mini-scores" aria-label="Scores">
        {game.teams.map((team, i) => (
          <span key={i} class={i === game.team ? 'on' : ''}>
            <span aria-hidden="true">{team.emoji}</span> {game.scores[i][0] + game.scores[i][1] + game.scores[i][2]}
          </span>
        ))}
      </div>
      <button type="button" class="round-btn" aria-label="Menu" onClick={() => setOpen(true)}>
        <Icon name="menu" />
      </button>
      {open && <GameMenu onClose={() => setOpen(false)} />}
    </header>
  );
}

function GameMenu({ onClose }: { onClose: () => void }) {
  const { settings } = useStore();
  const wake = useWakeStatus();
  return (
    <Sheet title="Menu" onClose={onClose}>
      <Switch label="Sons du jeu" on={settings.sound} onChange={(sound) => updateSettings({ sound })} />
      <button type="button" class="btn" onClick={onClose}>{t('Continuer')}</button>
      <button type="button" class="btn plain" onClick={leaveGame}>{t("Retour à l'accueil")}</button>
      <p class="note">{t('La partie est sauvegardée.')}</p>
      {(wake === 'failed' || wake === 'unsupported') && <p class="note">{t(SCREEN_MAY_SLEEP)}</p>}
    </Sheet>
  );
}

function TurnScreen({ game }: { game: Game }) {
  const turn = game.turn!;
  const paused = turn.clock.state === 'paused';
  const [now, setNow] = useState(() => Date.now());
  const lastTap = useRef(Date.now());
  const lastSecond = useRef(0);

  useEffect(() => {
    if (paused) return;
    let lastBeat = Date.now();
    const id = setInterval(() => {
      const at = Date.now();
      setNow(at);
      const current = getState().game?.turn;
      if (!current) return;
      const left = timeLeft(current, at);
      const second = Math.ceil(left / 1000);
      if (second !== lastSecond.current) {
        lastSecond.current = second;
        if (second > 0 && second <= 5) sounds.tick();
      }
      if (left === 0 || at - lastBeat >= 1000) {
        lastBeat = at;
        play((g) => tick(g, at));
      }
    }, 100);
    return () => clearInterval(id);
  }, [paused]);

  const left = timeLeft(turn, paused ? 0 : Math.max(now, Date.now()));
  if (paused) return <PauseScreen game={game} left={left} />;

  const respond = (found: boolean) => {
    const at = Date.now();
    if (at - lastTap.current < TAP_GAP_MS) return;
    lastTap.current = at;
    if (found) sounds.found();
    else sounds.pass();
    play((g) => answer(g, found, at));
  };
  const undo = () => {
    lastTap.current = Date.now();
    play(undoAnswer);
  };

  const card = cardOf(game, turn.queue[0]);
  const found = turn.log.filter((a) => a.found).length;
  const seconds = Math.ceil(left / 1000);
  const urgent = seconds <= 5;
  return (
    <main class={urgent ? 'screen turn urgent' : 'screen turn'}>
      <header class="turn-head">
        <button type="button" class="round-btn" aria-label="Pause" onClick={pauseNow}>
          <Icon name="pause" />
        </button>
        <div class="clock" role="timer" aria-label={t(`${seconds} secondes`)}>{seconds}</div>
        <button type="button" class="round-btn" aria-label={t('Annuler la dernière réponse')} disabled={!turn.log.length} onClick={undo}>
          <Icon name="undo" />
        </button>
      </header>
      <div class="bar" aria-hidden="true"><i style={{ transform: `scaleX(${left / (game.seconds * 1000)})` }} /></div>
      <PlayingCard key={`${card.id}-${turn.log.length}`} card={card} />
      <p class="tally" aria-live="polite">{found ? plural(found, 'trouvée') : '\u00a0'}</p>
      <footer class="answers">
        <button type="button" class="btn no" onClick={() => respond(false)}>
          <Icon name="next" size={30} />
          {t('Passer')}
        </button>
        <button type="button" class="btn ok" onClick={() => respond(true)}>
          <Icon name="check" size={34} />
          {t('Trouvé !')}
        </button>
      </footer>
    </main>
  );
}

function PlayingCard({ card }: { card: Game['cards'][number] }) {
  const theme = themeOf(card.theme);
  return (
    <article class="card">
      <span class="card-theme"><span aria-hidden="true">{theme.emoji}</span> {t(theme.label)}</span>
      <h1 style={{ '--size': nameSize(card.text) }} data-testid="carte">{card.text}</h1>
      <p class="card-hint">{card.hint}</p>
    </article>
  );
}

function PauseScreen({ game, left }: { game: Game; left: number }) {
  return (
    <Screen class="pause">
      <h1>Pause</h1>
      <p class="lead">{t(`${game.teams[game.team].name} : encore ${Math.ceil(left / 1000)} s`)}</p>
      <div class="stack">
        <button type="button" class="btn big ok" onClick={() => play((g) => resumeTurn(g, Date.now()))}>{t('Reprendre')}</button>
        <button type="button" class="btn plain" onClick={() => play((g) => callFoul(g, Date.now()))}>
          <span>{t('Faute')}</span>
          <small>{t('Mot interdit : le tour s\'arrête')}</small>
        </button>
        <button type="button" class="btn plain" onClick={leaveGame}>
          <span>{t("Retour à l'accueil")}</span>
          <small>{t('La partie est sauvegardée')}</small>
        </button>
      </div>
    </Screen>
  );
}

function ReviewScreen({ game }: { game: Game }) {
  const { end, attempts, last, back } = game.review!;
  // Cards nobody guessed are still in play, and everybody looks at this screen: their names stay hidden until tapped.
  const [revealed, setRevealed] = useState(() => new Set(attempts.filter((a) => a.found).map((a) => a.card)));
  const points = attempts.filter((a) => a.found).length;
  const team = game.teams[game.team];
  const allFound = points === attempts.length;
  const title = { temps: 'Temps écoulé !', pioche: allFound ? 'Plus de cartes !' : 'Vous avez fait le tour des cartes !', faute: 'Faute !' }[end];
  const note = end === 'pioche' && !allFound ? 'Les cartes non trouvées reviendront au prochain tour.' : 'Une erreur ? Touchez la carte pour la corriger.';
  return (
    <Screen settle={700}>
      <header class="review-head">
        <p class="kicker">{t(title)}</p>
        <h1>
          <span class="team-dot" style={{ background: team.color }}>{team.emoji}</span> {plural(points, 'point')}
        </h1>
        <p class="note">{t(note)}</p>
      </header>
      <div class="scroll">
        <ul class="review">
          {attempts.map((a, i) => {
            const status = a.found ? 'Trouvée' : i !== last ? 'Passée' : end === 'faute' ? 'Faute' : "À l'écran à la fin";
            if (!revealed.has(a.card)) {
              return (
                <li key={a.card}>
                  <button type="button" class="hidden-card" onClick={() => setRevealed(new Set([...revealed, a.card]))}>
                    <span class="tick" aria-hidden="true">?</span>
                    <span class="review-text">
                      {t('Carte cachée')}
                      <small>{t(`${status}. Touchez pour la voir.`)}</small>
                    </span>
                  </button>
                </li>
              );
            }
            return (
              <li key={a.card}>
                <button type="button" role="checkbox" aria-checked={a.found} onClick={() => play((g) => toggleAttempt(g, i))}>
                  <span class="tick"><Icon name={a.found ? 'check' : 'cross'} size={22} /></span>
                  <span class="review-text">
                    {cardOf(game, a.card).text}
                    <small>{t(status)}</small>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <footer class="bottom">
        <button type="button" class="btn big ok" onClick={() => play((g) => confirmReview(g, Date.now(), Math.random))}>
          {t('Valider')}
        </button>
        {back && (
          <button type="button" class="link" onClick={() => play((g) => backToTurn(g, Date.now()))}>
            {t(end === 'faute' ? 'Annuler la faute' : 'Annuler la dernière réponse')}
          </button>
        )}
      </footer>
    </Screen>
  );
}

function CardsList({ game }: { game: Game }) {
  return (
    <ul class="all-cards">
      {game.cards.map((c) => <li key={c.id}>{c.text}</li>)}
    </ul>
  );
}

function RoundEnd({ game }: { game: Game }) {
  const over = game.round === 3;
  return (
    <Screen>
      <div class="scroll intro">
        <p class="kicker">{t('Toutes les cartes sont trouvées')}</p>
        <h1>{t(`Fin de la manche ${game.round}`)}</h1>
        <section class="panel"><ScoreTable game={game} /></section>
        {!over && (
          <details class="panel" open={game.round === 1}>
            <summary>{t('Relisez les cartes à voix haute')}</summary>
            <p class="note">{t(`Elles reviennent toutes à la manche ${game.round + 1} !`)}</p>
            <CardsList game={game} />
          </details>
        )}
      </div>
      <footer class="bottom">
        <button type="button" class="btn big ok" onClick={() => play((g) => closeRound(g, Date.now(), Math.random))}>
          {t(over ? 'Voir le résultat' : `Passer à la manche ${game.round + 1}`)}
        </button>
        {game.before && (
          <button type="button" class="link" onClick={() => play(reopenReview)}>{t('Corriger le dernier tour')}</button>
        )}
      </footer>
    </Screen>
  );
}

function Final({ game }: { game: Game }) {
  const winners = standings(game).filter((s) => s.rank === 1);
  const tough = toughestCard(game);
  useEffect(() => sounds.win(), []);
  return (
    <Screen class="final" settle={1000}>
      <div class="confetti" aria-hidden="true">
        {Array.from({ length: 28 }, (_, i) => <i key={i} style={{ '--i': i }} />)}
      </div>
      <div class="scroll intro">
        <p class="kicker">{t(winners.length > 1 ? 'Égalité !' : 'Victoire !')}</p>
        {winners.map(({ team }) => (
          <div key={team} class="team-big" style={{ '--team': game.teams[team].color }}>
            <span class="team-emoji" aria-hidden="true">{game.teams[team].emoji}</span>
            <h1>{t(game.teams[team].name)}</h1>
          </div>
        ))}
        <p class="lead">{plural(winners[0].total, 'point')}</p>
        <section class="panel"><ScoreTable game={game} highlight={winners.length === 1 ? winners[0].team : undefined} /></section>
        {game.bestTurn && (
          <p class="fact"><b>{t('Meilleur tour : ')}</b>{t(`${game.teams[game.bestTurn.team].name}, ${plural(game.bestTurn.found, 'carte')} à la manche ${game.bestTurn.round}`)}</p>
        )}
        {tough && <p class="fact"><b>{t('Carte la plus coriace : ')}</b>{tough.card.text}</p>}
        <details class="panel">
          <summary>{t('Revoir les cartes de la partie')}</summary>
          <CardsList game={game} />
        </details>
      </div>
      <footer class="bottom">
        <button type="button" class="btn big ok" onClick={() => newGame({ rematch: true })}>
          <span>{t('Rejouer')}</span>
          <small>{t('Mêmes équipes, nouvelles cartes')}</small>
        </button>
        <button type="button" class="link" onClick={leaveGame}>{t("Retour à l'accueil")}</button>
      </footer>
    </Screen>
  );
}
