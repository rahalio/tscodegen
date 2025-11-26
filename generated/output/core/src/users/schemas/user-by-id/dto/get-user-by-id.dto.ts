import { z } from "zod";
import { schemas } from "../../../validators/openapi-schemas-gen";

/**
 * DTO: GetUserByIdPath
 * Direction: Path Parameters → Handler → Domain
 * Route: GET /users/{id}
 */
export const ZGetUserByIdPathSchema = z.object({
  id: z.string(),
});

export type GetUserByIdPath = z.infer<typeof ZGetUserByIdPathSchema>;
