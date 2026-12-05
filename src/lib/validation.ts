import { z } from "zod";
const phone = z
  .string()
  .transform((v) => v.replace(/\D/g, ""))
  .pipe(z.string().min(10).max(15));
export const customerSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    phone,
    email: z.union([z.email(), z.literal("")]).optional(),
  })
  .strict();
const serviceIds = z
  .array(z.uuid())
  .min(1)
  .max(8)
  .refine((ids) => new Set(ids).size === ids.length);
const requestKey = z.string().regex(/^[a-f0-9]{64}$/);
export const bookingSchema = z
  .object({
    serviceId: z.uuid().optional(),
    serviceIds: serviceIds.optional(),
    notes: z.string().trim().max(500).optional(),
    requestKey: requestKey.optional(),
    professionalId: z.uuid().nullable(),
    startsAt: z.iso.datetime({ offset: true }),
    customer: customerSchema,
    consent: z.literal(true),
  })
  .strict()
  .refine((value) => Boolean(value.serviceId) !== Boolean(value.serviceIds));
export const manageSchema = z
  .object({
    token: z.string().regex(/^[a-f0-9]{64}$/),
    action: z.enum(["view", "cancel", "reschedule", "slots"]),
    date: z.iso.date().optional(),
    startsAt: z.iso.datetime({ offset: true }).optional(),
  })
  .strict()
  .refine(
    (v) =>
      (v.action !== "reschedule" || !!v.startsAt) &&
      (v.action !== "slots" || !!v.date),
  );
export const slotSchema = z
  .object({
    serviceIds,
    professionalId: z.uuid().nullable(),
    date: z.iso.date(),
    days: z.coerce.number().int().min(1).max(31),
  })
  .strict();
export const imageUrlSchema = z
  .string()
  .max(2000)
  .refine((value) => {
    if (!value || /^\/images\/[A-Za-z0-9_./-]+$/.test(value)) return true;
    try {
      const url = new URL(value);
      if (url.username || url.password) return false;
      if (url.protocol === "https:") return true;
      const configured = process.env.NEXT_PUBLIC_SUPABASE_URL;
      if (!configured) return false;
      const storage = new URL(configured);
      return (
        url.protocol === "http:" &&
        ["127.0.0.1", "localhost"].includes(storage.hostname) &&
        url.origin === storage.origin &&
        url.pathname.startsWith("/storage/v1/object/public/site-images/")
      );
    } catch {
      return false;
    }
  }, "Escolha uma imagem válida.");
export const serviceSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    description: z.string().max(500),
    priceCents: z.number().int().min(0).max(1000000),
    durationMinutes: z.number().int().min(10).max(480),
    imageUrl: imageUrlSchema.nullable(),
    active: z.boolean(),
    sortOrder: z.number().int().min(0),
  })
  .strict();
export const professionalSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    specialty: z.string().max(200),
    imageUrl: imageUrlSchema.nullable(),
    active: z.boolean(),
    sortOrder: z.number().int().min(0),
    serviceIds: z.array(z.uuid()).max(100),
  })
  .strict();
export const scheduleSchema = z
  .object({
    professionalId: z.uuid(),
    hours: z
      .array(
        z
          .object({
            weekday: z.number().int().min(0).max(6),
            start: z.string().regex(/^\d{2}:\d{2}$/),
            end: z.string().regex(/^\d{2}:\d{2}$/),
          })
          .strict(),
      )
      .max(28),
    blocks: z
      .array(
        z
          .object({
            startsAt: z.iso.datetime({ offset: true }),
            endsAt: z.iso.datetime({ offset: true }),
            reason: z.string().max(200),
          })
          .strict(),
      )
      .max(100),
  })
  .strict();
export const settingsSchema = z
  .object({
    topbarTagline: z.string().max(600),
    heroSignatureTitle: z.string().max(600),
    heroSignatureText: z.string().max(600),
    servicesEyebrow: z.string().max(600),
    servicesDescription: z.string().max(600),
    bookingEyebrow: z.string().max(600),
    bookingImage: imageUrlSchema,
    stepsEyebrow: z.string().max(600),
    stepsTitle: z.string().max(600),
    teamEyebrow: z.string().max(600),
    teamDescription: z.string().max(600),
    teamIntroImage: imageUrlSchema,
    teamIntroTitle: z.string().max(600),
    teamIntroDescription: z.string().max(600),
    teamIntroNote: z.string().max(600),
    testimonialsEyebrow: z.string().max(600),
    contactEyebrow: z.string().max(600),
    contactTitle: z.string().max(600),
    contactHeading: z.string().max(600),
    footerSlogan: z.string().max(600),
    headerCta: z.string().max(600),
    heroPrimaryCta: z.string().max(600),
    heroSecondaryCta: z.string().max(600),
    serviceCta: z.string().max(600),
    bookingCta: z.string().max(600),
    teamCta: z.string().max(600),
    contactCta: z.string().max(600),
    steps: z
      .array(
        z
          .object({
            title: z.string().min(1).max(100),
            description: z.string().max(300),
          })
          .strict(),
      )
      .length(3),

    brandName: z.string().min(2).max(80),
    promotion: z.string().max(200),
    promotionActive: z.boolean(),
    eyebrow: z.string().max(100),
    heroTitle: z.string().min(2).max(180),
    heroDescription: z.string().max(500),
    heroImage: imageUrlSchema,
    logoUrl: imageUrlSchema,
    servicesTitle: z.string().max(140),
    bookingTitle: z.string().max(140),
    bookingDescription: z.string().max(500),
    teamTitle: z.string().max(140),
    testimonialsTitle: z.string().max(140),
    footerText: z.string().max(300),
    benefits: z.array(z.string().max(80)).min(1).max(5),
    address: z.string().max(400),
    phone: z.string().max(30),
    email: z.union([z.email(), z.literal("")]),
    instagram: z.union([z.url().regex(/^https:\/\//), z.literal("")]),
    facebook: z.union([z.url().regex(/^https:\/\//), z.literal("")]),
    hoursText: z.string().max(300),
    locationImage: imageUrlSchema,
    testimonials: z
      .array(
        z
          .object({
            name: z.string().min(2).max(100),
            text: z.string().min(2).max(600),
          })
          .strict(),
      )
      .max(12),
    showTeam: z.boolean(),
    showTestimonials: z.boolean(),
    showLocation: z.boolean(),
    bookingEnabled: z.boolean(),
    leadMinutes: z.number().int().min(30).max(10080),
    horizonDays: z.number().int().min(1).max(180),
    stepMinutes: z
      .number()
      .int()
      .min(5)
      .max(60)
      .refine((v) => 60 % v === 0),
    cancelHours: z.number().int().min(0).max(168),
  })
  .strict();
export const bookingPatchSchema = z
  .object({
    status: z
      .enum(["confirmed", "cancelled", "completed", "no_show"])
      .optional(),
    startsAt: z.iso.datetime({ offset: true }).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0);
