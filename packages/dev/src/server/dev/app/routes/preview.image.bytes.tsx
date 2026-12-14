import type { LoaderFunctionArgs } from "react-router";
import { fnModule, imageResponse } from "@effing/fn";
import { ensureFnRuntime } from "../fn.server";
import { parseBoundsFromUrl } from "../urls.server";
import { previewProps, variantFromUrl } from "../preview-props.server";

export async function loader({
  request,
  params,
}: LoaderFunctionArgs): Promise<Response> {
  ensureFnRuntime();
  const imageId = params.imageId!;
  const mod = await fnModule("image", imageId);
  const { parsed } = previewProps(
    "image",
    imageId,
    mod,
    variantFromUrl(request.url),
  );
  const buffer = await mod.runner({
    props: parsed,
    bounds: parseBoundsFromUrl(request.url),
  });
  return imageResponse(buffer, {
    cacheControl:
      process.env.NODE_ENV !== "production" ? "no-store" : undefined,
  });
}
