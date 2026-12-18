import { appRouter } from "@esports-simulator/api/routers/index";
import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { OpenAPIReferencePlugin } from "@orpc/openapi/plugins";
import { onError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";
import { ZodToJsonSchemaConverter } from "@orpc/zod/zod4";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { type ApiServices, createContext } from "./context";
import { resultsStream } from "./results-stream";
import { teamLogo } from "./team-logo";

export function createApp(
	services: ApiServices,
	config: { CORS_ORIGIN: string; ADMIN_USER_IDS?: string },
) {
	const app = new Hono();

	app.use(logger());
	app.use(
		"/*",
		cors({
			origin: config.CORS_ORIGIN,
			allowMethods: ["GET", "POST", "OPTIONS"],
			allowHeaders: ["Content-Type", "Authorization", "Last-Event-ID"],
			credentials: true,
		}),
	);

	app.get("/api/stream", (c) => resultsStream(c, services.db));

	app.get("/api/team-logo/:file", (c) => teamLogo(c.req.param("file")));

	app.on(["POST", "GET"], "/api/auth/*", async (c) =>
		services.auth.handler(c.req.raw),
	);

	const apiHandler = new OpenAPIHandler(appRouter, {
		plugins: [
			new OpenAPIReferencePlugin({
				schemaConverters: [new ZodToJsonSchemaConverter()],
			}),
		],
		interceptors: [
			onError((error) => {
				console.error(error);
			}),
		],
	});

	const rpcHandler = new RPCHandler(appRouter, {
		interceptors: [
			onError((error) => {
				console.error(error);
			}),
		],
	});

	app.use("/*", async (c, next) => {
		const context = await createContext({
			context: c,
			services,
			adminUserIds: config.ADMIN_USER_IDS,
		});

		const rpcResult = await rpcHandler.handle(c.req.raw, {
			prefix: "/rpc",
			context: context,
		});

		if (rpcResult.matched) {
			return c.newResponse(rpcResult.response.body, rpcResult.response);
		}

		const apiResult = await apiHandler.handle(c.req.raw, {
			prefix: "/api-reference",
			context: context,
		});

		if (apiResult.matched) {
			return c.newResponse(apiResult.response.body, apiResult.response);
		}

		await next();
	});

	app.get("/", (c) => {
		return c.text("OK");
	});

	return app;
}
