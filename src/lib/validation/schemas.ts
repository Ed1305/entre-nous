import { z } from "zod";

const email = z.string().trim().min(1, "Indiquez votre e-mail.").email("Cet e-mail n'est pas valide.");
const password = z.string().min(8, "Au moins 8 caractères.").max(72, "72 caractères au maximum.");
const name = z.string().trim().min(1, "Indiquez un prénom.").max(60, "60 caractères au maximum.");

export const signInSchema = z.object({ email, password: z.string().min(1, "Indiquez votre mot de passe.") });
export const signUpSchema = z
  .object({ displayName: name, email, password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Les mots de passe ne correspondent pas." });
export const resetRequestSchema = z.object({ email });
export const newPasswordSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Les mots de passe ne correspondent pas." });

export const coupleSchema = z.object({
  partnerOneName: name,
  partnerTwoName: name,
  coupleName: z.string().trim().max(80, "80 caractères au maximum.").optional().or(z.literal("")),
  relationshipStart: z
    .string()
    .optional()
    .refine((v) => !v || new Date(v) <= new Date(), "La date ne peut pas être dans le futur."),
  language: z.literal("fr"),
});

export const inviteCodeSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-HJ-NP-Z2-9]{8}$/, "Le code contient 8 lettres ou chiffres."),
});

export const journalSchema = z.object({
  title: z.string().trim().min(1, "Donnez un titre à ce souvenir.").max(140, "140 caractères au maximum."),
  entryDate: z.string().min(1, "Choisissez une date."),
  category: z.string().optional(),
  content: z.string().max(20000, "Ce texte est trop long."),
  visibility: z.enum(["private", "shared"]),
});

export const projectSchema = z.object({
  title: z.string().trim().min(1, "Donnez un nom au projet.").max(140),
  description: z.string().max(4000).optional(),
  targetDate: z.string().optional(),
  assignedPartner: z.enum(["one", "two", "both"]),
  status: z.enum(["idee", "planifie", "en_cours", "termine"]),
  notes: z.string().max(4000).optional(),
  module: z.string().optional(),
});

export const answerSchema = z.string().trim().min(1, "Écrivez quelques mots, ou passez.").max(4000, "4000 caractères au maximum.");
export const guessSchema = z.string().trim().min(1, "Écrivez quelques mots.").max(1000, "1000 caractères au maximum.");

export type CoupleForm = z.infer<typeof coupleSchema>;
export type JournalForm = z.infer<typeof journalSchema>;
export type ProjectForm = z.infer<typeof projectSchema>;
