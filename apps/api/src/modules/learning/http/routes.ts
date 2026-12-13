import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import {
  AnswerBodySchema,
  AnswerSignBodySchema,
  LicenceCategorySchema,
  MarkSignBodySchema,
  PageQuerySchema,
  ResetProgressBodySchema,
  SaveTicketBodySchema,
  SignCodeSchema,
  StartQuickTestBodySchema,
  TicketIdSchema,
} from "@drivenet/schemas";
import { authorize, type PolicyTable } from "../../../shared/auth/policy.ts";
import type { PrincipalId } from "../../../shared/domain/ids.ts";
import { parseId } from "../../../shared/domain/ids.ts";
import { unwrap, type Result } from "../../../shared/domain/result.ts";
import { AppError } from "../../../shared/errors.ts";
import type { Authenticator } from "../../../shared/http/auth.ts";
import { idempotentWrite, parseBody } from "../../../shared/http/idempotent-write.ts";
import { readIdempotencyKey } from "../../../shared/http/idempotency-key.ts";
import type { IdempotencyStore } from "../../../shared/idempotency/idempotency.ts";
import { decodeCursor, encodeCursor } from "../../../shared/pagination/cursor.ts";
import { abandonQuickTest } from "../application/abandon-quick-test.usecase.ts";
import { answerQuickTest } from "../application/answer-quick-test.usecase.ts";
import { answerSign } from "../application/answer-sign.usecase.ts";
import { answerTicket } from "../application/answer-ticket.usecase.ts";
import type { LearningDeps } from "../application/deps.ts";
import { getProgress } from "../application/get-progress.usecase.ts";
import { getQuickTest } from "../application/get-quick-test.usecase.ts";
import { getReviewList } from "../application/get-review-list.usecase.ts";
import { getSignProgress } from "../application/get-sign-progress.usecase.ts";
import { getTicket } from "../application/get-ticket.usecase.ts";
import { listQuickTests } from "../application/list-quick-tests.usecase.ts";
import { listTickets } from "../application/list-tickets.usecase.ts";
import { listTopics } from "../application/list-topics.usecase.ts";
import { markSign } from "../application/mark-sign.usecase.ts";
import { resetProgress } from "../application/reset-progress.usecase.ts";
import { saveTicket } from "../application/save-ticket.usecase.ts";
import { startQuickTest } from "../application/start-quick-test.usecase.ts";

export interface LearningHttpDeps {
  authenticator: Authenticator;
  idempotency: IdempotencyStore;
}

/**
 * Theory is for accounts whose phone number was proved. Open question #9 (free or paid content) will be decided in
 * this one rule too.
 */
const policy: PolicyTable<"theory.use"> = {
  "theory.use": (ctx) => ctx.principal.kind === "user" && ctx.principal.phoneVerified,
};

const CategoryQuery = z.object({ category: LicenceCategorySchema.default("B") });
const TicketsQuery = PageQuerySchema.extend({
  category: LicenceCategorySchema.default("B"),
  /** Comma separated topic ids; empty means all topics. */
  topicIds: z
    .string()
    .regex(/^\d+(,\d+)*$/)
    .transform((s) => s.split(",").map(Number))
    .optional(),
});
const ReviewQuery = PageQuerySchema.extend({
  list: z.enum(["mistakes", "saved"]),
  category: LicenceCategorySchema.default("B"),
  kind: z.enum(["ticket", "sign"]).optional(),
  topicId: z.coerce.number().int().positive().optional(),
});
const TicketParams = z.object({ ticketId: TicketIdSchema });
const TestParams = z.object({ testId: z.string().transform(parseId) });
const QuestionParams = TestParams.extend({ number: z.coerce.number().int().positive() });
const SignParams = z.object({ code: SignCodeSchema });

