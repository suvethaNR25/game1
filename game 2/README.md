# Percussion Amphitheater: Sea Lane Navigator

A browser-based 2D puzzle/navigation game built with HTML5 Canvas, CSS, and JavaScript. It requires no external engine or image assets.

## Run

Open `index.html` in a modern desktop browser. For browser privacy modes that restrict local audio or storage, serve the folder with any static HTTP server:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Controls

- **WASD / Arrow Keys:** Move
- **A / D:** Rotate the selected sextant mirror
- **Space:** Cycle/select mirrors and interact with the sextant
- **Enter:** Start or continue
- **R:** Restart the current phase
- **Esc:** Pause/resume
- **Mouse:** Click mirrors to select; drag/click their control ring to adjust. Click the beacon when ready.

## Progression

The game contains five levels and four distinct phases per level (20 phases total). Progress is saved in `localStorage`. The level-selection menu only enables levels that have been unlocked.

## Mechanics

- Align all sextant mirrors to reveal the safe sea lane.
- Avoid moving shoals.
- Time movement around pulsating acoustic dampeners.
- Stay outside sentry patrol detection ranges.
- Reach the beacon before the timer expires on timed phases.
- Detection increases from dampener exposure and sentry contact. At 100%, the phase fails.

The audio system uses the Web Audio API and is generated in the browser; no external audio files are needed.
