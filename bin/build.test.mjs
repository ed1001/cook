import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pageTitle, renderPage, buildSite } from './build.mjs';

test('pageTitle extracts the first h1', () => {
  assert.equal(pageTitle('# Thai Red Curry\n\nbody', 'fallback'), 'Thai Red Curry');
});

test('pageTitle uses fallback when no h1', () => {
  assert.equal(pageTitle('no heading here', 'my-slug'), 'my-slug');
});

test('renderPage embeds title and body in a full document', () => {
  const html = renderPage({ title: 'Beef Stew', bodyHtml: '<p>hi</p>', homeHref: 'index.html' });
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /<title>Beef Stew<\/title>/);
  assert.match(html, /<p>hi<\/p>/);
  assert.match(html, /href="index.html"/);
});

test('buildSite renders recipes, cooks, and an index', async () => {
  const root = await mkdtemp(join(tmpdir(), 'cook-'));
  const recipesDir = join(root, 'recipes');
  const cooksDir = join(root, 'cooks');
  const outDir = join(root, 'site');
  await mkdir(recipesDir); await mkdir(cooksDir);
  await writeFile(join(recipesDir, 'thai.md'), '# Thai Curry\n\nyum');
  await writeFile(join(cooksDir, '2026-07-01.md'), '# Cook 2026-07-01\n\nold');
  await writeFile(join(cooksDir, '2026-07-20.md'), '# Cook 2026-07-20\n\nnew');

  const manifest = buildSite({ recipesDir, cooksDir, outDir });

  assert.deepEqual(manifest.recipes, [{ slug: 'thai', title: 'Thai Curry' }]);
  // newest cook first
  assert.equal(manifest.cooks[0].slug, '2026-07-20');

  const files = await readdir(outDir);
  assert.ok(files.includes('index.html'));
  assert.ok(files.includes('recipe-thai.html'));
  assert.ok(files.includes('cook-2026-07-20.html'));

  const index = await readFile(join(outDir, 'index.html'), 'utf8');
  assert.match(index, /Thai Curry/);        // recipe listed
  assert.match(index, /Cook 2026-07-20/);    // latest cook featured
  const recipe = await readFile(join(outDir, 'recipe-thai.html'), 'utf8');
  assert.match(recipe, /<h1>Thai Curry<\/h1>/);
});

test('buildSite lists side-* recipes in their own Sides section', async () => {
  const root = await mkdtemp(join(tmpdir(), 'cook-'));
  const recipesDir = join(root, 'recipes');
  const cooksDir = join(root, 'cooks');
  const outDir = join(root, 'site');
  await mkdir(recipesDir); await mkdir(cooksDir);
  await writeFile(join(recipesDir, 'thai.md'), '# Thai Curry\n\nyum');
  await writeFile(join(recipesDir, 'side-mash.md'), '# Side — Mash\n\nsoft');

  buildSite({ recipesDir, cooksDir, outDir });

  const files = await readdir(outDir);
  assert.ok(files.includes('recipe-side-mash.html'));
  const index = await readFile(join(outDir, 'index.html'), 'utf8');
  const [mains, sides] = index.split('<h2>Sides</h2>');
  assert.ok(sides, 'index has a Sides section');
  assert.match(mains, /Thai Curry/);
  assert.doesNotMatch(mains, /Mash/);
  assert.match(sides, /Side — Mash/);
});

test('renderPage links the home-screen icon and runs standalone', () => {
  const html = renderPage({ title: 'X', bodyHtml: '' });
  assert.match(html, /<link rel="apple-touch-icon" href="apple-touch-icon.png">/);
  assert.match(html, /<meta name="apple-mobile-web-app-capable" content="yes">/);
  assert.match(html, /<meta name="apple-mobile-web-app-title" content="Cook">/);
});

test('buildSite copies static files into the site root', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'cook-static-'));
  for (const d of ['recipes', 'cooks', 'static']) await mkdir(join(dir, d));
  await writeFile(join(dir, 'static', 'apple-touch-icon.png'), 'png');
  buildSite({
    recipesDir: join(dir, 'recipes'),
    cooksDir: join(dir, 'cooks'),
    staticDir: join(dir, 'static'),
    outDir: join(dir, 'site'),
  });
  assert.equal(await readFile(join(dir, 'site', 'apple-touch-icon.png'), 'utf8'), 'png');
});

