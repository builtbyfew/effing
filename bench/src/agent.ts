import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";

export type AgentRun = {
  /** What the agent said last. */
  said: string;
  dollars?: number;
  turns?: number;
  seconds: number;
};

type Ask = {
  /** Where the agent works. */
  folder: string;
  prompt: string;
  model: string;
  tools: string[];
  /** Where to keep everything it did. */
  log: string;
  /**
   * A shell command to run instead of Claude Code. It gets the prompt on its
   * stdin and the model as $MODEL, and what it prints is what the agent said.
   */
  command?: string;
  minutes: number;
};

/**
 * Has an agent do something. One that isn't done in time is stopped, and has
 * said nothing. A run that breaks off throws: that says nothing about what the
 * agent can do.
 */
export async function askAgent(ask: Ask): Promise<AgentRun> {
  const { folder, prompt, model, tools, log, command, minutes } = ask;
  const started = Date.now();
  // Nothing of whoever runs this: no settings, memory or MCP servers
  const claude = [
    ...["--print", "--model", model, "--output-format", "stream-json"],
    ...["--verbose", "--no-session-persistence", "--strict-mcp-config"],
    ...["--setting-sources", "project"],
    ...["--tools", tools.join(","), "--allowedTools", tools.join(",")],
  ];
  // Detached, so that what it starts is in a group with it, to stop as one
  const child = command
    ? spawn(command, {
        cwd: folder,
        shell: true,
        env: { ...process.env, MODEL: model },
        detached: true,
      })
    : spawn("claude", claude, { cwd: folder, detached: true });
  const stop = () => {
    try {
      if (child.pid) process.kill(-child.pid, "SIGKILL");
    } catch {
      // Nothing of it is running anymore
    }
  };
  process.on("exit", stop);

  const output: Buffer[] = [];
  const errors: Buffer[] = [];
  child.stdout.on("data", (data: Buffer) => output.push(data));
  child.stderr.on("data", (data: Buffer) => errors.push(data));
  child.stdin.on("error", () => {}); // it may not read it
  child.stdin.end(prompt);

  let isLate = false;
  const timer = setTimeout(() => {
    isLate = true;
    stop();
  }, minutes * 60_000);
  const code = await new Promise<number | null>((resolve, reject) => {
    child.on("error", reject);
    // What it left running, such as a dev server, would keep it from closing
    child.on("exit", stop);
    child.on("close", resolve);
  }).finally(() => {
    clearTimeout(timer);
    process.off("exit", stop);
  });

  const printed = Buffer.concat(output).toString();
  writeFileSync(log, printed);
  const seconds = Math.round((Date.now() - started) / 1000);
  if (isLate) return { said: "", seconds };
  const last = printed.trimEnd().split("\n").at(-1) ?? "";
  if (code !== 0) {
    throw new Error(
      `exit ${code}: ${Buffer.concat(errors)}${last.slice(0, 1000)}`,
    );
  }
  if (command) return { said: printed, seconds };

  const result = JSON.parse(last) as {
    type: string;
    is_error: boolean;
    result?: string;
    total_cost_usd: number;
    num_turns: number;
  };
  if (result.type !== "result" || result.is_error) {
    throw new Error(last.slice(0, 1000));
  }
  return {
    said: result.result ?? "",
    dollars: result.total_cost_usd,
    turns: result.num_turns,
    seconds,
  };
}
