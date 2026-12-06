# rpg-engine

A web game in the spirit of pen-and-paper RPGs; the core is a reusable
framework into which universes and scenarios are plugged. `README.md` and
`docs/` describe the design; this file holds the working rules.

## Layout

- `packages/core`: the engine as a pure TS library, no UI dependency.
- `apps/game`: the Angular application (standalone components, signals).
- `content/universes`, `content/campaigns`: rule sets and scenarios as YAML validated by Zod schemas (`npm run content:validate`, `content/manifest.json` lists them).
- `tools/narrator-tts`: CLI generating the narrator's audio files.

## Workflow

- Code, docs and commit messages in English; game content is localizable.
- `npm test` and `npm run typecheck` before declaring work done; `npm run content:validate` after touching content.
- The dev server is `npm start` on port 4200 (launch config `game`).
- Commit only when asked.

## Design bible

The visual, UX and audio rules live in `docs/design-bible/` (framework: `docs/design-bible/framework`,
a submodule; run `git submodule update --init` after a fresh clone or worktree). The bible has two
layers: the engine layer (`docs/design-bible/`: layout, behaviour, input, accessibility, asset types,
production) and one skin per universe (`docs/design-bible/universes/<id>/`: style, colour, icons,
theme, audio, canon). Read the engine README and the universe README before generating images or
sounds or designing screens. Generate images with
`docs/design-bible/framework/tools/generate.py --style-file docs/design-bible/universes/<id>/style-block.md`
plus `--ref` canon images; commit the image together with its `.gen.json`. A UI/UX pattern or asset
type the bible does not cover is decided in the bible first; if it is generic, propose it for the
framework and the sister games (see `framework/process/propagation.md`).

## Deploy

- Every push to `main` deploys to https://rpg-engine.vojtech-ruz.workers.dev through Cloudflare Workers Builds (`npm run build:web`, then `npx wrangler deploy`).
- `wrangler.jsonc` (assets-only Worker serving `apps/game/dist/game/browser`) and `.nvmrc` belong to that pipeline; keep them in step with the build output path and the Node version.
- No GitHub Pages; the old workflow was removed on purpose.
