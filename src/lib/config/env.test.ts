import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readConfig } from "./env.ts";

describe("sem prévia de módulos para contas reais (D194)", () => {
  test("MVF_PREVIEW_MODULES não existe mais na configuração nem muda o modo de autenticação", () => {
    const c = readConfig({ NODE_ENV: "production", MVF_PREVIEW_MODULES: "all", MVF_DEMO_MODE: "true" });
    assert.equal(c.authMode, "unconfigured");
    assert.equal("modulesPreview" in c, false);
  });

  test("nenhum código do app lê a prévia; tela de exemplo só no modo demo local", () => {
    for (const f of ["src/components/demo/demo-module.tsx", "src/app/(app)/layout.tsx", "src/lib/products/access.ts", "src/lib/studio-ai/access.ts", "src/lib/aulas-r2/server.ts"]) {
      const src = readFileSync(f, "utf8");
      assert.doesNotMatch(src, /canPreviewModules|MVF_PREVIEW_MODULES|modulesPreview/, f);
    }
    assert.match(readFileSync("src/components/demo/demo-module.tsx", "utf8"), /if \(viewer\.kind === "demo"\) return <>\{children\}<\/>;\n  return <FeaturePlaceholder/);
    assert.doesNotMatch(readFileSync("src/app/(app)/layout.tsx", "utf8").split("const state = await loadStudentState")[1], /<DemoProvider>/, "conta real nunca recebe DemoProvider");
  });
});
