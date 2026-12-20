// @ts-check
/* Bramka commita wybiera testy obszaru (scripts/obszary.js, decyzja 2026-12-05) – bez przeglądarki */
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { obszary, MAPA } = require('../scripts/obszary.js');

const ROOT = path.join(__dirname, '..');

test.describe('bramka: testy obszaru', () => {
  test('plik aplikacji → jego testy; zmieniony test → on sam; bez powtórzeń, po kolei', () => {
    expect(obszary(['www/js/nodebar.js', 'tests/edit.spec.js', 'www/js/edit.js'])).toEqual([
      'tests/edit.spec.js',
      'tests/focus.spec.js',
      'tests/links.spec.js',
      'tests/nodebar.spec.js',
      'tests/tags.spec.js',
      'tests/tasks.spec.js',
      'tests/telefon.spec.js',
      'tests/wrap.spec.js',
    ]);
  });

  test('pomocniki, konfiguracja testów, package.json, nieznany plik aplikacji → wszystkie testy', () => {
    for (const p of ['tests/helpers.js', 'playwright.config.js', 'package.json', 'www/js/nowy.js', 'tests/nowy.js'])
      expect(obszary(['www/js/emoji.js', p])).toBe('WSZYSTKIE');
  });

  test('typy, dokumentacja, sam pomiar wydajności → bez testów w przeglądarce', () => {
    expect(obszary(['types/globals.d.ts', 'docs/decyzje.md', 'CLAUDE.md', 'tests/perf.spec.js'])).toEqual([]);
  });

  test('mapa zgadza się z plikami: każdy plik aplikacji i każdy wskazany test istnieje, każdy plik www/js ma wpis', () => {
    for (const [p, t] of Object.entries(MAPA)) {
      expect(fs.existsSync(path.join(ROOT, p)), p).toBe(true);
      for (const s of t) expect(fs.existsSync(path.join(ROOT, 'tests', s + '.spec.js')), s).toBe(true);
    }
    for (const f of fs.readdirSync(path.join(ROOT, 'www/js')).filter(f => f.endsWith('.js')))
      expect(MAPA['www/js/' + f], f).toBeTruthy();
  });
});
