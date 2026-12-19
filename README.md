# Whac-An-Elf 🎄

Whac-a-mole with Christmas elves, by Lianne. First paint an advent calendar, then tap the elves popping out of its windows. They get faster and more numerous the more you catch, and there is no ceiling, so every game ends sooner or later.

**Play it:** https://alexandrelepretre.github.io/whac-an-elf/ (works on phones, tablets and desktops)

It is available in 18 languages: English first, then, alphabetically, العربية, বাংলা, 中文, Nederlands, Français, Deutsch, हिन्दी, Italiano, 日本語, 한국어, Polski, Português, Русский, Español, Svenska, Українська and اردو. It starts in your browser's language, and the selector at the top overrides it (your choice is remembered).

## How to play

1. **Studio mode: paint the calendar.** Brushes, a rainbow pen, glitter, fill, shapes, stamps and a 24-colour palette including shiny gold and silver. Paint stays inside the window or wall where a stroke starts, the window numbers flip between black and white so they stay readable, your work is saved in your browser, and you can undo/redo and download it as a PNG.
2. **Press START GAME and catch the elves.** An elf pops out of a window: tap it for a point and a burst of glitter.

### Game rules

- **3 lives.** An elf that pops up and goes back down without being tapped costs a life. A lost life breaks its heart with a burst of glitter.
- **Stray taps cost a point.** Any tap that misses every elf takes one point off your score (never below 0).
- **Generous targets.** The whole window counts as the elf, plus a margin around it (16 px for a finger, 6 px for a mouse), and an elf can be caught as soon as it starts to peek out. Where two windows' margins overlap, the nearest window wins.
- **Elves arrive on a timer, not because of your taps.** Whacking an elf never brings the next one sooner. The wait before each new elf is random, within ±25% of the current level's average.
- **Difficulty rises with every point and never stops.** Each point shortens every pop-up by 2.1% (down to a minimum of about half a second) and increases the spawn rate, adding the equivalent of one extra elf at a time for every 72 points. Sooner or later elves arrive faster than anyone can tap them.
- Your best score is saved in your browser.

The ramp is set by three constants at the top of `game.js`: `PACE_PER_POINT` (0.979), `POINTS_PER_EXTRA_ELF` (72) and `SPAWN_JITTER` (0.25).

| Score | New elf about every | Elves per second |
| --- | --- | --- |
| 0 | 2.75 s | 0.4 |
| 20 | 1.56 s | 0.6 |
| 50 | 0.77 s | 1.3 |
| 100 | 0.34 s | 2.9 |
| 150 | 0.21 s | 4.8 |
| 200 | 0.15 s | 6.5 |

## The painting toolbox

Brush, pencil, spray, rainbow pen, glitter, fill, eraser, picker, line, box, oval and stamp, plus size and opacity sliders and a custom colour.

Keyboard shortcuts (studio mode): `B` brush, `P` pencil, `A` spray, `G` glitter, `W` rainbow pen, `F` fill, `E` eraser, `I` picker, `L` line, `R` box, `O` oval, `S` stamp, and Ctrl/⌘+Z to undo (add Shift to redo).

## Running it

No build step and no dependencies: open `index.html` in a browser. It is hosted with GitHub Pages straight from the `main` branch.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page: header, toolbox, calendar canvases, game HUD and cards |
| `styles.css` | All the styling, including the phone and tablet layouts |
| `calendar.js` | The house outline and the 24 windows |
| `app.js` | The painting tools, palette, undo/redo and autosave |
| `game.js` | The elf game: spawning, difficulty, lives, scoring and the elf drawing |
| `snow.js` | Snowfall with a gentle wind from the pointer |
| `i18n.js` | The translations and the language selector |
| `santa.webp` | The Santa-and-elves picture beside the calendar (web-sized; `santa-and-elves-nano-banana.png` is the full-size original) |
| `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` | The little elf icon |
