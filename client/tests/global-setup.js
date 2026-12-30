// Loads the made-up data, then signs in once as each role and saves the cookies.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { request } from "@playwright/test";
import { AUTH, ACCOUNTS } from "./helpers.js";

export default async function globalSetup(config) {
  const serverDir = fileURLToPath(new URL("../../server", import.meta.url));
  execFileSync(process.execPath, ["tests/uiSeed.js"], { cwd: serverDir, stdio: "inherit" });

  const { baseURL } = config.projects[0].use;
  for (const [role, account] of Object.entries(ACCOUNTS)) {
    const context = await request.newContext({ baseURL });
    const response = await context.post("/api/auth/login", { data: account });
    if (!response.ok()) throw new Error(`Could not sign in as ${role}: ${response.status()}`);
    await context.storageState({ path: AUTH[role] });
    await context.dispose();
  }
}
