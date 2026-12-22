import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  CATALOG,
  CEILING_HEIGHT,
  COLUMNS,
  DOORS,
  FLOOR_SLABS,
  FLOOR_ZONES,
  INSIDE_PRESETS,
  SOLID_WALLS,
  WINDOWS,
  ZONE_SIGNS_3D,
  checkInvalid,
  getRowSpec,
} from '../data/frtlabPlan';
import type { LayoutMap, Rect, WindowSpec } from '../data/types';
import type { LayoutStore } from '../state/layoutStore';
import {
  createFurnitureModel,
  createPegboardWallGroup,
  getSharedTextures,
} from './models3d';

export interface Scene3DCallbacks {
  onInspect: (id: string) => void;
  onClearInspect: () => void;
}

interface BuiltItemEntry {
  group: THREE.Group;
  signature: string;
}

interface DragState {
  id: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  moved: boolean;
  offsetX: number;
  offsetZ: number;
  before: LayoutMap;
  lastValidX: number;
  lastValidZ: number;
  isInvalid: boolean;
}

// Strictly square-on elevated diorama view (dx === 0 so every horizontal & vertical wall is 100% straight)
const DEFAULT_ORTHO_POS: [number, number, number] = [890, 2080, -2050];
const DEFAULT_ORTHO_TARGET: [number, number, number] = [890, 45, 635];
const BASE_ORTHO_HALF_H = 920;
const MIN_ORTHO_HALF_W = 1360;
const INSIDE_EYE_HEIGHT = 160;
const INSIDE_LOOK_DIST = 24;

function isCutWallColumn(col: Rect): boolean {
  const [x, z] = col;
  // Back-wall columns stand full height: East Blue Wall corners & South inner wall pillars
  if (x >= 1700) return false;
  if (x >= 500 && z >= 700) return false;
  return true;
}

function isInsideLShape(x: number, z: number, margin = 34): boolean {
  const inMain =
    x >= 20 + margin &&
    x <= 1780 - margin &&
    z >= 20 + margin &&
    z <= 780 - margin;
  const inWing =
    x >= 20 + margin &&
    x <= 520 - margin &&
    z >= 20 + margin &&
    z <= 1330 - margin;
  return inMain || inWing;
}

function clampInsideLShape(
  nx: number,
  nz: number,
  px: number,
  pz: number,
  margin = 34,
): [number, number] {
  if (isInsideLShape(nx, nz, margin)) return [nx, nz];
  if (isInsideLShape(nx, pz, margin)) return [nx, pz];
  if (isInsideLShape(px, nz, margin)) return [px, nz];
  return [px, pz];
}

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
  });
}

export class Scene3DRenderer {
  private container: HTMLElement;
  private store: LayoutStore;
  private callbacks: Scene3DCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private orthoCam: THREE.OrthographicCamera;
  private perspCam: THREE.PerspectiveCamera;
  private activeCam: THREE.Camera;

  private orthoControls: OrbitControls;
  private insideControls: OrbitControls;

  private floorGroup = new THREE.Group();
  private marksGroup = new THREE.Group();
  private cutawayGroup = new THREE.Group();
  private fullWallGroup = new THREE.Group();
  private doorsGroup = new THREE.Group();
  private pegboardGroup: THREE.Group;
  private ceilingGroup = new THREE.Group();
  private furnitureGroup = new THREE.Group();

  private selectionGroup = new THREE.Group();
  private selectionFill: THREE.Mesh;
  private selectionLine: THREE.LineLoop;

  private builtItems = new Map<string, BuiltItemEntry>();
  private zoneSignEls: { el: HTMLDivElement; data: (typeof ZONE_SIGNS_3D)[number] }[] = [];
  private tagsHost: HTMLElement;

  private visible = true;
  private disposed = false;
  private rafId = 0;
  private lastFrameTime = performance.now();
  private keysDown = new Set<string>();

  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private drag: DragState | null = null;
  private pointerDownPos: { x: number; y: number } | null = null;

