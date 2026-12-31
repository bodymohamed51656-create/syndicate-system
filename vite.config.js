import path from "node:path";
import { pathToFileURL } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const LOCAL_API_ROUTES = {
  "/api/verify-human": "api/verify-human.js",
  "/api/chat": "api/chat.js",
  "/api/tts": "api/tts.js",
  "/api/verify-doc": "api/verify-doc.js",
  "/api/edu-helper": "api/edu-helper.js",
  "/api/review-content": "api/review-content.js",
};

function localVercelApiPlugin(env) {
  return {
    name: "local-vercel-api",
    apply: "serve",
    configureServer(server) {
      if (env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
      if (env.GEMINI_MODEL) process.env.GEMINI_MODEL = env.GEMINI_MODEL;
      if (env.FIREBASE_PROJECT_ID) process.env.FIREBASE_PROJECT_ID = env.FIREBASE_PROJECT_ID;
      if (env.VITE_FIREBASE_PROJECT_ID) {
        process.env.VITE_FIREBASE_PROJECT_ID = env.VITE_FIREBASE_PROJECT_ID;
      }
      if (env.FIREBASE_DATABASE_URL) {
        process.env.FIREBASE_DATABASE_URL = env.FIREBASE_DATABASE_URL;
      }
      if (env.VITE_FIREBASE_DATABASE_URL) {
        process.env.VITE_FIREBASE_DATABASE_URL = env.VITE_FIREBASE_DATABASE_URL;
      }

      server.middlewares.use(async (req, res, next) => {
        const urlPath = (req.url || "").split("?")[0];
        const fileRelPath = LOCAL_API_ROUTES[urlPath];
        if (!fileRelPath) return next();

        res.status = (code) => {
          res.statusCode = code;
          return res;
        };
        res.json = (data) => {
          if (!res.headersSent) {
            res.setHeader("Content-Type", "application/json; charset=utf-8");
          }
          res.end(JSON.stringify(data));
          return res;
        };

        if (["POST", "PUT", "PATCH"].includes(req.method || "")) {
          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          const raw = Buffer.concat(chunks).toString("utf8").trim();
          try {
            req.body = raw ? JSON.parse(raw) : {};
          } catch {
            return res.status(400).json({ error: "Invalid JSON body" });
          }
        } else {
          req.body = {};
        }

        try {
          const absUrl = pathToFileURL(path.resolve(process.cwd(), fileRelPath)).href;
          const mod = await import(`${absUrl}?t=${Date.now()}`);
          await mod.default(req, res);
        } catch (err) {
          console.error(`Local API error (${urlPath}):`, err);
          if (!res.headersSent) {
            res.status(500).json({ error: "خطأ داخلي في السيرفر المحلي." });
          }
        }
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [
      react(),
      localVercelApiPlugin(env),
    ],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: "vendor-firebase",
                test: /node_modules[\\/](firebase|@firebase)[\\/]/,
              },
              {
                name: "vendor-charts",
                test: /node_modules[\\/](recharts|d3-.*|victory-vendor)[\\/]/,
              },
            ],
          },
        },
      },
    },
  };
});