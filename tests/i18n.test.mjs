import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { HOST_ICONS } from "../shared/settings.ts";
import { dateBucketOrder, indicatorOrder } from "../client/model.ts";
import { DATE_BUCKET_LABEL_KEY, HOST_ICON_LABEL_KEY, INDICATOR_LABEL_KEY, sidebarText } from "../client/strings.ts";

const languages = ["en", "ja", "ko", "zh", "zh-CN"];
const placeholders = (text) =>
  [...new Set(text.match(/\{\{\s*[\w.]+\s*\}\}/g) ?? [])]
    .map((p) => p.replace(/\s/g, ""))
    .sort();

const resources = sidebarText.resources;

test("sidebarText supports English, Japanese, Korean, and Simplified Chinese including base zh", () => {
  assert.deepEqual(Object.keys(resources).sort(), languages);
});

test("sidebarText has every English key populated in every supported language", () => {
  const en = resources.en;
  assert.ok(en, "English resource is required");
  const problems = [];
  for (const lang of languages) {
    const entry = resources[lang];
    if (!entry) {
      problems.push(`${lang}: language missing`);
      continue;
    }
    const missing = Object.keys(en).filter(
      (key) => typeof entry[key] !== "string" || entry[key].trim() === "",
    );
    if (missing.length) problems.push(`${lang}: missing ${missing.join(", ")}`);
  }
  assert.deepEqual(problems, []);
});

test("sidebarText has no extra keys absent from English", () => {
  const problems = [];
  for (const [lang, entry] of Object.entries(resources)) {
    const extra = Object.keys(entry).filter((key) => !(key in resources.en));
    if (extra.length) problems.push(`${lang}: extra ${extra.join(", ")}`);
  }
  assert.deepEqual(problems, []);
});

test("sidebarText placeholders match English in every language", () => {
  const problems = [];
  for (const [lang, entry] of Object.entries(resources)) {
    for (const [key, value] of Object.entries(entry)) {
      if (typeof resources.en[key] !== "string") continue;
      const want = placeholders(resources.en[key]);
      const got = placeholders(value);
      if (want.join() !== got.join()) {
        problems.push(`${lang}.${key}: ${got.join(" ") || "(none)"} != en ${want.join(" ") || "(none)"}`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

test("indicator, date bucket, and host icon translation key maps cover every enum value", () => {
  for (const indicator of indicatorOrder) {
    const key = INDICATOR_LABEL_KEY[indicator];
    assert.ok(key && key in resources.en, `Missing translation key for indicator ${indicator}`);
  }
  for (const bucket of dateBucketOrder) {
    const key = DATE_BUCKET_LABEL_KEY[bucket];
    assert.ok(key && key in resources.en, `Missing translation key for date bucket ${bucket}`);
  }
  for (const icon of HOST_ICONS) {
    const key = HOST_ICON_LABEL_KEY[icon];
    assert.ok(key && key in resources.en, `Missing translation key for host icon ${icon}`);
  }
});

test("manifest assets and localized OVERVIEW docs satisfy Paseo registry publishing rules", () => {
  const root = path.resolve(import.meta.dirname, "..");
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "paseo-plugin.json"), "utf8"));
  assert.equal(manifest.id, "atlas-sidebar");
  assert.equal(manifest.name, "Atlas Sidebar");
  assert.ok(manifest.description && manifest.description.length > 10);
  assert.ok(manifest.icon && fs.existsSync(path.join(root, manifest.icon)), "manifest icon missing");
  assert.ok(Array.isArray(manifest.media) && manifest.media.length >= 1, "manifest media missing");
  for (const file of manifest.media) {
    assert.ok(fs.existsSync(path.join(root, file)), `manifest media missing: ${file}`);
  }
  assert.ok(manifest.translations && !("en" in manifest.translations), "translations must not contain en");
  for (const [tag, entry] of Object.entries(manifest.translations)) {
    assert.ok(typeof entry.name === "string" && entry.name.trim(), `translations.${tag}.name invalid`);
    assert.ok(typeof entry.description === "string" && entry.description.trim(), `translations.${tag}.description invalid`);
  }

  const forbidden = /\b(paseo\s+plugin\s+add|npm\s+install|npm\s+i)\b/i;
  for (const file of ["OVERVIEW.md", "OVERVIEW.ko.md", "OVERVIEW.ja.md", "OVERVIEW.zh-CN.md"]) {
    const content = fs.readFileSync(path.join(root, file), "utf8");
    assert.ok(content.trim().length > 200, `${file} is unexpectedly short`);
    assert.equal(forbidden.test(content), false, `${file} contains a forbidden install command`);
  }
});
