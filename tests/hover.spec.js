// Podświetlenie pod kursorem (:hover) tylko przy myszy: na dotyku :hover zostaje po stuknięciu („lepkie” podświetlenie).
const { test, expect } = require('@playwright/test');
const { open } = require('./helpers');

test.beforeEach(async ({ page }) => open(page));

test('każda reguła z :hover leży w @media (hover: hover)', async ({ page }) => {
  const loose = await page.evaluate(() => {
    /** @type {string[]} */
    const out = [];
    /** @param {CSSRuleList} rules @param {boolean} inHover */
    const walk = (rules, inHover) => {
      for (const r of Array.from(rules)) {
        if (r instanceof CSSMediaRule) walk(r.cssRules, inHover || /\(hover:\s*hover\)/.test(r.conditionText));
        else if (r instanceof CSSStyleRule && r.selectorText.includes(':hover') && !inHover) out.push(r.selectorText);
      }
    };
    for (const s of Array.from(document.styleSheets)) walk(s.cssRules, false);
    return out;
  });
  expect(loose).toEqual([]);
});
