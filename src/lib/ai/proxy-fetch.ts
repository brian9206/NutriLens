import { ProxyAgent, fetch as undiciFetch } from "undici";
import type { Fetch } from "@google/genai";

type UndiciFetchArgs = Parameters<typeof undiciFetch>;

const SUPPORTED_PROXY_PROTOCOLS = new Set(["http:", "https:"]);

/**
 * Builds a `fetch` implementation that sends every request through an HTTP
 * proxy, for use with the Google Gen AI SDK's `httpOptions.fetch` hook.
 *
 * Node's global `fetch` (undici) ignores `HTTP_PROXY`/`HTTPS_PROXY`, so without
 * this the SDK connects to Google directly. Targets are tunnelled through the
 * proxy with `CONNECT` when they are HTTPS and forwarded as absolute-form
 * requests when they are plain HTTP. Proxy credentials are read from the URL
 * (`http://user:pass@host:port`), so an unauthenticated proxy such as
 * `http://127.0.0.1:8877` needs no extra configuration.
 */
export function createProxyFetch(proxyUrl: string): Fetch {
  const { protocol } = new URL(proxyUrl);
  if (!SUPPORTED_PROXY_PROTOCOLS.has(protocol)) {
    throw new Error(`Unsupported proxy protocol "${protocol}": use an http:// or https:// proxy URL`);
  }
  const dispatcher = new ProxyAgent(proxyUrl);
  return async (input, init) => {
    const upstream = await undiciFetch(
      input as UndiciFetchArgs[0],
      { ...(init as UndiciFetchArgs[1]), dispatcher },
    );
    // Re-wrap in Node's global `Response`/`Headers` primitives: the SDK builds
    // `new Response(chunk, { headers: response.headers })` while parsing event
    // streams, and those values must be the same classes the SDK sees globally.
    // `ReadableStream` from undici is already Node's own implementation, so the
    // body keeps streaming instead of being buffered.
    const nullBody = upstream.status === 204 || upstream.status === 205 || upstream.status === 304;
    return new Response(nullBody ? null : (upstream.body as unknown as BodyInit), {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: new Headers(upstream.headers as unknown as HeadersInit),
    });
  };
}
