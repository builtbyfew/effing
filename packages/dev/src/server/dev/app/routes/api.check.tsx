import type { ActionFunctionArgs } from "react-router";
import type { FnKind } from "@effing/fn";
import { validateBounds } from "@effing/fn/server";
import { check, checkRequestSchema } from "../check.server";

const KINDS: readonly string[] = ["image", "annie", "effie"];

/** `effing check`'s endpoint: checks one fn at one size (see check.server). */
export async function action({
  request,
  params,
}: ActionFunctionArgs): Promise<Response> {
  const kind = params.kind!;
  if (!KINDS.includes(kind)) {
    return Response.json({ error: `Unknown kind '${kind}'` }, { status: 404 });
  }
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ error: "Body is not JSON" }, { status: 400 });
  }
  const body = checkRequestSchema.safeParse(json);
  if (!body.success) {
    return Response.json({ error: body.error.message }, { status: 400 });
  }
  try {
    validateBounds(body.data);
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 400 },
    );
  }
  return Response.json(await check(kind as FnKind, params.fnId!, body.data));
}
