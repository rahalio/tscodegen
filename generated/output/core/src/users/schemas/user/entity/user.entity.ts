import { z } from "zod";
import { schemas } from "../../../validators/openapi-schemas-gen";

/**
 * Entity: UserEntity
 * Description: Represents the User domain model.
 * Source: schemas.User
 */
export const ZUserEntitySchema = schemas.User;
export type UserEntity = z.infer<typeof ZUserEntitySchema>;
