import { config } from "dotenv";
import { resolve, basename } from "node:path";
export const root =
  basename(process.cwd()) === "server" ? resolve("..") : process.cwd();
config({ path: resolve(root, ".env"), quiet: true });
export const demo = process.env.MOCK_MODE === "true";
if (demo && process.env.NODE_ENV !== "development")
  throw Error("MOCK_MODE requires NODE_ENV=development. Run npm run demo.");
