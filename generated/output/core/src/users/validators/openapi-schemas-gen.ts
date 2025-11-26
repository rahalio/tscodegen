/**
 * AUTO-GENERATED VALIDATORS — DO NOT EDIT
 *
 * Generator: validator-generator v2.0.0
 * Tool: openapi-zod-client (via npx)
 * Generated: 2025-11-26T21:36:46.080Z
 * Source: openapi/.bundled/users.json
 */

import { makeApi, Zodios, type ZodiosOptions } from "@zodios/core";
import { z } from "zod";

const User = z
  .object({
    id: z.string(),
    name: z.string(),
    email: z.string().email(),
    createdAt: z.string().datetime({ offset: true }).optional(),
  })
  .passthrough();
const CreateUserRequest = z
  .object({ name: z.string(), email: z.string().email() })
  .passthrough();

export const schemas = {
  User,
  CreateUserRequest,
};

const endpoints = makeApi([
  {
    method: "get",
    path: "/users",
    alias: "getUsers",
    requestFormat: "json",
    response: z.array(User),
  },
  {
    method: "post",
    path: "/users",
    alias: "createUser",
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: CreateUserRequest,
      },
    ],
    response: User,
  },
  {
    method: "get",
    path: "/users/:id",
    alias: "getUserById",
    requestFormat: "json",
    parameters: [
      {
        name: "id",
        type: "Path",
        schema: z.string(),
      },
    ],
    response: User,
  },
]);

export const api = new Zodios("https://api.quub.exchange/v2", endpoints);

export function createApiClient(baseUrl: string, options?: ZodiosOptions) {
  return new Zodios(baseUrl, endpoints, options);
}
