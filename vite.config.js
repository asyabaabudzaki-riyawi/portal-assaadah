import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import fs from "fs";
import path from "path";

function createApiMiddleware() {
  return {
    name: "vite:dev-api-middleware",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        try {
          const url = req.url || "";
          if (!url.startsWith("/api/")) return next();

          // Resolve file under ./api/<route>.js — support paths like /api/find-user and /api/foo/bar
          const rel = url.split("?")[0].replace(/^\/api\//, "");
          const filePath = path.resolve(process.cwd(), "api", rel);
          const candidates = [filePath, filePath + ".js", path.join(filePath, "index.js")];
          const found = candidates.find((p) => fs.existsSync(p));
          if (!found) return next();

          // Collect body
          const chunks = [];
          req.on("data", (c) => chunks.push(c));
          await new Promise((resolve) => req.on("end", resolve));
          const rawBody = Buffer.concat(chunks).toString() || undefined;
          let parsedBody = rawBody;
          try {
            if (typeof rawBody === "string" && rawBody.length) parsedBody = JSON.parse(rawBody);
          } catch {
            // keep rawBody if not JSON
          }

          // Build minimal req/res objects expected by the handlers in api/
          const reqObj = {
            method: req.method,
            headers: req.headers,
            body: parsedBody,
            rawBody,
            query: {},
          };

          // Simple response object similar to the one used in scripts/run_*.mjs
          let statusCode = 200;
          const resObj = {
            setHeader(name, value) {
              res.setHeader(name, value);
            },
            status(code) {
              statusCode = code;
              return this;
            },
            json(payload) {
              res.statusCode = statusCode || 200;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify(payload));
              return payload;
            },
            end(body) {
              res.statusCode = statusCode || 200;
              if (body) res.end(body);
              else res.end();
            },
          };

          try {
            // Import the handler module from the file system
            const mod = await server.ssrLoadModule(found);
            if (typeof mod.default !== "function") {
              res.statusCode = 500;
              res.end(JSON.stringify({ error: "API handler has no default export" }));
              return;
            }

            // Call handler(reqObj, resObj)
            await mod.default(reqObj, resObj);
          } catch (e) {
            console.error("Error while processing dev API request:", e);
            res.statusCode = 500;
            res.end(JSON.stringify({ error: e?.message || String(e) }));
          }
        } catch (outerErr) {
          console.error("Dev API middleware failure:", outerErr);
          return next();
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  // API handlers use process.env because they also run in serverless hosting.
  for (const [key, value] of Object.entries(env)) {
    if (value && !process.env[key]) process.env[key] = value;
  }

  return {
    plugins: [react(), tailwindcss(), createApiMiddleware()],
  };
});