# Planet Generator — 3d.wondermayank.in/planet

Static site, no build step. Upload the `planet` folder so it is served at `https://3d.wondermayank.in/planet/`.

- Cloudflare Pages: make the repo root contain the `planet/` folder (move the rules in `planet/_headers` to the root `_headers` if you host other things there).
- Local test: from the folder that contains `planet/`, run `python3 -m http.server`, then open `http://localhost:8000/planet/` (ES modules need http, not file://).
- Share links look like `/planet/?seed=Sakura-Bloom-7&st=sakura` and hold every slider.
- After editing any file, bump `VERSION` in `planet/sw.js` so installed apps refresh.

by Wondermayank (https://wondermayank.in)
