import { z } from "zod";

export const CitySchema = z.object({
  code: z.string(),
  name: z.string(),
  favorite: z.boolean().optional(),
});

export type City = z.infer<typeof CitySchema>;

export const CityListSchema = z.array(CitySchema);

export interface ListCitiesParams {
  page?: number;
  limit?: number;
  name?: string;
  favorite?: boolean;
}