test('renderPage always shows the sun keep-screen-on button', () => {
  const html = renderPage({ title: 'X', bodyHtml: '' });
  assert.match(html, /<button id="wake-btn"[^>]*>☀<\/button>/);
  assert.doesNotMatch(html, /<button id="wake-btn"[^>]*hidden/);
  assert.match(html, /keepawake\.mp4/);
  assert.match(html, /navigator\.wakeLock/);
  assert.match(html, /cook-wake-until/);
});

test('single tildes stay literal; only double tildes strike through', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'cook-tilde-'));
  for (const d of ['recipes', 'cooks']) await mkdir(join(dir, d));
  await writeFile(join(dir, 'recipes', 'r.md'), '# R\n\n**Yield:** ~27 mains + ~24 sides (~13 days). Then ~~gone~~.');
  buildSite({ recipesDir: join(dir, 'recipes'), cooksDir: join(dir, 'cooks'), outDir: join(dir, 'site') });
  const html = await readFile(join(dir, 'site', 'recipe-r.html'), 'utf8');
  assert.match(html, /~27 mains \+ ~24 sides \(~13 days\)/);
  assert.doesNotMatch(html, /<del>27/);
  assert.match(html, /<del>gone<\/del>/);
});

test('recipe pages render the scale picker; only ingredients are scalable', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'cook-scale-'));
  for (const d of ['recipes', 'cooks']) await mkdir(join(dir, d));
  await writeFile(join(dir, 'recipes', 'chili.md'),
    '# Chili\n\n## Ingredients (6 portions)\n- 1 kg mince\n\n## Method\n1. Brown 1 kg mince.\n');
  buildSite({ recipesDir: join(dir, 'recipes'), cooksDir: join(dir, 'cooks'), outDir: join(dir, 'site') });
  const html = await readFile(join(dir, 'site', 'recipe-chili.html'), 'utf8');
  assert.match(html, /<div class="sec scale-bar" data-tab="ingredients">/);
  for (const [f, l] of [['0.5', '½'], ['1', '1'], ['1.5', '1½'], ['2', '2'], ['3', '3']]) {
    assert.match(html, new RegExp(`<button type="button" data-f="${f}">${l}</button>`));
  }
  assert.match(html, /<section class="sec" data-tab="ingredients" data-scale="heading">/);
  assert.match(html, /<section class="sec" data-tab="method">/);
  assert.doesNotMatch(html, /<section[^>]*data-tab="method"[^>]*data-scale/);
  assert.match(html, /var scaleText=function scaleText\(/); // scaling code shipped to the page
});

test('cook pages scale the shopping list and dish ingredient lists, not methods', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'cook-scale-'));
  for (const d of ['recipes', 'cooks']) await mkdir(join(dir, d));
  await writeFile(join(dir, 'cooks', '2026-12-01.md'), [
    '# Cook', '', '## Shopping list', '- Onions — 4', '',
    '## Mise en place', '- Dice 4 onions', '',
    '## Stew (~6 portions)', '- 2 onions', '', '1. Fry 2 onions.', '',
    '## Method — Curry (~6 portions)', '1. Fry 2 onions.', '',
  ].join('\n'));
  buildSite({ recipesDir: join(dir, 'recipes'), cooksDir: join(dir, 'cooks'), outDir: join(dir, 'site') });
  const html = await readFile(join(dir, 'site', 'cook-2026-12-01.html'), 'utf8');
  assert.match(html, /<div class="sec scale-bar" data-tab="shop">/);
  assert.match(html, /<div class="sec scale-bar" data-tab="cook">/);
  assert.match(html, /<section class="sec" data-tab="shop" data-scale="list">/);
  assert.match(html, /<section class="sec" data-tab="prep">/);
  assert.match(html, /<section class="sec" data-tab="cook" data-role="dish" data-scale="list"><h2>Stew/);
  assert.match(html, /<section class="sec" data-tab="cook" data-role="dish"><h2>Method — Curry/);
  assert.match(html, /<div class="seg view">/); // view toggle keeps its own selector
});
