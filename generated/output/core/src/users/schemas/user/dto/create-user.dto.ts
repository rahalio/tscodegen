import { z } from "zod";
import { schemas } from "../../../validators/openapi-schemas-gen";

/**
 * DTO: CreateUserRequest
 * Direction: Request Body → Handler → Domain
 * Route: POST /users
 * OpenAPI Source: schemas.CreateUserRequest
 */
export const ZCreateUserRequestSchema = schemas.CreateUserRequest;
export type CreateUserRequest = z.infer<typeof ZCreateUserRequestSchema>;
