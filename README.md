# Gavel to Googly

A cricket game: a 200-player auction, then a tournament of playable 3D matches.

## Run it
Open `index.html` in a browser. There is nothing to install or build. An internet connection is needed, because the 3D library (three.js r128) and the fonts load from the web.

To host it, copy every file in this folder to any static web host.

## Files
- `index.html`: page and styles
- `players.js`: the 200 players and their estimated ratings
- `physics.js`: ball flight, bounce and fielding
- `engine.js`: auction, scoring, difficulty and league rules
- `scene.js`: 3D stadium and players
- `net.js`: multiplayer rooms
- `game.js`: screens and controls

## Multiplayer
Rooms use the database and sign-in of the Claude artifact page. Outside it, only games against the computer work unless you add a backend.
