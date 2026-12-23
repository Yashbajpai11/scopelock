"use client";
import { LockKeyhole, CircleAlert, PencilLine, Check, Info } from "lucide-react";
import { useState } from "react";
import { type Draft } from "@/lib/model";
export type Patch = (values: Partial<Draft>) => void;
export function Context({ f, patch, locked }: { f: Draft; patch: Patch; locked: boolean }) {
  const [edit, setEdit] = useState(false);
  const counted = f.included !== null && f.delivered !== null;
  const progress = counted
    ? f.included === 0
      ? 100
      : Math.min(100, (f.delivered! / f.included!) * 100)
    : 0;
  return (
    <aside className="panel context">
      <div className="paneltitle">
        <h2>Request context</h2>
        <span className="private">
          <LockKeyhole size={12} />
          Internal only
        </span>
      </div>
      <div className="block">
        <div className="muted">Client</div>
        <strong>{f.client || "Client name"}</strong>
      </div>
      <div className="block">
        <div className="muted">Original client request</div>
        <blockquote>“{f.original_request}”</blockquote>
      </div>
      {edit && !locked ? (
        <div className="scope-edit">
          <label>
            Agency name
            <input
              required
              maxLength={90}
              value={f.agency}
              onChange={(e) => patch({ agency: e.target.value })}
            />
          </label>
          <label>
            Agreement
            <textarea
              required
              rows={2}
              value={f.agreement}
              maxLength={400}
              onChange={(e) => patch({ agreement: e.target.value, needs_review: true })}
            />
          </label>
          <div className="split">
            {(["included", "delivered"] as const).map((k) => (
              <label key={k}>
                {k === "included" ? "Included" : "Delivered"}
                <input
                  type="number"
                  min="0"
                  max="1000000"
                  value={f[k] ?? ""}
                  onChange={(e) =>
                    patch({
                      [k]: e.target.value === "" ? null : Number(e.target.value),
                      needs_review: true,
                    })
                  }
                />
              </label>
            ))}
          </div>
          <label>
            Unit
            <input
              required
              maxLength={35}
              value={f.unit}
              onChange={(e) => patch({ unit: e.target.value })}
            />
          </label>
          <label>
            Additional work
            <input
              required
              maxLength={120}
              value={f.extra}
              onChange={(e) => patch({ extra: e.target.value, needs_review: true })}
            />
          </label>
          <label>
            Internal note
            <textarea
              rows={3}
              required
              maxLength={500}
              value={f.scope_reason}
              onChange={(e) => patch({ scope_reason: e.target.value })}
            />
          </label>
          <button type="button" onClick={() => setEdit(false)}>
            <Check size={15} />
            Done
          </button>
          {f.needs_review && <small>Click Done to confirm the revised scope before sharing.</small>}
        </div>
      ) : (
        <>
          <div className="scope">
            <div className="flex-between">
              <strong>Agreed scope</strong>
              {!locked && (
                <button className="textbtn" type="button" onClick={() => setEdit(true)}>
                  <PencilLine size={13} />
                  Edit
                </button>
              )}
            </div>
            <p>{f.agreement}</p>
            {counted && (
              <>
                <div className="meter">
                  <div style={{ width: progress + "%" }} />
                </div>
                <div className="count">
                  {f.delivered} of {f.included} {f.unit} delivered
                </div>
              </>
            )}
            <div className="extra">
              <span>Additional request</span>
              <strong>{f.extra}</strong>
            </div>
          </div>
          <div className="warning">
            <CircleAlert size={17} />
            <div>
              <strong>{f.needs_review ? "Check the agreed scope" : "Outside agreed scope"}</strong>
              <p>{f.scope_reason}</p>
              {f.needs_review && !locked && (
                <label className="confirm-scope">
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => patch({ needs_review: false })}
                  />
                  I confirm this is additional work.
                </label>
              )}
            </div>
          </div>
        </>
      )}
      <div className="hint">
        <Info size={14} />
        The original message and internal note stay private. Your client sees the agreed scope and extra
        work.
      </div>
    </aside>
  );
}