export function registerLearningRoutes(
  app: FastifyInstance,
  deps: LearningDeps,
  http: LearningHttpDeps,
): void {
  const student = async (req: FastifyRequest): Promise<PrincipalId> => {
    const principal = await http.authenticator.principalOf(req);
    authorize(policy, { principal }, "theory.use", { type: "theory" });
    // authorize() has already refused guests; this narrows the type.
    if (principal.kind !== "user") throw new AppError("unauthenticated", "Authentication required");
    return principal.id;
  };

  const read = (path: string, run: (id: PrincipalId, req: FastifyRequest) => unknown) => {
    app.get(path, async (req) => run(await student(req), req));
  };

  /** Writes in the guide's order: who is calling, idempotency key, validation, use case. */
  const write = <S extends z.ZodType>(
    method: "post" | "put",
    path: string,
    schema: S,
    status: number,
    run: (id: PrincipalId, body: z.output<S>, req: FastifyRequest) => Promise<Result<unknown>>,
  ) => {
    app[method](path, async (req, reply) => {
      const id = await student(req);
      readIdempotencyKey(req);
      const body = parseBody(schema, req.body ?? {});
      return idempotentWrite(http.idempotency, req, reply, {
        principalId: id,
        fingerprint: body,
        status,
        run: async () => unwrap(await run(id, body, req)),
      });
    });
  };

  read("/v1/learning/topics", (_, req) => {
    const { category } = parseBody(CategoryQuery, req.query);
    return unwrap(listTopics(deps, category));
  });

  read("/v1/learning/tickets", async (id, req) => {
    const query = parseBody(TicketsQuery, req.query);
    const page = unwrap(
      await listTickets(deps, id, {
        category: query.category,
        topicIds: query.topicIds ?? [],
        afterId: query.cursor ? decodeCursor(TicketIdSchema, query.cursor) : 0,
        limit: query.limit,
      }),
    );
    return {
      items: page.items,
      nextCursor: page.nextId === null ? null : encodeCursor(page.nextId),
    };
  });

  read("/v1/learning/tickets/:ticketId", async (id, req) => {
    const { ticketId } = parseBody(TicketParams, req.params);
    return unwrap(await getTicket(deps, id, ticketId));
  });

  write("post", "/v1/learning/tickets/:ticketId/answers", AnswerBodySchema, 200, (id, body, req) =>
    answerTicket(deps, id, {
      id: parseBody(TicketParams, req.params).ticketId,
      choice: body.choice,
    }),
  );

  write("put", "/v1/learning/tickets/:ticketId/saved", SaveTicketBodySchema, 200, (id, body, req) =>
    saveTicket(deps, id, {
      id: parseBody(TicketParams, req.params).ticketId,
      saved: body.saved,
    }),
  );

  read("/v1/learning/progress", async (id, req) => {
    const { category } = parseBody(CategoryQuery, req.query);
    return unwrap(await getProgress(deps, id, category));
  });

  write("post", "/v1/learning/progress/reset", ResetProgressBodySchema, 200, (id, body) =>
    resetProgress(deps, id, body.category),
  );

  read("/v1/learning/review", async (id, req) => {
    const query = parseBody(ReviewQuery, req.query);
    const { nextAfter, ...list } = unwrap(
      await getReviewList(deps, id, {
        list: query.list,
        category: query.category,
        kind: query.kind,
        topicId: query.topicId,
        after: query.cursor ? decodeCursor(z.string(), query.cursor) : "",
        limit: query.limit,
      }),
    );
    return { ...list, nextCursor: nextAfter === null ? null : encodeCursor(nextAfter) };
  });

  read("/v1/learning/signs/progress", async (id) => unwrap(await getSignProgress(deps, id)));

  write("put", "/v1/learning/signs/:code/marks", MarkSignBodySchema, 200, (id, body, req) =>
    markSign(deps, id, { code: parseBody(SignParams, req.params).code, ...body }),
  );

  write("post", "/v1/learning/signs/:code/answers", AnswerSignBodySchema, 200, (id, body, req) =>
    answerSign(deps, id, {
      code: parseBody(SignParams, req.params).code,
      chosenCode: body.chosenCode,
    }),
  );

  read("/v1/learning/quick-tests", async (id) => unwrap(await listQuickTests(deps, id)));

  write("post", "/v1/learning/quick-tests", StartQuickTestBodySchema, 201, (id, body) =>
    startQuickTest(deps, id, body.category),
  );

  read("/v1/learning/quick-tests/:testId", async (id, req) => {
    const { testId } = parseBody(TestParams, req.params);
    return unwrap(await getQuickTest(deps, id, testId));
  });

  write(
    "put",
    "/v1/learning/quick-tests/:testId/answers/:number",
    AnswerBodySchema,
    200,
    (id, body, req) => {
      const { testId, number } = parseBody(QuestionParams, req.params);
      return answerQuickTest(deps, id, { id: testId, number, choice: body.choice });
    },
  );

  write("post", "/v1/learning/quick-tests/:testId/abandon", z.object({}), 200, (id, _, req) =>
    abandonQuickTest(deps, id, parseBody(TestParams, req.params).testId),
  );
}
