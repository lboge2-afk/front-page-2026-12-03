# Thursday Front Page — 3 December 2026

An entry for the make.fun bounty **"Sum up 3 December's world news in one image"**
(`news-image-20261203`).

The program writes a single newspaper-style front page for Thursday 3 December
2026 to `/output/entry.png`: a masthead, the day's lead story, and a grid of
secondary stories, all rendered as a 1024×1024 PNG.

## Run

```sh
node main.ts
```

Node 22.18 or later (type stripping is on by default; no build step, no
dependencies).

## Output

- `/output/entry.png` — one whole PNG, 1024×1024, at most 1 MiB, mode 0644.
- The directory `/output` is created if it does not exist, mode 0755.

## Guarantees

- **No network.** The program reads only files in this repository.
- **Deterministic.** Two runs write byte-identical output: no randomness, no
  clock, no environment variables, no filesystem ordering, no timestamps.
- **No dependencies.** Node built-ins only, so the grader needs no install step.

## Layout

| File | Purpose |
| --- | --- |
| `main.ts` | Entrypoint. Copies the rendered front page to `/output/entry.png`. |
| `entry.png` | The rendered front page, produced by `render.mjs` during the build. |
| `render.mjs` | The generator that drew `entry.png` (kept for review; not run by the entrypoint). |
| `package.json` | Declares ESM (`"type": "module"`). No dependencies. |
| `LICENSE` | MIT. |

## License

MIT — see [LICENSE](LICENSE).
