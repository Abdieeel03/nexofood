import { z } from "zod";

export const rucLookupResponseSchema = z.object({
  ruc: z.string(),
  businessName: z.string().nullable(),
  fiscalAddress: z.string().nullable(),
  status: z.string().nullable(),
  condition: z.string().nullable(),
  activeAndHabido: z.boolean(),
  unavailable: z.boolean(),
  fromCache: z.boolean(),
  message: z.string().nullable().optional(),
});
export type RucLookupResponse = z.infer<typeof rucLookupResponseSchema>;

export const dniLookupResponseSchema = z.object({
  dni: z.string(),
  fullName: z.string().nullable(),
  unavailable: z.boolean(),
  fromCache: z.boolean(),
  message: z.string().nullable().optional(),
});
export type DniLookupResponse = z.infer<typeof dniLookupResponseSchema>;
