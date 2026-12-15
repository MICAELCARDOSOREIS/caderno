#!/usr/bin/env node
/**
 * Harness de verificação arquitetural — MVVM Sofisticado + Limite de 1200 linhas por arquivo.
 *
 * Regras verificadas:
 * 1. Limite máximo de 1200 linhas por arquivo em `src/` (com trava/ratchet temporária para 5 arquivos legados).
 * 2. `src/shared/` nunca importa `src/features/` ou `src/app/`.
 * 3. Camadas puras (`model/` e `usecase/`): zero imports de `react`, `react-dom`, `next/*` e zero `fetch(`.
 * 4. Camada `viewmodel/`: apenas `.ts` (sem JSX), zero imports de `next/navigation` ou `next/router`.
 * 5. Camada `view/`: proibido importar `infra/` ou `usecase/` diretamente, e proibido chamar `fetch(` diretamente.
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "src");
const MAX_LINES = 1200;

/**
 * Trava temporária (ratchet) para os 3 módulos CSS legados acima de 1200 linhas.
 * Todos os arquivos `.ts` e `.tsx` do projeto respeitam o teto de 1200 linhas.
 */
const LEGACY_LINE_LIMITS = {
  "src/features/biblioteca/board.module.css": 2285,
  "src/features/diario/diario.module.css": 2267,
  "src/features/landing/components/landing.module.css": 1865,
};

const CODE_EXTENSIONS = new Set([".ts", ".tsx", ".css"]);

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(full));
    } else if (CODE_EXTENSIONS.has(path.extname(entry.name))) {
      files.push(full);
    }
  }
  return files;
}

function extractImports(content) {
  const imports = [];
  const regex = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;
  let match;
  while ((match = regex.exec(content)) !== null) {
    imports.push(match[1]);
  }
  return imports;
}

function hasDirectFetch(content) {
  const stripped = content
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
  return /\bfetch\s*\(/.test(stripped);
}

const violations = [];
const warnings = [];
const files = walk(SRC_DIR);

for (const absPath of files) {
  const relPath = path.relative(ROOT, absPath).split(path.sep).join("/");
  const ext = path.extname(relPath);
  const content = fs.readFileSync(absPath, "utf8");
  const lines = content.split("\n").length;

  // 1. Limite de 1200 linhas por arquivo
  const legacyLimit = LEGACY_LINE_LIMITS[relPath];
  if (legacyLimit !== undefined) {
    if (lines > legacyLimit) {
      violations.push(
        `[MAX-LINES] ${relPath}: ${lines} linhas (ultrapassou o teto legado de ${legacyLimit}; alvo <= ${MAX_LINES})`,
      );
    } else if (lines <= MAX_LINES) {
      warnings.push(
        `[RATCHET] ${relPath}: agora tem ${lines} linhas (<= ${MAX_LINES}); remova-o de LEGACY_LINE_LIMITS.`,
      );
    }
  } else if (lines > MAX_LINES) {
    violations.push(
      `[MAX-LINES] ${relPath}: ${lines} linhas (limite máximo: ${MAX_LINES} linhas)`,
    );
  }

  // Regras de import/camada se aplicam apenas a TS/TSX fora de __tests__
  if (ext === ".css" || relPath.includes("/__tests__/") || /\.test\.tsx?$/.test(relPath)) {
    continue;
  }

  const imports = extractImports(content);

  // 2. Fronteira src/shared/ nunca importa src/features/ ou src/app/
  if (relPath.startsWith("src/shared/")) {
    for (const imp of imports) {
      if (imp.startsWith("@/features/") || imp.startsWith("@/app/") || imp.includes("/features/")) {
        violations.push(
          `[SHARED-BOUNDARY] ${relPath}: src/shared/ não pode importar "${imp}"`,
        );
      }
    }
  }

  // 3. Camadas puras: model/ e usecase/
  if (relPath.includes("/model/") || relPath.includes("/usecase/")) {
    for (const imp of imports) {
      if (
        imp === "react" ||
        imp.startsWith("react/") ||
        imp === "react-dom" ||
        imp.startsWith("next/")
      ) {
        violations.push(
          `[MVVM-PURE] ${relPath}: camada model/usecase não pode importar "${imp}"`,
        );
      }
    }
    if (hasDirectFetch(content)) {
      violations.push(
        `[MVVM-PURE] ${relPath}: camada model/usecase não pode chamar fetch() diretamente`,
      );
    }
  }

  // 4. Camada viewmodel/
  if (relPath.includes("/viewmodel/")) {
    if (ext === ".tsx") {
      violations.push(
        `[MVVM-VIEWMODEL] ${relPath}: ViewModel deve ser arquivo .ts (sem JSX)`,
      );
    }
    const trimmedStart = content.trimStart();
    if (!trimmedStart.startsWith('"use client"') && !trimmedStart.startsWith("'use client'")) {
      violations.push(
        `[MVVM-VIEWMODEL] ${relPath}: ViewModel React Hook no Next.js App Router deve iniciar com "use client";`,
      );
    }
    for (const imp of imports) {
      if (imp === "next/navigation" || imp === "next/router") {
        violations.push(
          `[MVVM-VIEWMODEL] ${relPath}: navegação ("${imp}") pertence à View, não à ViewModel`,
        );
      }
    }
  }

  // 5. Camada view/
  if (relPath.includes("/view/")) {
    for (const imp of imports) {
      if (
        imp.includes("/infra/") ||
        imp.includes("/usecase/") ||
        imp.startsWith("../infra") ||
        imp.startsWith("../usecase")
      ) {
        violations.push(
          `[MVVM-VIEW] ${relPath}: View não pode importar infra/usecase diretamente ("${imp}")`,
        );
      }
    }
    if (hasDirectFetch(content)) {
      violations.push(
        `[MVVM-VIEW] ${relPath}: View não pode chamar fetch() diretamente (delegue para ViewModel -> UseCase -> Infra)`,
      );
    }
  }
}

if (warnings.length > 0) {
  console.log("Avisos de arquitetura:");
  for (const warning of warnings) {
    console.log(`  - ${warning}`);
  }
}

if (violations.length > 0) {
  console.error(`\nFalha no harness arquitetural (${violations.length} violação(ões)):`);
  for (const violation of violations) {
    console.error(`  ✗ ${violation}`);
  }
  process.exit(1);
}

console.log(
  `✓ Harness arquitetural MVVM + limite de ${MAX_LINES} linhas aprovado (${files.length} arquivos verificados).`,
);
