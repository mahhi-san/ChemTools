import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "node_modules", "jsme-editor");
const entrypoint = join(source, "jsme.nocache.js");
const publicDirectory = join(root, "public");
const destination = join(publicDirectory, "jsme");

if (!existsSync(entrypoint)) {
  throw new Error("JSME static assets are missing. Run npm install before starting the app.");
}

mkdirSync(publicDirectory, { recursive: true });
rmSync(destination, { recursive: true, force: true });
cpSync(source, destination, { recursive: true });

console.log("Copied JSME static assets to public/jsme.");
