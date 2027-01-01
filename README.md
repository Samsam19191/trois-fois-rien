# Trois Fois Rien

A party game in French for one iPhone, passed around the table. Two to six teams guess the same cards three times:

1. **Blabla:** describe the card with as many words as you like.
2. **Un seul mot:** the same cards, with a single word each.
3. **Plus un mot:** the same cards again, mimed.

The phone is the deck, the timer and the score sheet. No account, no ads, no tracking: everything stays on the phone.

**Play:** https://samsam19191.github.io/trois-fois-rien/

## Install on the iPhone

1. Open the link above in **Safari**.
2. Tap the **Share** button, then **Add to Home Screen**, then **Add**.
3. Open the game from the new **Trois Fois Rien** icon. It opens full screen and works offline.

## How it behaves

- **Passing:** allowed in every round. A passed card goes back in the pile at the end of the turn.
- **Mistakes:** the arrow undoes the last answer during a turn, the review after each turn lets you change any card, and the previous turn can still be corrected before the next one starts. Cards nobody guessed stay hidden in the review until tapped, since they are still in play.
- **Fouls:** Pause, then "Faute" ends the turn and puts the card back. It can be undone from the review.
- **Interruptions:** locking the phone, a call or closing the app pauses the turn. The card stays hidden until someone taps "Reprendre".
- **Fresh cards:** the phone remembers which cards were shown, and draws new ones first. "Remélanger toutes les cartes" in the settings starts over.
- **Options:** team names, 20 to 60 cards, 30 to 60 seconds, easy cards only, card themes, four looks, sounds.
- **Sound:** by default it also plays when the phone is in silent mode, which pauses any music on the phone. The settings can turn that off.
- **Updates:** a "Mettre à jour" button appears on the home screen between games, never during one.

## Cards

The cards are in [`src/cards`](src/cards), one text file per theme, one card per line:

```
# facile
Girafe
# normal
Marie Curie | Physicienne, deux prix Nobel
```

The part after `|` says who or what it is. It is never shown during a game, since reading it out loud would give the answer away. Then run `npm run cards`, which looks for duplicates, spacing and accent mistakes and names that are too long. `npm run cards -- --relire` also lists cards that look alike.

The list was put together for this game. Two open sources helped choose and check it: the public [Wikimedia pageview statistics](https://dumps.wikimedia.org/other/pageviews/readme.html) (CC0), to know which names people look up most in French, and French Wikipedia article titles, to check spellings. No text was copied from either.

## Development

```
npm install
npm run dev        # http://localhost:5273/trois-fois-rien/
npm test           # rules, scoring, card draw, saved games
npm run e2e        # full games in iPhone-sized WebKit, offline use and updates in Chromium
npm run build
```

To run the browser tests against the published game: `LIVE_URL=https://samsam19191.github.io/trois-fois-rien/ npm run e2e`

Every push to `main` runs all the tests and, if they pass, publishes the new version on GitHub Pages. The address must not change: saved games and the list of seen cards are tied to it.

Built with Preact, TypeScript and Vite. The lettering is [Fredoka](https://github.com/hafontia/Fredoka-One) (SIL Open Font License).
