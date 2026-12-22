import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  RotateCcw,
  SlidersHorizontal,
  TriangleAlert,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  DEFAULT_LOWRIDER_PARAMS,
  SHADING_OPTIONS,
  type CameraPresetId,
  type LowriderParams,
  type ShadingMode,
} from '../three/dimensions';
import {
  getCameraPreset,
  sanitizeLowriderParams,
} from '../three/lowriderMath';
import { buildLowrider, type LowriderRig, type LowriderStats } from '../three/buildLowrider';
import { formatFaNumber } from '../utils/turnaround';

function createStudioBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#ff9860');
  grad.addColorStop(0.55, '#fb7d62');
  grad.addColorStop(1.0, '#f36362');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 128, 12, 256, 128, 240);
  grad.addColorStop(0.0, 'rgba(38, 12, 18, 0.56)');
  grad.addColorStop(0.52, 'rgba(38, 12, 18, 0.24)');
  grad.addColorStop(1.0, 'rgba(38, 12, 18, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();

/** True when the camera is close enough to a pure side profile that perspective would reveal the far tire. */
function cameraIsSideProfile(camera: THREE.PerspectiveCamera, target: THREE.Vector3): boolean {
  const dx = camera.position.x - target.x;
  const dy = camera.position.y - target.y;
  const dz = camera.position.z - target.z;
  const horiz = Math.hypot(dx, dz);
  const dist = Math.hypot(dx, dy, dz);
  if (horiz < 1e-4 || dist < 1e-4) return false;
  return Math.abs(dz) / horiz < 0.12 && Math.abs(dy) / dist < 0.28;
}

export function LowriderViewport3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<LowriderRig | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const cameraGoalRef = useRef<{
    active: boolean;
    pos: [number, number, number];
    target: [number, number, number];
  }>({
    active: false,
    pos: CAMERA_PRESETS[0].position,
    target: CAMERA_PRESETS[0].target,
  });
  const bgTexturesRef = useRef<{
    painted: THREE.CanvasTexture | null;
    clayColor: THREE.Color;
    scene: THREE.Scene | null;
  }>({
    painted: null,
    clayColor: new THREE.Color(0xede7e3),
    scene: null,
  });

  const [preset, setPreset] = useState<CameraPresetId>('front-3q');
  const [shading, setShading] = useState<ShadingMode>('painted');
  const [params, setParams] = useState<LowriderParams>(DEFAULT_LOWRIDER_PARAMS);
  const [dockOpen, setDockOpen] = useState(true);
  const [slidersOpen, setSlidersOpen] = useState(false);
  const [stats, setStats] = useState<LowriderStats>({
    triangles: 0,
    meshes: 0,
    modules: 4,
  });
  const [webglError, setWebglError] = useState(false);

  // Store latest shading/params in refs so mount effect reads current state cleanly
  const shadingRef = useRef(shading);
  const paramsRef = useRef(params);
  shadingRef.current = shading;
  paramsRef.current = params;

  // Keyboard shortcut: H collapses/expands the bottom control dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Initialize Three.js renderer, scene, lights, modular car, and on-demand render loop once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(probe.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 540;
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    // WebGL context loss safety
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const handleContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const backdropTex = createStudioBackdropTexture();
    scene.background = backdropTex;
    bgTexturesRef.current.painted = backdropTex;
    bgTexturesRef.current.scene = scene;

    // Mandatory studio environment reflection map (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Camera positioned at iconic front 3/4 reference framing
    const initialPreset = getCameraPreset('front-3q');
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100);
    camera.position.set(...initialPreset.position);
    cameraRef.current = camera;

    // The side reference is a flat profile. A perspective side camera lets the
    // far tire peek past the near tire below the rocker, so the settled side
    // preset renders orthographically and matches that profile.
    const sideCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    const syncSideCamera = () => {
      const dist = camera.position.distanceTo(controls.target);
      const halfH = dist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
      const halfW = halfH * camera.aspect;
      sideCamera.left = -halfW;
      sideCamera.right = halfW;
      sideCamera.top = halfH;
      sideCamera.bottom = -halfH;
      sideCamera.zoom = 1;
      sideCamera.position.copy(camera.position);
      sideCamera.quaternion.copy(camera.quaternion);
      sideCamera.up.copy(camera.up);
      sideCamera.updateProjectionMatrix();
    };

    const controls = new OrbitControls(camera, renderer.domElement);
    controlsRef.current = controls;
    controls.target.set(...initialPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.6;
    controls.maxDistance = 16;
    controls.maxPolarAngle = Math.PI / 2 - 0.025;
    controls.update();

    // Warm/cool 3-point studio lighting rig
    const hemi = new THREE.HemisphereLight(0xfff1e6, 0xd87c76, 0.62);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e8, 0.62);
    keyLight.position.set(-4.2, 6.4, 5.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffe8f2, 0.18);
    rimLight.position.set(1.4, 4.2, -6.2);
    scene.add(rimLight);

    // Subtle studio floor shadow receiver + contact grounding disc
    const groundGeo = new THREE.PlaneGeometry(40, 40);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.ShadowMaterial({ opacity: 0.18 });
    const groundPlane = new THREE.Mesh(groundGeo, groundMat);
    groundPlane.receiveShadow = true;
    scene.add(groundPlane);

    const contactTex = createContactShadowTexture();
    const contactGeo = new THREE.PlaneGeometry(3.4, 7.6);
    contactGeo.rotateX(-Math.PI / 2);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.88,
    });
    const contactDisc = new THREE.Mesh(contactGeo, contactMat);
    contactDisc.position.y = 0.008;
    scene.add(contactDisc);

    // Very subtle orthographic floor reference grid (visible cleanly underneath)
    const floorGrid = new THREE.GridHelper(14, 14, 0x8f434a, 0xa8585b);
    floorGrid.position.y = 0.004;
    if (Array.isArray(floorGrid.material)) {
      floorGrid.material.forEach((m) => {
        m.transparent = true;
        m.opacity = 0.08;
      });
    } else {
      floorGrid.material.transparent = true;
      floorGrid.material.opacity = 0.08;
    }
    scene.add(floorGrid);

    // Build modular lowrider rig
    const rig = buildLowrider(renderer.capabilities.getMaxAnisotropy());
    rig.updateParams(paramsRef.current);
    rig.setShadingMode(shadingRef.current);
    scene.add(rig.root);
    rigRef.current = rig;
    setStats(rig.stats);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Coalesced on-demand renderer + software-WebGL pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (disposed) return;
        const delta = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        renderDirty = false;

        // Smooth camera preset transition (instant on software WebGL for crisp verification)
        if (cameraGoalRef.current.active) {
          _desiredPos.set(...cameraGoalRef.current.pos);
          _desiredTarget.set(...cameraGoalRef.current.target);

          if (isSoftwareGl) {
            camera.position.copy(_desiredPos);
            controls.target.copy(_desiredTarget);
            cameraGoalRef.current.active = false;
          } else {
            const dampLambda = 8.5;
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredPos.x, dampLambda, delta);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredPos.y, dampLambda, delta);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredPos.z, dampLambda, delta);

            controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, dampLambda, delta);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, dampLambda, delta);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, dampLambda, delta);

            const posDist = camera.position.distanceTo(_desiredPos);
            const tgtDist = controls.target.distanceTo(_desiredTarget);
            if (posDist < 0.02 && tgtDist < 0.02) {
              camera.position.copy(_desiredPos);
              controls.target.copy(_desiredTarget);
              cameraGoalRef.current.active = false;
            } else {
              renderDirty = true;
            }
          }
        }

        controls.update();
        // Stay orthographic for any nearly side-on view, including zoom, so the
        // far tire cannot peek past the near tire below the rocker.
        if (cameraIsSideProfile(camera, controls.target)) {
          syncSideCamera();
          renderer.render(scene, sideCamera);
        } else {
          renderer.render(scene, camera);
        }

        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    requestRenderRef.current = requestRender;

    // Cancel camera glide immediately when user interacts with OrbitControls
    const onControlStart = () => {
      cameraGoalRef.current.active = false;
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', requestRender);

    const resizeObserver = new ResizeObserver(() => {
      const nextW = container.clientWidth || 1;
      const nextH = container.clientHeight || 1;
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      if (cameraIsSideProfile(camera, controls.target)) syncSideCamera();
      renderer.setSize(nextW, nextH);
      requestRender();
    });
    resizeObserver.observe(container);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      rig.dispose();
      cameraRef.current = null;
      controlsRef.current = null;
      envTarget.dispose();
      backdropTex.dispose();
      contactTex.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      contactGeo.dispose();
      contactMat.dispose();
      floorGrid.geometry.dispose();
      if (Array.isArray(floorGrid.material)) {
        floorGrid.material.forEach((m) => m.dispose());
      } else {
        floorGrid.material.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      rigRef.current = null;
      requestRenderRef.current = null;
    };
  }, []);

  // Push param changes cleanly into existing 3D rig without remounting WebGL
  useEffect(() => {
    rigRef.current?.updateParams(params);
    requestRenderRef.current?.();
  }, [params]);

  // Push shading mode changes cleanly and adjust background studio tone
  useEffect(() => {
    rigRef.current?.setShadingMode(shading);
    const { scene, painted, clayColor } = bgTexturesRef.current;
    if (scene) {
      scene.background = shading === 'painted' ? painted : clayColor;
    }
    requestRenderRef.current?.();
  }, [shading]);

  const handleSelectPreset = (id: CameraPresetId) => {
    setPreset(id);
    const spec = getCameraPreset(id);
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (camera) {
      // Straight-down views need a non-Y up vector or OrbitControls rolls the car ~45°.
      if (id === 'top') {
        camera.up.set(0, 0, -1);
      } else {
        camera.up.set(0, 1, 0);
      }
      controls?.update();
    }
    cameraGoalRef.current = {
      active: true,
      pos: spec.position,
      target: spec.target,
    };
    requestRenderRef.current?.();
  };

  const handleParamChange = <K extends keyof LowriderParams>(key: K, value: number) => {
    setParams((prev) => sanitizeLowriderParams({ ...prev, [key]: value }));
  };

  const handleReset = () => {
    setParams(DEFAULT_LOWRIDER_PARAMS);
    handleSelectPreset('front-3q');
  };

  return (
    <section
      id="threejs-blockout"
      className="relative h-full w-full overflow-hidden bg-[#F68466]"
      aria-label="پیش‌نمایش سه‌بعدی لورایدر ۶۴"
    >
      {/* Dedicated isolated WebGL canvas mount (no sibling overlays inside mountRef) */}
      <div className="relative h-full w-full">
        <div
          ref={mountRef}
          data-testid="lowrider-canvas-mount"
          data-preset={preset}
          data-shading={shading}
          data-triangles={stats.triangles}
          className="h-full w-full"
        />

        {/* Graceful fallback if WebGL context cannot be initialized */}
        {webglError && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#FAF8F7] p-6 text-center text-[#1F181B]">
            <TriangleAlert className="h-8 w-8 text-[#C2185B]" aria-hidden="true" />
            <p className="text-base font-semibold">مرورگر در حال حاضر از WebGL پشتیبانی نمی‌کند.</p>
            <p className="max-w-md text-xs leading-relaxed text-[#65575D]">
              برای نمایش مدل سه‌بعدی، شتاب‌دهنده گرافیکی مرورگر را فعال کنید.
            </p>
          </div>
        )}

        {/* Minimal Top-Right Label (Solid rgba, NO backdrop-blur over WebGL) */}
        <div className="pointer-events-none absolute right-4 top-4 z-10 rounded-xl border border-black/10 bg-[#FAF8F7]/90 px-3 py-2 text-[#1F181B] shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span>لورایدر ۶۴</span>
            <span aria-hidden="true" className="text-[#65575D]/60">·</span>
            <span className="font-mono text-[11px] font-normal text-[#65575D] tabular-nums">
              {formatFaNumber(stats.triangles)} مثلث
            </span>
          </div>
        </div>

        {/* Unified Collapsible Bottom Control Dock (Solid rgba, NO backdrop-blur!) */}
        <div
          className="absolute bottom-4 left-1/2 z-20 flex w-[min(920px,calc(100%-24px))] -translate-x-1/2 flex-col items-center"
        >
          {/* Collapse / Expand tab handle */}
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            aria-expanded={dockOpen}
            aria-label={dockOpen ? 'مخفی کردن نوار کنترل‌ها' : 'نمایش نوار کنترل‌ها'}
            className="mb-1.5 inline-flex items-center gap-1.5 rounded-t-lg rounded-b-sm border border-black/10 bg-[#1F181B]/90 px-3 py-1 text-[11px] font-medium text-white shadow-sm transition-colors hover:bg-[#1F181B]"
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>بستن کنترل‌ها</span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>نمایش کنترل‌ها</span>
              </>
            )}
          </button>

          {dockOpen && (
            <div className="w-full rounded-2xl border border-black/10 bg-[#FAF8F7]/96 p-3 shadow-lg">
              {/* Main single horizontal row: Camera presets + Shading + Sliders toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {/* Camera angle presets */}
                <div
                  className="flex flex-wrap items-center gap-1 rounded-lg bg-[#EAE3DF]/70 p-1"
                  role="tablist"
                  aria-label="زاویه دوربین سه‌بعدی"
                >
                  {CAMERA_PRESETS.map((item) => {
                    const active = preset === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => handleSelectPreset(item.id)}
                        className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-white text-[#1F181B] shadow-xs'
                            : 'text-[#65575D] hover:text-[#1F181B]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {/* Shading modes */}
                <div
                  className="flex items-center gap-1 rounded-lg bg-[#EAE3DF]/70 p-1"
                  role="tablist"
                  aria-label="حالت نمایش مدل"
                >
                  {SHADING_OPTIONS.map((opt) => {
                    const active = shading === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setShading(opt.id)}
                        className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#C2185B] text-white'
                            : 'text-[#65575D] hover:text-[#1F181B]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {/* Expand proportion tuning sliders + reset */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSlidersOpen((prev) => !prev)}
                    aria-expanded={slidersOpen}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                      slidersOpen
                        ? 'border-[#C2185B] bg-[#C2185B]/10 text-[#9E1349]'
                        : 'border-[#DCD2CD] bg-white text-[#1F181B] hover:bg-[#F3EEEB]'
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>تناسبات</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    aria-label="بازنشانی دوربین و تناسبات"
                    className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[#DCD2CD] bg-white text-[#4A3E43] transition-colors hover:bg-[#F3EEEB] hover:text-[#1F181B]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Optional Proportion Tuning Drawer */}
              {slidersOpen && (
                <div className="mt-3 grid grid-cols-1 gap-4 border-t border-[#E7DEDA] pt-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="flex flex-col gap-1 text-xs">
                    <div className="flex items-center justify-between text-[#4A3E43]">
                      <span>ارتفاع کابین</span>
                      <span dir="ltr" className="font-mono text-[11px] font-medium tabular-nums">
                        {params.cabinHeightScale.toFixed(2)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.7}
                      max={1.3}
                      step={0.01}
                      value={params.cabinHeightScale}
                      onChange={(e) => handleParamChange('cabinHeightScale', Number(e.target.value))}
                      className="accent-[#C2185B]"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs">
                    <div className="flex items-center justify-between text-[#4A3E43]">
                      <span>اندازه چرخ‌ها</span>
                      <span dir="ltr" className="font-mono text-[11px] font-medium tabular-nums">
                        {params.wheelScale.toFixed(2)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.8}
                      max={1.35}
                      step={0.01}
                      value={params.wheelScale}
                      onChange={(e) => handleParamChange('wheelScale', Number(e.target.value))}
                      className="accent-[#C2185B]"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs">
                    <div className="flex items-center justify-between text-[#4A3E43]">
                      <span>هیدرولیک جلو</span>
                      <span dir="ltr" className="font-mono text-[11px] font-medium tabular-nums">
                        {params.hydraulicDeg.toFixed(1)}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={10}
                      step={0.1}
                      value={params.hydraulicDeg}
                      onChange={(e) => handleParamChange('hydraulicDeg', Number(e.target.value))}
                      className="accent-[#C2185B]"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs">
                    <div className="flex items-center justify-between text-[#4A3E43]">
                      <span>طول بدنه</span>
                      <span dir="ltr" className="font-mono text-[11px] font-medium tabular-nums">
                        {params.lengthScale.toFixed(2)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.85}
                      max={1.2}
                      step={0.01}
                      value={params.lengthScale}
                      onChange={(e) => handleParamChange('lengthScale', Number(e.target.value))}
                      className="accent-[#C2185B]"
                    />
                  </label>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
