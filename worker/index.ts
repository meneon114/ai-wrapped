import { onRequest } from "../functions/api/[[route]]";

type WorkerEnv = Parameters<typeof onRequest>[0]["env"] & {
  ASSETS?: { fetch: (req: Request) => Promise<Response> };
};

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/") && url.pathname !== "/api" && env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    const trimmed = url.pathname.replace(/^\/api\/?/, "").replace(/^\/+|\/+$/g, "");
    const route = trimmed ? trimmed.split("/") : [];
    return onRequest({
      request: request as Parameters<typeof onRequest>[0]["request"],
      env,
      params: { route },
    });
  },
};
