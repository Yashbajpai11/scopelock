export type Draft = {
  agency: string;
  client: string;
  title: string;
  description: string;
  original_request: string;
  agreement: string;
  scope_reason: string;
  unit: string;
  included: number | null;
  delivered: number | null;
  extra: string;
  amount_inr: number | null;
  delivery_date: string;
  message: string;
  needs_review: boolean;
};
export type Status = "draft" | "pending" | "approved" | "declined";
export type Proposal = {
  id: string;
  version: number;
  status: Status;
  decidedAt: string | null;
  fields: Draft;
  source: "claude" | "web";
  shareKey?: string;
};
export type PublicProposal = Pick<Proposal, "id" | "version" | "status" | "decidedAt"> & {
  fields: Omit<Draft, "original_request" | "scope_reason" | "needs_review">;
};

export const money = (n: number | null) =>
  n === null ? "To confirm" : "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export function dateLabel(value: string) {
  if (!value) return "To confirm";
  const d = new Date(value + "T12:00:00Z");
  if (isNaN(+d)) return "To confirm";
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
export function timestamp(value?: string | null) {
  if (!value) return "";
  return (
    new Date(value).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    }) + " IST"
  );
}
export function indiaToday() {
  return new Date(Date.now() + 19800000).toISOString().slice(0, 10);
}
export function friday() {
  const d = new Date(indiaToday() + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + ((5 - d.getUTCDay() + 7) % 7 || 7));
  return d.toISOString().slice(0, 10);
}
export function sample(): Draft {
  return {
    agency: "Fieldnote PR",
    client: "ABC Technologies",
    title: "Additional Instagram Reel",
    description:
      "Create and edit one additional Instagram reel for the upcoming promotional sale, including transitions, background music and final export.",
    original_request:
      "Hey Meera, can you create one more Instagram reel for our upcoming sale? We need it by Friday.",
    agreement: "4 Instagram reels per month",
    unit: "reels",
    included: 4,
    delivered: 4,
    extra: "1 Instagram reel",
    scope_reason:
      "All four included reels have been delivered. This request is for one additional reel.",
    amount_inr: 3000,
    delivery_date: friday(),
    needs_review: false,
    message:
      "We’d be happy to create another reel for your sale. Your monthly package covers four reels, which have already been delivered. This proposal covers the additional reel.",
  };
}
export const examplePrompt = () =>
  "Use ScopeLock to create a draft for Fieldnote PR’s client ABC Technologies. They asked: “Hey Meera, can you create one more Instagram reel for our upcoming sale? We need it by Friday.” Their monthly plan includes 4 reels and we already delivered all 4. One additional reel costs INR 3,000, due " +
  friday() +
  ". Include editing, transitions, music and final export. This fifth reel is outside the agreement. Write a friendly client message without repeating the price. Use create_change_request and give me the private edit link. Do not send it to the client.";
export function shareError(f: Draft) {
  if (f.needs_review) return "Confirm that this request falls outside the agreement first.";
  if (!f.client.trim() || !f.description.trim() || !f.title.trim() || !f.message.trim())
    return "Complete the client, title, description and message before sharing.";
  if (!f.amount_inr || f.amount_inr <= 0) return "Enter a confirmed fee greater than ₹0.";
  if (!f.delivery_date || f.delivery_date < indiaToday())
    return "Choose today or a future delivery date.";
  return "";
}
