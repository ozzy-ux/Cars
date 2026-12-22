import {
  CAMERA_PRESETS,
  LOWRIDER_DIMS,
  type CameraPresetId,
  type CameraPresetSpec,
  type LowriderParams,
} from './dimensions';

export function clampParam(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function sanitizeLowriderParams(raw: Partial<LowriderParams>): LowriderParams {
  return {
    lengthScale: clampParam(raw.lengthScale ?? 1, 0.85, 1.2, 1),
    cabinHeightScale: clampParam(raw.cabinHeightScale ?? 1, 0.7, 1.3, 1),
    wheelScale: clampParam(raw.wheelScale ?? 1, 0.8, 1.35, 1),
    hydraulicDeg: clampParam(raw.hydraulicDeg ?? 2.2, 0, 10, 2.2),
  };
}

export function getCameraPreset(id: CameraPresetId): CameraPresetSpec {
  return CAMERA_PRESETS.find((preset) => preset.id === id) ?? CAMERA_PRESETS[0];
}

/**
 * Computes the vertical body pivot height so the car rotates cleanly around its rear axle
 * without dipping the rear bumper or exhaust tips through the studio floor, and keeps
 * scaled wheels clear of the front wheel arch.
 */
export function computeHydraulicTransform(params: LowriderParams): {
  pitchRad: number;
  rearWheelY: number;
  frontWheelY: number;
  bodyLiftY: number;
} {
  const wheelR = LOWRIDER_DIMS.wheelRadius * params.wheelScale;
  const pitchRad = (params.hydraulicDeg * Math.PI) / 180;
  // Wheels stay firmly planted on y = 0; body pivots around rear axle Z.
  const rearWheelY = wheelR;
  const frontWheelY = wheelR;

  // Rear-most low geometry relative to the rear axle pivot (matches buildFascia.ts)
  const exhaustMinLocalY = 0.19 - 0.032; // bottom of dual exhaust tips
  const exhaustRearRelZ = (LOWRIDER_DIMS.rearZ - 0.25 - LOWRIDER_DIMS.rearArchZ) * params.lengthScale;
  const bumperMinLocalY = LOWRIDER_DIMS.bumperCenterY - LOWRIDER_DIMS.bumperHeight / 2;
  const bumperRearRelZ = (LOWRIDER_DIMS.rearZ - 0.2 - LOWRIDER_DIMS.rearArchZ) * params.lengthScale;

  // Exact world Y offset of rear low points after bodyPivot.rotation.x = -pitchRad (T * R * S)
  const cosP = Math.cos(pitchRad);
  const sinP = Math.sin(pitchRad);
  const exhaustYAfterPitch = exhaustMinLocalY * cosP + exhaustRearRelZ * sinP;
  const bumperYAfterPitch = bumperMinLocalY * cosP + bumperRearRelZ * sinP;
  const lowestRearLocalY = Math.min(exhaustYAfterPitch, bumperYAfterPitch);

  const minClearanceY = 0.05;
  const minLiftForClearance = minClearanceY - lowestRearLocalY;
  const wheelLiftY = (wheelR - LOWRIDER_DIMS.wheelRadius) * 1.1;

  const bodyLiftY = Math.max(wheelLiftY, minLiftForClearance);

  return {
    pitchRad,
    rearWheelY,
    frontWheelY,
    bodyLiftY,
  };
}

export function computeAspectRatioEstimate(params: LowriderParams): {
  lengthToWheelRatio: number;
  cabinToBodyRatio: number;
} {
  const totalLength = LOWRIDER_DIMS.length * params.lengthScale;
  const wheelDiameter = LOWRIDER_DIMS.wheelRadius * 2 * params.wheelScale;
  const cabinH = LOWRIDER_DIMS.cabinHeight * params.cabinHeightScale;

  return {
    lengthToWheelRatio: Math.round((totalLength / wheelDiameter) * 10) / 10,
    cabinToBodyRatio: Math.round((cabinH / LOWRIDER_DIMS.bodyHeight) * 100) / 100,
  };
}
