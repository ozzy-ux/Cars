export type CameraPresetId =
  | 'front-3q'
  | 'front'
  | 'side'
  | 'rear'
  | 'top'
  | 'rear-3q';

export type ShadingMode = 'painted' | 'clay' | 'wireframe';

export interface LowriderParams {
  lengthScale: number; // 0.85 .. 1.2
  cabinHeightScale: number; // 0.7 .. 1.3
  wheelScale: number; // 0.8 .. 1.35
  hydraulicDeg: number; // 0 .. 10 (front nose tilt up)
}

export const DEFAULT_LOWRIDER_PARAMS: LowriderParams = {
  lengthScale: 1.0,
  cabinHeightScale: 1.0,
  wheelScale: 1.0,
  hydraulicDeg: 2.2,
};

/**
 * Single source of truth for the stylized 1964 Impala lowrider blockout.
 * Coordinate system: +X right, +Y up, +Z front (towards front bumper).
 */
export const LOWRIDER_DIMS = {
  // Primary lower body hull
  length: 6.1,
  halfLength: 3.05,
  width: 2.16,
  halfWidth: 1.08,
  bodyBottomY: 0.2,
  beltY: 0.8,
  bodyHeight: 0.6,

  // Front & rear deck zones along Z
  frontZ: 3.05,
  rearZ: -3.05,
  frontArchZ: 1.66,
  rearArchZ: -1.62,
  frontArchRadius: 0.34,
  frontArchHeight: 0.54,

  // Oversized caricature greenhouse cabin
  cabinBaseFrontZ: 1.12,
  cabinBaseRearZ: -1.24,
  cabinTopFrontZ: 0.56,
  cabinTopRearZ: -0.92,
  cabinBaseWidth: 1.94,
  cabinTopWidth: 1.64,
  cabinHeight: 1.38,
  pillarThickness: 0.055,
  cPillarDepth: 0.38,
  roofCapHeight: 0.075,

  // Tiny deep-dish wire-spoke wheels
  wheelRadius: 0.26,
  wheelWidth: 0.19,
  wheelTrackHalfX: 0.89,

  // Bumpers & lights
  bumperWidth: 2.32,
  bumperHeight: 0.28,
  bumperCenterY: 0.33,
  bumperDepth: 0.22,
  headlightRadius: 0.105,
  taillightRadius: 0.088,

  // Side floral trim band, kept above both wheel-arch peaks
  trimHeight: 0.15,
  trimCenterY: 0.675,
  trimFrontZ: 1.24,
  trimRearZ: -2.86,
} as const;

export interface CameraPresetSpec {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  refAngleCode: string;
}

export const CAMERA_PRESETS: CameraPresetSpec[] = [
  {
    id: 'front-3q',
    label: 'سه‌رخ جلو',
    position: [-5.7, 1.5, 6.2],
    target: [0, 0.72, 0.05],
    refAngleCode: '35°',
  },
  {
    id: 'front',
    label: 'روبرو',
    position: [0, 1.22, 7.3],
    target: [0, 0.7, 0],
    refAngleCode: '0°',
  },
  {
    id: 'side',
    label: 'جانبی',
    position: [-8.8, 1.05, 0],
    target: [0, 0.78, 0],
    refAngleCode: '90°',
  },
  {
    id: 'rear',
    label: 'پشت',
    position: [0, 1.48, -7.5],
    target: [0, 0.62, 0],
    refAngleCode: '180°',
  },
  {
    id: 'top',
    label: 'بالا',
    position: [0, 14.6, 0],
    target: [0, 0.55, 0.42],
    refAngleCode: 'TOP',
  },
  {
    id: 'rear-3q',
    label: 'سه‌رخ عقب',
    position: [-5.6, 1.6, -6.2],
    target: [0, 0.72, -0.05],
    refAngleCode: '225°',
  },
];

export const SHADING_OPTIONS: { id: ShadingMode; label: string }[] = [
  { id: 'painted', label: 'بلاک‌اوت رنگی' },
  { id: 'clay', label: 'کِلِی (فرم)' },
  { id: 'wireframe', label: 'وایرفریم' },
];
