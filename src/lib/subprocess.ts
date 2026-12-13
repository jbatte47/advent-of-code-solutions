import { spawn, type ChildProcess } from "node:child_process";
import { StringDecoder } from "node:string_decoder";

export type ProcessResult = {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  signal: string | null;
  timedOut: boolean;
  spawnError?: string;
};

export function commandWords(command: string): string[] {
  const words = command.match(/(?:[^\s"']+|"[^\"]*"|'[^']*')+/g) ?? [];
  return words.map((word) => word.replace(/^(?:"([\s\S]*)"|'([\s\S]*)')$/, (_match, doubleQuoted, singleQuoted) => doubleQuoted ?? singleQuoted));
}

export function runSubprocess(executable: string, args: string[], cwd: string, timeoutMs = 120_000): Promise<ProcessResult> {
  return new Promise((resolve) => {
    let child: ChildProcess;
    try {
      child = spawn(executable, args, {
        cwd,
        shell: false,
        windowsHide: true,
        env: { ...process.env, FORCE_COLOR: "0" },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to start the subprocess.";
      resolve({ stdout: "", stderr: `[Harness] ${message}\n`, exitCode: null, signal: null, timedOut: false, spawnError: message });
      return;
    }

    const stdoutDecoder = new StringDecoder("utf8");
    const stderrDecoder = new StringDecoder("utf8");
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let spawnError: string | undefined;
    let settled = false;
    let forceKill: NodeJS.Timeout | undefined;
    let timeout: NodeJS.Timeout;
    const finish = (exitCode: number | null, signal: NodeJS.Signals | null = null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (forceKill) clearTimeout(forceKill);
      stdout += stdoutDecoder.end();
      stderr += stderrDecoder.end();
      resolve({ stdout, stderr, exitCode, signal, timedOut, spawnError });
    };
    timeout = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
      forceKill = setTimeout(() => child.kill("SIGKILL"), 2_000);
      forceKill.unref();
      stderr += "\n[Harness] Process exceeded the 120 second time limit.\n";
    }, timeoutMs);
    timeout.unref();

    child.stdout?.on("data", (chunk: Buffer) => { stdout += stdoutDecoder.write(chunk); });
    child.stderr?.on("data", (chunk: Buffer) => { stderr += stderrDecoder.write(chunk); });
    child.on("error", (error) => {
      spawnError = error.message;
      stderr += `[Harness] ${error.message}\n`;
      finish(null);
    });
    child.on("close", (code, signal) => finish(code, signal));
  });
}
