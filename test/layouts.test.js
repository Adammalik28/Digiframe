'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

test('posesFor mengembalikan jumlah pose yang valid untuk tiap layout', async () => {
  const { posesFor } = await import('../public/js/layouts.js');
  // strip: 2..6, default 4
  assert.equal(posesFor('strip', 4), 4);
  assert.equal(posesFor('strip', 1), 2); // min 2
  assert.equal(posesFor('strip', 10), 6); // max 6
  assert.equal(posesFor('strip', undefined), 4);

  // grid: fixed 4
  assert.equal(posesFor('grid', 2), 4);
  assert.equal(posesFor('grid', 6), 4);

  // single: fixed 1
  assert.equal(posesFor('single', 4), 1);
});

test('computeLayout menghasilkan cell yang lengkap untuk kedua side (left & right)', async () => {
  const { computeLayout } = await import('../public/js/layouts.js');

  const strip = computeLayout('strip', 4);
  assert.equal(strip.layoutId, 'strip');
  assert.equal(strip.poses, 4);
  assert.equal(strip.cells.length, 8); // 4 pose x 2 orang
  const pose0Left = strip.cells.find((c) => c.pose === 0 && c.side === 'left');
  const pose0Right = strip.cells.find((c) => c.pose === 0 && c.side === 'right');
  assert.ok(pose0Left);
  assert.ok(pose0Right);
  assert.ok(pose0Right.x > pose0Left.x);

  const grid = computeLayout('grid');
  assert.equal(grid.layoutId, 'grid');
  assert.equal(grid.poses, 4);
  assert.equal(grid.cells.length, 8);

  const single = computeLayout('single');
  assert.equal(single.layoutId, 'single');
  assert.equal(single.poses, 1);
  assert.equal(single.cells.length, 2);

  const classic = computeLayout('classic', 4);
  assert.equal(classic.layoutId, 'classic');
  assert.equal(classic.frameMode, 'group');
  assert.equal(classic.cells.length, 8);
  assert.equal(classic.groups.length, 4);

  const horizontal = computeLayout('horizontal', 3);
  assert.equal(horizontal.layoutId, 'horizontal');
  assert.equal(horizontal.cells.length, 6);

  const polaroid = computeLayout('polaroid', 2);
  assert.equal(polaroid.layoutId, 'polaroid');
  assert.equal(polaroid.frameMode, 'card');
  assert.equal(polaroid.cells.length, 4);
  assert.equal(polaroid.groups.length, 2);
});

test('layoutsFor mengembalikan layout yang kompatibel dengan jumlah pose', async () => {
  const { layoutsFor } = await import('../public/js/layouts.js');
  const for4 = layoutsFor(4);
  assert.ok(for4.includes('strip'));
  assert.ok(for4.includes('classic'));
  assert.ok(for4.includes('grid'));
  assert.ok(for4.includes('polaroid'));
  assert.ok(!for4.includes('single'));

  const for1 = layoutsFor(1);
  assert.ok(for1.includes('single'));
  assert.ok(for1.includes('polaroid'));
  assert.ok(!for1.includes('grid'));
});
