import type { LoaderFunctionArgs } from "react-router";
import { fnModule, effieResponse } from "@effing/fn";
import { ensureFnRuntime } from "../fn.server";
import { parseBoundsFromUrl } from "../urls.server";
import { previewProps, variantFromUrl } from "../preview-props.server";

export async function loader({
  request,
  params,
}: LoaderFunctionArgs): Promise<Response> {
  ensureFnRuntime();
  const effieId = params.effieId!;
  const mod = await fnModule("effie", effieId);
  const { parsed } = previewProps(
    "effie",
    effieId,
    mod,
    variantFromUrl(request.url),
  );
  const effie = await mod.runner({
    props: parsed,
    bounds: parseBoundsFromUrl(request.url),
  });
  return effieResponse(effie, {
    cacheControl:
      process.env.NODE_ENV !== "production" ? "no-store" : undefined,
  });
}
