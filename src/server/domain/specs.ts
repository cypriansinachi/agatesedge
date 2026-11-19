/** Category spec templates describe the technical fields vendors fill in. */

export type SpecFieldType = "text" | "number" | "select";

export interface SpecField {
  key: string;
  label: string;
  type: SpecFieldType;
  options?: string[];
  unit?: string;
  filterable?: boolean;
}

export type SpecValues = Record<string, string>;

export function parseSpecTemplate(value: unknown): SpecField[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (f): f is SpecField =>
      typeof f === "object" && f !== null && typeof f.key === "string" && typeof f.label === "string",
  );
}

export function parseSpecValues(value: unknown): SpecValues {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: SpecValues = {};
  for (const [k, v] of Object.entries(value)) {
    if (v !== null && v !== undefined && String(v).trim() !== "") out[k] = String(v);
  }
  return out;
}

/** Picks `spec.<key>` fields from a submitted form, constrained to the template. */
export function specsFromForm(template: SpecField[], input: Record<string, unknown>): SpecValues {
  const specs: SpecValues = {};
  for (const field of template) {
    const raw = input[`spec.${field.key}`];
    if (typeof raw !== "string" || raw.trim() === "") continue;
    const value = raw.trim().slice(0, 200);
    if (field.type === "select" && field.options && !field.options.includes(value)) continue;
    if (field.type === "number" && Number.isNaN(Number(value))) continue;
    specs[field.key] = value;
  }
  return specs;
}

export function formatSpecValue(field: SpecField | undefined, value: string): string {
  return field?.unit ? `${value} ${field.unit}` : value;
}
