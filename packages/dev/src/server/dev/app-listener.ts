import type http from "node:http";
import { createRequestListener } from "@react-router/node";
import type { ServerBuild } from "react-router";
import { servingRequest } from "../../check/report";

/**
 * The dev app's request listener, on this thread or an app worker's.
 *
 * Before 7.18.6, React Router's listener streamed a response's body without
 * catching its errors, so an fn that fails once its response has started (an
 * annie that throws after its first frame) would reject unhandled, and stop
 * the dev server or the app worker along with every other request it serves.
 * Since 7.18.6 the listener catches such an error itself: it logs it (without
 * the request URL) and aborts the response, or sends a 500 if no headers went
 * out yet. This wrapper is now only a safety net in case the listener ever
 * rejects again, so the client still sees a failure rather than a clean,
 * truncated end.
 */
export function createAppListener(build: ServerBuild): http.RequestListener {
  const listener = createRequestListener({ build, mode: "development" });
  return async (req, res) => {
    try {
      // Typed as returning void, but it's an async function. Fn runs report
      // the request they serve (see reportingFnLoader).
      await servingRequest(req.url, () => listener(req, res));
    } catch (err) {
      console.error(`Failed to serve ${req.url}:`, err);
      if (res.closed) return;
      if (res.headersSent) {
        res.destroy();
        return;
      }
      res.statusCode = 500;
      res.end();
    }
  };
}
