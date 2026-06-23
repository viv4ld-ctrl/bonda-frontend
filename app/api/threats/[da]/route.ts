// =============================================================================
// DEV-ONLY threat-model authoring endpoint.
// Writes the edited threat list back to lib/data/{da}-threats.json on disk so
// the in-browser dev edit mode can persist removes/edits to the repo file.
// HARD-GUARDED to non-production: returns 403 under `next build`/`next start`.
// Never expose this in a deployed environment — it writes files from request body.
// =============================================================================
import type { NextRequest } from "next/server";
import { writeFile } from "node:fs/promises";
import path from "node:path";

const ALLOWED_DA = new Set(["eigenda", "celestia"]);

type ThreatLike = { SID?: unknown };

export async function POST(req: NextRequest, { params }: { params: { da: string } }) {
  if (process.env.NODE_ENV === "production") {
    return Response.json({ error: "disabled in production" }, { status: 403 });
  }
  const da = params.da;
  if (!ALLOWED_DA.has(da)) {
    return Response.json({ error: `unknown da: ${da}` }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }

  if (
    !Array.isArray(body) ||
    !body.every((t) => t && typeof (t as ThreatLike).SID === "string")
  ) {
    return Response.json(
      { error: "expected an array of threats, each with a string SID" },
      { status: 400 }
    );
  }

  const rel = path.join("lib", "data", `${da}-threats.json`);
  const file = path.join(process.cwd(), rel);
  await writeFile(file, JSON.stringify(body, null, 2) + "\n", "utf8");

  return Response.json({ ok: true, path: rel, count: body.length });
}
