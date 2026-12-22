import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTriangleBudget,
  clampComparePercent,
  clampZoomLevel,
  filterCarViews,
  mapLightboxKey,
  stepViewIndex,
} from './turnaround';
import { CAR_VIEWS, PARTS_FEASIBILITY } from '../data/carViews';

test('filterCarViews returns all views or filters accurately by category', () => {
  assert.equal(filterCarViews(CAR_VIEWS, 'all').length, CAR_VIEWS.length);

  const ortho = filterCarViews(CAR_VIEWS, 'orthographic');
  assert.equal(ortho.length, 4);
  assert.ok(ortho.every((view) => view.category === 'orthographic'));

  const perspective = filterCarViews(CAR_VIEWS, 'perspective');
  assert.equal(perspective.length, 3);
  assert.ok(perspective.every((view) => view.category === 'perspective'));
});

test('stepViewIndex wraps forwards and backwards safely', () => {
  assert.equal(stepViewIndex(0, 7, -1), 6);
  assert.equal(stepViewIndex(6, 7, 1), 0);
  assert.equal(stepViewIndex(2, 7, 2), 4);
  assert.equal(stepViewIndex(0, 0, 1), 0);
});

test('clampComparePercent clamps out-of-range and NaN values', () => {
  assert.equal(clampComparePercent(-15), 0);
  assert.equal(clampComparePercent(130), 100);
  assert.equal(clampComparePercent(42.36), 42.4);
  assert.equal(clampComparePercent(Number.NaN), 50);
});

test('clampZoomLevel bounds scale between 1x and 3x', () => {
  assert.equal(clampZoomLevel(0.25), 1);
  assert.equal(clampZoomLevel(4.5), 3);
  assert.equal(clampZoomLevel(1.75), 1.75);
  assert.equal(clampZoomLevel(Number.POSITIVE_INFINITY), 1);
});

test('mapLightboxKey matches RTL navigation expectations', () => {
  assert.equal(mapLightboxKey('Escape'), 'close');
  assert.equal(mapLightboxKey('ArrowLeft'), 'next');
  assert.equal(mapLightboxKey('ArrowRight'), 'prev');
  assert.equal(mapLightboxKey('Enter'), 'none');
});

test('calculateTriangleBudget computes exact sums per workflow', () => {
  const blender = calculateTriangleBudget(PARTS_FEASIBILITY, 'blender-glb');
  const procedural = calculateTriangleBudget(PARTS_FEASIBILITY, 'procedural');

  assert.equal(blender.total, 17200);
  assert.equal(procedural.total, 11100);
  assert.ok(blender.formatted.length > 0);
  assert.ok(procedural.formatted.length > 0);
});
