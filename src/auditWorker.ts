import { analyzeOfficialExport } from "./auditParser";
import type { AuditPlatform } from "./schema";

type WorkerRequest = {
  files: string[];
  platform?: AuditPlatform;
  year?: number;
};

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  try {
    const parsedFiles = e.data.files.map((raw) => JSON.parse(raw));
    const result = analyzeOfficialExport(parsedFiles, e.data.platform, e.data.year);
    self.postMessage(result);
  } catch (err) {
    self.postMessage({
      ok: false,
      error: err instanceof Error ? `Could not parse JSON file (${err.message}).` : "Could not parse JSON file.",
    });
  }
};
