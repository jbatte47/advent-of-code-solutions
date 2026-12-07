export type AttemptStatus = "completed" | "failed" | "timed_out" | "spawn_error";

export type AttemptRecord = {
  id: string;
  year: number;
  day: number;
  part: number;
  dataset: string;
  datasetContent: string;
  datasetBytes: number;
  datasetSha256: string;
  command: string;
  executable: string;
  args: string[];
  workingDirectory: string;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  status: AttemptStatus;
  exitCode: number | null;
  signal: string | null;
  timedOut: boolean;
  spawnError?: string;
  stdout: string;
  stderr: string;
};

export type AttemptSummary = Omit<AttemptRecord, "stdout" | "stderr" | "datasetContent"> & {
  stdoutBytes: number;
  stderrBytes: number;
};

export function summarizeAttempt(attempt: AttemptRecord): AttemptSummary {
  const { stdout, stderr, datasetContent: _datasetContent, ...metadata } = attempt;
  return {
    ...metadata,
    stdoutBytes: new TextEncoder().encode(stdout).byteLength,
    stderrBytes: new TextEncoder().encode(stderr).byteLength,
  };
}

export function isAttemptId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
