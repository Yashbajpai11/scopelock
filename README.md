# ScopeLock

Get a client decision on additional work before starting it. The agency reviews the scope, fee and due date. The client receives a separate, mobile-friendly link and can approve or decline once.

**[Start here · Vercel + Claude in Hinglish](./START-HERE.md)**

## What runs where

- The customer's Claude compares the supplied agreement with the incoming request and writes the proposed change through one MCP tool, `create_change_request`.
- ScopeLock validates, stores and displays the draft. The agency alone generates or withdraws the client link. ScopeLock records a decision and shows its timestamp. There are no model calls, AI credentials or payment processing in the app.
- The homepage uses a sample draft for a quick manual walkthrough. For the assignment demo, start in Claude and open the private URL from the tool result.

## Deployment

Deploy this folder as a Next.js app on Vercel with Node.js 24.x. Connect a dedicated Neon Postgres database to the production project and redeploy. The integration should set a server-side `DATABASE_URL` or `POSTGRES_URL`. Use the pooled connection string with the provider's TLS options. The DB role needs permission to create tables on first use. Schema setup runs automatically. Optional `APP_URL` pins the production origin in links returned by the MCP server.

A single public HTTPS origin serves the app and MCP. The production origin must be reachable without a Vercel sign-in wall. In Claude, open Connectors, add a custom connector named ScopeLock, and paste the full production URL ending in `/api/mcp`. Enable it in a chat. The app's **Claude setup** button copies the URL and a complete example prompt.

## Local development and verification

Use Node.js 24.x with npm. For local testing with no database variable, the server uses a persistent SQLite file at `.data/scopelock.sqlite`. Vercel requires a hosted database. Never commit credentials or the local SQLite file.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. To check a production build, stop the development server and run the following commands.

```sh
npm run build
npm start
```

Run `npm test` in a second terminal. This creates sample records through the official MCP TypeScript client and the web API, so use an isolated test database. Set `BASE_URL` to the origin if using a different port. `npm run check` checks TypeScript. The smoke test checks discovery, draft persistence, role separation, validation, changed fees, link withdrawal, decisions and conflicting writes.

## Interface and storage

| Address | Purpose |
| --- | --- |
| `/` | Start with an editable sample |
| `/edit#…` | Private agency link returned by MCP |
| `/r#…` | Client's single-decision link |
| `/api/mcp` | Stateless MCP Streamable HTTP over POST |
| `/api/requests` | JSON actions for the editor and client page |

Opening the MCP address as an ordinary webpage returns HTTP 405 by design. The connector uses POST. The tool has no read, publish or approval capability. It returns a private `edit_url` and request ID. The original ask and internal note are excluded from the client response. The agency still needs to review the client-visible copy and scope before sharing.

The database creates `scopelock_requests` and `scopelock_limits`. Updates use status and version conditions in SQL. Only one competing decision or withdrawal can succeed. Reissuing a link invalidates the old one. Decisions persist after the browser closes. Dates, currency and response times target India.

## Demo boundaries

This is a no-login assignment MVP. Use fictional client details. The private link grants full owner access. Keep it and the Claude conversation private. Anyone with the client link can respond until the first decision or withdrawal. Possession of a link does not verify the signer's identity. No funds move. Links and saved requests remain until withdrawn where allowed or removed by the database operator. The creation endpoints have a basic hourly limit. Before real customer use, add authenticated workspaces, verified approvers, a retention policy and provider-level abuse controls.

