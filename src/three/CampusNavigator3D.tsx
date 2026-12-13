import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CAMPUS_BUILDINGS } from '../data/seedData';
import type { CampusBuildingId, CampusBuildingInfo, ResourceSimStatus } from '../types/campus';
import {
  createBrickFacadeTexture,
  createGrassGroundTexture,
  createModernWhiteFacadeTexture,
  createPlaygroundTurfTexture,
  createRoadTexture,
} from './campusTextures';

export type CameraPreset = 'overview' | 'top' | 'front' | 'back' | 'left' | 'right';

interface CampusNavigator3DProps {
  selectedBuildingId: CampusBuildingId | null;
  onSelectBuilding: (id: CampusBuildingId) => void;
  cameraPreset?: CameraPreset;
  presetTrigger?: number;
  focusBuildingId?: CampusBuildingId | null;
  focusTrigger?: number;
  exploded?: boolean;
  auditoriumCapacity?: number;
  resourceStatusMap?: Record<string, ResourceSimStatus>;
  showWayfinderPath?: boolean;
  showLabels?: boolean;
  compact?: boolean;
}

interface LabelProjection {
  id: CampusBuildingId;
  shortLabel: string;
  x: number;
  y: number;
  visible: boolean;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [24, 18, 28], target: [0, 1, -2] },
  top: { pos: [0.01, 42, 0.01], target: [0, 0, -4] },
  front: { pos: [0, 9.5, 33], target: [0, 1.5, 0] },
  back: { pos: [0, 11, -36], target: [0, 1.5, -4] },
  left: { pos: [-34, 11, 2], target: [0, 1.5, -3] },
  right: { pos: [34, 11, 2], target: [0, 1.5, -3] },
};

const STATUS_HEX: Record<ResourceSimStatus, string> = {
  Operational: '#10b981',
  'Backup Power': '#f59e0b',
  Degraded: '#f97316',
  Offline: '#ef4444',
};

