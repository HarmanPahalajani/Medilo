import type { FastifyInstance } from "fastify";
import {
  familyProfileCreateSchema,
  familyProfileUpdateSchema,
  preVisitKitQuerySchema,
} from "@medilo/shared";
import { requireAuthUser, sendData } from "../lib/http";
import { parseId, parseInput } from "../lib/validate";
import {
  buildPreVisitKit,
  createProfile,
  deleteProfile,
  getProfile,
  listProfiles,
  updateProfile,
} from "../services/profileService";
import type { RouteDeps } from "./deps";

export function registerProfileRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db, guards } = deps;
  const auth = { preHandler: guards.authenticate };

  app.get("/api/v1/pre-visit-kit", async (request, reply) => {
    const query = parseInput(preVisitKitQuerySchema, request.query);
    return sendData(reply, await buildPreVisitKit(db, query));
  });

  app.get("/api/v1/profiles", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    return sendData(reply, await listProfiles(db, user.id));
  });

  app.post("/api/v1/profiles", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const input = parseInput(familyProfileCreateSchema, request.body);
    reply.code(201);
    return sendData(reply, await createProfile(db, user.id, input));
  });

  app.get("/api/v1/profiles/:profileId", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const params = request.params as { profileId?: string };
    const profileId = parseId(params.profileId ?? "", "profile id");
    return sendData(reply, await getProfile(db, user.id, profileId));
  });

  app.patch("/api/v1/profiles/:profileId", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const params = request.params as { profileId?: string };
    const profileId = parseId(params.profileId ?? "", "profile id");
    const input = parseInput(familyProfileUpdateSchema, request.body);
    return sendData(reply, await updateProfile(db, user.id, profileId, input));
  });

  app.delete("/api/v1/profiles/:profileId", auth, async (request, reply) => {
    const user = requireAuthUser(request);
    const params = request.params as { profileId?: string };
    const profileId = parseId(params.profileId ?? "", "profile id");
    await deleteProfile(db, user.id, profileId);
    return sendData(reply, { deleted: true });
  });
}
