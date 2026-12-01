# Moon Postcard

[Play on GitHub Pages](https://roky777.github.io/moon-postman/)

Run `npm start` and open [the local game](http://localhost:5173/).
The repository contains the game and its local assets. GitHub Pages serves the root of `main`.

## Static hosting bundle

Run `npm run check:upload` to validate upload paths and report file and audio sizes.
Run `npm run package:upload` to create `dist/upload/games/moon-postcard/index.html` and its assets.
For a CI staging directory, pass its path with `npm run package:upload -- /path/to/staging`.
Use a fresh staging directory for each deployment. Stage all four games in the same directory if needed.
Upload the contents of the staging directory to the bucket root so the keys begin with `games/`.
