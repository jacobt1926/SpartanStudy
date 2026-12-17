import {
  addSectionDetails,
  createBuildingFloor,
  type FloorUnit,
} from "./buildingFloor";
import type { ExpoWebGLRenderingContext } from "expo-gl";
import { Asset } from "expo-asset";
import { File } from "expo-file-system";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// The loader and Expo can resolve different builds of Three.js.
function isMesh(node: THREE.Object3D): node is THREE.Mesh {
  return (node as THREE.Mesh).isMesh === true;
}

// Three r180 checks navigator.userAgent synchronously in GLTFParser.
// React Native supplies navigator.product but may omit the user agent.
export function parseModel(bytes: ArrayBuffer) {
  const loader = new GLTFLoader();
  if (
    typeof navigator === "undefined" ||
    typeof navigator.userAgent === "string"
  ) {
    return loader.parseAsync(bytes, "");
  }
  const original = Object.getOwnPropertyDescriptor(navigator, "userAgent");
  Object.defineProperty(navigator, "userAgent", {
    value: "ReactNative",
    configurable: true,
  });
  try {
    return loader.parseAsync(bytes, "");
  } finally {
    if (original) Object.defineProperty(navigator, "userAgent", original);
    else Reflect.deleteProperty(navigator, "userAgent");
  }
}

export type BuildingFloorSpec = {
  id: string;
  label: string;
  spotFloor?: string;
  floorName: string;
  units: readonly FloorUnit[];
  featuredRooms?: readonly string[];
  section?: { y: number; beacon: readonly [number, number] };
};

export type BuildingModelSpec = {
  key: string;
  title: string;
  asset: number;
  poster: number;
  markers: readonly string[];
  hiddenExteriorPrefixes?: readonly string[];
  cutaway?: { slab: number[][][]; roofY: number };
  floors: readonly BuildingFloorSpec[];
  baseHalfHeight: number;
  targetY: number;
  exteriorYaw: number;
  exteriorElevation: number;
  floorTarget?: readonly [number, number, number];
  floorZoom?: number;
  minZoom?: number;
  maxZoom?: number;
};

export type BuildingSceneOptions = {
  reduceMotion?: () => boolean;
  spotId?: string;
  spotIds?: readonly string[];
  transparent?: boolean;
  cameraHalfHeight?: number;
  fallbackWidth?: number;
  fallbackHeight?: number;
  initialCenterYRatio?: number;
  initialScale?: number;
};

