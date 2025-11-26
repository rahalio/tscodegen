import { z } from "zod";
import { schemas } from "../../../validators/openapi-schemas-gen";

/**
 * Entity: UserByIdEntity
 * Description: Represents the UserById domain model.
 * Source: schemas.User
 */
export const ZUserByIdEntitySchema = schemas.User;
export type UserByIdEntity = z.infer<typeof ZUserByIdEntitySchema>;
