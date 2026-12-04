// Entrypoint for the "Thursday 3 December 2026" front-page entry.
//
// The newspaper image itself is rendered ahead of time by render.py and
// committed to this repository as entry.png. This program only copies that
// committed image to /output/entry.png, so every run produces byte-identical
// output. It needs no network access and no third-party packages.

import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// The image committed in the repository root, next to this file.
const SOURCE_PATH = "entry.png";

// Where the competition harness expects the finished image to land.
const OUTPUT_DIR = "/output";
const DEST_PATH = join(OUTPUT_DIR, "entry.png");

// Step 1: make sure the output directory exists, with mode 0755.
mkdirSync(OUTPUT_DIR, { recursive: true });
chmodSync(OUTPUT_DIR, 0o755);

// Step 2: read the committed image and write it out unchanged, mode 0644.
const imageData = readFileSync(SOURCE_PATH);
writeFileSync(DEST_PATH, imageData);
chmodSync(DEST_PATH, 0o644);
