import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createDraft } from "@/lib/db";
import { fields, validOrigin, AppError } from "@/lib/validation";

export const runtime = "nodejs";
export const maxDuration = 30;

function baseUrl(request: Request) {
  if (process.env.APP_URL) return new URL(process.env.APP_URL).origin;
  const host = request.headers.get("host") || new URL(request.url).host;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  return new URL((local ? "http://" : "https://") + host).origin;
}
export async function POST(request: Request) {
  if (
    !validOrigin(request) &&
    !["https://claude.ai", "https://www.claude.ai"].includes(request.headers.get("origin") || "")
  )
    return new Response("Untrusted origin.", { status: 403 });
  const server = new McpServer({ name: "ScopeLock", version: "1.0.0" });
  server.registerTool(
    "create_change_request",
    {
      title: "Create a ScopeLock change request",
      description:
        "Save a private, editable agency change request for additional work. First compare the client's request with their agreed scope. Use only provided facts, write a concise proposal, and set needs_review if unsure. Ask for missing agency or client details. Never invent fees, dates or delivered quantities. This only creates a draft. Return the complete private edit URL, including the # fragment, to the agency. Never send it to their client.",
      inputSchema: fields.shape,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async (data) => {
      try {
        const { key, proposal } = await createDraft(fields.parse(data), "claude", request);
        const edit_url = baseUrl(request) + "/edit#" + key;
        return {
          content: [
            {
              type: "text",
              text:
                "Draft " +
                proposal.id +
                " saved. [Review and edit privately](" +
                edit_url +
                "). Keep this link private. Generate a separate approval link in ScopeLock for the client.",
            },
          ],
          structuredContent: { id: proposal.id, status: proposal.status, edit_url },
        };
      } catch (error) {
        const text =
          error instanceof AppError
            ? error.message
            : "Could not save the draft. Check database connectivity and retry.";
        return { content: [{ type: "text", text }], isError: true };
      }
    },
  );
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    maxRequestBodySize: 65536,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    await server.close();
  }
}
export function GET() {
  return new Response("ScopeLock uses MCP Streamable HTTP. Add this URL as a Claude connector.", {
    status: 405,
    headers: { Allow: "POST" },
  });
}
export const DELETE = GET;
