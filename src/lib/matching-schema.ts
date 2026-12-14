import { z } from "zod";

export const leadPayloadSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, "Informe seu nome completo (mínimo 2 caracteres).")
      .max(120, "Nome muito longo."),
    whatsapp: z
      .string()
      .trim()
      .min(8, "Informe seu WhatsApp com DDD.")
      .max(30, "WhatsApp inválido.")
      .refine(
        (val) => val.replace(/\D/g, "").length >= 10,
        "Informe um número de WhatsApp válido com DDD."
      ),
    email: z
      .string()
      .trim()
      .email("Informe um e-mail válido.")
      .max(160, "E-mail muito longo."),
    target_degree: z.enum(["undergrad", "grad", "english"]),
    gpa_brazil: z
      .number()
      .min(0, "A média deve ser entre 0 e 10.")
      .max(10, "A média deve ser entre 0 e 10.")
      .nullable()
      .optional(),
    english_level: z
      .enum(["beginner", "intermediate", "advanced", "fluent"])
      .nullable()
      .optional(),
    annual_budget_brl: z
      .number()
      .int("Informe um orçamento inteiro em reais.")
      .min(0, "O orçamento não pode ser negativo.")
      .max(5_000_000, "Valor de orçamento inválido.")
      .nullable()
      .optional(),
    matched_unitids: z
      .array(z.number().int().positive())
      .max(50)
      .optional()
      .default([]),
    utm_params: z
      .record(z.string().max(200))
      .optional()
      .default({}),
    preferred_unitid: z.number().int().positive().nullable().optional(),
    visitor_id: z.string().trim().max(120).nullable().optional(),
    intake_term: z.string().trim().max(60).nullable().optional(),
    partner_contact_consent: z.boolean().optional().default(false),
    last_touch_utm_source: z.string().trim().max(200).nullable().optional(),
    last_touch_utm_medium: z.string().trim().max(200).nullable().optional(),
    last_touch_utm_campaign: z.string().trim().max(200).nullable().optional(),
    utm_content: z.string().trim().max(200).nullable().optional(),
    lgpd_consent: z.boolean().optional().default(false),
    lgpd_policy_version: z.string().trim().max(40).nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.target_degree === "undergrad" &&
      (typeof data.gpa_brazil !== "number" || !Number.isFinite(data.gpa_brazil))
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["gpa_brazil"],
        message: "Informe sua média escolar brasileira (0 a 10) para graduação.",
      });
    }
  });

export type LeadPayloadInput = z.infer<typeof leadPayloadSchema>;
