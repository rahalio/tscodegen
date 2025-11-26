import { z } from "zod";

/**
 * DTO: GetUser
 * Direction: No parameters
 * Route: GET /users
 */
export const ZGetUserSchema = z.object({});
export type GetUser = z.infer<typeof ZGetUserSchema>;
