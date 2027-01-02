import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import tasks from "../../content/english/tasks.json";
import guide from "../../content/guide/stages.json";
import ui from "../../content/locales/bn-ui.json";
import { MILESTONES } from "@/domain/journey";
import { allPacks } from "@/lib/content";
import { routeFor } from "@/lib/path";

const catalogue = ui as Record<string, string>;
const missing = (texts: Iterable<string>) => [...new Set(texts)].filter((t) => !catalogue[t]?.trim()).sort();

/** Text that stays English on purpose: names, official sources, the typed confirmation word, English speech. */
const ENGLISH_ON_PURPOSE = new Set(["OathSteps", "English", "United States", "Tiếng Việt", "“Could you repeat that, please?”", "AM", "PM", "DC", "POST", "GET", "DELETE", "UTC"]);
const officialSource = (t: string) => /^(USCIS: |8 CFR )/.test(t);
const wording = (t: string) => /[A-Za-z]{2}/.test(t) && !ENGLISH_ON_PURPOSE.has(t) && !officialSource(t);

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(dir, { recursive: true }).map((f) => join(dir, String(f))).filter((f) => ext.test(f));
}

/** Parts of an expression that can be what it evaluates to. */
function results(e: ts.Expression): ts.Expression[] {
  if (ts.isParenthesizedExpression(e)) return results(e.expression);
  if (ts.isConditionalExpression(e)) return [...results(e.whenTrue), ...results(e.whenFalse)];
  if (ts.isBinaryExpression(e)) return [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(e.operatorToken.kind) ? results(e.right) : [];
  return [e];
}

/** String literals in Swift source, including those nested inside `\\(…)`. */
function swiftLiterals(code: string): string[] {
  const out: string[] = [];
  let i = 0;
  const literal = (): void => {
    let text = "";
    for (i++; i < code.length && code[i] !== '"'; i++) {
      if (code[i] !== "\\") text += code[i];
      else if (code[++i] === "(") {
        text += "\\(";
        for (let depth = 1; depth > 0 && i < code.length; ) {
          i++;
          if (code[i] === '"') literal();
          else if (code[i] === "(") depth++;
          else if (code[i] === ")") depth--;
        }
      }
    }
    out.push(text);
  };
  for (; i < code.length; i++) if (code[i] === '"') literal();
  return out;
}

describe("Bangla coverage", () => {
  it("has a draft for every message the web app shows, and no screen text bypasses translation", () => {
    const keys: string[] = [];
    const raw: string[] = [];
    // The legal text and its pages stay in English (see docs/BANGLA.md); they say so.
    const screens = [...files("src/app", /\.tsx$/), ...files("src/components", /\.tsx$/), "src/domain/journey.ts", "src/domain/writing.ts", "src/lib/offline.ts", "src/lib/path.ts", "src/lib/today.ts"].filter((f) => !/LegalText|\.test\.|layout\.tsx|\/api\//.test(f));
    for (const file of screens) {
      const sf = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      const take = (e: ts.Expression | undefined, into: string[]) => {
        for (const r of e ? results(e) : []) if (ts.isStringLiteral(r) && wording(r.text)) into.push(r.text);
      };
      const visit = (n: ts.Node) => {
        if (ts.isCallExpression(n) && /(^|\.)(tr|toast)$/.test(n.expression.getText())) take(n.arguments[0], keys);
        // Screen, Sheet and ListenButton translate these themselves.
        if (ts.isJsxAttribute(n) && ["title", "label", "backLabel", "offlineText"].includes(n.name.getText()) && n.initializer) {
          take(ts.isJsxExpression(n.initializer) ? n.initializer.expression : ts.isStringLiteral(n.initializer) ? n.initializer : undefined, keys);
        }
        // Labels kept in lists and variables: any capitalized phrase.
        if (ts.isStringLiteral(n) && /^[A-Z“{$]/.test(n.text) && / [a-z·]/.test(n.text) && !/^M[\d.]/.test(n.text) && wording(n.text)) keys.push(n.text);
        const text = ts.isJsxText(n) ? n.text.replace(/\s+/g, " ").trim() : "";
        if (wording(text) && !/[\u0980-\u09FF]/.test(text)) raw.push(`${file}: ${text}`);
        if (ts.isJsxExpression(n) && !ts.isJsxAttribute(n.parent)) {
          const found: string[] = [];
          take(n.expression, found);
          raw.push(...found.map((t) => `${file}: ${t}`));
        }
        ts.forEachChild(n, visit);
      };
      visit(sf);
    }
    expect(keys.length).toBeGreaterThan(300);
    expect(raw).toEqual([]);
    expect(missing(keys)).toEqual([]);
  });

  it("has a draft for every message in the iPhone app", () => {
    const keys: string[] = [];
    for (const file of [...files("ios/OathSteps", /(Screens|UI|App|Model)\/.*\.swift$/), ...["Journey", "Notifications", "Writing", "Validation"].map((f) => `ios/OathStepsCore/Sources/OathStepsCore/${f}.swift`)]) {
      const code = readFileSync(file, "utf8").split("\n").filter((line) => !/^\s*\/\/|fatalError|forInfoDictionaryKey|forHTTPHeaderField|method: String|MONTHS = |V(EVENT|CALENDAR)/.test(line)).join("\n");
      // Sentences and capitalized words; identifiers, SF Symbols, paths and interpolated pieces are not messages.
      keys.push(...swiftLiterals(code).filter((t) => !t.includes("\\") && (/^[A-Z“{]/.test(t) || / \w/.test(t)) && wording(t)));
    }
    expect(keys.length).toBeGreaterThan(300);
    expect(missing(keys)).toEqual([]);
  });

  it("has a draft for the guide, English task help, topics, milestones and test versions", () => {
    const items = guide.stages.flatMap((s) => s.items);
    const routes = ["2025-10-19", "2025-10-20", null].flatMap((filingDate) => [true, false].map((specialConsideration) => routeFor({ filingDate, filingDateUnknown: !filingDate, specialConsideration })));
    expect(
      missing([
        ...guide.stages.map((s) => s.title),
        ...items.flatMap((i) => [i.text, i.why, ...("actionLabel" in i && i.actionLabel ? [i.actionLabel] : [])]),
        ...[...tasks.instructions, ...tasks.vocabulary].map((t) => t.meaning),
        ...tasks.conversation.map((t) => t.tip),
        ...allPacks().flatMap((p) => [p.title, ...p.questions.map((q) => q.subsection)]),
        ...MILESTONES.flatMap((m) => [m.title, ...m.opts.map((o) => o[1])]),
        ...routes.flatMap((r) => [r.name, r.short, r.reason, r.mock, ...r.lines].filter(Boolean)),
      ]),
    ).toEqual([]);
  });

  it("keeps the exercise sentences themselves in English", () => {
    const targets = [...tasks.reading.map((t) => t.text), ...tasks.writing.map((t) => t.text), ...tasks.instructions.map((t) => t.text), ...tasks.vocabulary.map((t) => t.term), ...tasks.conversation.map((t) => t.prompt)];
    expect(targets.filter((t) => catalogue[t])).toEqual([]);
  });
});
