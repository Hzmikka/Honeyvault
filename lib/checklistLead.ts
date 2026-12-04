import { isValidContact } from "./inquiryValidation";

// Lead capture for the Celeste Web Studio checklist (/checklist).
// Unlike the Honeyvault order demo, this is a real message to the studio.
export const checklistPieces = [
  "Catálogo",
  "Cajas cerradas",
  "Horario real",
  "Cobertura de entrega",
  "Existencias por tienda",
  "Cotizador de eventos",
] as const;

export type ChecklistLead = {
  name: string;
  business: string;
  contact: string;
  message: string;
  checks: boolean[];
};

export type ChecklistErrors = Partial<Record<"contact" | "checks" | "length", string>>;

const text = (value: unknown, limit: number, errors: ChecklistErrors) => {
  const clean = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  if (clean.length > limit) errors.length = "length";
  return clean.slice(0, limit);
};

export function validateChecklistLead(input: Record<string, unknown>) {
  const errors: ChecklistErrors = {};
  const lead: ChecklistLead = {
    name: text(input.name, 80, errors),
    business: text(input.business, 120, errors),
    contact: text(input.contact, 120, errors),
    message: typeof input.message === "string" ? input.message.trim().slice(0, 1000) : "",
    checks: Array.isArray(input.checks) ? input.checks.map(Boolean) : [],
  };
  if (!lead.contact || !isValidContact(lead.contact)) errors.contact = "contact";
  if (lead.checks.length !== checklistPieces.length * 3) errors.checks = "checks";
  return { lead, errors, valid: Object.keys(errors).length === 0 };
}

export function summarizeChecklist(checks: boolean[]) {
  const done = checklistPieces.map((_, i) => checks[i * 3] && checks[i * 3 + 1] && checks[i * 3 + 2]);
  return {
    done,
    pieces: done.filter(Boolean).length,
    points: checks.filter(Boolean).length,
    have: checklistPieces.filter((_, i) => done[i]),
    missing: checklistPieces.filter((_, i) => !done[i]),
  };
}

export function checklistEmail(lead: ChecklistLead) {
  const s = summarizeChecklist(lead.checks);
  const who = lead.business || lead.name || lead.contact;
  const subject = `Checklist pastelería: ${who} · ${s.pieces}/6 piezas`;
  const lines = [
    `Nombre: ${lead.name || "—"}`,
    `Pastelería: ${lead.business || "—"}`,
    `Contacto: ${lead.contact}`,
    "",
    `Resultado: ${s.pieces}/6 piezas completas (${s.points} de 18 puntos)`,
    `Tiene: ${s.have.join(", ") || "ninguna completa"}`,
    `Le falta: ${s.missing.join(", ") || "nada"}`,
    "",
    ...checklistPieces.map((piece, i) => `${s.done[i] ? "✓" : "·"} ${piece}: ${[0, 1, 2].map(j => (lead.checks[i * 3 + j] ? "sí" : "no")).join(" / ")}`),
  ];
  if (lead.message) lines.push("", "Mensaje:", lead.message);
  return { subject, text: lines.join("\n") };
}
