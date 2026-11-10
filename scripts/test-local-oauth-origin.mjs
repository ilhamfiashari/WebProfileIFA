import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
const source = readFileSync(new URL("../src/lib/localOAuthOrigin.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { canonicalLocalOAuthLogin } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);
const callback = "http://localhost:3001/api/auth/google/callback";
const query = "?intent=admin&redirect_to=%2Fadmin-ifa%2Fcourses";
const result = canonicalLocalOAuthLogin(
  "http://127.0.0.1:3001/api/auth/google/login" + query,
  callback,
);
assert.equal(result.href, "http://localhost:3001/api/auth/google/login" + query);
assert.equal(
  canonicalLocalOAuthLogin("http://localhost:3001/api/auth/google/login", callback),
  null,
);
assert.equal(
  canonicalLocalOAuthLogin("https://evil.example/api/auth/google/login", callback),
  null,
);
assert.equal(
  canonicalLocalOAuthLogin(
    "http://127.0.0.1:3001/api/auth/google/login",
    "https://example.com/api/auth/google/callback",
  ),
  null,
);
assert.equal(
  canonicalLocalOAuthLogin("http://[::1]:3001/api/auth/google/login", callback).origin,
  "http://localhost:3001",
);
assert.equal(
  canonicalLocalOAuthLogin("http://127.0.0.1:3001//evil.example/path?intent=user", callback).origin,
  "http://localhost:3001",
);
console.log(
  "PASS canonical localhost OAuth, IPv4/IPv6 aliases, preserved intent/return path, and no public-host rewriting.",
);
