import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const base = (process.env.BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const client = new Client({ name: "scopelock-tests", version: "1.0.0" });
const fields = {
  agency: "Fieldnote PR",
  client: "ABC Technologies",
  title: "Additional Instagram Reel",
  description:
    "Create and edit one additional Instagram reel for the upcoming promotional sale, including transitions, background music and final export.",
  agreement: "4 Instagram reels per month",
  included: 4,
  delivered: 4,
  unit: "reels",
  extra: "1 Instagram reel",
  original_request:
    "Hey Meera, can you create one more Instagram reel for our upcoming sale? We need it by Friday.",
  scope_reason: "All four included reels have been delivered. This request is for one additional reel.",
  amount_inr: 3000,
  delivery_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  message:
    "We’d be happy to create another reel for your sale. Your monthly package covers four reels, which have already been delivered. This proposal covers the additional reel.",
  needs_review: false,
};
async function request(data, key, code = 200) {
  const resp = await fetch(base + "/api/requests", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(key ? { Authorization: "Bearer " + key } : {}) },
    body: JSON.stringify(data),
  });
  const result = await resp.json();
  assert.equal(resp.status, code, JSON.stringify([data.action, resp.status, result.error]));
  return result;
}
const update = (version, share, values = fields) => ({
  action: "update",
  version,
  share,
  fields: values,
});
const decide = (version, decision) => ({ action: "decide", version, decision });
async function draft(data) {
  const call = await client.callTool({ name: "create_change_request", arguments: data });
  if (call.isError) throw Error(call.content[0].text);
  const uri = new URL(call.structuredContent.edit_url);
  assert.equal(uri.origin, base);
  assert.equal(uri.pathname, "/edit");
  assert.match(uri.hash, /^#[\w-]{43}$/);
  return uri.hash.slice(1);
}
try {
  await client.connect(new StreamableHTTPClientTransport(new URL(base + "/api/mcp")));
  const { tools } = await client.listTools();
  assert.deepEqual(
    tools.map((t) => t.name),
    ["create_change_request"],
  );
  const secret = await draft(fields);
  const original = await request({ action: "owner" }, secret);
  assert.equal(original.source, "claude");
  assert.equal(original.status, "draft");
  assert.deepEqual(original.fields, fields);
  assert.equal(original.shareKey, undefined);
  await request({ action: "view" }, secret, 404);
  await request({ action: "owner" }, null, 401);
  console.log("PASS  MCP initialization, tool discovery, real draft creation, private owner access");
  const unknown = { ...fields };
  delete unknown.amount_inr;
  delete unknown.delivery_date;
  delete unknown.needs_review;
  const missing = await draft(unknown);
  const review = await request({ action: "owner" }, missing);
  assert.equal(review.fields.amount_inr, null);
  assert.equal(review.fields.needs_review, true);
  await request(update(1, true, review.fields), missing, 400);
  await request(update(1, true, { ...fields, delivery_date: "2020-02-18" }), missing, 400);
  await request(update(1, true, { ...fields, amount_inr: null }), missing, 400);
  await request(update(1, true, { ...fields, amount_inr: 320.555 }), missing, 400);
  await request(update(1, true, { ...fields, needs_review: true }), missing, 400);
  console.log("PASS  Missing facts, scope check, fee and date validation");
  const edited = { ...fields, amount_inr: 2500 };
  const saved = await request(update(1, false, edited), secret);
  assert.equal(saved.version, 2);
  await request(update(1, true), secret, 409);
  const shared = await request(update(2, true, edited), secret);
  await request({ action: "owner" }, shared.shareKey, 404);
  await request(update(3, false), secret, 409);
  const view = await request({ action: "view" }, shared.shareKey);
  assert.equal(view.status, "pending");
  assert.equal(view.fields.amount_inr, 2500);
  for (const forbidden of [
    "shareKey",
    "owner_hash",
    "original_request",
    "needs_review",
    "scope_reason",
    secret,
    fields.scope_reason,
    fields.original_request,
  ])
    assert.ok(!JSON.stringify(view).includes(forbidden));
  console.log("PASS  Editing, stale save prevention, fee consistency and client privacy");
  await request({ action: "revoke", version: 3 }, secret);
  await request({ action: "view" }, shared.shareKey, 404);
  const reissued = await request(update(4, true, edited), secret);
  assert.notEqual(reissued.shareKey, shared.shareKey);
  await request(decide(3, "approved"), shared.shareKey, 409);
  const final = await request(decide(5, "approved"), reissued.shareKey);
  assert.equal(final.status, "approved");
  assert.ok(final.decidedAt);
  await request(decide(5, "declined"), reissued.shareKey, 409);
  await request({ action: "revoke", version: 5 }, secret, 409);
  assert.equal((await request({ action: "owner" }, secret)).decidedAt, final.decidedAt);
  console.log("PASS  Withdrawal, reissue, approval timestamp and finality");
  const web = await request({ action: "create", fields }, null, 201);
  const shared2 = await request(update(1, true), web.key);
  assert.equal((await request(decide(2, "declined"), shared2.shareKey)).status, "declined");
  const race = await request(update(1, true), missing);
  const decisions = await Promise.all(
    ["approved", "declined"].map((decision) =>
      fetch(base + "/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + race.shareKey },
        body: JSON.stringify(decide(2, decision)),
      }),
    ),
  );
  assert.deepEqual(decisions.map((r) => r.status).sort(), [200, 409]);
  console.log("PASS  Web sample, decline and concurrent decisions");
  if (process.env.UI_FIXTURE) {
    const { writeFileSync } = await import("node:fs");
    writeFileSync(process.env.UI_FIXTURE, base + "/edit#" + (await draft(fields)), { mode: 0o600 });
  }
} finally {
  await client.close();
}
