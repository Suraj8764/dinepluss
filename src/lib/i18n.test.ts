import assert from "node:assert/strict";
import test from "node:test";
import {
  formatMessage,
  isSupportedLanguage,
  lookupCulinaryTerm,
  SUPPORTED_LANGUAGES,
  UI_TRANSLATIONS,
} from "./i18n";

test("all supported languages have every UI dictionary key populated", () => {
  const baseKeys = Object.keys(UI_TRANSLATIONS.en) as Array<
    keyof typeof UI_TRANSLATIONS.en
  >;

  for (const { code } of SUPPORTED_LANGUAGES) {
    assert.ok(isSupportedLanguage(code));
    const dict = UI_TRANSLATIONS[code];
    for (const key of baseKeys) {
      const value = dict[key];
      assert.equal(typeof value, "string", `${code}.${key} must be a string`);
      assert.ok(value.trim().length > 0, `${code}.${key} must not be empty`);

      // Verify all placeholder tokens like {table} match EN
      const expectedVars = [...UI_TRANSLATIONS.en[key].matchAll(/\{[a-zA-Z0-9_]+\}/g)].map(
        (m) => m[0]
      );
      for (const placeholder of expectedVars) {
        assert.ok(
          value.includes(placeholder),
          `${code}.${key} missing placeholder ${placeholder}`
        );
      }
    }
  }
});

test("formatMessage substitutes all placeholders", () => {
  const formatted = formatMessage(UI_TRANSLATIONS.or.startedNewSessionToast, {
    table: "04",
  });
  assert.ok(formatted.includes("04"));
  assert.ok(!formatted.includes("{table}"));
});

test("lookupCulinaryTerm returns localized terms for Indian languages", () => {
  assert.equal(lookupCulinaryTerm("Vegetarian", "hi"), "शाकाहारी");
  assert.equal(lookupCulinaryTerm("Vegetarian", "or"), "ଶାକାହାରୀ");
  assert.equal(lookupCulinaryTerm("Vegetarian", "kn"), "ಸಸ್ಯಾಹಾರಿ");
  assert.equal(lookupCulinaryTerm("Vegetarian", "te"), "శాకాహారం");
  assert.equal(lookupCulinaryTerm("Vegetarian", "mr"), "शाकाहारी");
  assert.equal(lookupCulinaryTerm("Unknown Dish 123", "or"), null);
});
