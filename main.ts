// Entrypoint: place the committed entry.png into the output directory.
//
// Runs under Node 22 type-stripping: only node: builtins, no network,
// no dates, no randomness. The output is a byte-for-byte copy of the
// entry.png sitting next to this file, so two runs produce identical bytes.
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Resolve the image from this file's own location, never from the
// working directory (the grader runs with cwd "/" while the repo lives
// in a different directory).
const here = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(here, "entry.png");

// The output directory is provided by the grader; fall back to /output.
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const targetPath = join(outDir, "entry.png");

const png = readFileSync(sourcePath);

// writeFileSync creates a fresh file (the repo copy is read-only, so a
// mode-preserving copy would stay unwritable); then set exactly the
// mode the entry needs on the written file only. The output directory
// itself is never created, removed, or chmodded here — it already exists
// and is already writable.
writeFileSync(targetPath, png);
chmodSync(targetPath, 0o644);
