# G1561: Marimba Sextant

A self-contained, browser-playable navigation puzzle set in a quiet, moonlit percussion amphitheater. Tune a connected array of bronze mirrors, reveal the cyan sea lane, and guide your vessel to its beacon while moving shoals, acoustic dampeners, and sound-sensitive sentries share the water.

## Play

Open `index.html` in a current desktop browser. There is no build step, backend, game engine, or package install. The game uses Canvas, CSS, JavaScript, and browser local storage. Sound effects are synthesized with the Web Audio API and begin only after browser interaction.

## Voyages

Five charts introduce the mechanics in order:

1. **The First Resonance** — a two-node array and a slow shoal.
2. **Echoes of the Shoals** — three mirrors and two moving formations.
3. **The Acoustic Labyrinth** — four mirrors, an active hush field, and a patrol.
4. **Symphony of Moving Tides** — five mirrors, two dampeners, and two sentries.
5. **The Grand Marimba Finale** — six mirrors, multiple obstacles, three dampeners, and three sentries.

Every chart is playable from the Voyage Chart once unlocked. Aligning each node awards 100 points; reaching the beacon awards 500 points, with additional bonuses for a clean run and a quick finish. Unlocked charts and the score are saved in local storage.

## Controls

| Input | Action |
| --- | --- |
| `W A S D` | Move the vessel |
| `←` / `→` | Turn the selected mirror by 15 degrees |
| `↑` / `↓` | Select the previous or next mirror |
| Mouse click | Select a mirror |
| Mouse drag | Aim a selected mirror |
| `Space` | Turn the selected mirror clockwise |
| `Enter` | Confirm a nearby beacon |
| `P` / `Esc` | Pause or resume; Esc returns to the menu from other screens |
| `R` | Restart the current chart |
| `M` | Toggle sound |
| Volume slider | Set synthesized sound effect volume |

Use the target tick on each bronze mirror as a guide. Active dampener rings and nearby sentries increase awareness; move away to let it fall. Contact with a shoal, a full awareness meter, or an expired timer ends the voyage. The retry button restarts immediately.

## Technology

- HTML5 Canvas 2D
- CSS3 responsive layout
- Vanilla JavaScript and `requestAnimationFrame`
- Web Audio API for synthesized feedback
- `localStorage` for unlocked charts and score

## Project files

- `index.html` — page structure and accessible controls
- `style.css` — responsive interface and game presentation
- `game.js` — rendering, input, physics, progression, audio, and game state
- `README.md` — setup and controls

## GitHub Pages

To publish the static game, push this folder to a GitHub repository, then open **Settings → Pages**, choose the branch and folder containing `index.html`, and save. GitHub Pages will provide the public URL after its deployment completes.

## Credits

Original game design, Canvas illustrations, and synthesized sound effects are included in this project. The interface uses DM Sans, DM Mono, and Playfair Display when Google Fonts are reachable, with system font fallbacks when offline. No external images or audio files are required.
