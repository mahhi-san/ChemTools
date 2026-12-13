import { cpSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "node_modules", "ketcher-react", "dist");
const publicDirectory = join(root, "public");
const destination = join(publicDirectory, "ketcher-assets");

if (!existsSync(source)) {
  throw new Error("Ketcher static assets are missing. Run npm install before starting the app.");
}
mkdirSync(publicDirectory, { recursive: true });
cpSync(source, destination, { recursive: true, force: true });
