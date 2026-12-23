"use client";
import { useEffect, useState, useRef } from "react";
import {
  CircleCheck,
  ExternalLink,
  Link2,
  LoaderCircle,
  LockKeyhole,
  MessageSquareText,
  Plug,
  Save,
  Sparkles,
  Unlink,
  FlaskConical,
} from "lucide-react";
import {
  type Draft,
  type Proposal,
  sample,
  money,
  dateLabel,
  shareError,
  indiaToday,
} from "@/lib/model";
import {
  api,
  errorText,
  useHash,
  Setup,
  Dialog,
  initials,
  Notice,
  Logo,
  CopyButton,
  Waiting,
  Receipt,
} from "./Shared";
import { Context, type Patch } from "./Context";

function Share({
  url,
  p,
  withdraw,
  busy,
}: {
  url: string;
  p: Proposal;
  withdraw: () => void;
  busy: boolean;
}) {
  const [confirm, setConfirm] = useState(false);
  const f = p.fields;
  const msg =
    "Hi " +
    f.client +
    ", " +
    f.message +
    "\n\n" +
    f.extra +
    " · " +
    money(f.amount_inr) +
    " · " +
    dateLabel(f.delivery_date) +
    "\nPlease review and approve or decline here:\n" +
    url;
  return (
    <div className="share">
      <div className="sharetitle">
        <CircleCheck size={18} />
        Your approval link is ready
      </div>
      <p>Send this link to your client. Anyone with it can respond once.</p>
      <div className="copyrow">
        <input
          aria-label="Client approval link"
          readOnly
          onFocus={(e) => e.target.select()}
          value={url}
        />
        <CopyButton className="primary" value={url} />
      </div>
      <div className="sharetools">
        <CopyButton
          className="textbtn"
          value={msg}
          icon={<MessageSquareText size={15} />}
          label="Copy message & link"
        />
        <a className="textbtn" target="_blank" rel="noreferrer" href={url}>
          Open client view
          <ExternalLink size={14} />
        </a>
        <button className="textbtn subtle" type="button" onClick={() => setConfirm(true)}>
          <Unlink size={14} />
          Withdraw link
        </button>
      </div>
      {confirm && (
        <Dialog close={() => setConfirm(false)} title="Withdraw approval link?">
          <p>The current link will stop working. You can edit this draft and generate a new link.</p>
          <div className="dialogactions">
            <button type="button" onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <button
              className="danger"
              type="button"
              disabled={busy}
              onClick={() => {
                setConfirm(false);
                withdraw();
              }}
            >
              Withdraw and edit
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function Details({ f, patch, locked }: { f: Draft; patch: Patch; locked: boolean }) {
  return (
    <fieldset disabled={locked} className="fields">
      <div className="split">
        <label>
          Client name
          <input
            required
            value={f.client}
            maxLength={100}
            onChange={(e) => patch({ client: e.target.value })}
          />
        </label>
        <label>
          Request title
          <input
            required
            value={f.title}
            maxLength={120}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>
      </div>
      <label>
        Work description
        <textarea
          required
          rows={3}
          value={f.description}
          maxLength={1400}
          onChange={(e) => patch({ description: e.target.value })}
        />
      </label>
      <div className="split">
        <label>
          Additional fee
          <span className="amount">
            <span>₹</span>
            <input
              aria-label="Additional fee"
              type="number"
              step="0.01"
              min="0.01"
              max="99999999.99"
              inputMode="decimal"
              placeholder="Enter fee"
              value={f.amount_inr ?? ""}
              onChange={(e) =>
                patch({ amount_inr: e.target.value === "" ? null : Number(e.target.value) })
              }
            />
          </span>
        </label>
        <label>
          Delivery date
          <input
            aria-label="Delivery date"
            type="date"
            value={f.delivery_date}
            min={locked ? undefined : indiaToday()}
            onChange={(e) => patch({ delivery_date: e.target.value })}
          />
        </label>
      </div>
      <label>
        Message to client
        <textarea
          required
          rows={3}
          value={f.message}
          maxLength={1000}
          onChange={(e) => patch({ message: e.target.value })}
        />
      </label>
    </fieldset>
  );
}

function Body({ home, token }: { home: boolean; token: string }) {
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [setup, setSetup] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [dirty, setDirty] = useState(false);
  const [feedback, setFeedback] = useState("");
  const current = useRef(false);
  const [key, setKey] = useState(token);
  useEffect(() => {
    let active = true;
    if (home)
      setProposal({
        id: "Sample",
        fields: sample(),
        source: "web",
        version: 0,
        status: "draft",
        decidedAt: null,
      });
    else
      api<Proposal>({ action: "owner" }, token)
        .then((p) => {
          if (active) setProposal(p);
        })
        .catch((e) => {
          if (active) setError(errorText(e));
        });
    return () => {
      active = false;
    };
  }, [home, token]);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (proposal?.status !== "pending") return;
    let active = true,
      fetching = false;
    const sync = async () => {
      if (document.hidden || fetching || current.current) return;
      fetching = true;
      try {
        const p = await api<Proposal>({ action: "owner" }, key);
        if (active && !current.current) {
          setProposal((old) => (old && old.version > p.version ? old : p));
          setError("");
        }
      } catch {
        if (active) setError("Couldn’t refresh the status. Retrying automatically.");
      } finally {
        fetching = false;
      }
    };
    const timer = setInterval(sync, 6000);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [proposal?.status, key]);

  async function save(mode: "save" | "share" | "revoke") {
    if (!proposal || current.current) return;
    if (mode === "share" && shareError(proposal.fields)) {
      setError(shareError(proposal.fields));
      if (proposal.fields.needs_review)
        document.querySelector(".warning")?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    current.current = true;
    setError("");
    setBusy(mode);
    setFeedback("");
    try {
      let p = proposal,
        secret = key;
      if (!secret) {
        const created = await api<{ key: string; proposal: Proposal }>({
          action: "create",
          fields: p.fields,
        });
        secret = created.key;
        p = created.proposal;
        setKey(secret);
        setProposal(p);
        setDirty(false);
        window.history.replaceState(null, "", "/edit#" + secret);
      } else if (mode === "revoke") {
        p = await api<Proposal>({ action: "revoke", version: p.version }, secret);
      }
      if (mode === "share" || (mode === "save" && key)) {
        p = await api<Proposal>(
          { action: "update", version: p.version, fields: p.fields, share: mode === "share" },
          secret,
        );
      }
      setProposal(p);
      setDirty(false);
      setFeedback(mode === "save" ? "Draft saved" : mode === "revoke" ? "Link withdrawn" : "");
      if (mode === "share")
        requestAnimationFrame(() =>
          document.querySelector(".share")?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
        );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy("");
      current.current = false;
    }
  }
  const patch: Patch = (values) => {
    if (!proposal || current.current || proposal.status !== "draft") return;
    setProposal({ ...proposal, fields: { ...proposal.fields, ...values } });
    setDirty(true);
    setFeedback("");
    setError("");
  };
  const f = proposal?.fields;
  const locked = proposal?.status !== "draft";
  const link = proposal?.shareKey ? location.origin + "/r#" + proposal.shareKey : "";
  return (
    <>
      <header className="top">
        <div className="container">
          <Logo />
          <div className="identity">
            <button className="setup" type="button" onClick={() => setSetup(true)}>
              <Plug size={15} />
              Claude setup
            </button>
            {f && (
              <div className="agency">
                <span>{f.agency}</span>
                <b>{initials(f.agency)}</b>
              </div>
            )}
          </div>
        </div>
      </header>
      {setup && <Setup close={() => setSetup(false)} />}
      {!proposal || !f ? (
        <Waiting error={error} />
      ) : (
        <main className="container editor">
          <div className="headline">
            <div>
              <h1>
                {!locked
                  ? "Review change request"
                  : proposal.status === "pending"
                    ? "Awaiting client approval"
                    : "Change request " + proposal.status}
              </h1>
              <p>
                {!locked
                  ? "Review the details before sharing them with your client."
                  : proposal.status === "pending"
                    ? "Share the approval link below. This page updates when your client responds."
                    : "The decision is saved. This version is now read only."}
              </p>
            </div>
            {key && (
              <CopyButton
                className="owner-copy"
                label={locked ? "Copy agency-only link" : "Copy private edit link"}
                icon={<LockKeyhole size={14} />}
                value={location.origin + "/edit#" + key}
              />
            )}
          </div>
          <div className="metadata">
            {key && <code>{proposal.id}</code>}
            <span className={"badge " + proposal.status}>
              <i />
              {proposal.status === "pending" ? "Pending approval" : proposal.status}
            </span>
            {proposal.source === "claude" ? (
              <span>
                <Sparkles size={14} />
                Created via Claude
              </span>
            ) : !key ? (
              <span>
                <FlaskConical size={14} />
                Sample request
              </span>
            ) : (
              <span>Created in ScopeLock</span>
            )}
            {dirty && <span>Unsaved changes</span>}
            {feedback && (
              <span className="saved" role="status">
                <CircleCheck size={14} />
                {feedback}
              </span>
            )}
          </div>
          <form
            className="columns"
            onSubmit={(e) => {
              e.preventDefault();
              if (!locked) save("save");
            }}
          >
            <Context f={f} patch={patch} locked={locked} />
            <section className="panel proposal">
              <div className="paneltitle">
                <h2>Proposal details</h2>
                {locked && (
                  <span className="private">
                    <LockKeyhole size={12} />
                    Read only
                  </span>
                )}
              </div>
              {proposal.status === "pending" && (
                <Share url={link} p={proposal} withdraw={() => save("revoke")} busy={!!busy} />
              )}
              {proposal.decidedAt && <Receipt agency status={proposal.status} at={proposal.decidedAt} />}
              <Details f={f} patch={patch} locked={locked || !!busy} />
              <section className="summary">
                <h3>Commercial summary</h3>
                <div className="summary-grid">
                  <div>
                    <small>Additional work</small>
                    <strong>{f.extra}</strong>
                  </div>
                  <div>
                    <small>Additional fee</small>
                    <strong className="price">{money(f.amount_inr)}</strong>
                  </div>
                  <div>
                    <small>Delivery date</small>
                    <strong>{dateLabel(f.delivery_date)}</strong>
                  </div>
                </div>
              </section>
              <Notice error={error} />
              {!locked && (
                <div className="actions">
                  <p>
                    {feedback === "Draft saved"
                      ? "Save your private edit link to return later."
                      : "Nothing will be shared until you send the link."}
                  </p>
                  <div>
                    <button disabled={!!busy} type="submit">
                      {busy === "save" ? (
                        <LoaderCircle className="spin" size={15} />
                      ) : (
                        <Save size={15} />
                      )}
                      Save draft
                    </button>
                    <button
                      type="button"
                      disabled={!!busy}
                      className="primary"
                      onClick={() => save("share")}
                    >
                      {busy === "share" ? (
                        <LoaderCircle className="spin" size={16} />
                      ) : (
                        <Link2 size={16} />
                      )}
                      Generate approval link
                    </button>
                  </div>
                </div>
              )}
            </section>
          </form>
        </main>
      )}
    </>
  );
}
export default function Editor({ home = false }: { home?: boolean }) {
  const hash = useHash();
  if (home) return <Body home token="" />;
  return hash === null ? <Waiting error="" /> : <Body key={hash} token={hash} home={false} />;
}
