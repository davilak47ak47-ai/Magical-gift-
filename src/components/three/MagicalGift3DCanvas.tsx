import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RotateCcw, Sparkles } from 'lucide-react';
import type { GiftBox3DConfig, GiftMoodCategory, SceneObjectConfig } from '../../types/gift';
import { DEFAULT_GIFT_3D_CONFIG, SCENE_OBJECT_CATALOG } from '../../utils/backgroundPresets';
import { animateProceduralGiftObject, buildProceduralGiftObject } from './proceduralGiftObjects';

interface Props {
  config?: GiftBox3DConfig;
  opened?: boolean;
  onOpenGift?: () => void;
  heightClassName?: string;
  interactive?: boolean;
  showHint?: boolean;
  fogEnabled?: boolean;
  fogIntensity?: number;
  moodOverride?: GiftMoodCategory;
}

function createPatternTexture(
  baseHex: string,
  accentHex: string,
  pattern: GiftBox3DConfig['pattern'],
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    if (pattern === 'stripes') {
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.24;
      for (let x = -256; x < 512; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 14, 0);
        ctx.lineTo(x + 14 + 256, 256);
        ctx.lineTo(x + 256, 256);
        ctx.closePath();
        ctx.fill();
      }
    } else if (pattern === 'polka-dots') {
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.35;
      for (let y = 16; y < 256; y += 44) {
        for (let x = 16; x < 256; x += 44) {
          const offsetX = (Math.floor(y / 44) % 2) * 22;
          ctx.beginPath();
          ctx.arc((x + offsetX) % 256, y, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (pattern === 'damask-gold') {
      ctx.strokeStyle = accentHex;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 2;
      for (let y = 24; y < 256; y += 48) {
        for (let x = 24; x < 256; x += 48) {
          ctx.beginPath();
          ctx.moveTo(x, y - 14);
          ctx.quadraticCurveTo(x + 14, y, x, y + 14);
          ctx.quadraticCurveTo(x - 14, y, x, y - 14);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(x, y, 3, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    } else if (pattern === 'starlight') {
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.48;
      const pts = [
        [32, 36, 4],
        [102, 24, 3],
        [190, 52, 5],
        [224, 140, 3],
        [72, 118, 4],
        [148, 134, 6],
        [44, 210, 5],
        [164, 218, 3],
        [218, 224, 4],
      ];
      pts.forEach(([px, py, r]) => {
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      ctx.strokeStyle = '#FFFFFF';
      ctx.globalAlpha = 0.06;
      ctx.lineWidth = 1;
      for (let i = 0; i < 256; i += 8) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(256, i);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.5);
  return tex;
}

function createHeartExtrudeGeometry(radius = 0.72, depth = 0.78): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.25 * radius);
  s.bezierCurveTo(0, 0.72 * radius, -0.82 * radius, 0.75 * radius, -0.85 * radius, 0.1 * radius);
  s.bezierCurveTo(-0.88 * radius, -0.42 * radius, -0.15 * radius, -0.78 * radius, 0, -0.95 * radius);
  s.bezierCurveTo(0.15 * radius, -0.78 * radius, 0.88 * radius, -0.42 * radius, 0.85 * radius, 0.1 * radius);
  s.bezierCurveTo(0.82 * radius, 0.75 * radius, 0, 0.72 * radius, 0, 0.25 * radius);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 24,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
    grad.addColorStop(0, 'rgba(35, 15, 22, 0.42)');
    grad.addColorStop(0.55, 'rgba(35, 15, 22, 0.16)');
    grad.addColorStop(1, 'rgba(35, 15, 22, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getMoodLightingPalette(mood?: GiftMoodCategory) {
  switch (mood) {
    case 'horror':
      return {
        hemiSky: '#c4b5fd',
        hemiGround: '#1a1026',
        hemiIntensity: 0.55,
        keyColor: '#f5d0fe',
        keyIntensity: 1.45,
        rimColor: '#a855f7',
        rimIntensity: 1.2,
        fogColor: '#120a1f',
        coreColor: '#f97316',
      };
    case 'funny':
      return {
        hemiSky: '#fef08a',
        hemiGround: '#312e81',
        hemiIntensity: 1.0,
        keyColor: '#fffbeb',
        keyIntensity: 1.95,
        rimColor: '#38bdf8',
        rimIntensity: 1.1,
        fogColor: '#1e1b4b',
        coreColor: '#fde047',
      };
    case 'magical':
      return {
        hemiSky: '#e0e7ff',
        hemiGround: '#1e1b4b',
        hemiIntensity: 0.9,
        keyColor: '#fff7ed',
        keyIntensity: 1.85,
        rimColor: '#818cf8',
        rimIntensity: 1.15,
        fogColor: '#0f172a',
        coreColor: '#bae6fd',
      };
    case 'romantic':
    default:
      return {
        hemiSky: '#fff6ee',
        hemiGround: '#4f3542',
        hemiIntensity: 0.88,
        keyColor: '#fff5e6',
        keyIntensity: 1.85,
        rimColor: '#ffd8ec',
        rimIntensity: 0.9,
        fogColor: '#2d1121',
        coreColor: '#ffe3a3',
      };
  }
}

export const MagicalGift3DCanvas: React.FC<Props> = ({
  config = DEFAULT_GIFT_3D_CONFIG,
  opened = false,
  onOpenGift,
  heightClassName = 'h-[260px] sm:h-[310px]',
  interactive = true,
  showHint = true,
  fogEnabled = false,
  fogIntensity = 0.45,
  moodOverride,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const openedRef = useRef(opened);
  const onOpenRef = useRef(onOpenGift);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    openedRef.current = opened;
  }, [opened]);

  useEffect(() => {
    onOpenRef.current = onOpenGift;
  }, [onOpenGift]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const useLightweight2D = Boolean(config.lightweightMode || webglUnavailable);
  const activeMood = moodOverride ?? config.mood;

  const sceneObjectsSignature = useMemo(
    () =>
      (config.sceneObjects ?? [])
        .map(
          (o) =>
            `${o.id}:${o.type}:${o.emergeStyle}:${o.positionOffset.x},${o.positionOffset.y},${o.positionOffset.z}:${o.scale}:${o.rotationDeg}:${o.delaySec}:${o.speed}:${o.accentColor || ''}:${o.messageBadge || ''}:${o.customImageUrl || ''}`,
        )
        .join(';'),
    [config.sceneObjects],
  );

  const keySignature = useMemo(
    () =>
      [
        config.boxShape,
        config.boxColor,
        config.lidColor,
        config.ribbonColor,
        config.bowColor,
        config.pattern,
        config.decorationStyle || 'classic-bow',
        config.openingStyle,
        config.revealParticles.join(','),
        config.funnyPopOut ? '1' : '0',
        config.funnyCharacter || '',
        activeMood || '',
        config.animationSpeed ?? 1,
        config.effectIntensity ?? 0.8,
        fogEnabled ? `fog:${fogIntensity}` : 'nofog',
        sceneObjectsSignature,
      ].join('|'),
    [config, activeMood, fogEnabled, fogIntensity, sceneObjectsSignature],
  );

  useEffect(() => {
    if (useLightweight2D) return;
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const gl = renderer.getContext();
    const debugInfo = gl?.getExtension('WEBGL_debug_renderer_info');
    const glRendererName = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(glRendererName);
    const isMobileViewport = typeof window !== 'undefined' && window.innerWidth <= 768;

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1.25 : isMobileViewport ? 1.5 : 2),
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = activeMood === 'horror' ? 0.96 : 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl && !isMobileViewport;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(240, container.clientWidth || 340);
    const height = Math.max(200, container.clientHeight || 280);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const moodPalette = getMoodLightingPalette(activeMood);
    if (fogEnabled) {
      scene.fog = new THREE.FogExp2(moodPalette.fogColor, 0.04 + fogIntensity * 0.12);
    }

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = activeMood === 'horror' ? 0.55 : 0.85;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
    camera.position.set(2.65, 2.15, 3.2);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.minPolarAngle = Math.PI / 4.2;
    controls.maxPolarAngle = Math.PI / 2.02;
    controls.target.set(0, 0.42, 0);
    controls.update();
    controlsRef.current = controls;

    // Mood-aware three-point lighting
    const hemiLight = new THREE.HemisphereLight(
      moodPalette.hemiSky,
      moodPalette.hemiGround,
      moodPalette.hemiIntensity,
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(moodPalette.keyColor, moodPalette.keyIntensity);
    keyLight.position.set(3.4, 5.2, 3.6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(moodPalette.rimColor, moodPalette.rimIntensity);
    rimLight.position.set(-3.2, 2.4, -3.4);
    scene.add(rimLight);

    // Textures & Materials
    const boxTexture = createPatternTexture(config.boxColor, config.ribbonColor, config.pattern);
    const lidTexture = createPatternTexture(config.lidColor, config.bowColor, config.pattern);
    const shadowTex = createSoftShadowTexture();

    const boxMat = new THREE.MeshPhysicalMaterial({
      map: boxTexture,
      roughness: config.boxShape === 'horror-mystery-chest' ? 0.62 : 0.42,
      metalness: config.boxShape === 'horror-mystery-chest' ? 0.18 : 0.08,
      clearcoat: config.boxShape === 'horror-mystery-chest' ? 0.15 : 0.35,
      clearcoatRoughness: 0.3,
    });

    const lidMat = new THREE.MeshPhysicalMaterial({
      map: lidTexture,
      roughness: 0.38,
      metalness: 0.1,
      clearcoat: 0.45,
      clearcoatRoughness: 0.26,
    });

    const ribbonMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(config.ribbonColor),
      roughness: 0.24,
      metalness: 0.55,
      clearcoat: 0.6,
    });

    const bowMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(config.bowColor),
      roughness: 0.22,
      metalness: 0.62,
      clearcoat: 0.7,
    });

    const innerGlowMat = new THREE.MeshBasicMaterial({
      color: moodPalette.coreColor,
      transparent: true,
      opacity: 0.0,
    });

    const disposables: Array<{ dispose: () => void }> = [
      boxTexture,
      lidTexture,
      shadowTex,
      boxMat,
      lidMat,
      ribbonMat,
      bowMat,
      innerGlowMat,
      envTarget,
      roomEnv,
      pmremGenerator,
    ];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposables.push(g);
      return g;
    };

    // Ground soft contact shadow
    const shadowGeo = trackGeo(new THREE.PlaneGeometry(3.4, 3.4));
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });
    disposables.push(shadowMat);
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.68;
    scene.add(shadowPlane);

    // Master Gift Root
    const giftRoot = new THREE.Group();
    scene.add(giftRoot);

    // Inner core glow sphere that blooms on open
    const coreGlow = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.44, 20, 20)), innerGlowMat);
    coreGlow.position.y = 0.36;
    giftRoot.add(coreGlow);

    // Base & Lid Dimensions by shape
    const baseGroup = new THREE.Group();
    const lidPivot = new THREE.Group();
    const bowGroup = new THREE.Group();

    const isHatbox = config.boxShape === 'tall-hatbox' || config.boxShape === 'flower-hatbox';
    const isFlowerHatbox = config.boxShape === 'flower-hatbox';
    const isChest =
      config.boxShape === 'treasure-chest' || config.boxShape === 'horror-mystery-chest';
    const isHorrorChest = config.boxShape === 'horror-mystery-chest';
    const isHeart = config.boxShape === 'heart-keepsake';

    const boxW = isChest ? 1.52 : 1.24;
    const boxH = isFlowerHatbox ? 0.98 : isHatbox ? 1.15 : isChest ? 0.78 : 0.92;
    const boxD = isChest ? 1.04 : 1.24;
    const baseBottomY = -0.62;
    const baseCenterY = baseBottomY + boxH / 2;
    const topY = baseBottomY + boxH;

    if (isHatbox) {
      const cylBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.68, 0.64, boxH, 40)), boxMat);
      cylBase.position.y = baseCenterY;
      cylBase.castShadow = true;
      cylBase.receiveShadow = true;
      baseGroup.add(cylBase);

      const band1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.695, 0.665, 0.16, 40)), ribbonMat);
      band1.position.y = baseCenterY;
      baseGroup.add(band1);

      if (isFlowerHatbox) {
        // Scalloped floral collar beads around the top rim
        const petalBeadGeo = trackGeo(new THREE.SphereGeometry(0.085, 12, 12));
        for (let i = 0; i < 14; i += 1) {
          const theta = (i * Math.PI * 2) / 14;
          const scallop = new THREE.Mesh(petalBeadGeo, bowMat);
          scallop.scale.set(1.2, 0.55, 0.9);
          scallop.position.set(Math.cos(theta) * 0.7, topY - 0.05, Math.sin(theta) * 0.7);
          baseGroup.add(scallop);
        }
      }

      const lidCyl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.73, 0.73, 0.24, 40)), lidMat);
      lidCyl.position.y = 0.08;
      lidCyl.castShadow = true;
      lidPivot.add(lidCyl);
      lidPivot.position.set(0, topY, 0);
    } else if (isHeart) {
      const heartBaseGeo = trackGeo(createHeartExtrudeGeometry(0.84, boxH));
      const heartBase = new THREE.Mesh(heartBaseGeo, boxMat);
      heartBase.position.y = baseCenterY;
      heartBase.castShadow = true;
      heartBase.receiveShadow = true;
      baseGroup.add(heartBase);

      const heartLidGeo = trackGeo(createHeartExtrudeGeometry(0.9, 0.2));
      const heartLid = new THREE.Mesh(heartLidGeo, lidMat);
      heartLid.position.y = 0.08;
      heartLid.castShadow = true;
      lidPivot.add(heartLid);
      lidPivot.position.set(0, topY, 0);
    } else {
      // Classic Square or Treasure / Horror Mystery Chest
      const baseMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(boxW, boxH, boxD)), boxMat);
      baseMesh.position.y = baseCenterY;
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;
      baseGroup.add(baseMesh);

      if (isHorrorChest) {
        // Brass corner brackets + iron straps for dramatic mystery chest look
        const cornerGeo = trackGeo(new THREE.BoxGeometry(0.11, boxH + 0.04, 0.11));
        [
          [-boxW / 2, -boxD / 2],
          [boxW / 2, -boxD / 2],
          [-boxW / 2, boxD / 2],
          [boxW / 2, boxD / 2],
        ].forEach(([cx, cz]) => {
          const bracket = new THREE.Mesh(cornerGeo, ribbonMat);
          bracket.position.set(cx, baseCenterY, cz);
          baseGroup.add(bracket);
        });
      }

      const ribA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, boxH + 0.015, boxD + 0.024)), ribbonMat);
      ribA.position.y = baseCenterY;
      baseGroup.add(ribA);

      const ribB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(boxW + 0.024, boxH + 0.015, 0.18)), ribbonMat);
      ribB.position.y = baseCenterY;
      baseGroup.add(ribB);

      const hinged = isChest || config.openingStyle === 'treasure-hinge';
      const hingeZ = hinged ? -boxD / 2 : 0;

      if (isChest) {
        const chestLidH = 0.34;
        const archGeo = trackGeo(
          new THREE.CylinderGeometry(boxD / 2 + 0.03, boxD / 2 + 0.03, boxW + 0.06, 28, 1, false, 0, Math.PI),
        );
        archGeo.rotateZ(Math.PI / 2);
        const archMesh = new THREE.Mesh(archGeo, lidMat);
        archMesh.position.set(0, 0.02, -hingeZ);
        archMesh.castShadow = true;
        lidPivot.add(archMesh);

        const chestTrim = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(boxW + 0.08, 0.1, boxD + 0.08)),
          ribbonMat,
        );
        chestTrim.position.set(0, 0.04, -hingeZ);
        lidPivot.add(chestTrim);

        const clasp = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.11, 0)), bowMat);
        clasp.position.set(0, 0.02, -hingeZ + boxD / 2 + 0.05);
        lidPivot.add(clasp);

        bowGroup.position.set(0, chestLidH + 0.22, -hingeZ);
      } else {
        const lidMesh = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(boxW + 0.09, 0.24, boxD + 0.09)),
          lidMat,
        );
        lidMesh.position.set(0, 0.08, -hingeZ);
        lidMesh.castShadow = true;
        lidPivot.add(lidMesh);

        const lRibA = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.19, 0.255, boxD + 0.115)),
          ribbonMat,
        );
        lRibA.position.set(0, 0.08, -hingeZ);
        lidPivot.add(lRibA);

        const lRibB = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(boxW + 0.115, 0.255, 0.19)),
          ribbonMat,
        );
        lRibB.position.set(0, 0.08, -hingeZ);
        lidPivot.add(lRibB);

        bowGroup.position.set(0, 0.23, -hingeZ);
      }

      lidPivot.position.set(0, topY, hingeZ);
    }

    if (isHatbox || isHeart) {
      bowGroup.position.set(0, 0.22, 0);
    }

    // Decoration Style Toppers (bow / rose crest / star crest / bat seal / clown spring / ribbon locks)
    const decor = config.decorationStyle || 'classic-bow';
    if (decor === 'rose-crest') {
      for (let p = 0; p < 6; p += 1) {
        const angle = (p * Math.PI * 2) / 6;
        const petal = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 12, 12)), bowMat);
        petal.scale.set(1.2, 0.6, 0.85);
        petal.position.set(Math.cos(angle) * 0.13, 0.07, Math.sin(angle) * 0.13);
        bowGroup.add(petal);
      }
      const centerBud = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.09, 14, 14)), ribbonMat);
      centerBud.position.y = 0.11;
      bowGroup.add(centerBud);
    } else if (decor === 'star-crest') {
      const star = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.16, 0)), bowMat);
      star.position.y = 0.14;
      const halo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.22, 0.025, 10, 28)), ribbonMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.06;
      bowGroup.add(star, halo);
    } else if (decor === 'bat-seal') {
      const crest = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 14, 14)), bowMat);
      crest.position.y = 0.1;
      const wingGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.04, 0.12));
      const wingL = new THREE.Mesh(wingGeo, ribbonMat);
      wingL.position.set(-0.18, 0.12, 0);
      wingL.rotation.z = 0.25;
      const wingR = new THREE.Mesh(wingGeo, ribbonMat);
      wingR.position.set(0.18, 0.12, 0);
      wingR.rotation.z = -0.25;
      bowGroup.add(crest, wingL, wingR);
    } else if (decor === 'clown-spring') {
      const springHat = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.16, 0.28, 16)), bowMat);
      springHat.position.y = 0.16;
      const pom = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.075, 12, 12)), ribbonMat);
      pom.position.y = 0.31;
      bowGroup.add(springHat, pom);
    } else if (decor === 'ribbon-locks') {
      const padlockRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.14, 0.032, 12, 24)), ribbonMat);
      padlockRing.position.y = 0.14;
      const gem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.11, 0)), bowMat);
      gem.position.y = 0.07;
      bowGroup.add(padlockRing, gem);
    } else {
      const loopGeo = trackGeo(new THREE.TorusGeometry(0.18, 0.055, 14, 28));
      [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].forEach((angle, idx) => {
        const loop = new THREE.Mesh(loopGeo, bowMat);
        loop.rotation.y = angle + Math.PI / 4;
        loop.rotation.x = Math.PI / 3.4;
        loop.position.set(Math.cos(angle + Math.PI / 4) * 0.14, 0.07, Math.sin(angle + Math.PI / 4) * 0.14);
        loop.scale.set(1, idx % 2 === 0 ? 1.15 : 0.98, 0.85);
        loop.castShadow = true;
        bowGroup.add(loop);
      });
      const knot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.095, 20, 20)), bowMat);
      knot.position.y = 0.08;
      bowGroup.add(knot);
    }
    lidPivot.add(bowGroup);

    giftRoot.add(baseGroup);
    giftRoot.add(lidPivot);

    // Custom Procedural Inside Scene Objects
    const builtSceneObjects: Array<{ cfg: SceneObjectConfig; group: THREE.Group }> = (config.sceneObjects ?? []).map(
      (objCfg) => {
        const objGroup = buildProceduralGiftObject(objCfg, disposables);
        objGroup.visible = false;
        giftRoot.add(objGroup);
        return { cfg: objCfg, group: objGroup };
      },
    );

    // Playful 3D Spring Cartoon Character (pops up when funnyPopOut / funny template active and no cartoon-character already configured)
    const showFunny3D = Boolean(
      (config.funnyPopOut || config.templateId === 'funny' || config.funnyCharacter) &&
        !(config.sceneObjects ?? []).some((o) => o.type === 'cartoon-character'),
    );
    const charPalette: Record<string, { body: string; accent: string }> = {
      'giggle-bear': { body: '#C57B57', accent: '#F7D08A' },
      'bouncing-bunny': { body: '#F3C4D7', accent: '#9ED8DB' },
      'silly-cat': { body: '#F4A261', accent: '#2A9D8F' },
      'party-duck': { body: '#FFD166', accent: '#EF476F' },
      'goofy-star': { body: '#FFC857', accent: '#7B61FF' },
      'clown-box': { body: '#E76F51', accent: '#4ECDC4' },
    };
    const chosenChar = charPalette[config.funnyCharacter || 'giggle-bear'] || charPalette['giggle-bear'];

    const funnyCharGroup = new THREE.Group();
    funnyCharGroup.position.set(0, baseCenterY - 0.1, 0);
    funnyCharGroup.visible = showFunny3D;
    funnyCharGroup.scale.setScalar(0.01);

    const springMat = new THREE.MeshStandardMaterial({
      color: '#E8C574',
      metalness: 0.72,
      roughness: 0.25,
    });
    const charBodyMat = new THREE.MeshPhysicalMaterial({
      color: chosenChar.body,
      roughness: 0.35,
      clearcoat: 0.4,
    });
    const charAccentMat = new THREE.MeshPhysicalMaterial({
      color: chosenChar.accent,
      roughness: 0.3,
      clearcoat: 0.5,
    });
    const eyeDarkMat = new THREE.MeshBasicMaterial({ color: '#1F1418' });
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
    disposables.push(springMat, charBodyMat, charAccentMat, eyeDarkMat, eyeWhiteMat);

    const coilGeo = trackGeo(new THREE.TorusGeometry(0.14, 0.025, 10, 22));
    for (let ring = 0; ring < 3; ring += 1) {
      const coil = new THREE.Mesh(coilGeo, springMat);
      coil.rotation.x = Math.PI / 2;
      coil.position.y = ring * 0.14;
      funnyCharGroup.add(coil);
    }

    const headMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 24, 24)), charBodyMat);
    headMesh.position.y = 0.62;
    headMesh.castShadow = true;
    funnyCharGroup.add(headMesh);

    const earGeo = trackGeo(new THREE.SphereGeometry(0.11, 16, 16));
    const earL = new THREE.Mesh(earGeo, charBodyMat);
    earL.position.set(-0.24, 0.89, 0);
    const earR = new THREE.Mesh(earGeo, charBodyMat);
    earR.position.set(0.24, 0.89, 0);
    funnyCharGroup.add(earL, earR);

    const hatMesh = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.16, 0.36, 18)), charAccentMat);
    hatMesh.position.set(0, 1.04, 0);
    hatMesh.rotation.z = -0.15;
    funnyCharGroup.add(hatMesh);
    const pomMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06, 12, 12)), bowMat);
    pomMesh.position.set(0.03, 1.23, 0);
    funnyCharGroup.add(pomMesh);

    const scleraGeo = trackGeo(new THREE.SphereGeometry(0.075, 14, 14));
    const pupilGeo = trackGeo(new THREE.SphereGeometry(0.04, 12, 12));
    const eyeL = new THREE.Mesh(scleraGeo, eyeWhiteMat);
    eyeL.position.set(-0.11, 0.68, 0.27);
    const eyeR = new THREE.Mesh(scleraGeo, eyeWhiteMat);
    eyeR.position.set(0.11, 0.68, 0.27);
    const pupilL = new THREE.Mesh(pupilGeo, eyeDarkMat);
    pupilL.position.set(-0.1, 0.67, 0.325);
    const pupilR = new THREE.Mesh(pupilGeo, eyeDarkMat);
    pupilR.position.set(0.12, 0.7, 0.325);
    const noseMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 14, 14)), bowMat);
    noseMesh.position.set(0, 0.57, 0.31);
    funnyCharGroup.add(eyeL, eyeR, pupilL, pupilR, noseMesh);

    giftRoot.add(funnyCharGroup);

    // Pre-allocated celebration particle system inside & around the box
    const effectIntensity = Math.max(0.2, Math.min(1, config.effectIntensity ?? 0.8));
    const animSpeedMultiplier = Math.max(0.5, Math.min(2, config.animationSpeed ?? 1));
    const baseParticles = isSoftwareGl ? 64 : 130;
    const particleCount = Math.max(24, Math.round(baseParticles * effectIntensity));
    const positions = new Float32Array(particleCount * 3);
    const velocities = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);

    const paletteColors =
      activeMood === 'horror'
        ? [
            new THREE.Color('#A855F7'),
            new THREE.Color('#F97316'),
            new THREE.Color('#C084FC'),
            new THREE.Color('#FEF08A'),
          ]
        : [
            new THREE.Color(config.bowColor),
            new THREE.Color('#FF80A6'),
            new THREE.Color('#FFD97D'),
            new THREE.Color('#B592FF'),
            new THREE.Color('#FFF5EC'),
          ];

    for (let i = 0; i < particleCount; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 0.5;
      positions[i * 3 + 1] = topY - 0.15;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.5;

      const angle = Math.random() * Math.PI * 2;
      const radialSpeed = (0.014 + Math.random() * 0.025) * animSpeedMultiplier;
      velocities[i * 3] = Math.cos(angle) * radialSpeed;
      velocities[i * 3 + 1] = (0.025 + Math.random() * 0.038) * animSpeedMultiplier;
      velocities[i * 3 + 2] = Math.sin(angle) * radialSpeed;

      const c = paletteColors[i % paletteColors.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const particleGeo = trackGeo(new THREE.BufferGeometry());
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const particleMat = new THREE.PointsMaterial({
      size: 0.085,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(particleMat);
    const particlePoints = new THREE.Points(particleGeo, particleMat);
    giftRoot.add(particlePoints);

    // Raycast click-vs-drag interaction
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!interactive) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 8) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects([baseGroup, lidPivot], true);
      if (hits.length > 0 && !openedRef.current) {
        onOpenRef.current?.();
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglUnavailable(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(200, Math.round(entry.contentRect.width));
      const h = Math.max(180, Math.round(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    // Zero-GC animation loop with visibility + offscreen pause
    let openProgress = openedRef.current ? 1 : 0;
    let rafId: number | null = null;
    let timeoutId: number | null = null;
    let disposed = false;
    let inViewport = true;
    let lastClock = performance.now();

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    const canRunLoop = () => !disposed && inViewport && !document.hidden;

    const scheduleNextFrame = () => {
      if (!canRunLoop()) return;
      if (isSoftwareGl) {
        timeoutId = window.setTimeout(() => {
          if (canRunLoop()) rafId = window.requestAnimationFrame(animate);
        }, 55);
      } else {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    const animate = (nowMs: number) => {
      rafId = null;
      if (!canRunLoop()) return;
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastClock) / 1000));
      lastClock = nowMs;

      const targetOpen = openedRef.current ? 1 : 0;
      const speed = prefersReducedMotion ? 8 : 3.2 * animSpeedMultiplier;
      openProgress += (targetOpen - openProgress) * Math.min(1, dt * speed);

      const elapsedSec = nowMs * 0.001 * animSpeedMultiplier;
      if (!prefersReducedMotion) {
        giftRoot.rotation.y += (targetOpen ? 0.16 : 0.25) * dt * animSpeedMultiplier;
        giftRoot.position.y = Math.sin(elapsedSec * 1.6) * (1 - openProgress) * 0.045;
      }

      const hingeBased = isChest || config.openingStyle === 'treasure-hinge';
      if (hingeBased) {
        lidPivot.rotation.x = -openProgress * 1.45;
        lidPivot.position.y = topY;
      } else if (config.openingStyle === 'ribbon-untie-pop') {
        lidPivot.position.y = topY + openProgress * 0.82;
        lidPivot.rotation.z = openProgress * 0.24;
        lidPivot.rotation.y = openProgress * 0.55;
        bowGroup.scale.setScalar(1 + openProgress * 0.22);
      } else if (config.openingStyle === 'floating-spin') {
        lidPivot.position.y = topY + openProgress * 0.92;
        lidPivot.rotation.y = openProgress * Math.PI * 1.25;
        lidPivot.rotation.x = -openProgress * 0.22;
      } else {
        lidPivot.position.y = topY + openProgress * 0.68;
        lidPivot.rotation.x = -openProgress * 0.28;
      }

      if (showFunny3D) {
        const bounce = openProgress > 0.15 ? Math.sin(elapsedSec * 5.2) * 0.08 * openProgress : 0;
        const wiggle = openProgress > 0.15 ? Math.sin(elapsedSec * 4.4) * 0.16 * openProgress : 0;
        funnyCharGroup.position.y = baseCenterY + openProgress * 0.65 + bounce;
        funnyCharGroup.rotation.z = wiggle;
        funnyCharGroup.scale.setScalar(Math.max(0.01, openProgress * 0.95));
      }

      for (let i = 0; i < builtSceneObjects.length; i += 1) {
        animateProceduralGiftObject(
          builtSceneObjects[i].group,
          builtSceneObjects[i].cfg,
          openProgress,
          elapsedSec,
          effectIntensity,
        );
      }

      innerGlowMat.opacity = openProgress * 0.72 * effectIntensity;
      coreGlow.scale.setScalar(0.6 + openProgress * 0.95);
      coreGlow.position.y = topY - 0.05 + openProgress * 0.35;

      if (openProgress > 0.04) {
        particleMat.opacity = Math.min(0.95, openProgress * 1.1 * effectIntensity);
        const posAttr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < particleCount; i += 1) {
          let px = positions[i * 3];
          let py = positions[i * 3 + 1];
          let pz = positions[i * 3 + 2];

          px += velocities[i * 3] * (prefersReducedMotion ? 0.2 : 1);
          py += velocities[i * 3 + 1] * (prefersReducedMotion ? 0.2 : 1);
          pz += velocities[i * 3 + 2] * (prefersReducedMotion ? 0.2 : 1);

          if (py > topY + 2.2 || Math.hypot(px, pz) > 2.3) {
            px = (Math.random() - 0.5) * 0.45;
            py = topY - 0.1;
            pz = (Math.random() - 0.5) * 0.45;
          }
          positions[i * 3] = px;
          positions[i * 3 + 1] = py;
          positions[i * 3 + 2] = pz;
        }
        posAttr.needsUpdate = true;
      } else {
        particleMat.opacity = 0;
      }

      controls.update();
      renderer.render(scene, camera);
      scheduleNextFrame();
    };

    const resumeLoop = () => {
      if (!canRunLoop() || rafId !== null || timeoutId !== null) return;
      lastClock = performance.now();
      rafId = window.requestAnimationFrame(animate);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        resumeLoop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          inViewport = Boolean(entry?.isIntersecting);
          if (inViewport) {
            resumeLoop();
          } else {
            stopLoop();
          }
        },
        { threshold: 0.05 },
      );
      intersectionObserver.observe(container);
    }

    resumeLoop();

    return () => {
      disposed = true;
      stopLoop();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      intersectionObserver?.disconnect();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      disposables.forEach((d) => {
        try {
          d.dispose();
        } catch {
          // Ignore disposal failures
        }
      });
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [keySignature, useLightweight2D, interactive, prefersReducedMotion, activeMood, fogEnabled, fogIntensity]);

  const handleResetCamera = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(2.65, 2.15, 3.2);
      controlsRef.current.target.set(0, 0.42, 0);
      controlsRef.current.update();
    }
  };

  if (useLightweight2D) {
    const emergedObjects = config.sceneObjects ?? [];
    return (
      <div
        className={`relative flex ${heightClassName} w-full flex-col items-center justify-center overflow-hidden rounded-3xl border border-[var(--t-border)] bg-[var(--t-surface)]/80 p-6`}
      >
        {opened && emergedObjects.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center justify-center gap-2 animate-bounce">
            {emergedObjects.slice(0, 4).map((obj) => {
              const meta = SCENE_OBJECT_CATALOG.find((c) => c.type === obj.type);
              return (
                <span
                  key={obj.id}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1 text-xs font-semibold text-[var(--t-secondary)] shadow-sm"
                >
                  <span>{meta?.emoji || '✨'}</span>
                  <span>{obj.messageBadge || obj.label}</span>
                </span>
              );
            })}
          </div>
        )}
        <button
          type="button"
          onClick={() => !opened && onOpenGift?.()}
          disabled={opened}
          className="group relative flex flex-col items-center transition-transform duration-300 hover:scale-105 focus-visible:outline-2 focus-visible:outline-[var(--t-gold)]"
        >
          <div className={`relative -mb-2 flex items-center justify-center transition-all duration-500 ${opened ? '-translate-y-7 rotate-6 opacity-90' : ''}`}>
            <div
              className="h-7 w-10 -rotate-12 rounded-full border-2"
              style={{ borderColor: config.bowColor, backgroundColor: config.ribbonColor }}
            />
            <div
              className="z-10 -mx-2.5 h-6 w-6 rounded-full border-2 border-white"
              style={{ backgroundColor: config.bowColor }}
            />
            <div
              className="h-7 w-10 rotate-12 rounded-full border-2"
              style={{ borderColor: config.bowColor, backgroundColor: config.ribbonColor }}
            />
          </div>
          <div
            className={`relative flex h-10 w-44 items-center justify-center rounded-xl border-2 shadow-md transition-all duration-500 ${opened ? '-translate-y-6 -rotate-6' : ''}`}
            style={{ backgroundColor: config.lidColor, borderColor: config.bowColor }}
          >
            <div className="h-full w-6" style={{ backgroundColor: config.ribbonColor }} />
          </div>
          <div
            className="relative -mt-0.5 flex h-28 w-40 items-center justify-center overflow-hidden rounded-b-2xl border-2 border-t-0 shadow-xl"
            style={{ backgroundColor: config.boxColor, borderColor: config.bowColor }}
          >
            <div className="h-full w-6" style={{ backgroundColor: config.ribbonColor }} />
            <div className="absolute inset-x-0 top-1/2 h-5 -translate-y-1/2" style={{ backgroundColor: config.ribbonColor }} />
            {opened && <Sparkles className="relative z-10 h-8 w-8 text-white drop-shadow" />}
          </div>
        </button>
        {showHint && (
          <p className="mt-3 text-[11px] font-medium text-[var(--t-text-muted)]">
            {opened ? 'Gift box unwrapped ✨' : 'Tap the gift box to unwrap (Lightweight 2D View)'}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="relative w-full">
      <div
        ref={mountRef}
        aria-label="Interactive 3D Gift Box — Drag to rotate or tap box to open"
        className={`relative w-full cursor-grab active:cursor-grabbing ${heightClassName}`}
      />
      {interactive && (
        <button
          type="button"
          onClick={handleResetCamera}
          title="Reset 3D angle"
          className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--t-border)] bg-[var(--t-surface)]/85 text-[var(--t-secondary)] shadow-sm backdrop-blur-sm hover:text-[var(--t-accent)]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      )}
      {showHint && (
        <p className="mt-1 text-center text-[11px] font-medium text-[var(--t-text-muted)]">
          {opened
            ? '✨ Gift Opened · Drag to admire the 3D box from every angle'
            : 'Drag to rotate 360° · Tap the 3D gift box or button below to open'}
        </p>
      )}
    </div>
  );
};

