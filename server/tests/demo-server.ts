import { spawn } from "node:child_process";
import { once } from "node:events";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
export async function startDemo(env: NodeJS.ProcessEnv = {}) {
  const child = spawn(process.execPath, ["--import", "tsx", resolve(root, "server/src/index.ts")], {
    cwd: root, env: { ...process.env, ...env, HOST: "127.0.0.1", PORT: "0", NODE_ENV: "development", MOCK_MODE: "true" },
    stdio: ["ignore", "pipe", "pipe"], windowsHide: true,
  });
  const closed = once(child, "close");
  const lines = createInterface({ input: child.stdout });
  let errors = "";
  child.stderr.on("data", chunk => { errors = (errors + chunk).slice(-2000); });
  const timer = setTimeout(() => child.kill(), 60_000);
  try {
    for await (const line of lines) {
      if (!line.startsWith("{")) continue;
      const event = JSON.parse(line);
      if (event.event === "ready") {
        child.stdout.resume();
        return {
          url: "http://127.0.0.1:" + event.port,
          async stop() {
            child.kill();
            await closed;
          },
        };
      }
    }
    throw Error("Demo server exited before listening. " + errors);
  } finally {
    clearTimeout(timer);
    lines.close();
  }
}
