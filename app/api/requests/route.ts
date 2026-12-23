import { bearer, createDraft, decide, read, revoke, update } from "@/lib/db";
import { input, AppError, jsonBody, validOrigin } from "@/lib/validation";

export const runtime = "nodejs";
const send = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
export async function POST(request: Request) {
  try {
    if (!validOrigin(request)) throw new AppError("Untrusted origin.", 403);
    const parsed = input.safeParse(await jsonBody(request));
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const name = issue.path.map(String).at(-1)?.replaceAll("_", " ") || "entry";
      throw new AppError("Please check " + name + ". " + issue.message);
    }
    const data = parsed.data;
    if (data.action === "create") return send(await createDraft(data.fields, "web", request), 201);
    const key = bearer(request);
    switch (data.action) {
      case "owner":
        return send(await read(key, true));
      case "view":
        return send(await read(key, false));
      case "update":
        return send(await update(key, data.version, data.fields, data.share));
      case "revoke":
        return send(await revoke(key, data.version));
      case "decide":
        return send(await decide(key, data.version, data.decision));
    }
  } catch (error) {
    if (error instanceof AppError) return send({ error: error.message }, error.status);
    console.error("Request storage error", (error as { code?: string }).code);
    return send({ error: "Storage is unavailable. Check the database connection and retry." }, 503);
  }
}
