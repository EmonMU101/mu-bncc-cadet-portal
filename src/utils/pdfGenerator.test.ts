import test from 'node:test';
import assert from 'node:assert/strict';
import {
  A4_HEIGHT_MM,
  A4_WIDTH_MM,
  computeProportionalPdfPlacement,
} from './pdfGenerator';

test('computeProportionalPdfPlacement fits standard 794x1123 A4 canvas proportionally without stretching', () => {
  const placement = computeProportionalPdfPlacement(794 * 2, 1123 * 2);
  assert.ok(Math.abs(placement.renderHeight - A4_HEIGHT_MM) < 0.2);
  assert.ok(placement.renderWidth <= A4_WIDTH_MM);
  assert.equal(placement.offsetY, 0);
  assert.ok(Math.abs(placement.offsetX - (A4_WIDTH_MM - placement.renderWidth) / 2) < 1e-6);
});

test('computeProportionalPdfPlacement scales both dimensions equally when canvas is taller than A4', () => {
  const placement = computeProportionalPdfPlacement(1588, 2500);
  const expectedRatio = A4_HEIGHT_MM / 2500;
  assert.ok(Math.abs(placement.renderHeight - A4_HEIGHT_MM) < 1e-6);
  assert.ok(Math.abs(placement.renderWidth - 1588 * expectedRatio) < 1e-6);
  assert.ok(placement.offsetX > 0);
  assert.equal(placement.offsetY, 0);
});

test('computeProportionalPdfPlacement scales both dimensions equally when canvas is wider than A4', () => {
  const placement = computeProportionalPdfPlacement(1800, 2246);
  const expectedRatio = A4_WIDTH_MM / 1800;
  assert.ok(Math.abs(placement.renderWidth - A4_WIDTH_MM) < 1e-6);
  assert.ok(Math.abs(placement.renderHeight - 2246 * expectedRatio) < 1e-6);
  assert.equal(placement.offsetX, 0);
  assert.equal(placement.offsetY, 0);
});
