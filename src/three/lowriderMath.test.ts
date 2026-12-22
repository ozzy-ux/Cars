import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAspectRatioEstimate,
  computeHydraulicTransform,
  getCameraPreset,
  sanitizeLowriderParams,
} from './lowriderMath';
import { DEFAULT_LOWRIDER_PARAMS, LOWRIDER_DIMS } from './dimensions';

test('sanitizeLowriderParams clamps out-of-range and NaN inputs safely', () => {
  const result = sanitizeLowriderParams({
    lengthScale: 2.5,
    cabinHeightScale: 0.2,
    wheelScale: Number.NaN,
    hydraulicDeg: -5,
  });

  assert.equal(result.lengthScale, 1.2);
  assert.equal(result.cabinHeightScale, 0.7);
  assert.equal(result.wheelScale, 1);
  assert.equal(result.hydraulicDeg, 0);
});

test('getCameraPreset returns matching preset or falls back to front-3q', () => {
  assert.equal(getCameraPreset('rear').refAngleCode, '180°');
  assert.equal(getCameraPreset('top').refAngleCode, 'TOP');
  assert.equal(getCameraPreset('front-3q').id, 'front-3q');
});

test('computeHydraulicTransform keeps wheels grounded at y = wheelRadius', () => {
  const flat = computeHydraulicTransform({ ...DEFAULT_LOWRIDER_PARAMS, hydraulicDeg: 0 });
  const hopped = computeHydraulicTransform({ ...DEFAULT_LOWRIDER_PARAMS, hydraulicDeg: 8 });

  assert.equal(flat.rearWheelY, LOWRIDER_DIMS.wheelRadius);
  assert.equal(flat.frontWheelY, LOWRIDER_DIMS.wheelRadius);
  assert.equal(flat.pitchRad, 0);
  assert.ok(hopped.pitchRad > flat.pitchRad);
  assert.ok(hopped.bodyLiftY > flat.bodyLiftY);
});

test('computeAspectRatioEstimate reflects caricature proportions', () => {
  const base = computeAspectRatioEstimate(DEFAULT_LOWRIDER_PARAMS);
  const taller = computeAspectRatioEstimate({
    ...DEFAULT_LOWRIDER_PARAMS,
    cabinHeightScale: 1.25,
  });

  assert.ok(base.lengthToWheelRatio > 10);
  assert.ok(base.cabinToBodyRatio > 2);
  assert.ok(taller.cabinToBodyRatio > base.cabinToBodyRatio);
});
