import { z } from "zod";

/** Kinds a radiologist or pathologist reads. */
export const READING = ["MRI scan", "CT scan", "PET scan", "Ultrasound", "X-ray", "Mammogram", "Pathology report", "Biopsy result"] as const;
/** Who to call and how to talk with the patient. Sealed in `profiles.contact`. */
export type Contact = { emergencyName: string; emergencyRelation: string; emergencyPhone: string; language: string; reachBy: string };
export const REACH_BY = ["Phone call", "Text message", "Message on this site", "Email"] as const;
/** Kinds of document a patient or clinician can add to a record. */
export const DOC_KINDS = ["MRI scan", "CT scan", "PET scan", "Ultrasound", "X-ray", "Mammogram", "Pathology report", "Biopsy result", "Blood or laboratory test", "Letter from a doctor", "Prescription", "Other"] as const;
export const IMAGING = new Set<string>(["MRI scan", "CT scan", "PET scan", "Ultrasound", "X-ray", "Mammogram"]);

/** The health profile. Every field is optional free text so people can say it in their own words. */
export const HEALTH_FIELDS = [
  ["symptoms", "Symptoms you have now", "What you notice, where, and since when"],
  ["conditions", "Medical history", "Long-term conditions, operations, pregnancies, hospital stays"],
  ["diagnoses", "Previous diagnoses", "Including any cancer, with the year"],
  ["treatments", "Treatment history", "Surgery, chemotherapy, radiotherapy, hormone treatment, with dates"],
  ["medications", "Medicines you take", "Name, dose and how often, including herbal medicines"],
  ["allergies", "Allergies", "Medicines, foods or other things, and what happens"],
  ["family", "Family history", "Relatives who had cancer or other serious illness, and their age at the time"],
  ["investigations", "Recent test results", "Scans, blood tests or biopsies, with dates and results if you know them"],
] as const;
export type HealthKey = (typeof HEALTH_FIELDS)[number][0];
export const LIFESTYLE = {
  smoking: [["never", "Never smoked"], ["former", "Used to smoke"], ["current", "Smoke now"]],
  alcohol: [["none", "No alcohol"], ["some", "Up to 14 units a week"], ["heavy", "More than 14 units a week"]],
  activity: [["low", "Mostly sitting"], ["some", "Active on some days"], ["high", "Active most days"]],
} as const;
const text = z.string().trim().max(1500, "Please keep this under 1,500 characters");
export const HealthSchema = z.object({
  ...(Object.fromEntries(HEALTH_FIELDS.map(([k]) => [k, text])) as Record<HealthKey, typeof text>),
  smoking: z.enum(["never", "former", "current", ""]), alcohol: z.enum(["none", "some", "heavy", ""]), activity: z.enum(["low", "some", "high", ""]),
  heightCm: z.string().regex(/^(|\d{2,3})$/, "Height in centimetres, numbers only"), weightKg: z.string().regex(/^(|\d{2,3}(\.\d)?)$/, "Weight in kilograms, numbers only"),
});
export type Health = z.infer<typeof HealthSchema>;
export const HEALTH_CONSENT_VERSION = "2026-12-25";
