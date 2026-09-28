import { createReadStream, type Stats } from "node:fs";
import { stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join, resolve, sep } from "node:path";

const CONTENT_TYPES: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webapp": "application/x-web-app-manifest+json",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8"
};
const DEFAULT_CONTENT_TYPE = "application/octet-stream";
const INDEX_FILE_NAME = "index.html";
const IMMUTABLE_PATH_PREFIX = "/_app/immutable/";
const IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable";
const REVALIDATED_CACHE_CONTROL = "no-cache";
const SERVABLE_METHODS = ["GET", "HEAD"];

async function findFile(filePath: string): Promise<Stats | null> {
  try {
    const stats = await stat(filePath);
    return stats.isFile() ? stats : null;
  } catch {
    return null;
  }
}

export function createStaticRequestHandler(
  staticDirectory: string
): (request: IncomingMessage, response: ServerResponse) => Promise<void> {
  const rootDirectory = resolve(staticDirectory);
  const indexFilePath = join(rootDirectory, INDEX_FILE_NAME);

  return async (request, response) => {
    const isMethodServable = SERVABLE_METHODS.includes(request.method ?? "");
    if (!isMethodServable) {
      response.writeHead(405, { Allow: SERVABLE_METHODS.join(", ") });
      response.end();
      return;
    }

    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    const requestedPath = resolve(rootDirectory, `.${decodeURIComponent(pathname)}`);
    const isInsideRoot = requestedPath === rootDirectory || requestedPath.startsWith(rootDirectory + sep);
    const requestedFile = isInsideRoot ? await findFile(requestedPath) : null;

    const filePath = requestedFile ? requestedPath : indexFilePath;
    const fileStats = requestedFile ?? await findFile(indexFilePath);
    if (!fileStats) {
      response.writeHead(404, { "Content-Type": CONTENT_TYPES[".txt"] });
      response.end("Not found");
      return;
    }

    const isImmutable = !!requestedFile && pathname.startsWith(IMMUTABLE_PATH_PREFIX);
    response.writeHead(200, {
      "Cache-Control": isImmutable ? IMMUTABLE_CACHE_CONTROL : REVALIDATED_CACHE_CONTROL,
      "Content-Length": fileStats.size,
      "Content-Type": CONTENT_TYPES[extname(filePath)] ?? DEFAULT_CONTENT_TYPE
    });

    if (request.method === "HEAD") {
      response.end();
      return;
    }

    createReadStream(filePath).pipe(response);
  };
}
