import { NextRequest } from "next/server";
import { DEFAULT_API_URL } from "@/lib/constants";

function getUpstreamApiBase(): string {
  const raw = (
    process.env.API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    DEFAULT_API_URL
  )
    .trim()
    .replace(/\/+$/, "");
  return raw.endsWith("/api") ? raw : `${raw}/api`;
}

function isAllowedPlatformPath(joinedPath: string): boolean {
  return (
    joinedPath.startsWith("platform/") ||
    joinedPath === "plans" ||
    joinedPath.startsWith("plans/")
  );
}

async function proxyRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  const { path } = await context.params;
  const joinedPath = (path || []).join("/");

  if (!isAllowedPlatformPath(joinedPath)) {
    return Response.json(
      {
        success: false,
        message: "Realm separation violation: only /platform/* and /plans endpoints are allowed.",
      },
      { status: 403 }
    );
  }

  const incomingUrl = new URL(request.url);
  const upstreamUrl = `${getUpstreamApiBase()}/${joinedPath}${incomingUrl.search}`;

  const forwardHeaders = new Headers();
  const allowedHeaderNames = [
    "authorization",
    "content-type",
    "accept",
    "x-break-glass",
    "x-break-glass-reason",
  ];

  allowedHeaderNames.forEach((name) => {
    const val = request.headers.get(name);
    if (val) forwardHeaders.set(name, val);
  });

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const body = hasBody ? await request.text() : undefined;

  try {
    const upstreamRes = await fetch(upstreamUrl, {
      method: request.method,
      headers: forwardHeaders,
      body: body && body.length > 0 ? body : undefined,
      cache: "no-store",
    });

    const responseText = await upstreamRes.text();
    const contentType = upstreamRes.headers.get("content-type") || "application/json";

    return new Response(responseText, {
      status: upstreamRes.status,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to reach upstream platform backend.";
    return Response.json(
      {
        success: false,
        message,
      },
      { status: 502 }
    );
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}
