"use client";
import { useState, useEffect, useRef } from "react";
import { LockKeyhole, LoaderCircle, Check } from "lucide-react";
import { api, errorText, initials, Notice, Dialog, Receipt, Waiting, useHash } from "./Shared";
import { money, dateLabel, type PublicProposal } from "@/lib/model";
type Choice = "approved" | "declined";
function Review({ token }: { token: string }) {
  const [p, setP] = useState<PublicProposal | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [choice, setChoice] = useState<Choice | null>(null);
  const saving = useRef(false);
  useEffect(() => {
    let active = true;
    api<PublicProposal>({ action: "view" }, token)
      .then((data) => {
        if (active) setP(data);
      })
      .catch((e) => {
        if (active) setError(errorText(e));
      });
    return () => {
      active = false;
    };
  }, [token]);
  if (!p) return <Waiting error={error} />;
  const f = p.fields;
  const fee = money(f.amount_inr),
    date = dateLabel(f.delivery_date);
  const approve = choice === "approved";
  async function record() {
    if (!choice || !p || saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await api<PublicProposal>(
        { action: "decide", decision: choice, version: p.version },
        token,
      );
      setP(result);
    } catch (e) {
      try {
        const latest = await api<PublicProposal>({ action: "view" }, token);
        setP(latest);
        if (latest.status === "pending") setError(errorText(e));
      } catch (err) {
        setP(null);
        setError(errorText(err));
      }
    } finally {
      setChoice(null);
      saving.current = false;
      setBusy(false);
    }
  }
  return (
    <main className="client">
      <header className="client-header">
        <b className="monogram">{initials(f.agency)}</b>
        <div>
          <strong>{f.agency}</strong>
          <small>Change request</small>
        </div>
        <code>{p.id}</code>
      </header>
      <article className="panel">
        {p.decidedAt && <Receipt at={p.decidedAt} status={p.status} />}
        <div className="prepared">
          Prepared for <b>{f.client}</b>
        </div>
        <h1>{f.title}</h1>
        <p className="copy">{f.description}</p>
        <section className="terms">
          <h2>{/month/i.test(f.agreement) ? "Your monthly plan" : "Your agreement"}</h2>
          <dl>
            <div>
              <dt>Included work</dt>
              <dd>{f.agreement}</dd>
            </div>
            {f.delivered !== null && (
              <div>
                <dt>Already delivered</dt>
                <dd>
                  {f.delivered} {f.unit}
                </dd>
              </div>
            )}
            <div>
              <dt>New request</dt>
              <dd>{f.extra}</dd>
            </div>
          </dl>
        </section>
        <p className="copy">{f.message}</p>
        <div className="totals">
          <div>
            <small>Additional fee</small>
            <strong className="price">{fee}</strong>
          </div>
          <div>
            <small>Delivery date</small>
            <strong>{date}</strong>
          </div>
        </div>
        {p.status === "pending" && (
          <>
            <p className="disclaimer">
              Approving confirms the additional work, fee and delivery date above. No payment will be
              taken at this step.
            </p>
            <Notice error={error} />
            <div className="decisions">
              <button className="primary" onClick={() => setChoice("approved")}>
                <Check size={17} />
                Approve additional work
              </button>
              <button onClick={() => setChoice("declined")}>Decline request</button>
            </div>
          </>
        )}
      </article>
      <footer>
        Powered by <LockKeyhole size={13} /> <b>ScopeLock</b>
      </footer>
      {choice && (
        <Dialog
          title={approve ? "Approve " + fee + " of additional work?" : "Decline this request?"}
          close={() => {
            if (!busy) setChoice(null);
          }}
        >
          <p>
            {approve
              ? "You agree to " +
                f.extra +
                " for " +
                fee +
                ", to be delivered by " +
                date +
                ". No payment will be taken."
              : "You’re declining " + f.extra + " for " + fee + ". The agency will see your decision."}
          </p>
          <p>Your decision is final for this request.</p>
          <div className="dialogactions">
            <button disabled={busy} onClick={() => setChoice(null)}>
              Go back
            </button>
            <button disabled={busy} className={approve ? "primary" : "danger"} onClick={record}>
              {busy && <LoaderCircle size={15} className="spin" />}
              {approve ? "Confirm approval" : "Confirm decline"}
            </button>
          </div>
        </Dialog>
      )}
    </main>
  );
}
export default function Client() {
  const hash = useHash();
  return hash === null ? <Waiting error="" /> : <Review token={hash} key={hash} />;
}
