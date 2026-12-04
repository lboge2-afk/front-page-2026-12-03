import { mkdirSync, copyFileSync, chmodSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
mkdirSync("/output", { recursive: true });
chmodSync("/output", 0o755);
copyFileSync(join(here, "entry.png"), "/output/entry.png");
chmodSync("/output/entry.png", 0o644);
