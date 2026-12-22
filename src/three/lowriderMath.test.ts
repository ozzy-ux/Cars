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

test('default stance keeps the body level', () => {
  assert.equal(DEFAULT_LOWRIDER_PARAMS.hydraulicDeg, 0);
  assert.equal(sanitizeLowriderParams({}).hydraulicDeg, 0);
  assert.equal(computeHydraulicTransform(DEFAULT_LOWRIDER_PARAMS).pitchRad, 0);
});

test('computeHydraulicTransform keeps wheels grounded and rear exhaust above floor', () => {
  const flat = computeHydraulicTransform({ ...DEFAULT_LOWRIDER_PARAMS, hydraulicDeg: 0 });
  const hopped = computeHydraulicTransform({ ...DEFAULT_LOWRIDER_PARAMS, hydraulicDeg: 8 });

  assert.equal(flat.rearWheelY, LOWRIDER_DIMS.wheelRadius);
  assert.equal(flat.frontWheelY, LOWRIDER_DIMS.wheelRadius);
  assert.equal(flat.pitchRad, 0);
  assert.ok(hopped.pitchRad > flat.pitchRad);
  assert.ok(hopped.bodyLiftY > flat.bodyLiftY);

  for (const deg of [0, 2.2, 6, 10]) {
    for (const lengthScale of [0.85, 1, 1.2]) {
      for (const wheelScale of [0.8, 1, 1.35]) {
        const res = computeHydraulicTransform({
          ...DEFAULT_LOWRIDER_PARAMS,
          hydraulicDeg: deg,
          lengthScale,
          wheelScale,
        });
        const exhaustRelZ = (LOWRIDER_DIMS.rearZ - 0.25 - LOWRIDER_DIMS.rearArchZ) * lengthScale;
        const exhaustY =
          res.bodyLiftY +
          (0.19 - 0.032) * Math.cos(res.pitchRad) +
          exhaustRelZ * Math.sin(res.pitchRad);
        assert.ok(
          exhaustY >= 0.049,
          `Exhaust clipped floor (y=${exhaustY}) at deg=${deg}, length=${lengthScale}, wheel=${wheelScale}`,
        );
      }
    }
  }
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
