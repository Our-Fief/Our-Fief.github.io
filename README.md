# ourfief.com

Static site: no build step. GitHub Pages serves this folder as it is.

Preview it with `python -m http.server 8742`, then open http://127.0.0.1:8742.

## Add a game
1. `data/projects.json`: add the game's facts. The map's card and the bar under the map read these.
2. `data/universe.json`: add a world to a galaxy, or add a galaxy. `wide` and `tall` place a galaxy on
   desktop and phone screens (-1 to 1 from the centre). `look` picks a planet from `scripts/planet.js`.
3. `worlds/`: copy a page, change its text, and add its colours to `css/world.css`.
4. `index.html`: add its panel to the Games section.
5. Add it to the footer list on every page.

## Hide a game
Undo all five steps, and remove its images from `assets/`. Anything left in this folder is public once it is pushed.

## Names
Galaxies and worlds are named from their own stories. A place without a story yet stays "Unnamed".
Game titles are never used as place names.
