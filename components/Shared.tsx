"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Copy,
  Check,
  LoaderCircle,
  LockKeyhole,
  X,
  CircleCheck,
  CircleX,
  CircleAlert,
} from "lucide-react";
import { type Status, timestamp, examplePrompt } from "@/lib/model";

export async function api<T>(body: object, key?: string): Promise<T> {
  const r = await fetch("/api/requests", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(key ? { Authorization: "Bearer " + key } : {}),
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  const data = await r.json().catch(() => null);
  if (!data || !r.ok) throw new Error(data?.error || "Connection failed. Please try again.");
  return data;
}
export function errorText(err: unknown) {
  return err instanceof Error ? err.message : "Connection failed. Try again.";
}
export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}
export function Logo() {
  return (
    <a href="/" className="logo" aria-label="ScopeLock home">
      <span>
        <LockKeyhole size={18} strokeWidth={2.4} />
      </span>
      ScopeLock
    </a>
  );
}
export function CopyButton({
  value,
  label = "Copy link",
  className = "",
  icon = <Copy size={15} />,
}: {
  value: string;
  label?: string;
  className?: string;
  icon?: ReactNode;
}) {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setDone(false), 2000);
    } catch {
      window.prompt("Copy this text", value);
    }
  }
  return (
    <button type="button" onClick={copy} className={className} aria-live="polite">
      {done ? (
        <>
          <Check size={16} />
          Copied
        </>
      ) : (
        <>
          {icon}
          {label}
        </>
      )}
    </button>
  );
}
export function Notice({ error }: { error: string }) {
  return error ? (
    <div role="alert" className="error">
      <CircleAlert size={16} />
      {error}
    </div>
  ) : null;
}
export function Waiting({ error }: { error: string }) {
  return (
    <div className="waiting">
      {error ? (
        <>
          <Notice error={error} />
          <button onClick={() => location.reload()}>Try again</button>
        </>
      ) : (
        <p role="status">
          <LoaderCircle size={20} className="spin" />
          Opening request…
        </p>
      )}
    </div>
  );
}
export function Receipt({
  status,
  at,
  agency = false,
}: {
  status: Status;
  at: string | null;
  agency?: boolean;
}) {
  const ok = status === "approved";
  return (
    <div className={"receipt " + status} role="status">
      {ok ? <CircleCheck size={21} /> : <CircleX size={21} />}
      <div>
        <strong>
          {agency
            ? ok
              ? "Client approved the work"
              : "Client declined the work"
            : ok
              ? "Request approved"
              : "Request declined"}
        </strong>
        <p>{timestamp(at)}</p>
        <p>
          {ok
            ? "The fee and delivery date were accepted. No payment was taken."
            : "The additional work was not authorized."}
        </p>
      </div>
    </div>
  );
}
export function Dialog({
  close,
  title,
  children,
}: {
  close: () => void;
  title: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="dialog-body">
        <div className="flex-between">
          <h2>{title}</h2>
          <button className="iconbtn" type="button" aria-label="Close" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Setup({ close }: { close: () => void }) {
  const url = location.origin + "/api/mcp";
  return (
    <Dialog title="Connect ScopeLock to Claude" close={close}>
      <p>
        In Claude, open <b>Customize → Connectors</b>. Choose <b>+ → Add custom connector</b>. Name it
        ScopeLock and paste this URL.
      </p>
      <div className="code-box">
        <code>{url}</code>
        <CopyButton label="Copy URL" value={url} />
      </div>
      <p>
        Save the connector. Enable ScopeLock in your chat and approve the tool call when Claude asks.
      </p>
      <div className="prompt-box">
        <b>Try a sample request</b>
        <p>{examplePrompt()}</p>
        <CopyButton label="Copy prompt" value={examplePrompt()} />
      </div>
      <p className="small">
        Use a public HTTPS deployment for Claude. No API key or sign-in to ScopeLock is required. Use
        sample data for this demo.
      </p>
    </Dialog>
  );
}
export function useHash() {
  const [key, setKey] = useState<string | null>(null);
  useEffect(() => {
    function sync() {
      setKey(location.hash.slice(1));
    }
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  return key;
}
