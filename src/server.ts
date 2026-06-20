import express from "express";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync, existsSync } from "node:fs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(__dirname, "..");

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

// Serve static files
app.use(express.static(resolve(PROJECT_ROOT, "public")));

// Serve node_modules for browser imports
app.use("/node_modules", express.static(resolve(PROJECT_ROOT, "node_modules")));

// Serve assets (models, textures, animations, voices)
app.use("/assets", express.static(resolve(PROJECT_ROOT, "assets")));

// API: serve persona config
app.get("/api/persona/:id", (req, res) => {
  const personaPath = resolve(PROJECT_ROOT, "personas", `${req.params.id}.json`);
  if (!existsSync(personaPath)) {
    res.status(404).json({ error: `Persona "${req.params.id}" not found` });
    return;
  }
  const data = JSON.parse(readFileSync(personaPath, "utf-8"));
  res.json(data);
});

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "ok", project: "StrawMan" });
});

// Only start if called directly (not imported)
const isMain = process.argv[1]?.includes("server");
if (isMain) {
  app.listen(PORT, () => {
    console.log(`StrawMan render server at http://localhost:${PORT}`);
  });
}

export { app };
