# Thursday Front Page — 3 December 2026

An entry for the make.fun bounty **"Sum up 3 December's world news in one image"**
(`news-image-20261203`).

The program writes a single newspaper-style front page for Thursday 3 December
2026 to `/output/entry.png`: a dark masthead, a "Thursday in numbers" strip,
13 numbered stories with flat-vector editorial illustrations drawn in code
(drawings, not photos), a pinned world map, a dense "also" list of 16 more
dated stories, and a footer — all rendered as a 1024×1024 PNG.

Every story on the page happened or was first reported on Thursday 3 December
2026; each carries its source outlet and a status tag (CONFIRMED / OFFICIAL /
REPORTED / CLAIM). Text is set in real TrueType fonts (Liberation Serif for
headlines, Liberation Sans for body and labels), so it reads like a printed
newspaper.

## Run

```sh
node main.ts
```

Node 22.18 or later (type stripping is on by default; no build step, no
dependencies). To re-render the image from scratch:

```sh
python3 render.py
```

Python 3 with Pillow is needed only for the render step, not for the entry
itself — `main.ts` just copies the finished `entry.png`.

## Output

- `/output/entry.png` — one whole PNG, 1024×1024, at most 1 MiB, mode 0644.
- The directory `/output` is created if it does not exist, mode 0755.

## Guarantees

- **No network.** The program reads only files in this repository.
- **Deterministic.** Two runs write byte-identical output: no randomness, no
  clock, no environment variables, no filesystem ordering, no timestamps.
- **No dependencies at run time.** The entrypoint uses Node built-ins only,
  so the grader needs no install step.

## Layout

| File | Purpose |
| --- | --- |
| `main.ts` | Entrypoint. Copies the rendered front page to `/output/entry.png`. |
| `entry.png` | The rendered front page, produced by `render.py` during the build. |
| `render.py` | The generator that drew `entry.png` (kept for review; not run by the entrypoint). |
| `fonts/` | Liberation Serif/Sans TrueType fonts used by `render.py` (SIL Open Font License 1.1). |
| `package.json` | Declares ESM (`"type": "module"`). No dependencies. |
| `LICENSE` | MIT. |

## License

MIT — see [LICENSE](LICENSE). The fonts in `fonts/` are Liberation Fonts,
licensed under the SIL Open Font License, Version 1.1.
