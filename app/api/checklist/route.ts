import { NextResponse } from "next/server";
import { checklistEmail, validateChecklistLead } from "@/lib/checklistLead";

const DEFAULT_TO = "celestewebstudio@gmail.com";
// resend.dev can only deliver to the email that owns the Resend account; set
// CHECKLIST_FROM to an address on a verified domain to send from your own.
const DEFAULT_FROM = "Checklist Celeste <onboarding@resend.dev>";

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const json = await request.json();
    if (!json || typeof json !== "object" || Array.isArray(json)) throw new Error("Invalid body");
    body = json;
  } catch {
    return NextResponse.json({ ok: false, code: "invalid-request" }, { status: 400 });
  }
  // Honeypot: bots fill the hidden field; pretend success and send nothing.
  if (typeof body.website === "string" && body.website.trim()) return NextResponse.json({ ok: true });

  const { lead, errors, valid } = validateChecklistLead(body);
  if (!valid) return NextResponse.json({ ok: false, code: "validation", errors }, { status: 400 });

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return NextResponse.json({ ok: false, code: "not-configured" }, { status: 503 });

  const { subject, text } = checklistEmail(lead);
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.CHECKLIST_FROM || DEFAULT_FROM,
        to: [process.env.CHECKLIST_TO || DEFAULT_TO],
        subject,
        text,
        ...(lead.contact.includes("@") ? { reply_to: lead.contact } : {}),
      }),
    });
    if (!response.ok) {
      console.error("checklist email failed", response.status, await response.text().catch(() => ""));
      return NextResponse.json({ ok: false, code: "send-failed" }, { status: 502 });
    }
  } catch (error) {
    console.error("checklist email error", error);
    return NextResponse.json({ ok: false, code: "send-failed" }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
