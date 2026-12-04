# rpg-engine (working title)

A web game in the spirit of pen-and-paper RPGs: a "better gamebook" with a small
party, investigation, skill checks, turn-based combat and a narrator voice. The
core is a reusable framework into which universes (rule and content sets) and
scenarios are plugged.

Specification and analysis: [docs/spec.md](docs/spec.md)

## Planned stack

- TypeScript, Angular (UI), game core as a pure TS library with no UI dependency
- Angular CLI (esbuild + Vite), Vitest
- Zod for content schemas and validation
- No backend for now, saves live in the browser
- AI-generated content, images and narration (text-to-speech) as separate tools

## Language

Code, documentation and commit messages are in English. Game content is
localizable; the first content is in Czech.
