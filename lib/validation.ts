import { z } from "zod";
const text = (n: number) => z.string().trim().min(1).max(n);
const count = z.number().int().min(0).max(1000000).nullable().default(null);
export const fields = z
  .object({
    agency: text(90).describe("Agency name given by user."),
    client: text(100).describe("Client name."),
    title: text(120).describe("Short change request title."),
    description: text(1400).describe(
      "Deliverables shown to the client. No quoted prices or dates here.",
    ),
    original_request: text(1600).describe("Original client ask. Private to agency."),
    agreement: text(400).describe(
      "Client-safe description of the included scope, e.g. 4 reels per month. Never paste private contract text.",
    ),
    scope_reason: text(500).describe(
      "Internal explanation of what exceeds the included scope or is unclear.",
    ),
    unit: text(35).default("items").describe("Plural deliverable unit such as reels."),
    included: count.describe("Number included under agreement when stated. Otherwise omit."),
    delivered: count.describe("Number already delivered when stated. Otherwise omit."),
    extra: text(120).describe("Requested extra item and quantity, e.g. 1 Instagram reel."),
    amount_inr: z
      .number()
      .finite()
      .positive()
      .max(99999999.99)
      .refine((v) => Math.abs(Math.round(v * 100) - v * 100) < 0.00001, "Use at most two decimals.")
      .nullable()
      .default(null)
      .describe("Confirmed INR fee in rupees. Omit if unknown. Never guess."),
    delivery_date: z
      .union([z.iso.date(), z.literal("")])
      .default("")
      .describe("Delivery date as YYYY-MM-DD. Omit if unknown."),
    message: text(1000).describe(
      "Friendly client-facing explanation, omit price and date because the agency can edit them.",
    ),
    needs_review: z
      .boolean()
      .default(true)
      .describe("Only set to false when the supplied agreement clearly excludes this work."),
  })
  .strict();

export const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), fields }),
  z.object({ action: z.literal("owner") }),
  z.object({ action: z.literal("view") }),
  z.object({
    action: z.literal("update"),
    fields,
    version: z.number().int().positive(),
    share: z.boolean(),
  }),
  z.object({ action: z.literal("revoke"), version: z.number().int().positive() }),
  z.object({
    action: z.literal("decide"),
    version: z.number().int().positive(),
    decision: z.enum(["approved", "declined"]),
  }),
]);
export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export async function jsonBody(request: Request) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
    throw new AppError("Use JSON.", 415);
  const r = request.body?.getReader();
  if (!r) throw new AppError("Missing body.");
  const bytes = [];
  let size = 0;
  while (true) {
    const { done, value } = await r.read();
    if (done) break;
    size += value.byteLength;
    if (size > 65536) {
      await r.cancel();
      throw new AppError("Request too large.", 413);
    }
    bytes.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(bytes).toString("utf8"));
  } catch {
    throw new AppError("Invalid JSON.");
  }
}
export function validOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const u = new URL(origin);
    return (
      u.host === request.headers.get("host") ||
      u.origin === process.env.APP_URL ||
      (!!process.env.CODEX_PREVIEW_HOST && u.host === process.env.CODEX_PREVIEW_HOST)
    );
  } catch {
    return false;
  }
}
