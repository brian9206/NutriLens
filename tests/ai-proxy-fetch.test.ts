import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createProxyFetch } from "@/lib/ai/proxy-fetch";

type ProxiedRequest = { method: string; url: string; headers: IncomingHttpHeaders; body: string };

const requests: ProxiedRequest[] = [];
const tunnels: string[] = [];
let proxy: Server;
let proxyUrl: string;

/** Port that is guaranteed to be closed, so a direct connection cannot succeed. */
async function closedPort() {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const { port } = probe.address() as AddressInfo;
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  return port;
}

beforeAll(async () => {
  proxy = createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    request.on("end", () => {
      requests.push({ method: request.method ?? "", url: request.url ?? "", headers: request.headers, body });
      if ((request.url ?? "").includes("/responses")) {
        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify({
          output: [{ type: "message", content: [{ type: "output_text", text: "stub" }] }],
          output_text: "stub",
          status: "completed",
        }));
        return;
      }
      if ((request.url ?? "").includes("alt=sse")) {
        response.writeHead(200, { "content-type": "text/event-stream" });
        response.end(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: "stub" }] }, finishReason: "STOP" }] })}\n\n`);
        return;
      }
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: "stub" }] }, finishReason: "STOP" }] }));
    });
  });
  // HTTPS targets are tunnelled with CONNECT; record the target then drop it.
  proxy.on("connect", (request, socket) => {
    tunnels.push(request.url ?? "");
    socket.destroy();
  });
  await new Promise<void>((resolve) => proxy.listen(0, "127.0.0.1", resolve));
  proxyUrl = `http://127.0.0.1:${(proxy.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => proxy.close(() => resolve()));
});

beforeEach(() => {
  requests.length = 0;
  tunnels.length = 0;
});

describe("proxy fetch", () => {
  it("forwards plain HTTP requests through the proxy", async () => {
    const port = await closedPort();
    const response = await createProxyFetch(proxyUrl)(`http://127.0.0.1:${port}/ping?x=1`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": "test-key" },
      body: JSON.stringify({ hello: "world" }),
    });

    expect(response).toBeInstanceOf(Response);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ candidates: [{ content: { parts: [{ text: "stub" }] }, finishReason: "STOP" }] });
    expect(requests).toHaveLength(1);
    expect(requests[0]).toEqual(
      expect.objectContaining({
        method: "POST",
        url: `http://127.0.0.1:${port}/ping?x=1`,
        body: JSON.stringify({ hello: "world" }),
      }),
    );
    expect(requests[0].headers["x-goog-api-key"]).toBe("test-key");
  });

  it("tunnels HTTPS requests through the proxy with CONNECT", async () => {
    await expect(createProxyFetch(proxyUrl)("https://generativelanguage.googleapis.com/v1beta/models")).rejects.toThrow();
    expect(tunnels).toEqual(["generativelanguage.googleapis.com:443"]);
  });

  it("rejects non-HTTP proxy URLs", () => {
    expect(() => createProxyFetch("socks5://127.0.0.1:8877")).toThrow(/Unsupported proxy protocol/);
  });
});

describe("gemini client proxy wiring", () => {
  it("routes generateContent through the configured proxy", async () => {
    const port = await closedPort();
    const ai = new GoogleGenAI({
      apiKey: "test-key",
      httpOptions: { baseUrl: `http://127.0.0.1:${port}`, fetch: createProxyFetch(proxyUrl) },
    });

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: "hello" }] }],
    });

    expect(response.text).toBe("stub");
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("POST");
    expect(requests[0].url).toContain("/v1/models/gemini-2.5-flash:generateContent");
    expect(JSON.parse(requests[0].body)).toEqual(
      expect.objectContaining({ contents: [{ role: "user", parts: [{ text: "hello" }] }] }),
    );
  });

  it("streams SSE responses through the configured proxy", async () => {
    const port = await closedPort();
    const ai = new GoogleGenAI({
      apiKey: "test-key",
      httpOptions: { baseUrl: `http://127.0.0.1:${port}`, fetch: createProxyFetch(proxyUrl) },
    });

    const chunks: string[] = [];
    const stream = await ai.models.generateContentStream({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: "hello" }] }],
    });
    for await (const chunk of stream) chunks.push(chunk.text ?? "");

    expect(chunks.join("")).toBe("stub");
    expect(requests).toHaveLength(1);
    expect(requests[0].url).toContain("alt=sse");
  });
});

describe("openai client proxy wiring", () => {
  it("routes Responses API calls through the configured proxy", async () => {
    const port = await closedPort();
    const ai = new OpenAI({
      apiKey: "test-key",
      baseURL: `http://127.0.0.1:${port}/v1`,
      maxRetries: 0,
      fetch: createProxyFetch(proxyUrl),
    });

    const response = await ai.responses.create({
      model: "gpt-6.1-terra",
      input: "hello",
      max_output_tokens: 32,
      store: false,
      text: { format: { type: "json_object" } },
    });

    expect(response.output_text).toBe("stub");
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("POST");
    expect(requests[0].url).toBe(`http://127.0.0.1:${port}/v1/responses`);
    expect(requests[0].headers.authorization).toBe("Bearer test-key");
    expect(JSON.parse(requests[0].body)).toEqual(expect.objectContaining({
      model: "gpt-6.1-terra",
      input: "hello",
      max_output_tokens: 32,
      store: false,
      text: { format: { type: "json_object" } },
    }));
  });
});