const _projVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export default function CampusNavigator3D({
  selectedBuildingId,
  onSelectBuilding,
  cameraPreset = 'overview',
  presetTrigger = 0,
  focusBuildingId = null,
  focusTrigger = 0,
  exploded = false,
  auditoriumCapacity = 650,
  resourceStatusMap = {},
  showWayfinderPath = true,
  showLabels = true,
  compact = false,
}: CampusNavigator3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [labels, setLabels] = useState<LabelProjection[]>([]);

  const onSelectRef = useRef(onSelectBuilding);
  onSelectRef.current = onSelectBuilding;

  const stateRef = useRef({
    selectedBuildingId,
    exploded,
    auditoriumCapacity,
    resourceStatusMap,
    showWayfinderPath,
    showLabels,
  });
  stateRef.current = {
    selectedBuildingId,
    exploded,
    auditoriumCapacity,
    resourceStatusMap,
    showWayfinderPath,
    showLabels,
  };

  // Camera animation target refs
  const camAnimRef = useRef<{
    active: boolean;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
  }>({
    active: false,
    targetPos: new THREE.Vector3(...CAMERA_PRESETS.overview.pos),
    targetLook: new THREE.Vector3(...CAMERA_PRESETS.overview.target),
  });

  const requestRenderRef = useRef<() => void>(() => {});
  const sceneSyncRef = useRef<() => void>(() => {});

  // Trigger camera preset fly-to
  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset] || CAMERA_PRESETS.overview;
    camAnimRef.current.targetPos.set(...preset.pos);
    camAnimRef.current.targetLook.set(...preset.target);
    camAnimRef.current.active = true;
    requestRenderRef.current();
  }, [cameraPreset, presetTrigger]);

  // Trigger branch / building zoom fly-to
  useEffect(() => {
    if (!focusBuildingId) return;
    const b = CAMPUS_BUILDINGS.find((item) => item.id === focusBuildingId);
    if (!b) return;
    camAnimRef.current.targetPos.set(...b.cameraOffset);
    camAnimRef.current.targetLook.set(b.position[0], 1.4, b.position[2]);
    camAnimRef.current.active = true;
    requestRenderRef.current();
  }, [focusBuildingId, focusTrigger]);

  // Trigger scene visual sync when props change
  useEffect(() => {
    sceneSyncRef.current();
    requestRenderRef.current();
  }, [selectedBuildingId, exploded, auditoriumCapacity, resourceStatusMap, showWayfinderPath, showLabels]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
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

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#dce8f4');
    scene.fog = new THREE.FogExp2('#dce8f4', 0.0095);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 220);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minPolarAngle = 0.04;
    controls.maxPolarAngle = Math.PI / 2.06;
    controls.minDistance = 7;
    controls.maxDistance = 68;
    controls.update();

    // Lighting rig: warm sun key + cool sky hemisphere fill + rim
    const hemi = new THREE.HemisphereLight('#b8dcff', '#4b5d3f', 0.78);
    hemi.position.set(0, 40, 0);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff2db', 1.65);
    sun.position.set(24, 34, 22);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 95;
    const d = 34;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    const rimLight = new THREE.DirectionalLight('#bae6fd', 0.45);
    rimLight.position.set(-22, 16, -24);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const brickTex = track(createBrickFacadeTexture(maxAniso));
    const whiteTex = track(createModernWhiteFacadeTexture(maxAniso, '#2563eb'));
    const civilTex = track(createModernWhiteFacadeTexture(maxAniso, '#0d9488'));
    const grassTex = track(createGrassGroundTexture(maxAniso));
    const turfTex = track(createPlaygroundTurfTexture(maxAniso));
    const roadTex = track(createRoadTexture(maxAniso));

    // Shared materials
    const matBrick = track(
      new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.72, metalness: 0.04 })
    );
    const matWhiteBlock = track(
      new THREE.MeshStandardMaterial({ map: whiteTex, roughness: 0.52, metalness: 0.08 })
    );
    const matCivilBlock = track(
      new THREE.MeshStandardMaterial({ map: civilTex, roughness: 0.55, metalness: 0.06 })
    );
    const matConcrete = track(
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.78, metalness: 0.05 })
    );
    const matDarkRoof = track(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.48, metalness: 0.35 })
    );
    const matSolar = track(
      new THREE.MeshPhysicalMaterial({
        color: '#0f294a',
        roughness: 0.18,
        metalness: 0.65,
        clearcoat: 0.85,
      })
    );
    const matGlass = track(
      new THREE.MeshPhysicalMaterial({
        color: '#93c5fd',
        roughness: 0.12,
        metalness: 0.1,
        transparent: true,
        opacity: 0.68,
        clearcoat: 1.0,
      })
    );
    const matTerracotta = track(
      new THREE.MeshStandardMaterial({ color: '#9a3412', roughness: 0.68, metalness: 0.05 })
    );
    const matBrass = track(
      new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.32, metalness: 0.72 })
    );

    // 1. Extended Terrain & Perimeter Horizon
    const terrainGeo = track(new THREE.PlaneGeometry(180, 180));
    const terrainMat = track(
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94, metalness: 0.0 })
    );
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.y = 0;
    terrain.receiveShadow = true;
    scene.add(terrain);

    // Campus Paved Roads & Central Quadrangle
    const roadMat = track(
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.86, metalness: 0.02 })
    );
    const addRoad = (x: number, z: number, w: number, l: number, y = 0.03) => {
      const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.04, l)), roadMat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      scene.add(m);
    };
    // Main frontage boulevard, cross avenues, and perimeter loop
    addRoad(0, 15.5, 42, 3.8, 0.02);
    addRoad(0, 12.2, 16, 3.2, 0.025);
    addRoad(-16.8, -3, 2.6, 36, 0.02);
    addRoad(16.8, -2, 2.6, 34, 0.02);
    addRoad(0, -14.2, 36, 2.6, 0.02);

    // Central Landscaped Courtyard Lawn + Stone Plaza
    const quadPlaza = new THREE.Mesh(
      track(new THREE.BoxGeometry(12.5, 0.06, 10.5)),
      track(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.82 }))
    );
    quadPlaza.position.set(0, 0.03, -0.5);
    quadPlaza.receiveShadow = true;
    scene.add(quadPlaza);

    const quadLawn = new THREE.Mesh(
      track(new THREE.BoxGeometry(8.8, 0.08, 6.8)),
      track(new THREE.MeshStandardMaterial({ color: '#3f7d32', roughness: 0.9 }))
    );
    quadLawn.position.set(0, 0.05, -0.5);
    quadLawn.receiveShadow = true;
    scene.add(quadLawn);

    // Central Quad Fountain Feature
    const fountainRim = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.3, 1.45, 0.28, 24)),
      matConcrete
    );
    fountainRim.position.set(0, 0.16, -0.5);
    fountainRim.castShadow = true;
    scene.add(fountainRim);
    const fountainWater = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.12, 1.12, 0.24, 24)),
      matGlass
    );
    fountainWater.position.set(0, 0.19, -0.5);
    scene.add(fountainWater);

    // Main Gate Arch & Bus Parking Bay (inspired by aerial campus photo)
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, 17.5);
    const pillarGeo = track(new THREE.BoxGeometry(0.7, 2.4, 0.7));
    const pLeft = new THREE.Mesh(pillarGeo, matBrick);
    pLeft.position.set(-2.6, 1.2, 0);
    pLeft.castShadow = true;
    const pRight = new THREE.Mesh(pillarGeo, matBrick);
    pRight.position.set(2.6, 1.2, 0);
    pRight.castShadow = true;
    const gateBeam = new THREE.Mesh(track(new THREE.BoxGeometry(6.2, 0.55, 0.9)), matConcrete);
    gateBeam.position.set(0, 2.55, 0);
    gateBeam.castShadow = true;
    gateGroup.add(pLeft, pRight, gateBeam);
    scene.add(gateGroup);

    // Yellow Campus Buses in Parking Bay (left & right of Main Gate)
    const busMat = track(new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.4 }));
    const busBodyGeo = track(new THREE.BoxGeometry(0.7, 0.52, 1.5));
    const busCabGeo = track(new THREE.BoxGeometry(0.68, 0.35, 0.35));
    for (let i = 0; i < 6; i++) {
      const bx = -12 + i * 1.35;
      const bus = new THREE.Group();
      const body = new THREE.Mesh(busBodyGeo, busMat);
      body.position.y = 0.32;
      body.castShadow = true;
      const cab = new THREE.Mesh(busCabGeo, matDarkRoof);
      cab.position.set(0, 0.42, 0.5);
      bus.add(body, cab);
      bus.position.set(bx, 0.04, 13.3);
      scene.add(bus);
    }

    // Instanced Campus Trees along perimeter & avenues
    const trunkGeo = track(new THREE.CylinderGeometry(0.11, 0.16, 1.1, 7));
    const trunkMat = track(new THREE.MeshStandardMaterial({ color: '#6b4423', roughness: 0.9 }));
    const crownGeo = track(new THREE.IcosahedronGeometry(0.78, 1));
    const crownMat = track(new THREE.MeshStandardMaterial({ color: '#2f6f31', roughness: 0.85 }));

    const treeCoords: Array<[number, number]> = [
      [-19, 12], [-19, 6], [-19, 0], [-19, -8], [-19, -14], [-19, -20],
      [19, 12], [19, 6], [19, 0], [19, -8], [19, -14], [19, -20],
      [-5.5, 11.2], [5.5, 11.2], [-6.5, -2.5], [6.5, -2.5],
      [-14, -17], [14, -17], [-14, -24], [14, -24],
      [-23, -18], [-24, -10], [23, -10], [24, 4],
      [-6, -28], [0, -28], [6, -28], [12, -26], [-12, -26],
    ];
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);
    trunks.castShadow = true;
    crowns.castShadow = true;
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    treeCoords.forEach(([tx, tz], idx) => {
      const s = 0.88 + ((idx * 37) % 30) / 100;
      dummy.position.set(tx, 0.55 * s, tz);
      dummy.scale.set(s, s, s);
      dummy.rotation.y = idx * 0.8;
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tx, 1.38 * s, tz);
      dummy.scale.set(s, s * 1.1, s);
      dummy.updateMatrix();
      crowns.setMatrixAt(idx, dummy.matrix);

      tint.setHSL(0.28 + ((idx % 5) - 2) * 0.015, 0.48, 0.34 + (idx % 3) * 0.04);
      crowns.setColorAt(idx, tint);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    scene.add(trunks, crowns);

    // Interactive building registry
    const clickables: THREE.Object3D[] = [];
    const buildingAnchors = new Map<CampusBuildingId, THREE.Vector3>();
    const highlightRings = new Map<CampusBuildingId, THREE.Mesh>();
    const statusDots = new Map<CampusBuildingId, THREE.Mesh>();

    // Explodable layers references
    const explodableParts: Array<{ obj: THREE.Object3D; baseY: number; offsetY: number }> = [];
    const audSeatMeshes: THREE.Mesh[] = [];
    let audRoofObj: THREE.Object3D | null = null;

    const addClickHitbox = (
      id: CampusBuildingId,
      parent: THREE.Group,
      w: number,
      h: number,
      dSize: number,
      yCenter: number
    ) => {
      const hitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
      const hitMesh = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, dSize)), hitMat);
      hitMesh.position.y = yCenter;
      hitMesh.layers.set(1);
      hitMesh.userData.buildingId = id;
      parent.add(hitMesh);
      clickables.push(hitMesh);
    };

    const addBuildingBase = (info: CampusBuildingInfo, ringRadius: number) => {
      const group = new THREE.Group();
      group.position.set(...info.position);
      scene.add(group);
      buildingAnchors.set(info.id, new THREE.Vector3(info.position[0], 4.2, info.position[2]));

      const ringGeo = track(new THREE.RingGeometry(ringRadius, ringRadius + 0.36, 48));
      const ringMat = track(
        new THREE.MeshBasicMaterial({
          color: info.accentHex,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.25,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.08;
      group.add(ring);
      highlightRings.set(info.id, ring);

      // Status beacon sphere above building
      const beacon = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.28, 16, 16)),
        track(new THREE.MeshStandardMaterial({ color: '#10b981', roughness: 0.3, emissive: '#064e3b' }))
      );
      beacon.position.set(0, 4.6, 0);
      group.add(beacon);
      statusDots.set(info.id, beacon);

      return group;
    };

    // ------------------------------------------------------------------
    // 1. ADMINISTRATIVE BLOCK (Grand Front-Center Brick & Limestone Portal)
    // ------------------------------------------------------------------
    {
      const info = CAMPUS_BUILDINGS.find((b) => b.id === 'admin_block')!;
      const grp = addBuildingBase(info, 5.2);

      const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(8.8, 0.36, 4.4)), matConcrete);
      plinth.position.y = 0.18;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      grp.add(plinth);

      // Ground + 1st + 2nd tiers (explodable)
      const gFloor = new THREE.Mesh(track(new THREE.BoxGeometry(8.2, 1.35, 3.8)), matBrick);
      gFloor.position.y = 1.03;
      gFloor.castShadow = true;
      gFloor.receiveShadow = true;
      grp.add(gFloor);
      explodableParts.push({ obj: gFloor, baseY: 1.03, offsetY: 0.35 });

      const firstFloor = new THREE.Mesh(track(new THREE.BoxGeometry(8.2, 1.35, 3.8)), matBrick);
      firstFloor.position.y = 2.4;
      firstFloor.castShadow = true;
      grp.add(firstFloor);
      explodableParts.push({ obj: firstFloor, baseY: 2.4, offsetY: 1.55 });

      // Front Glass Atrium & Portico Columns
      const atrium = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 2.75, 4.05)), matGlass);
      atrium.position.set(0, 1.75, 0.08);
      grp.add(atrium);

      const porticoRoof = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.25, 1.4)), matConcrete);
      porticoRoof.position.set(0, 1.65, 2.35);
      porticoRoof.castShadow = true;
      grp.add(porticoRoof);

      [-1.3, 1.3].forEach((px) => {
        const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.16, 1.55, 12)), matConcrete);
        col.position.set(px, 0.9, 2.75);
        col.castShadow = true;
        grp.add(col);
      });

      const roof = new THREE.Mesh(track(new THREE.BoxGeometry(8.5, 0.32, 4.1)), matTerracotta);
      roof.position.y = 3.24;
      roof.castShadow = true;
      grp.add(roof);
      explodableParts.push({ obj: roof, baseY: 3.24, offsetY: 2.85 });

      // Clock Tower / Pediment
      const pediment = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 0.95, 1.4)), matConcrete);
      pediment.position.set(0, 3.85, 0.4);
      pediment.castShadow = true;
      grp.add(pediment);
      explodableParts.push({ obj: pediment, baseY: 3.85, offsetY: 2.85 });

      addClickHitbox('admin_block', grp, 9, 4.4, 5, 2.2);
    }

    // ------------------------------------------------------------------
    // 2. CSE BLOCK (Modern White & Blue Ribbon Wing + Solar Roof)
    // ------------------------------------------------------------------
    {
      const info = CAMPUS_BUILDINGS.find((b) => b.id === 'cse_block')!;
      const grp = addBuildingBase(info, 5.2);

      const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 0.35, 7.2)), matConcrete);
      plinth.position.y = 0.175;
      plinth.receiveShadow = true;
      grp.add(plinth);

      const f0 = new THREE.Mesh(track(new THREE.BoxGeometry(6.2, 1.25, 6.6)), matWhiteBlock);
      f0.position.y = 0.98;
      f0.castShadow = true;
      f0.receiveShadow = true;
      grp.add(f0);
      explodableParts.push({ obj: f0, baseY: 0.98, offsetY: 0.45 });

      const f1 = new THREE.Mesh(track(new THREE.BoxGeometry(6.2, 1.25, 6.6)), matWhiteBlock);
      f1.position.y = 2.26;
      f1.castShadow = true;
      grp.add(f1);
      explodableParts.push({ obj: f1, baseY: 2.26, offsetY: 1.75 });

      const f2 = new THREE.Mesh(track(new THREE.BoxGeometry(6.2, 1.2, 6.6)), matWhiteBlock);
      f2.position.y = 3.5;
      f2.castShadow = true;
      grp.add(f2);
      explodableParts.push({ obj: f2, baseY: 3.5, offsetY: 3.05 });

      const roofGroup = new THREE.Group();
      roofGroup.position.y = 4.25;
      const slab = new THREE.Mesh(track(new THREE.BoxGeometry(6.5, 0.24, 6.9)), matDarkRoof);
      slab.castShadow = true;
      roofGroup.add(slab);

      // Rooftop 40kWp Solar Array
      for (let i = -1; i <= 1; i++) {
        const panel = new THREE.Mesh(track(new THREE.BoxGeometry(4.6, 0.08, 1.3)), matSolar);
        panel.position.set(0, 0.25, i * 1.9);
        panel.rotation.x = 0.22;
        roofGroup.add(panel);
      }
      grp.add(roofGroup);
      explodableParts.push({ obj: roofGroup, baseY: 4.25, offsetY: 4.25 });

      // Side Glass Stairwell Tower
      const stair = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 4.1, 2.2)), matGlass);
      stair.position.set(-3.2, 2.05, 0);
      grp.add(stair);

      addClickHitbox('cse_block', grp, 7.6, 4.8, 7.6, 2.4);
    }

    // ------------------------------------------------------------------
    // 3. MECHANICAL DEPARTMENT (High-Bay Workshop + Saw-Tooth Roof + CAD Wing)
    // ------------------------------------------------------------------
    {
      const info = CAMPUS_BUILDINGS.find((b) => b.id === 'mech_block')!;
      const grp = addBuildingBase(info, 5.4);

      const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(8.4, 0.34, 6.4)), matConcrete);
      plinth.position.y = 0.17;
      plinth.receiveShadow = true;
      grp.add(plinth);

      // Main 2-story Brick Lecture Wing
      const wing = new THREE.Mesh(track(new THREE.BoxGeometry(7.8, 2.45, 3.0)), matBrick);
      wing.position.set(0, 1.56, 1.3);
      wing.castShadow = true;
      grp.add(wing);
      explodableParts.push({ obj: wing, baseY: 1.56, offsetY: 0.7 });

      // High-bay Heavy Workshop Hall
      const shop = new THREE.Mesh(track(new THREE.BoxGeometry(7.8, 2.15, 2.8)), matConcrete);
      shop.position.set(0, 1.4, -1.6);
      shop.castShadow = true;
      grp.add(shop);

      // Saw-tooth Skylight Roofs over Workshop
      for (let i = -2; i <= 2; i += 2) {
        const saw = new THREE.Mesh(track(new THREE.ConeGeometry(1.4, 0.95, 4)), matBrass);
        saw.position.set(i * 1.25, 2.85, -1.6);
        saw.rotation.y = Math.PI / 4;
        saw.castShadow = true;
        grp.add(saw);
      }

      const roof = new THREE.Mesh(track(new THREE.BoxGeometry(8.1, 0.25, 3.2)), matTerracotta);
      roof.position.set(0, 2.9, 1.3);
      roof.castShadow = true;
      grp.add(roof);
      explodableParts.push({ obj: roof, baseY: 2.9, offsetY: 2.2 });

      addClickHitbox('mech_block', grp, 8.8, 3.8, 6.8, 1.9);
    }

    // ------------------------------------------------------------------
    // 4. CIVIL BLOCK (L-Shaped Structural & Geo Testing Block)
    // ------------------------------------------------------------------
    {
      const info = CAMPUS_BUILDINGS.find((b) => b.id === 'civil_block')!;
      const grp = addBuildingBase(info, 4.9);

      const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(7.4, 0.34, 5.4)), matConcrete);
      plinth.position.y = 0.17;
      plinth.receiveShadow = true;
      grp.add(plinth);

      const mainArm = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 2.7, 2.6)), matCivilBlock);
      mainArm.position.set(0, 1.68, -0.9);
      mainArm.castShadow = true;
      grp.add(mainArm);
      explodableParts.push({ obj: mainArm, baseY: 1.68, offsetY: 0.8 });

      const sideArm = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 2.1, 2.6)), matBrick);
      sideArm.position.set(-2.0, 1.38, 1.3);
      sideArm.castShadow = true;
      grp.add(sideArm);

      const roof = new THREE.Mesh(track(new THREE.BoxGeometry(7.1, 0.24, 2.9)), matDarkRoof);
      roof.position.set(0, 3.15, -0.9);
      roof.castShadow = true;
      grp.add(roof);
      explodableParts.push({ obj: roof, baseY: 3.15, offsetY: 2.2 });

      // Rooftop Weather & Survey Station Mast
      const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 8)), matBrass);
      mast.position.set(2.2, 3.7, -0.9);
      grp.add(mast);

      addClickHitbox('civil_block', grp, 7.6, 4.2, 5.8, 2.0);
    }

    // ------------------------------------------------------------------
    // 5. CENTRAL LIBRARY (Circular Reading Rotunda + Glass Dome + Book Wing)
    // ------------------------------------------------------------------
    {
      const info = CAMPUS_BUILDINGS.find((b) => b.id === 'library')!;
      const grp = addBuildingBase(info, 4.8);

      const plinth = new THREE.Mesh(track(new THREE.CylinderGeometry(4.1, 4.3, 0.34, 32)), matConcrete);
      plinth.position.y = 0.17;
      plinth.receiveShadow = true;
      grp.add(plinth);

      const rotunda = new THREE.Mesh(
        track(new THREE.CylinderGeometry(2.7, 2.8, 2.5, 28)),
        matBrick
      );
      rotunda.position.set(-0.6, 1.58, 0);
      rotunda.castShadow = true;
      grp.add(rotunda);
      explodableParts.push({ obj: rotunda, baseY: 1.58, offsetY: 0.7 });

      const dome = new THREE.Mesh(
        track(new THREE.SphereGeometry(2.3, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2)),
        matGlass
      );
      dome.position.set(-0.6, 2.82, 0);
      grp.add(dome);
      explodableParts.push({ obj: dome, baseY: 2.82, offsetY: 2.2 });

      const archiveWing = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 2.1, 3.6)), matWhiteBlock);
      archiveWing.position.set(2.1, 1.38, -0.4);
      archiveWing.castShadow = true;
      grp.add(archiveWing);

      addClickHitbox('library', grp, 7.5, 4.4, 6.2, 2.1);
    }

    // ------------------------------------------------------------------
    // 6. AUDITORIUM (Arched Roof + Dynamic Configurable Seating Tiers)
    // ------------------------------------------------------------------
    {
      const info = CAMPUS_BUILDINGS.find((b) => b.id === 'auditorium')!;
      const grp = addBuildingBase(info, 4.8);

      const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 0.34, 5.8)), matConcrete);
      plinth.position.y = 0.17;
      plinth.receiveShadow = true;
      grp.add(plinth);

      const shell = new THREE.Mesh(
        track(new THREE.BoxGeometry(6.6, 2.35, 5.2)),
        track(
          new THREE.MeshStandardMaterial({
            color: '#c2593f',
            transparent: true,
            opacity: 0.82,
            roughness: 0.45,
          })
        )
      );
      shell.position.y = 1.5;
      shell.castShadow = true;
      grp.add(shell);

      // Front glass foyer
      const foyer = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 1.8, 0.6)), matGlass);
      foyer.position.set(0, 1.25, 2.7);
      grp.add(foyer);

      // Lifting arched roof (reveals dynamic seating tiers inside!)
      const roof = new THREE.Mesh(
        track(new THREE.CylinderGeometry(3.4, 3.4, 5.6, 24, 1, false, 0, Math.PI)),
        matDarkRoof
      );
      roof.rotation.z = Math.PI / 2;
      roof.rotation.y = Math.PI / 2;
      roof.scale.set(1, 0.35, 1);
      roof.position.y = 2.75;
      roof.castShadow = true;
      grp.add(roof);
      audRoofObj = roof;
      explodableParts.push({ obj: roof, baseY: 2.75, offsetY: 2.3 });

      // 10 max tiered seating rows (toggled by auditoriumCapacity)
      const seatMat = track(new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.5 }));
      const seatGeo = track(new THREE.BoxGeometry(5.0, 0.14, 0.32));
      for (let r = 0; r < 10; r++) {
        const seat = new THREE.Mesh(seatGeo, seatMat);
        seat.position.set(0, 0.55 + r * 0.16, 1.8 - r * 0.38);
        grp.add(seat);
        audSeatMeshes.push(seat);
      }

      addClickHitbox('auditorium', grp, 7.4, 4.2, 6.2, 2.0);
    }

    // ------------------------------------------------------------------
    // 7. PLAYGROUND (400m Track, Turf Pitch, Bleachers & Floodlights)
    // ------------------------------------------------------------------
    {
      const info = CAMPUS_BUILDINGS.find((b) => b.id === 'playground')!;
      const grp = addBuildingBase(info, 8.2);
      const anchor = buildingAnchors.get('playground');
      if (anchor) anchor.y = 2.6;

      const field = new THREE.Mesh(
        track(new THREE.PlaneGeometry(18, 11.2)),
        track(new THREE.MeshStandardMaterial({ map: turfTex, roughness: 0.88 }))
      );
      field.rotation.x = -Math.PI / 2;
      field.position.y = 0.06;
      field.receiveShadow = true;
      grp.add(field);

      // Spectator Pavilion Bleachers
      for (let tier = 0; tier < 3; tier++) {
        const bleacher = new THREE.Mesh(
          track(new THREE.BoxGeometry(10.5, 0.38, 0.65)),
          matConcrete
        );
        bleacher.position.set(0, 0.25 + tier * 0.38, 6.2 + tier * 0.55);
        bleacher.castShadow = true;
        grp.add(bleacher);
      }

      // 4 Floodlight Towers
      const mastGeo = track(new THREE.CylinderGeometry(0.08, 0.12, 3.6, 8));
      const headGeo = track(new THREE.BoxGeometry(0.75, 0.35, 0.2));
      const headMat = track(
        new THREE.MeshStandardMaterial({ color: '#f8fafc', emissive: '#fef08a', emissiveIntensity: 0.45 })
      );
      [
        [-8.2, -4.8],
        [8.2, -4.8],
        [-8.2, 4.8],
        [8.2, 4.8],
      ].forEach(([fx, fz]) => {
        const mast = new THREE.Mesh(mastGeo, matDarkRoof);
        mast.position.set(fx, 1.8, fz);
        mast.castShadow = true;
        const head = new THREE.Mesh(headGeo, headMat);
        head.position.set(fx, 3.65, fz);
        head.lookAt(0, 0, 0);
        grp.add(mast, head);
      });

      addClickHitbox('playground', grp, 18.2, 2.8, 12.2, 1.4);
    }

    // Animated Wayfinder Path Group (Main Gate -> Selected Building)
    const wayfinderGroup = new THREE.Group();
    scene.add(wayfinderGroup);
    let currentWayfinderMesh: THREE.Mesh | null = null;
    const wayfinderMat = track(
      new THREE.MeshStandardMaterial({
        color: '#2563eb',
        emissive: '#3b82f6',
        emissiveIntensity: 0.55,
        roughness: 0.3,
      })
    );

    const rebuildWayfinder = (targetId: CampusBuildingId | null, show: boolean) => {
      if (currentWayfinderMesh) {
        wayfinderGroup.remove(currentWayfinderMesh);
        currentWayfinderMesh.geometry.dispose();
        currentWayfinderMesh = null;
      }
      if (!show || !targetId) return;
      const b = CAMPUS_BUILDINGS.find((item) => item.id === targetId);
      if (!b) return;

      const pts = [
        new THREE.Vector3(0, 0.12, 17.5),
        new THREE.Vector3(0, 0.12, 12.2),
      ];
      const [bx, , bz] = b.position;
      if (b.id === 'cse_block') {
        pts.push(new THREE.Vector3(6.5, 0.12, 12.2), new THREE.Vector3(6.5, 0.12, bz), new THREE.Vector3(bx - 3.6, 0.12, bz));
      } else if (b.id === 'library') {
        pts.push(new THREE.Vector3(-6.5, 0.12, 12.2), new THREE.Vector3(bx + 3.2, 0.12, bz));
      } else if (b.id === 'mech_block') {
        pts.push(new THREE.Vector3(-16.8, 0.12, 12.2), new THREE.Vector3(-16.8, 0.12, bz), new THREE.Vector3(bx - 4.2, 0.12, bz));
      } else if (b.id === 'civil_block') {
        pts.push(new THREE.Vector3(16.8, 0.12, 12.2), new THREE.Vector3(16.8, 0.12, bz), new THREE.Vector3(bx + 3.8, 0.12, bz));
      } else if (b.id === 'auditorium') {
        pts.push(new THREE.Vector3(5.6, 0.12, 12.2), new THREE.Vector3(5.6, 0.12, -4.5), new THREE.Vector3(bx, 0.12, bz + 3.3));
      } else if (b.id === 'playground') {
        pts.push(new THREE.Vector3(-16.8, 0.12, 12.2), new THREE.Vector3(-16.8, 0.12, -14.2), new THREE.Vector3(bx, 0.12, bz + 6.0));
      } else {
        pts.push(new THREE.Vector3(0, 0.12, bz + 2.6));
      }

      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.15);
      const geo = new THREE.TubeGeometry(curve, 64, 0.18, 8, false);
      currentWayfinderMesh = new THREE.Mesh(geo, wayfinderMat);
      wayfinderGroup.add(currentWayfinderMesh);
    };

    // Sync scene state
    sceneSyncRef.current = () => {
      const {
        selectedBuildingId: selId,
        auditoriumCapacity: audCap,
        resourceStatusMap: statusMap,
        showWayfinderPath: showPath,
      } = stateRef.current;

      // Update highlight rings
      highlightRings.forEach((ring, id) => {
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.opacity = id === selId ? 0.9 : 0.22;
        ring.scale.setScalar(id === selId ? 1.07 : 1.0);
      });

      // Update building status beacons from simulation
      statusDots.forEach((beacon, id) => {
        const st = statusMap[id] || 'Operational';
        const mat = beacon.material as THREE.MeshStandardMaterial;
        mat.color.set(STATUS_HEX[st] || '#10b981');
      });

      // Update Auditorium dynamic seating tiers
      const activeRows = Math.max(2, Math.min(10, Math.round(audCap / 120)));
      audSeatMeshes.forEach((m, idx) => {
        m.visible = idx < activeRows;
      });
      if (audRoofObj) {
        const roofMat = (audRoofObj as THREE.Mesh).material as THREE.MeshStandardMaterial;
        roofMat.roughness = 0.48;
      }

      rebuildWayfinder(selId, showPath);
    };

    sceneSyncRef.current();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting on pointer click (ignore drag clicks)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const onPointerDown = (ev: PointerEvent) => {
      downPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y);
      if (dist > 6) return; // User was orbiting
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      if (hits.length > 0) {
        const bid = hits[0].object.userData.buildingId as CampusBuildingId | undefined;
        if (bid) {
          onSelectRef.current(bid);
        }
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    // Cancel scripted camera fly-to when user grabs controls
    const onControlsStart = () => {
      camAnimRef.current.active = false;
    };
    controls.addEventListener('start', onControlsStart);

    // Coalesced on-demand rendering loop with smooth damping
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const updateProjectedLabels = () => {
      if (!stateRef.current.showLabels) {
        setLabels([]);
        return;
      }
      const w = renderer.domElement.clientWidth;
      const h = renderer.domElement.clientHeight;
      const next: LabelProjection[] = [];
      for (const b of CAMPUS_BUILDINGS) {
        const anchor = buildingAnchors.get(b.id);
        if (!anchor) continue;
        _projVec.copy(anchor);
        if (stateRef.current.exploded && b.id !== 'playground') {
          _projVec.y += 2.2;
        }
        _projVec.project(camera);
        const visible = _projVec.z > -1 && _projVec.z < 1;
        const x = ((_projVec.x + 1) / 2) * w;
        const y = ((-_projVec.y + 1) / 2) * h;
        if (visible && x > 40 && x < w - 40 && y > 24 && y < h - 24) {
          next.push({ id: b.id, shortLabel: b.shortLabel, x, y, visible: true });
        }
      }
      setLabels(next);
    };

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        renderDirty = false;
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;

        let needsMoreFrames = false;

        // Smooth camera preset / branch-zoom fly-to
        if (camAnimRef.current.active) {
          const lambda = isSoftwareGl ? 18 : 6.5;
          camera.position.x = THREE.MathUtils.damp(
            camera.position.x,
            camAnimRef.current.targetPos.x,
            lambda,
            dt
          );
          camera.position.y = THREE.MathUtils.damp(
            camera.position.y,
            camAnimRef.current.targetPos.y,
            lambda,
            dt
          );
          camera.position.z = THREE.MathUtils.damp(
            camera.position.z,
            camAnimRef.current.targetPos.z,
            lambda,
            dt
          );
          controls.target.x = THREE.MathUtils.damp(
            controls.target.x,
            camAnimRef.current.targetLook.x,
            lambda,
            dt
          );
          controls.target.y = THREE.MathUtils.damp(
            controls.target.y,
            camAnimRef.current.targetLook.y,
            lambda,
            dt
          );
          controls.target.z = THREE.MathUtils.damp(
            controls.target.z,
            camAnimRef.current.targetLook.z,
            lambda,
            dt
          );

          const posDist = camera.position.distanceTo(camAnimRef.current.targetPos);
          const lookDist = controls.target.distanceTo(camAnimRef.current.targetLook);
          if (posDist < 0.08 && lookDist < 0.08) {
            camera.position.copy(camAnimRef.current.targetPos);
            controls.target.copy(camAnimRef.current.targetLook);
            camAnimRef.current.active = false;
          } else {
            needsMoreFrames = true;
          }
        }

        // Smooth exploded-floor interpolation
        const wantExploded = stateRef.current.exploded ? 1 : 0;
        for (const p of explodableParts) {
          const targetY = p.baseY + wantExploded * p.offsetY;
          if (Math.abs(p.obj.position.y - targetY) > 0.01) {
            p.obj.position.y = THREE.MathUtils.damp(p.obj.position.y, targetY, 8, dt);
            needsMoreFrames = true;
          } else {
            p.obj.position.y = targetY;
          }
        }

        const dampingChanged = controls.update();
        if (dampingChanged && controls.enableDamping) {
          needsMoreFrames = true;
        }

        renderer.render(scene, camera);
        updateProjectedLabels();

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMoreFrames) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    requestRenderRef.current = requestRender;
    controls.addEventListener('change', requestRender);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    // Initial render
    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('change', requestRender);
      controls.removeEventListener('start', onControlsStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      envTex.dispose();
      if (currentWayfinderMesh) currentWayfinderMesh.geometry.dispose();
      disposables.forEach((dItem) => dItem.dispose());
      renderer.dispose();
    };
  }, []);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-900 text-slate-200 p-6 text-center">
        <div className="max-w-md space-y-3">
          <img
            src="/assets/aistudio/WhatsApp_Image_2026-12-13_at_10.46.05_PM_9e07f2d0.jpeg"
            alt="Campus Aerial View"
            className="w-full h-48 object-cover rounded-lg border border-slate-700"
          />
          <p className="text-sm font-semibold">3D Campus View (Aerial Reference Fallback)</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full select-none overflow-hidden bg-slate-900">
      <div ref={mountRef} className="w-full h-full" />

      {/* Semantic 3D-projected building pin labels */}
      {showLabels && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {labels.map((lbl) => {
            const isSel = selectedBuildingId === lbl.id;
            return (
              <button
                key={lbl.id}
                type="button"
                onClick={() => onSelectBuilding(lbl.id)}
                style={{
                  transform: `translate3d(${lbl.x}px, ${lbl.y}px, 0) translate(-50%, -100%)`,
                }}
                className={`pointer-events-auto absolute top-0 left-0 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors whitespace-nowrap shadow-sm cursor-pointer ${
                  isSel
                    ? 'bg-blue-600 text-white border-blue-400 z-20'
                    : 'bg-slate-950/90 text-slate-100 border-slate-700 hover:bg-slate-900 z-10'
                } ${compact ? 'text-[10px] px-2 py-0.5' : ''}`}
              >
                {lbl.shortLabel}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
