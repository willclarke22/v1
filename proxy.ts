/** V3.7C.1 local-only request gate; explicitly denies all legacy write-capable APIs. */
import { NextRequest, NextResponse } from "next/server";
import { currentCloudShellStatus } from "./lib/sandbox/v37d2c3/cloud-gate";
import { cloudRouteDecision } from "./lib/sandbox/v37d2c3/cloud-policy";

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (process.env.VERCEL === "1") {
    const identity = currentCloudShellStatus();
    if (!identity.ok) return new NextResponse("Cloud sandbox identity rejected", {status:403});
    const decision = cloudRouteDecision(path, request.method);
    if (decision === "block") return new NextResponse("Cloud shell: APIs and unsupported routes disabled", {status:403});
    if (decision === "redirect") return NextResponse.redirect(new URL("/sandbox/probe-lab/learning-space", request.url));
    return NextResponse.next();
  }
  const host = request.headers.get("host")?.toLowerCase() ?? "";
  // A loopback-only dev server is mandatory. No public preview deployment.
  if (host !== "127.0.0.1:3001" && host !== "localhost:3001") {
    return new NextResponse("Experimental MyWay is local-only", {status: 403});
  }
  // Next dev runtime and static resources (no API side effects).
  if (path.startsWith("/_next/") || path === "/favicon.ico" || path === "/robots.txt") return NextResponse.next();
  if (path === "/") return NextResponse.redirect(new URL("/sandbox/probe-lab/learning-space", request.url));
  if (path === "/sandbox/probe-lab/learning-space" ||
      path === "/sandbox/probe-lab/learning-space/workbench") {
    return request.method === "GET" || request.method === "HEAD"
      ? NextResponse.next() : new NextResponse("Read-only preview", {status:405});
  }
  if (path === "/api/sandbox/probe-lab/learning-space/readonly") {
    return request.method === "GET" ? NextResponse.next() : new NextResponse("Read-only API", {status:405});
  }
  // V3.7C.2 read-only model integration: POST is inference or search, NOT a state write.
  if (path === "/api/sandbox/probe-lab/learning-space/retrieve") {
    return request.method === "POST" ? NextResponse.next() : new NextResponse("Method blocked", {status:405});
  }
  if (path === "/api/sandbox/probe-lab/local-assessment/openai" ||
      path === "/api/sandbox/probe-lab/local-assessment/teaching") {
    return ["POST", "GET"].includes(request.method) ? NextResponse.next() : new NextResponse("Method blocked", {status:405});
  }
  // V3.7C.2.3: local-only Z.ai model API; no database access or persistence.
  if (path === "/api/sandbox/probe-lab/local-assessment/glm") {
    return ["POST", "GET"].includes(request.method) ? NextResponse.next() : new NextResponse("Method blocked", {status:405});
  }
  // V3.7D.2C.7A.3S1.2.1: ONLY the sandbox's local, read-only Model C evaluator.
  // It has independent Origin, runtime, JSON, model, and no-database guards.
  // The Vercel cloud gate above still blocks every POST before reaching here.
  if (path === "/api/sandbox/probe-lab/local-assessment/memory-adjudicator") {
    if (process.env.NODE_ENV !== "development" ||
        process.env.MYWAY_EXPERIMENTAL_RUNTIME !== "v37b") {
      return new NextResponse("Local adjudicator requires pinned experimental development mode", {status:403});
    }
    return request.method === "POST"
      ? NextResponse.next() : new NextResponse("Method blocked", {status:405});
  }
  // V3.7D.2C.7A.3S1.3: narrow, read-only, two-stage Model C research endpoint.
  // Remains behind independent Origin, host, development, and runtime-pin guards.
  if (path === "/api/sandbox/probe-lab/local-assessment/memory-adjudicator-s13") {
    if (process.env.NODE_ENV !== "development" ||
        process.env.MYWAY_EXPERIMENTAL_RUNTIME !== "v37b") {
      return new NextResponse("S1.3 model test requires pinned local development", {status:403});
    }
    return request.method === "POST"
      ? NextResponse.next() : new NextResponse("Method blocked", {status:405});
  }
  // S1.4: read-only approved-event evidence SELECT for pinned local research ONLY.
  if (path === "/api/sandbox/probe-lab/local-assessment/memory-history-s14") {
    return request.method === "POST" ? NextResponse.next() : new NextResponse("Method blocked", {status:405});
  }
  // S1.5: research-only MyWay Model B/Model C prompt experiment; no memory writes.
  if (path === "/api/sandbox/probe-lab/local-assessment/myway-shadow-s15") {
    if (process.env.NODE_ENV !== "development" ||
        process.env.MYWAY_EXPERIMENTAL_RUNTIME !== "v37b") {
      return new NextResponse("S1.5 requires pinned local development mode", {status:403});
    }
    return request.method === "POST" ? NextResponse.next() : new NextResponse("Method blocked", {status:405});
  }
  // S1.6B.4D FIX1: opt-in, read-only teacher inference on the pinned local dev server.
  // The cloud gate above still denies this POST; the route independently verifies
  // loopback Host, matching Origin, development mode, runtime pin and JSON schema.
  if (path === "/api/sandbox/probe-lab/local-assessment/s16b4d-teaching") {
    if (process.env.NODE_ENV !== "development" ||
        process.env.MYWAY_EXPERIMENTAL_RUNTIME !== "v37b") {
      return new NextResponse("S1.6B.4D teacher requires pinned local development mode", {status:403});
    }
    return request.method === "POST"
      ? NextResponse.next() : new NextResponse("Method blocked", {status:405});
  }
  // R6.9.1.1: exact local-only Learning Space Reborn routes. No database writes.
  if (path === "/learning-space" || path === "/api/learning-space-v2/embeddings") {
    if (process.env.NODE_ENV !== "development" ||
        process.env.MYWAY_EXPERIMENTAL_LAUNCH_APPROVAL !== "v37c-route-audit-passed") {
      return new NextResponse("R6.9.1 requires guarded local development", {status:403});
    }
    if (path === "/learning-space") {
      return request.method === "GET" || request.method === "HEAD"
        ? NextResponse.next() : new NextResponse("Read-only preview", {status:405});
    }
    if (request.method !== "POST") return new NextResponse("Method blocked", {status:405});
    if (process.env.MYWAY_R691_LOCAL_EMBEDDINGS !== "1") {
      return new NextResponse("Local embedding preview disabled", {status:403});
    }
    if (request.headers.get("origin") !== `http://${host}`) {
      return new NextResponse("Local embedding origin rejected", {status:403});
    }
    return NextResponse.next();
  }
  // Fail closed: original message/probe/semantic-enrichment routes, all other assets,
  // all old sandbox APIs and all POST/PUT/PATCH/DELETE endpoints are inaccessible.
  return new NextResponse("Route blocked in V3.7C.1 read-only sandbox", {status:403});
}

export const config = {matcher: "/:path*"};