export async function loadBuildingScene(
  gl: ExpoWebGLRenderingContext,
  signal: AbortSignal,
  spec: BuildingModelSpec,
  options: BuildingSceneOptions = {},
) {
  const asset = await Asset.fromModule(spec.asset).downloadAsync();
  if (!asset.localUri || signal.aborted) return;
  const bytes = await new File(asset.localUri).arrayBuffer();
  if (signal.aborted) return;
  const { scene } = await parseModel(bytes);
  if (signal.aborted) return;

  const transparent = options.transparent ?? false;
  const bufferWidth = gl.drawingBufferWidth || options.fallbackWidth || 1;
  const bufferHeight = gl.drawingBufferHeight || options.fallbackHeight || 1;
  // Expo owns the surface and its size. Three only needs the WebGL context.
  const canvas = {
    width: bufferWidth,
    height: bufferHeight,
    getContext: () => gl,
    addEventListener() {},
    removeEventListener() {},
  } as unknown as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: transparent });
  signal.addEventListener(
    "abort",
    () => {
      scene.traverse((node) => {
        if (isMesh(node)) {
          node.geometry.dispose();
          for (const material of [node.material].flat()) material.dispose();
        }
      });
      renderer.dispose();
    },
    { once: true },
  );

  if (transparent) renderer.setClearColor(0x000000, 0);
  else renderer.setClearColor(0x10261f);

  const exterior = new THREE.Group();
  exterior.add(...scene.children);
  scene.add(exterior);

  const cut = spec.cutaway
    ? new THREE.Plane(new THREE.Vector3(0, -1, 0), spec.cutaway.roofY)
    : undefined;
  renderer.localClippingEnabled = !!cut;
  exterior.traverse((node) => {
    // GLTFLoader sanitizes spaces in node.name but keeps the original here.
    const name = node.userData.name ?? node.name;
    if (spec.hiddenExteriorPrefixes?.some((prefix) => name.startsWith(prefix))) {
      node.visible = false;
    }
    if (cut && isMesh(node)) {
      for (const material of [node.material].flat()) {
        material.clippingPlanes = [cut];
      }
    }
  });

  const sun = new THREE.DirectionalLight(0xfff6e5, 2.1);
  sun.position.set(80, 110, 60);
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x9dbab2, 1.65));

  const markerObjects = spec.markers.map((name) => {
    const marker = scene.getObjectByName(name);
    if (!marker) throw new Error(`Missing ${spec.title} marker: ${name}`);
    const glow = new THREE.PointLight(0x36ff85, 125, 18);
    glow.position.y = 5;
    marker.add(glow);
    return { name, marker, glow };
  });

  let activeFloorId: string | null = null;
  let selectedSpots = options.spotIds ?? options.spotId;
  function setSpot(spotIds?: string | readonly string[]) {
    selectedSpots = spotIds;
    const requested =
      typeof spotIds === "string" ? [spotIds] : (spotIds ?? []);
    const matched = markerObjects.filter((entry) =>
      requested.includes(entry.name),
    );
    const active = matched.length > 0 ? matched : markerObjects.slice(0, 1);
    const activeSet = new Set(active.map((entry) => entry.name));
    for (const entry of markerObjects) {
      const isActive = !activeFloorId && activeSet.has(entry.name);
      entry.marker.visible = isActive;
      entry.glow.intensity = isActive ? 125 : 0;
    }
  }
  setSpot(selectedSpots);

  const floorSpecs = new Map(spec.floors.map((f) => [f.id, f]));
  const loadedFloors = new Map<string, ReturnType<typeof createBuildingFloor>>();

  const baseHalfHeight = options.cameraHalfHeight ?? spec.baseHalfHeight;
  const aspect = bufferWidth / Math.max(1, bufferHeight);
  const camera = new THREE.OrthographicCamera(
    -baseHalfHeight * aspect,
    baseHalfHeight * aspect,
    baseHalfHeight,
    -baseHalfHeight,
    1,
    500,
  );
  const minZoom = spec.minZoom ?? 0.85;
  const maxZoom = spec.maxZoom ?? 2.5;
  const exteriorTarget = new THREE.Vector3(0, spec.targetY, 0);
  const floorTarget = new THREE.Vector3(
    ...(spec.floorTarget ?? [0, spec.targetY, 0]),
  );

  let yaw = 0,
    elevation = 0,
    zoom = 1,
    centerYRatio = options.initialCenterYRatio ?? 0.5,
    frameScale = options.initialScale ?? 1;

  const target = exteriorTarget.clone();

  function applyFrustum() {
    const safeScale = Math.max(0.1, frameScale);
    const halfHeight = baseHalfHeight / safeScale;
    const halfWidth = halfHeight * aspect;
    // Place camera target at centerYRatio of the viewport height.
    // Dividing offsetY by zoom keeps the model centered at centerYRatio across pinch-zooms.
    const ndcCenterY = 1 - 2 * centerYRatio;
    const offsetY = -(ndcCenterY * halfHeight) / zoom;
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfHeight + offsetY;
    camera.bottom = -halfHeight + offsetY;
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  }

  function draw() {
    if (signal.aborted) return;
    const radius = 200 * Math.cos(elevation);
    camera.position.set(
      target.x + radius * Math.cos(yaw),
      target.y + 200 * Math.sin(elevation),
      target.z + radius * Math.sin(yaw),
    );
    camera.lookAt(target);
    applyFrustum();
    renderer.render(scene, camera);
    gl.endFrameEXP();
  }

  let frame: number | undefined;
  let displayedFloor: string | null = null;
  function displayFloor(id: string | null) {
    if (displayedFloor === id) return;
    displayedFloor = id;
    for (const [key, plan] of loadedFloors) plan.floor.visible = key === id;
  }

  function stopAnimation() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  }
  signal.addEventListener("abort", stopAnimation, { once: true });

  function positionView(animate: boolean, keepOrbit = false) {
    stopAnimation();
    const section = activeFloorId ? floorSpecs.get(activeFloorId)?.section : undefined;
    const endTarget = activeFloorId ? floorTarget.clone() : exteriorTarget;
    if (section) endTarget.y = section.y;
    const endY = section?.y ?? spec.cutaway?.roofY ?? 0;
    const endYaw = activeFloorId && !section ? Math.PI / 2 : spec.exteriorYaw;
    const endElevation = activeFloorId ? (section ? 0.98 : 1.24) : spec.exteriorElevation;
    const endZoom = activeFloorId ? spec.floorZoom ?? 1.32 : 1;
    const start = { yaw, elevation, zoom, y: cut?.constant ?? 0, target: target.clone() };
    const delta = endYaw - yaw;
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
    const duration = keepOrbit ? 320 : 760;
    const started = performance.now();
    function tick() {
      if (signal.aborted) return;
      const progress = animate && !options.reduceMotion?.()
        ? Math.min(1, (performance.now() - started) / duration)
        : 1;
      const t = progress * progress * (3 - 2 * progress);
      if (!keepOrbit) {
        yaw = start.yaw + turn * t;
        elevation = THREE.MathUtils.lerp(start.elevation, endElevation, t);
        zoom = THREE.MathUtils.lerp(start.zoom, endZoom, t);
      }
      target.lerpVectors(start.target, endTarget, t);
      if (cut) cut.constant = THREE.MathUtils.lerp(start.y, endY, t);
      // Keep the lower plan underneath until the facade reaches the next slab.
      // On exit, leave the interior in place until the roof covers it.
      if (progress === 1 || (section && cut && cut.constant >= section.y)) {
        displayFloor(activeFloorId);
      }
      draw();
      frame = progress < 1 ? requestAnimationFrame(tick) : undefined;
    }
    tick();
  }

  function reset() {
    positionView(false);
  }

  reset();

  return {
    reset,
    setSpot(spotIds?: string | readonly string[]) {
      setSpot(spotIds);
      draw();
    },
    showFloor(floorId: string | null, room?: string) {
      const previous = activeFloorId && floorSpecs.get(activeFloorId)?.section;
      activeFloorId = floorId;
      const section = floorId ? floorSpecs.get(floorId)?.section : undefined;
      exterior.visible = floorId === null || !!section;
      setSpot(selectedSpots);
      if (floorId !== null) {
        const floorSpec = floorSpecs.get(floorId);
        if (floorSpec) {
          let plan = loadedFloors.get(floorId);
          if (!plan) {
            plan = createBuildingFloor(floorSpec.floorName, floorSpec.units, {
              featuredRooms: floorSpec.featuredRooms,
            });
            if (section && spec.cutaway) {
              plan.floor.position.y = section.y;
              addSectionDetails(plan.floor, spec.cutaway.slab, section.beacon);
            }
            loadedFloors.set(floorId, plan);
            plan.floor.visible = false;
            scene.add(plan.floor);
          }
          plan.highlight(room);
        }
      }
      positionView(!!cut, !!previous && !!section);
    },
    pickRoom(x: number, y: number): string | undefined {
      if (!activeFloorId) return;
      const plan = loadedFloors.get(activeFloorId);
      if (!plan?.floor.visible) return;
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(x, y), camera);
      const hit = ray.intersectObjects(plan.rooms, false)[0]?.object;
      const picked = hit?.userData.room as string | undefined;
      plan.highlight(picked);
      draw();
      return picked;
    },
    redraw: draw,
    setFraming(nextCenterYRatio: number, nextScale: number) {
      if (
        Math.abs(nextCenterYRatio - centerYRatio) < 0.0005 &&
        Math.abs(nextScale - frameScale) < 0.0005
      ) {
        return;
      }
      centerYRatio = nextCenterYRatio;
      frameScale = nextScale;
      draw();
    },
    move(dx: number, dy: number, factor = 1) {
      if (frame !== undefined) positionView(false, true);
      yaw += dx;
      elevation = THREE.MathUtils.clamp(elevation + dy, 0.22, 1.56);
      zoom = THREE.MathUtils.clamp(zoom * factor, minZoom, maxZoom);
      draw();
    },
  };
}
