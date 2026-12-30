import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, test, expect } from "vitest";
import { askAgent } from "./agent.ts";

let folder: string;
beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), "agent-"));
});
afterAll(() => rmSync(folder, { recursive: true }));

const ask = (command: string, seconds = 30) =>
  askAgent({
    folder,
    prompt: "Hello",
    model: "some-model",
    tools: [],
    log: join(folder, "log"),
    command,
    minutes: seconds / 60,
  });

describe("askAgent", () => {
  test("gives a command the prompt and the model", async () => {
    const { said } = await ask('echo "$(cat) $MODEL"');
    expect(said).toBe("Hello some-model\n");
  });

  test("throws if the command fails", async () => {
    await expect(ask("echo no >&2; exit 3")).rejects.toThrow("exit 3: no");
  });

  test("stops all of a command that isn't done in time", async () => {
    const started = Date.now();
    expect(await ask("sleep 20; echo done", 0.5)).toMatchObject({ said: "" });
    expect(Date.now() - started).toBeLessThan(5000);
  });

  test("doesn't wait for what a command leaves running", async () => {
    const started = Date.now();
    expect(await ask("sleep 20 & echo done")).toMatchObject({ said: "done\n" });
    expect(Date.now() - started).toBeLessThan(5000);
  });
});
