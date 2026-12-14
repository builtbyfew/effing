import type { LoaderFunctionArgs } from "react-router";
import { fnModule, annieResponse } from "@effing/fn";
import { ensureFnRuntime } from "../fn.server";
import { parseBoundsFromUrl } from "../urls.server";
import { previewProps, variantFromUrl } from "../preview-props.server";

export async function loader({
  request,
  params,
}: LoaderFunctionArgs): Promise<Response> {
  ensureFnRuntime();
  const annieId = params.annieId!;
  const mod = await fnModule("annie", annieId);
  const { parsed } = previewProps(
    "annie",
    annieId,
    mod,
    variantFromUrl(request.url),
  );
  const frames = mod.runner({
    props: parsed,
    bounds: parseBoundsFromUrl(request.url),
  });
  return annieResponse(frames, {
    signal: request.signal,
    filename: annieId,
    cacheControl:
      process.env.NODE_ENV !== "production" ? "no-store" : undefined,
  });
}
