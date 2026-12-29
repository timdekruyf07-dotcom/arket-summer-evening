/* Minimal static server for development and tests.
   The site is served under /arket-summer-evening/, exactly like
   GitHub Pages does, so wrong root-relative paths fail here too. */
import { createServer } from "node:http";
import { createReadStream, statSync } from "node:fs";
import { PassThrough, Transform } from "node:stream";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const BASE_PATH = "/arket-summer-evening/";
const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const TYPES = {
    ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8", ".json": "application/json",
    ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg",
    ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".woff2": "font/woff2",
    ".txt": "text/plain; charset=utf-8", ".glb": "model/gltf-binary"
};

/** Passes data on at `mbit` for all requests together, like one connection. */
function limiter(mbit) {
    let free = 0;
    return () => new Transform({
        highWaterMark: 16384,
        transform(chunk, _, done) {
            const now = performance.now();
            free = Math.max(now, free) + chunk.length / (mbit * 125);
            setTimeout(done, free - now, null, chunk);
        }
    });
}

/** `mbit` limits the bandwidth; `maxAge` lets browsers keep files, in seconds. */
export function startServer(port = 4173, root = ROOT, { mbit = 0, maxAge = 0 } = {}) {
    const slow = mbit ? limiter(mbit) : () => new PassThrough();
    const server = createServer((request, response) => {
        const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);

        if (path === "/") {
            response.writeHead(302, { Location: BASE_PATH }).end();
            return;
        }

        let file = path.startsWith(BASE_PATH)
            ? normalize(join(root, path.slice(BASE_PATH.length) || "index.html"))
            : "";
        let stats = null;

        try {
            stats = file.startsWith(root) ? statSync(file) : null;
        } catch { /* handled as 404 below */ }

        if (!stats?.isFile()) {
            response.writeHead(404).end("Not found");
            return;
        }

        const headers = {
            "Content-Type": TYPES[extname(file)] || "application/octet-stream",
            "Accept-Ranges": "bytes",
            "Cache-Control": maxAge ? `max-age=${maxAge}` : "no-cache"
        };
        const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range || "");

        if (range) {
            const start = range[1] ? Number(range[1]) : 0;
            const end = range[2] ? Math.min(Number(range[2]), stats.size - 1) : stats.size - 1;
            response.writeHead(206, {
                ...headers,
                "Content-Range": `bytes ${start}-${end}/${stats.size}`,
                "Content-Length": end - start + 1
            });
            createReadStream(file, { start, end }).pipe(slow()).pipe(response);
            return;
        }

        response.writeHead(200, { ...headers, "Content-Length": stats.size });
        server.sent = (server.sent ?? 0) + stats.size;
        createReadStream(file).pipe(slow()).pipe(response);
    });

    return new Promise(done => server.listen(port, "127.0.0.1", () => done(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const port = Number(process.env.PORT) || 4173;
    await startServer(port);
    console.log(`http://localhost:${port}${BASE_PATH}`);
}