  private unsubscribeStore: () => void;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    store: LayoutStore,
    callbacks: Scene3DCallbacks,
  ) {
    this.container = container;
    this.store = store;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.dataset.engine = '3d';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    const w = this.container.clientWidth || window.innerWidth || 1280;
    const h = this.container.clientHeight || window.innerHeight || 720;
    const aspect = w / Math.max(1, h);

    this.orthoCam = new THREE.OrthographicCamera(-1200, 1200, 740, -740, -6000, 12000);
    this.updateOrthoFrustum(aspect);
    this.orthoCam.position.set(...DEFAULT_ORTHO_POS);

    this.perspCam = new THREE.PerspectiveCamera(60, aspect, 4, 6500);
    this.activeCam = this.orthoCam;

    this.orthoControls = new OrbitControls(this.orthoCam, this.renderer.domElement);
    this.orthoControls.enableDamping = false;
    this.orthoControls.minZoom = 0.45;
    this.orthoControls.maxZoom = 4.6;
    this.orthoControls.maxPolarAngle = Math.PI * 0.485;
    this.orthoControls.minPolarAngle = 0.001;
    this.orthoControls.screenSpacePanning = true;
    this.orthoControls.target.set(...DEFAULT_ORTHO_TARGET);
    this.orthoControls.update();
    this.orthoControls.addEventListener('change', () => {
      if (this.store.view === '3D 全景') {
        const t = this.orthoControls.target;
        this.store.focusCenter = [
          Math.max(60, Math.min(1740, Math.round(t.x))),
          Math.max(60, Math.min(1280, Math.round(t.z))),
        ];
        if (this.visible) this.requestRender();
      }
    });

    this.insideControls = new OrbitControls(this.perspCam, this.renderer.domElement);
    this.insideControls.enableDamping = false;
    this.insideControls.enablePan = false;
    this.insideControls.enableZoom = false;
    this.insideControls.rotateSpeed = -0.52;
    this.insideControls.minPolarAngle = Math.PI * 0.14;
    this.insideControls.maxPolarAngle = Math.PI * 0.86;
    this.insideControls.enabled = false;
    this.insideControls.addEventListener('change', () => {
      if (this.visible && this.store.view === '场内') {
        this.requestRender();
      }
    });

    this.setupLighting();
    this.buildFloorAndZones();
    this.buildCutawayShell();
    this.buildFullHeightShell();
    this.buildDoors();
    this.buildCeiling();
    this.pegboardGroup = createPegboardWallGroup();

    this.scene.add(
      this.floorGroup,
      this.marksGroup,
      this.cutawayGroup,
      this.fullWallGroup,
      this.doorsGroup,
      this.pegboardGroup,
      this.ceilingGroup,
      this.furnitureGroup,
    );

    const { fill, line } = this.buildSelectionOutline();
    this.selectionFill = fill;
    this.selectionLine = line;
    this.selectionGroup.visible = false;
    this.scene.add(this.selectionGroup);

    this.tagsHost = document.getElementById('tags') || this.container;
    this.buildZoneSignElements();

    this.applyInsidePreset(this.store.insidePresetId || 'hall_west');
    this.syncFurniture();
    this.syncMode();
    this.handleResize();

    this.bindEvents();
    this.unsubscribeStore = this.store.subscribe(() => {
      if (this.store.sceneDirty) {
        this.syncFurniture();
        this.store.sceneDirty = false;
      }
      this.syncLayerVisibility();
      this.updateSelectionHighlight();
      if (this.visible) this.render();
    });

    // Expose debug handle for automated visual QA camera verification
    (window as unknown as Record<string, unknown>).__frtlab3d = this;
  }

  private setupLighting() {
    const hemi = new THREE.HemisphereLight(0xffffff, 0xd8e0e4, 1.85);
    hemi.position.set(900, 900, 650);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff8ee, 1.35);
    sun.position.set(260, 1850, -760);
    sun.target.position.set(900, 0, 620);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 200;
    sun.shadow.camera.far = 4200;
    sun.shadow.camera.left = -1280;
    sun.shadow.camera.right = 1280;
    sun.shadow.camera.top = 1280;
    sun.shadow.camera.bottom = -1280;
    sun.shadow.bias = -0.0002;
    sun.shadow.normalBias = 0.7;
    this.scene.add(sun, sun.target);

    const fill = new THREE.DirectionalLight(0xe6f0ff, 0.45);
    fill.position.set(1920, 1220, 1380);
    fill.target.position.set(700, 80, 520);
    this.scene.add(fill, fill.target);

    // West-Southwest gentle fill light to evenly illuminate East Royal-Blue Pegboard Wall
    const eastWallFill = new THREE.DirectionalLight(0xeef5ff, 0.65);
    eastWallFill.position.set(-400, 900, 500);
    eastWallFill.target.position.set(1750, 120, 400);
    this.scene.add(eastWallFill, eastWallFill.target);
  }

  private buildFloorAndZones() {
    const baseFloorTex = getSharedTextures().floor;
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xcfd4d2,
      roughness: 0.72,
      metalness: 0.04,
    });
    const rimLipMat = new THREE.MeshStandardMaterial({
      color: 0xb9c2c6,
      roughness: 0.78,
      metalness: 0.05,
    });

    FLOOR_SLABS.forEach(([x, z, w, d], idx) => {
      const tex = baseFloorTex.clone();
      tex.needsUpdate = true;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(w / 200, d / 200);
      const topMat = new THREE.MeshStandardMaterial({
        map: tex,
        color: 0xffffff,
        roughness: 0.62,
        metalness: 0.04,
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), topMat);
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(x + w / 2, 0, z + d / 2);
      plane.receiveShadow = true;
      this.floorGroup.add(plane);

      // Architectural recessed floor slab rim (-18..0 cm)
      const inset = idx === 1 ? 0.4 : 0;
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(w - inset * 2, 16, d - inset),
        rimMat,
      );
      slab.position.set(x + w / 2, -8.1, z + d / 2 + inset / 2);
      slab.receiveShadow = true;
      this.floorGroup.add(slab);

      const lip = new THREE.Mesh(
        new THREE.BoxGeometry(w - inset * 2 + 2, 2.2, d - inset + 2),
        rimLipMat,
      );
      lip.position.set(x + w / 2, -17.1, z + d / 2 + inset / 2);
      this.floorGroup.add(lip);
    });

    // Subtle colored functional zone pads & border strokes
    for (const zone of FLOOR_ZONES) {
      const [x, z, w, d] = zone.rect;
      const padMat = new THREE.MeshBasicMaterial({
        color: zone.color3d,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(w, d), padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(x + w / 2, 0.55, z + d / 2);
      this.marksGroup.add(pad);

      const pts = [
        new THREE.Vector3(x, 0.9, z),
        new THREE.Vector3(x + w, 0.9, z),
        new THREE.Vector3(x + w, 0.9, z + d),
        new THREE.Vector3(x, 0.9, z + d),
      ];
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lineMat = new THREE.LineBasicMaterial({
        color: zone.stroke2d,
        transparent: true,
        opacity: 0.52,
      });
      this.marksGroup.add(new THREE.LineLoop(lineGeo, lineMat));
    }
  }

  private addArchBox(
    parent: THREE.Group,
    x: number,
    z: number,
    w: number,
    d: number,
    yBot: number,
    h: number,
    mat: THREE.Material,
    castShadow = true,
  ) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x + w / 2, yBot + h / 2, z + d / 2);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private buildWindowSegment(
    parent: THREE.Group,
    spec: WindowSpec,
    fullHeight: boolean,
  ) {
    const [x, z, w, d] = spec.rect;
    const horiz = w >= d;
    const span = horiz ? w : d;
    const wallH = fullHeight ? CEILING_HEIGHT : 75;
    const mullionMat = new THREE.MeshStandardMaterial({
      color: 0x2c3238,
      roughness: 0.46,
      metalness: 0.3,
    });
    const whiteRailMat = new THREE.MeshStandardMaterial({
      color: 0xf5f7f8,
      roughness: 0.36,
      metalness: 0.14,
    });

    if (spec.blindStyle === 'venetian') {
      const vh = fullHeight ? CEILING_HEIGHT : 295;
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0xdce1e6,
        roughness: 0.42,
        metalness: 0.25,
      });
      const venTex = getSharedTextures().venetianBlind.clone();
      venTex.needsUpdate = true;
      venTex.wrapS = THREE.RepeatWrapping;
      venTex.wrapT = THREE.RepeatWrapping;
      venTex.repeat.set(Math.max(1, span / 120), 2.5);
      const venMat = new THREE.MeshStandardMaterial({
        map: venTex,
        roughness: 0.52,
        metalness: 0.18,
      });

      // Top/bottom/side frames + slatted Venetian glass pane
      this.addArchBox(parent, x, z, w, d, 0, 12, frameMat, false);
      this.addArchBox(parent, x, z, w, d, vh - 8, 8, frameMat, false);
      const paneW = horiz ? w - 4 : 4;
      const paneD = horiz ? 4 : d - 4;
      const px = horiz ? x + 2 : x + (w - 4) / 2;
      const pz = horiz ? z + (d - 4) / 2 : z + 2;
      this.addArchBox(parent, px, pz, paneW, paneD, 12, vh - 20, venMat, false);

      // Vertical mullions every ~120 cm
      const segs = Math.max(1, Math.round(span / 120));
      for (let i = 0; i <= segs; i++) {
        const off = (span * i) / segs;
        if (horiz) {
          this.addArchBox(parent, x + off - 2, z + 2, 4, d - 4, 0, vh, frameMat, false);
        } else {
          this.addArchBox(parent, x + 2, z + off - 2, w - 4, 4, 0, vh, frameMat, false);
        }
      }

      if (!fullHeight) {
        const capMat = new THREE.MeshStandardMaterial({ color: 0x6c838b, roughness: 0.55 });
        this.addArchBox(parent, x - 0.5, z - 0.5, w + 1, d + 1, vh, 3, capMat, false);
      }
      return;
    }

    if (!fullHeight) {
      // Cutaway low front curtain window (~75 cm tall) — crystal clear diorama look!
      const sillMat = new THREE.MeshStandardMaterial({ color: 0xe6eaec, roughness: 0.65 });
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0xb6dcf2,
        roughness: 0.14,
        metalness: 0.08,
        transparent: true,
        opacity: 0.34,
      });
      this.addArchBox(parent, x, z, w, d, 0, 16, sillMat, false);
      // Thin light-blue glass pane
      const gx = horiz ? x : x + d / 2 - 2;
      const gz = horiz ? z + d / 2 - 2 : z;
      this.addArchBox(
        parent,
        horiz ? x : x + w / 2 - 1.5,
        horiz ? z + d / 2 - 1.5 : z,
        horiz ? w : 3,
        horiz ? 3 : d,
        16,
        wallH - 19,
        glassMat,
        false,
      );
      void gx;
      void gz;
      // Top cap rail & mullions
      this.addArchBox(parent, x, z, w, d, wallH - 3, 3, new THREE.MeshStandardMaterial({ color: 0x5d6d78, roughness: 0.45 }), false);
      const segs = Math.max(1, Math.round(span / 115));
      for (let i = 0; i <= segs; i++) {
        const off = (span * i) / segs;
        if (horiz) {
          this.addArchBox(parent, Math.min(x + w - 4, Math.max(x, x + off - 2)), z + 3, 4, d - 6, 14, wallH - 16, mullionMat, false);
        } else {
          this.addArchBox(parent, x + 3, Math.min(z + d - 4, Math.max(z, z + off - 2)), w - 6, 4, 14, wallH - 16, mullionMat, false);
        }
      }
      // Subtle low white guardrail hint (2 lower rails at Y = 24, 50)
      if (spec.guardrail) {
        this.addGuardrail(parent, spec, [24, 50], 56, whiteRailMat);
      }
      return;
    }

    // FULL-HEIGHT interior curtain wall (300 cm): slim dark mullions + soft silver-gray roller blinds + daylight slit + white 4-bar guardrail!
    const blindTex = getSharedTextures().rollerBlind;
    const blindMat = new THREE.MeshStandardMaterial({
      map: blindTex,
      roughness: 0.78,
      metalness: 0.02,
    });
    const daylightMat = new THREE.MeshBasicMaterial({ color: 0xf4f8fc });
    const hemMat = new THREE.MeshStandardMaterial({ color: 0xd0d6dc, roughness: 0.32, metalness: 0.5 });

    // Outer bright daylight glass backing (gives narrow crisp daylight edge slits!)
    const outerOff =
      spec.insideDir === 'S' ? z + 3 :
      spec.insideDir === 'N' ? z + d - 5 :
      spec.insideDir === 'E' ? x + 3 : x + w - 5;
    if (horiz) {
      this.addArchBox(parent, x, outerOff, w, 2, 0, CEILING_HEIGHT, daylightMat, false);
    } else {
      this.addArchBox(parent, outerOff, z, 2, d, 0, CEILING_HEIGHT, daylightMat, false);
    }

    // Top & bottom slim dark charcoal window track rails
    this.addArchBox(parent, x, z, w, d, 0, 6, mullionMat, false);
    this.addArchBox(parent, x, z, w, d, CEILING_HEIGHT - 8, 8, mullionMat, false);

    // Slimmer mullions (5 cm) every ~115 cm + pulled-down light-medium silver-gray roller blind
    const segs = Math.max(1, Math.round(span / 115));
    const blindOff =
      spec.insideDir === 'S' ? z + 10 :
      spec.insideDir === 'N' ? z + d - 12 :
      spec.insideDir === 'E' ? x + 10 : x + w - 12;

    for (let i = 0; i <= segs; i++) {
      const off = (span * i) / segs;
      if (horiz) {
        const mx = Math.min(x + w - 5, Math.max(x, x + off - 2.5));
        this.addArchBox(parent, mx, z + 5, 5, 8, 0, CEILING_HEIGHT, mullionMat, false);
      } else {
        const mz = Math.min(z + d - 5, Math.max(z, z + off - 2.5));
        this.addArchBox(parent, x + 5, mz, 8, 5, 0, CEILING_HEIGHT, mullionMat, false);
      }
      if (i < segs) {
        const segLen = span / segs;
        const bStart = (span * i) / segs + 4.8; // leaves narrow bright daylight edge slit!
        const bLen = Math.max(12, segLen - 9.6);
        if (horiz) {
          this.addArchBox(parent, x + bStart, blindOff, bLen, 1.5, 16, CEILING_HEIGHT - 24, blindMat, false);
          this.addArchBox(parent, x + bStart, blindOff - 0.4, bLen, 2.2, 13.8, 2.2, hemMat, false);
        } else {
          this.addArchBox(parent, blindOff, z + bStart, 1.5, bLen, 16, CEILING_HEIGHT - 24, blindMat, false);
          this.addArchBox(parent, blindOff - 0.4, z + bStart, 2.2, bLen, 13.8, 2.2, hemMat, false);
        }
      }
    }

    // Crisp white 4-bar horizontal safety guardrail (Y = 24, 50, 76, 102 cm)
    if (spec.guardrail) {
      this.addGuardrail(parent, spec, [24, 50, 76, 102], 105, whiteRailMat);
    }
  }

  private addGuardrail(
    parent: THREE.Group,
    spec: WindowSpec,
    barHeights: number[],
    postHeight: number,
    mat: THREE.Material,
  ) {
    const [x, z, w, d] = spec.rect;
    const horiz = w >= d;
    const span = horiz ? w : d;
    // Recessed ~12 cm inward from glass plane while staying cleanly outside furniture (>=24 cm)
    const coord =
      spec.insideDir === 'S' ? z + d + 2 :
      spec.insideDir === 'N' ? z - 2 :
      spec.insideDir === 'E' ? x + w + 2 : x - 2;

    for (const by of barHeights) {
      if (horiz) {
        this.addArchBox(parent, x + 2, coord - 1.4, w - 4, 2.8, by, 2.8, mat, false);
      } else {
        this.addArchBox(parent, coord - 1.4, z + 2, 2.8, d - 4, by, 2.8, mat, false);
      }
    }
    const postCount = Math.max(2, Math.round(span / 130) + 1);
    for (let i = 0; i < postCount; i++) {
      const off = 8 + ((span - 16) * i) / Math.max(1, postCount - 1);
      if (horiz) {
        this.addArchBox(parent, x + off - 1.6, coord - 1.6, 3.2, 3.2, 0, postHeight, mat, false);
      } else {
        this.addArchBox(parent, coord - 1.6, z + off - 1.6, 3.2, 3.2, 0, postHeight, mat, false);
      }
    }
  }

  private buildCutawayShell() {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: 0.7, metalness: 0.02 });
    const capDark = new THREE.MeshStandardMaterial({ color: 0x6c838b, roughness: 0.55, metalness: 0.1 });
    const capLight = new THREE.MeshStandardMaterial({ color: 0x8fa1a8, roughness: 0.58, metalness: 0.08 });
    const skirtMat = new THREE.MeshStandardMaterial({ color: 0x7d8489, roughness: 0.7 });

    // Back solid walls stand full height (295 cm) with 3 cm dark architectural cap trim
    for (const [x, z, w, d] of SOLID_WALLS) {
      this.addArchBox(this.cutawayGroup, x, z, w, d, 0, 295, wallMat, true);
      this.addArchBox(this.cutawayGroup, x - 0.5, z - 0.5, w + 1, d + 1, 295, 3, capDark, false);
      // Subtle floor baseboard along room-facing edge of South inner wall
      if (z === 780) {
        this.addArchBox(this.cutawayGroup, x, z - 0.8, w, 1.2, 0, 8, skirtMat, false);
      } else if (x === 520) {
        this.addArchBox(this.cutawayGroup, x - 0.8, z, 1.2, d, 0, 8, skirtMat, false);
      }
    }

    // Columns: cut-wall columns at 130 cm, back-wall columns at 298 cm
    for (const col of COLUMNS) {
      const [x, z, w, d] = col;
      const cut = isCutWallColumn(col);
      const ch = cut ? 130 : 298;
      this.addArchBox(this.cutawayGroup, x, z, w, d, 0, ch, wallMat, true);
      this.addArchBox(
        this.cutawayGroup,
        x - 0.5,
        z - 0.5,
        w + 1,
        d + 1,
        ch,
        cut ? 2.5 : 3,
        cut ? capLight : capDark,
        false,
      );
      this.addArchBox(this.cutawayGroup, x - 0.4, z - 0.4, w + 0.8, d + 0.8, 0, 8, skirtMat, false);
    }

    // Cutaway windows (front curtain walls cut to ~75 cm; East Venetian wall of | wing full 295 cm)
    for (const win of WINDOWS) {
      this.buildWindowSegment(this.cutawayGroup, win, false);
    }

    // Door transom headers above the two South double doors (Y = 216..295)
    for (const hx of [1515, 635]) {
      this.addArchBox(this.cutawayGroup, hx, 780, 160, 20, 216, 79, wallMat, true);
      this.addArchBox(this.cutawayGroup, hx - 0.5, 779.5, 161, 21, 295, 3, capDark, false);
    }
  }

  private buildFullHeightShell() {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: 0.72, metalness: 0.02 });
    const skirtMat = new THREE.MeshStandardMaterial({ color: 0x767d83, roughness: 0.72 });

    // All solid walls full 300 cm + dark-gray 8 cm skirting baseboard
    for (const [x, z, w, d] of SOLID_WALLS) {
      this.addArchBox(this.fullWallGroup, x, z, w, d, 0, CEILING_HEIGHT, wallMat, true);
      if (z === 780) {
        this.addArchBox(this.fullWallGroup, x, z - 0.8, w, 1.2, 0, 8, skirtMat, false);
      } else if (x === 520) {
        this.addArchBox(this.fullWallGroup, x - 0.8, z, 1.2, d, 0, 8, skirtMat, false);
      }
    }

    // All columns full 300 cm + 8 cm skirting baseboard wrap
    for (const [x, z, w, d] of COLUMNS) {
      this.addArchBox(this.fullWallGroup, x, z, w, d, 0, CEILING_HEIGHT, wallMat, true);
      this.addArchBox(this.fullWallGroup, x - 0.5, z - 0.5, w + 1, d + 1, 0, 8, skirtMat, false);
    }

    // All windows full 300 cm (roller blinds + guardrails / venetian blinds)
    for (const win of WINDOWS) {
      this.buildWindowSegment(this.fullWallGroup, win, true);
    }

    // Door transom headers up to 300 cm
    for (const hx of [1515, 635]) {
      this.addArchBox(this.fullWallGroup, hx, 780, 160, 20, 216, CEILING_HEIGHT - 216, wallMat, true);
    }
  }

  private buildDoors() {
    const birchMat = new THREE.MeshStandardMaterial({
      map: getSharedTextures().birchDoor,
      roughness: 0.56,
      metalness: 0.04,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xcab993, roughness: 0.62 });
    const threshMat = new THREE.MeshStandardMaterial({ color: 0xb2bac0, roughness: 0.68 });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xd6dde3, roughness: 0.25, metalness: 0.78 });

    // Threshold strips & jamb casings for both double-door openings
    for (const startX of [1515, 635]) {
      this.addArchBox(this.doorsGroup, startX, 778, 160, 24, 0, 1.2, threshMat, false);
      this.addArchBox(this.doorsGroup, startX - 3, 778, 4, 24, 0, 218, frameMat, false);
      this.addArchBox(this.doorsGroup, startX + 159, 778, 4, 24, 0, 218, frameMat, false);
      this.addArchBox(this.doorsGroup, startX - 3, 778, 166, 24, 215, 4, frameMat, false);
    }

    for (const [hx, hz, radius, closedAngle, swingSign] of DOORS) {
      // Main entrance (X >= 1500) slightly ajar (~12°) for realism; secondary door behind yellow cab stays closed
      const openRad = hx >= 1500 ? 0.21 : 0;
      const angle = closedAngle + swingSign * openRad;

      const pivot = new THREE.Group();
      pivot.position.set(hx, 0, hz);
      pivot.rotation.y = -angle;

      const leafW = radius - 1.2;
      const leafH = 213;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 4.6), birchMat);
      leaf.position.set(leafW / 2 + 0.6, 1.2 + leafH / 2, 0);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      pivot.add(leaf);

      // Metallic lever handles on both room & corridor faces
      for (const hzSide of [-3.4, 3.4]) {
        const plate = new THREE.Mesh(new THREE.BoxGeometry(3.2, 16, 1), handleMat);
        plate.position.set(leafW - 8, 102, hzSide * 0.8);
        pivot.add(plate);
        const lever = new THREE.Mesh(new THREE.BoxGeometry(11, 2.2, 2.2), handleMat);
        lever.position.set(leafW - 12, 102, hzSide);
        pivot.add(lever);
      }

      this.doorsGroup.add(pivot);
    }
  }

  private buildCeiling() {
    const baseCeilTex = getSharedTextures().ceiling;
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const bezelMat = new THREE.MeshStandardMaterial({ color: 0xd9dfe2, roughness: 0.45 });

    // Suspended 60x60 acoustic tiled ceiling planes facing downward at Y = 300
    for (const [x, z, w, d] of FLOOR_SLABS) {
      const tex = baseCeilTex.clone();
      tex.needsUpdate = true;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      // Each texture repeat shows 2x2 tiles = 120x120 cm
      tex.repeat.set(w / 120, d / 120);
      const ceilMat = new THREE.MeshStandardMaterial({
        map: tex,
        color: 0xffffff,
        roughness: 0.84,
        metalness: 0.02,
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ceilMat);
      plane.rotation.x = Math.PI / 2;
      plane.position.set(x + w / 2, CEILING_HEIGHT, z + d / 2);
      plane.castShadow = false;
      plane.receiveShadow = false;
      this.ceilingGroup.add(plane);
    }

    const addLedPanel = (cx: number, cz: number) => {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(62, 1.2, 62), bezelMat);
      bezel.position.set(cx, CEILING_HEIGHT - 0.6, cz);
      bezel.castShadow = false;
      this.ceilingGroup.add(bezel);

      const glow = new THREE.Mesh(new THREE.PlaneGeometry(58, 58), ledMat);
      glow.rotation.x = Math.PI / 2;
      glow.position.set(cx, CEILING_HEIGHT - 1.25, cz);
      this.ceilingGroup.add(glow);
    };

    // Main hall: realistic 3-row × 6-column LED panel grid
    const mainXs = [180, 470, 760, 1050, 1340, 1630];
    const mainZs = [160, 400, 640];
    for (const lz of mainZs) {
      for (const lx of mainXs) addLedPanel(lx, lz);
    }
    // 3D-Printer | wing: 2-column × 3-row LED panel grid
    const wingXs = [165, 375];
    const wingZs = [910, 1075, 1240];
    for (const lz of wingZs) {
      for (const lx of wingXs) addLedPanel(lx, lz);
    }
  }

  private buildSelectionOutline() {
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0x2563eb,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fillMat);
    fill.rotation.x = -Math.PI / 2;
    fill.position.y = 1.4;
    this.selectionGroup.add(fill);

    const pts = [
      new THREE.Vector3(-0.5, 0, -0.5),
      new THREE.Vector3(0.5, 0, -0.5),
      new THREE.Vector3(0.5, 0, 0.5),
      new THREE.Vector3(-0.5, 0, 0.5),
    ];
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const lineMat = new THREE.LineBasicMaterial({ color: 0x1d56b8 });
    const line = new THREE.LineLoop(lineGeo, lineMat);
    line.position.y = 1.85;
    this.selectionGroup.add(line);

    return { fill, line };
  }

  private buildZoneSignElements() {
    for (const sign of ZONE_SIGNS_3D) {
      const el = document.createElement('div');
      el.className = 'zoneSign';
      el.textContent = sign.text;
      el.style.display = 'none';
      this.tagsHost.appendChild(el);
      this.zoneSignEls.push({ el, data: sign });
    }
  }

  private syncFurniture() {
    const rows = this.store.rows;
    const activeIds = new Set(Object.keys(rows));

    // Remove deleted items
    for (const [id, entry] of this.builtItems) {
      if (!activeIds.has(id)) {
        this.furnitureGroup.remove(entry.group);
        disposeObject3D(entry.group);
        this.builtItems.delete(id);
      }
    }

    // Create or update items
    for (const [id, row] of Object.entries(rows)) {
      const [x, z, q, catalogId] = row;
      const item = CATALOG[catalogId];
      if (!item) continue;
      const [, w, d, h] = getRowSpec(row);
      const signature = `${catalogId}|${w}|${d}|${h}|${item.style}|${item.prop || ''}`;

      let entry = this.builtItems.get(id);
      if (!entry || entry.signature !== signature) {
        if (entry) {
          this.furnitureGroup.remove(entry.group);
          disposeObject3D(entry.group);
        }
        const group = createFurnitureModel(item, w, d, h);
        group.userData.itemId = id;
        group.userData.category = item.category;
        group.traverse((child) => {
          child.userData.itemId = id;
        });
        this.furnitureGroup.add(group);
        entry = { group, signature };
        this.builtItems.set(id, entry);
      }

      entry.group.position.set(x, 0, z);
      entry.group.rotation.y = (q * Math.PI) / 2;
      entry.group.visible = item.category !== 'robot' || this.store.layers.robots;
    }
  }

  private syncLayerVisibility() {
    const isInside = this.store.view === '场内';
    const { walls, marks, robots, ceiling } = this.store.layers;

    this.marksGroup.visible = marks && !isInside;
    this.cutawayGroup.visible = walls && !isInside;
    this.fullWallGroup.visible = walls && isInside;
    this.doorsGroup.visible = walls;
    this.pegboardGroup.visible = walls;
    this.ceilingGroup.visible = walls && ceiling && isInside;

    for (const entry of this.builtItems.values()) {
      if (entry.group.userData.category === 'robot') {
        entry.group.visible = robots;
      }
    }

    if (!this.visible || isInside || !this.store.layers.labels) {
      this.hideAllZoneSigns();
    }
  }

  private updateSelectionHighlight() {
    const id = this.drag ? this.drag.id : this.store.selectedId;
    const isInside = this.store.view === '场内';
    if (!id || !this.store.rows[id] || isInside) {
      this.selectionGroup.visible = false;
      return;
    }

    const row = this.store.rows[id];
    const entry = this.builtItems.get(id);
    const [, w, d] = getRowSpec(row);
    const q = row[2];
    const rw = q % 2 === 1 ? d : w;
    const rd = q % 2 === 1 ? w : d;

    const px = entry ? entry.group.position.x : row[0];
    const pz = entry ? entry.group.position.z : row[1];

    this.selectionGroup.visible = true;
    this.selectionGroup.position.set(px, 0, pz);
    this.selectionGroup.scale.set(rw + 10, 1, rd + 10);

    const invalid = this.drag ? this.drag.isInvalid : false;
    const fillMat = this.selectionFill.material as THREE.MeshBasicMaterial;
    const lineMat = this.selectionLine.material as THREE.LineBasicMaterial;
    if (invalid) {
      fillMat.color.setHex(0xe04638);
      fillMat.opacity = 0.34;
      lineMat.color.setHex(0xd63628);
    } else {
      fillMat.color.setHex(0x2563eb);
      fillMat.opacity = 0.24;
      lineMat.color.setHex(0x1d56b8);
    }
  }

  private updateOrthoFrustum(aspect: number) {
    const halfH = Math.max(BASE_ORTHO_HALF_H, MIN_ORTHO_HALF_W / Math.max(0.45, aspect));
    const halfW = halfH * aspect;
    this.orthoCam.left = -halfW;
    this.orthoCam.right = halfW;
    this.orthoCam.top = halfH;
    this.orthoCam.bottom = -halfH;
    this.orthoCam.updateProjectionMatrix();
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth || 1280;
    const h = this.container.clientHeight || window.innerHeight || 720;
    const aspect = w / Math.max(1, h);
    this.renderer.setSize(w, h, false);
    this.updateOrthoFrustum(aspect);
    this.perspCam.aspect = aspect;
    this.perspCam.updateProjectionMatrix();
    if (this.visible) this.render();
  };

  private hideAllZoneSigns() {
    for (const { el } of this.zoneSignEls) {
      el.style.display = 'none';
    }
  }

  private updateZoneSigns() {
    const show =
      this.visible &&
      this.store.view === '3D 全景' &&
      this.store.layers.labels;
    if (!show) {
      this.hideAllZoneSigns();
      return;
    }

    const rect = this.renderer.domElement.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const h = rect.height || window.innerHeight;
    const placed: [number, number, number, number][] = [];
    const proj = new THREE.Vector3();

    for (const { el, data } of this.zoneSignEls) {
      if (data.layer === 'marks' && !this.store.layers.marks) {
        el.style.display = 'none';
        continue;
      }
      if (data.layer === 'robots' && !this.store.layers.robots) {
        el.style.display = 'none';
        continue;
      }

      proj.set(data.x, data.y, data.z).project(this.activeCam);
      if (proj.z < -1 || proj.z > 1) {
        el.style.display = 'none';
        continue;
      }

      const sx = rect.left + (proj.x * 0.5 + 0.5) * w;
      const sy = rect.top + (-proj.y * 0.5 + 0.5) * h;

      // Avoid clipping behind top header, left toolbar, or bottom nav bar
      if (sx < 92 || sx > w - 68 || sy < 86 || sy > h - 98) {
        el.style.display = 'none';
        continue;
      }

      el.style.display = 'block';
      el.style.left = `${Math.round(sx)}px`;
      el.style.top = `${Math.round(sy)}px`;

      const bw = (el.offsetWidth || 120) / 2 + 6;
      const bh = (el.offsetHeight || 26) / 2 + 5;
      const box: [number, number, number, number] = [sx - bw, sy - bh, sx + bw, sy + bh];

      const collides = placed.some(
        (p) => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1],
      );
      if (collides) {
        el.style.display = 'none';
      } else {
        placed.push(box);
      }
    }
  }

  private raycastItem(clientX: number, clientY: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.activeCam);
    const hits = this.raycaster.intersectObjects(this.furnitureGroup.children, true);
    for (const hit of hits) {
      let cur: THREE.Object3D | null = hit.object;
      let visible = true;
      let foundId: string | null = null;
      while (cur && cur !== this.furnitureGroup) {
        if (!cur.visible) {
          visible = false;
          break;
        }
        if (!foundId && typeof cur.userData.itemId === 'string') {
          foundId = cur.userData.itemId;
        }
        cur = cur.parent;
      }
      if (visible && foundId) return foundId;
    }
    return null;
  }

  private raycastFloor(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.activeCam);
    const out = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(this.floorPlane, out) ? out : null;
  }

  private onPointerDown = (e: PointerEvent) => {
    if (!this.visible || this.store.view !== '3D 全景') return;
    if (e.button !== 0) return;

    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    const hitId = this.raycastItem(e.clientX, e.clientY);
    if (!hitId || !this.store.rows[hitId]) return;

    if (this.store.trial) {
      const floorPt = this.raycastFloor(e.clientX, e.clientY);
      if (!floorPt) return;
      const row = this.store.rows[hitId];
      this.drag = {
        id: hitId,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        moved: false,
        offsetX: row[0] - floorPt.x,
        offsetZ: row[1] - floorPt.z,
        before: this.store.cloneRows(),
        lastValidX: row[0],
        lastValidZ: row[1],
        isInvalid: false,
      };
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.drag || e.pointerId !== this.drag.pointerId) return;
    const dx = e.clientX - this.drag.startClientX;
    const dy = e.clientY - this.drag.startClientY;

    if (!this.drag.moved) {
      if (dx * dx + dy * dy < 36) return;
      this.drag.moved = true;
      this.orthoControls.enabled = false;
      this.renderer.domElement.style.cursor = 'grabbing';
      try {
        this.renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
      if (this.store.selectedId !== this.drag.id) {
        this.store.selectedId = this.drag.id;
      }
    }

    const pt = this.raycastFloor(e.clientX, e.clientY);
    if (!pt) return;
    const step = e.altKey ? 1 : 5;
    const nx = Math.round((pt.x + this.drag.offsetX) / step) * step;
    const nz = Math.round((pt.z + this.drag.offsetZ) / step) * step;

    const entry = this.builtItems.get(this.drag.id);
    if (entry) {
      entry.group.position.set(nx, 0, nz);
    }

    const row = this.store.rows[this.drag.id];
    if (row) {
      row[0] = nx;
      row[1] = nz;
      const hit = checkInvalid(this.store.rows, this.drag.id);
      this.drag.isInvalid = Boolean(hit);
      if (!hit) {
        this.drag.lastValidX = nx;
        this.drag.lastValidZ = nz;
      }
    }
    this.updateSelectionHighlight();
    this.render();
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.visible || this.store.view !== '3D 全景') {
      this.pointerDownPos = null;
      return;
    }

    if (this.drag && e.pointerId === this.drag.pointerId) {
      const drag = this.drag;
      this.drag = null;
      this.orthoControls.enabled = true;
      this.renderer.domElement.style.cursor = '';
      try {
        if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
          this.renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }

      if (drag.moved) {
        const row = this.store.rows[drag.id];
        if (row) {
          if (drag.isInvalid) {
            row[0] = drag.lastValidX;
            row[1] = drag.lastValidZ;
            const entry = this.builtItems.get(drag.id);
            if (entry) entry.group.position.set(row[0], 0, row[1]);
            this.store.toast('此处空间不足或与墙柱/家具重叠，已回退到最近合法位置');
          }
          this.store.select(drag.id);
          this.store.commit(drag.before, drag.isInvalid ? undefined : '已移动 · 可撤销');
          this.callbacks.onInspect(drag.id);
        }
        this.updateSelectionHighlight();
        this.pointerDownPos = null;
        return;
      }
      // Treated as a clean click on the item
      this.store.select(drag.id);
      this.callbacks.onInspect(drag.id);
      this.pointerDownPos = null;
      return;
    }

    if (this.pointerDownPos && e.button === 0) {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      this.pointerDownPos = null;
      if (dx * dx + dy * dy <= 25) {
        const hitId = this.raycastItem(e.clientX, e.clientY);
        if (hitId) {
          this.store.select(hitId);
          this.callbacks.onInspect(hitId);
        } else if (this.store.selectedId) {
          this.store.select(null);
          this.callbacks.onClearInspect();
        }
      }
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.visible || this.store.view !== '场内') return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      this.keysDown.add(k);
      this.startWalkLoop();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysDown.delete(e.key.toLowerCase());
  };

  private onWindowBlur = () => {
    this.keysDown.clear();
  };

  private onWheel = (e: WheelEvent) => {
    if (!this.visible || this.store.view !== '场内') return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.07 : 1 / 1.07;
    this.zoomBy(factor);
  };

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.handleResize);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  private stepInsideWalk(dtSec: number) {
    if (this.store.view !== '场内' || this.keysDown.size === 0) return;
    const fwd = new THREE.Vector3();
    this.perspCam.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) return;
    fwd.normalize();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();

    const move = new THREE.Vector3();
    if (this.keysDown.has('w') || this.keysDown.has('arrowup')) move.add(fwd);
    if (this.keysDown.has('s') || this.keysDown.has('arrowdown')) move.sub(fwd);
    if (this.keysDown.has('d') || this.keysDown.has('arrowright')) move.add(right);
    if (this.keysDown.has('a') || this.keysDown.has('arrowleft')) move.sub(right);
    if (move.lengthSq() < 1e-6) return;

    move.normalize().multiplyScalar(230 * Math.min(dtSec, 0.08));
    const px = this.perspCam.position.x;
    const pz = this.perspCam.position.z;
    const [nx, nz] = clampInsideLShape(px + move.x, pz + move.z, px, pz, 34);
    const dx = nx - px;
    const dz = nz - pz;
    if (Math.abs(dx) > 1e-4 || Math.abs(dz) > 1e-4) {
      this.perspCam.position.x += dx;
      this.perspCam.position.z += dz;
      this.insideControls.target.x += dx;
      this.insideControls.target.z += dz;
    }
  }

  private requestRender() {
    if (this.rafId || this.disposed || !this.visible) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = 0;
      if (this.disposed || !this.visible) return;
      if (this.keysDown.size > 0 && this.store.view === '场内') {
        const now = performance.now();
        const dt = (now - this.lastFrameTime) / 1000;
        this.lastFrameTime = now;
        this.stepInsideWalk(dt);
        this.insideControls.update();
        this.render();
        this.requestRender();
        return;
      }
      this.render();
    });
  }

  private startWalkLoop() {
    this.lastFrameTime = performance.now();
    this.requestRender();
  }

  private stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  // ===========================================================================
  // Public API
  // ===========================================================================

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.renderer.domElement.hidden = !visible;
    if (!visible) {
      this.cancelDrag();
      this.keysDown.clear();
      this.hideAllZoneSigns();
      this.stopLoop();
    } else {
      this.handleResize();
      this.syncMode();
      this.render();
    }
  }

  syncMode(): void {
    const isInside = this.store.view === '场内';
    this.cancelDrag();
    this.keysDown.clear();

    if (isInside) {
      this.activeCam = this.perspCam;
      this.orthoControls.enabled = false;
      this.insideControls.enabled = true;
      this.scene.background = new THREE.Color(0xeef2f4);
      this.applyInsidePreset(this.store.insidePresetId || 'hall_west');
    } else {
      this.activeCam = this.orthoCam;
      this.insideControls.enabled = false;
      this.orthoControls.enabled = true;
      this.orthoControls.update();
      this.scene.background = null;
    }

    if (this.store.sceneDirty) {
      this.syncFurniture();
      this.store.sceneDirty = false;
    }
    this.syncLayerVisibility();
    this.updateSelectionHighlight();
    if (this.visible) this.render();
  }

  applyInsidePreset(presetId: string): void {
    const preset =
      INSIDE_PRESETS.find((p) => p.id === presetId) || INSIDE_PRESETS[0];
    if (!preset) return;
    this.store.insidePresetId = preset.id;

    const [px, py, pz] = preset.pos;
    const [tx, ty, tz] = preset.target;
    const pos = new THREE.Vector3(px, py || INSIDE_EYE_HEIGHT, pz);
    const dir = new THREE.Vector3(tx - px, ty - py, tz - pz);
    if (dir.lengthSq() < 1e-4) dir.set(-1, 0, 0);
    dir.normalize();

    this.perspCam.fov = 60;
    this.perspCam.updateProjectionMatrix();
    this.perspCam.position.copy(pos);
    this.insideControls.target.copy(pos).addScaledVector(dir, INSIDE_LOOK_DIST);
    this.insideControls.update();

    if (this.visible && this.store.view === '场内') {
      this.render();
    }
  }

  zoomBy(factor: number): void {
    if (!Number.isFinite(factor) || factor <= 0) return;
    if (this.store.view === '场内') {
      this.perspCam.fov = Math.max(36, Math.min(82, this.perspCam.fov / factor));
      this.perspCam.updateProjectionMatrix();
    } else {
      this.orthoCam.zoom = Math.max(
        this.orthoControls.minZoom,
        Math.min(this.orthoControls.maxZoom, this.orthoCam.zoom * factor),
      );
      this.orthoCam.updateProjectionMatrix();
    }
    if (this.visible) this.render();
  }

  resetCamera(): void {
    if (this.store.view === '场内') {
      this.applyInsidePreset(this.store.insidePresetId || 'hall_west');
      return;
    }
    this.orthoCam.position.set(...DEFAULT_ORTHO_POS);
    this.orthoCam.zoom = 1;
    this.orthoCam.updateProjectionMatrix();
    this.orthoControls.target.set(...DEFAULT_ORTHO_TARGET);
    this.orthoControls.update();
    if (this.visible) this.render();
  }

  cancelDrag(): void {
    if (!this.drag) return;
    const drag = this.drag;
    this.drag = null;
    this.store.rows = drag.before;
    const row = this.store.rows[drag.id];
    const entry = this.builtItems.get(drag.id);
    if (row && entry) {
      entry.group.position.set(row[0], 0, row[1]);
    }
    this.orthoControls.enabled = this.store.view === '3D 全景';
    this.renderer.domElement.style.cursor = '';
    this.updateSelectionHighlight();
    if (this.visible) this.render();
  }

  setCustomCamera(
    pos: [number, number, number],
    target: [number, number, number],
    opts?: { fov?: number; mode?: 'ortho' | 'persp'; zoom?: number },
  ): void {
    const mode = opts?.mode ?? (this.store.view === '场内' ? 'persp' : 'ortho');
    if (mode === 'persp') {
      this.activeCam = this.perspCam;
      if (opts?.fov) this.perspCam.fov = opts.fov;
      this.perspCam.updateProjectionMatrix();
      this.perspCam.position.set(...pos);
      const dir = new THREE.Vector3(
        target[0] - pos[0],
        target[1] - pos[1],
        target[2] - pos[2],
      ).normalize();
      this.insideControls.target.set(
        pos[0] + dir.x * INSIDE_LOOK_DIST,
        pos[1] + dir.y * INSIDE_LOOK_DIST,
        pos[2] + dir.z * INSIDE_LOOK_DIST,
      );
      this.perspCam.lookAt(target[0], target[1], target[2]);
    } else {
      this.activeCam = this.orthoCam;
      if (opts?.zoom) this.orthoCam.zoom = opts.zoom;
      this.orthoCam.updateProjectionMatrix();
      this.orthoCam.position.set(...pos);
      this.orthoControls.target.set(...target);
      this.orthoControls.update();
    }
    this.render();
  }

  render(): void {
    if (this.disposed) return;
    if (this.store.sceneDirty) {
      this.syncFurniture();
      this.syncLayerVisibility();
      this.updateSelectionHighlight();
      this.store.sceneDirty = false;
    }
    this.renderer.render(this.scene, this.activeCam);
    this.updateZoneSigns();
  }

  captureDataUrl(): string {
    this.render();
    return this.renderer.domElement.toDataURL('image/png');
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopLoop();
    this.cancelDrag();
    this.unsubscribeStore();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();

    this.orthoControls.dispose();
    this.insideControls.dispose();

    for (const { el } of this.zoneSignEls) {
      el.remove();
    }
    this.zoneSignEls = [];

    disposeObject3D(this.scene);
    this.builtItems.clear();
    this.renderer.dispose();
    dom.remove();

    const win = window as unknown as Record<string, unknown>;
    if (win.__frtlab3d === this) {
      delete win.__frtlab3d;
    }
  }
}
