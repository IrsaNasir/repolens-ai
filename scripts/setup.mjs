import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

if (existsSync(".env.local")) console.log(".env.local already exists, nothing changed.");
else {
  const env = readFileSync(".env.example", "utf8").replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${randomBytes(32).toString("hex")}`);
  writeFileSync(".env.local", env);
  console.log("Created .env.local with a random JWT secret.");
}
