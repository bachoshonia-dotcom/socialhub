import "server-only";
import { NextResponse } from "next/server";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { Prisma } from "@prisma/client";
import { getUserId } from "./auth";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
export const badRequest = (m = "Bad request") => new ApiError(400, m);
export const unauthorized = (m = "You need to log in") => new ApiError(401, m);
export const forbidden = (m = "You don't have permission to do that") => new ApiError(403, m);
export const notFound = (m = "Not found") => new ApiError(404, m);
export const conflict = (m = "Conflict") => new ApiError(409, m);

type Ctx<P> = { req: Request; params: P; userId: string };
type PublicCtx<P> = { req: Request; params: P; userId: string | null };

/** Next.js control-flow errors (dynamic usage bailout, redirect, notFound) must propagate untouched. */
function isNextInternal(e: unknown) {
  const digest = (e as { digest?: unknown })?.digest;
  return typeof digest === "string" && (digest === "DYNAMIC_SERVER_USAGE" || digest.startsWith("NEXT_"));
}

function toResponse(e: unknown) {
  if (isNextInternal(e)) throw e;
  if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status });
  if (e instanceof ZodError) {
    const issues = e.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    return NextResponse.json({ error: issues[0]?.message ?? "Invalid input", issues }, { status: 400 });
  }
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2002") return NextResponse.json({ error: "Already exists" }, { status: 409 });
    if (e.code === "P2025") return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (e.code === "P2003") return NextResponse.json({ error: "Related record not found" }, { status: 400 });
  }
  console.error(e);
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}

const json = (data: unknown) => (data instanceof Response ? data : NextResponse.json(data ?? { ok: true }));

/** Route wrapper: requires a valid session, maps errors to JSON responses. */
export function route<P = Record<string, string>>(fn: (ctx: Ctx<P>) => Promise<unknown>) {
  return async (req: Request, { params }: { params: P }) => {
    try {
      const userId = await getUserId();
      if (!userId) throw unauthorized();
      return json(await fn({ req, params, userId }));
    } catch (e) {
      return toResponse(e);
    }
  };
}

/** Route wrapper for endpoints that also work signed out (register, login…). */
export function publicRoute<P = Record<string, string>>(fn: (ctx: PublicCtx<P>) => Promise<unknown>) {
  return async (req: Request, { params }: { params: P }) => {
    try {
      return json(await fn({ req, params, userId: await getUserId() }));
    } catch (e) {
      return toResponse(e);
    }
  };
}

export async function body<S extends ZodTypeAny>(req: Request, schema: S): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw badRequest("Request body must be valid JSON");
  }
  return schema.parse(raw);
}

export function query<S extends ZodTypeAny>(req: Request, schema: S): z.infer<S> {
  return schema.parse(Object.fromEntries(new URL(req.url).searchParams));
}

export function uuidParam(v: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) throw notFound();
  return v;
}
