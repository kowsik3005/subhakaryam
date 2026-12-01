import { z } from "zod";

/** One contract for the enquiry form, shared by the browser and the Node API. */
export const enquirySchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(120),
  phone: z
    .string()
    .trim()
    .transform((s) => s.replace(/[^\d+]/g, ""))
    .pipe(z.string().regex(/^\+?\d{10,14}$/, "Enter a valid phone number")),
  eventType: z.string().trim().min(1).max(60),
  eventDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date")
    .refine((d) => d >= new Date(Date.now() - 864e5).toISOString().slice(0, 10), "Choose a date in the future"),
  guests: z.coerce.number().int().min(1).max(10000),
  area: z.string().trim().max(60).default("Any area"),
  needs: z.string().trim().max(2000).default(""),
  /** Honeypot. Real people never fill it. */
  website: z.string().max(0).optional().or(z.literal("")),
});

export type EnquiryInput = z.input<typeof enquirySchema>;
export type Enquiry = z.output<typeof enquirySchema>;

export function enquiryMessage(e: Enquiry, business: string): string {
  return [
    `Namaskaram, I would like to check a date with ${business}.`,
    "",
    `Name: ${e.name}`,
    `Phone: ${e.phone}`,
    `Function: ${e.eventType}`,
    `Date: ${e.eventDate}`,
    `Guests: ${e.guests}`,
    `Area: ${e.area}`,
    `Needs: ${e.needs || "-"}`,
  ].join("\n");
}
