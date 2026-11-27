import * as THREE from 'three';
import type { SceneObjectConfig } from '../../types/gift';

function createBadgeTexture(text: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFFDF8';
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 244, 84);
    ctx.fillStyle = '#2B1720';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const clean = (text || 'Special Surprise').slice(0, 22);
    ctx.fillText(clean, 128, 48);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPhotoFallbackTexture(label: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#FFF5F7');
    grad.addColorStop(1, '#F5DCE4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, 228, 228);
    ctx.fillStyle = '#6A2E42';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((label || 'Memory').slice(0, 18), 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHeartGeometry(radius = 0.2, depth = 0.08): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.25 * radius);
  s.bezierCurveTo(0, 0.72 * radius, -0.82 * radius, 0.75 * radius, -0.85 * radius, 0.1 * radius);
  s.bezierCurveTo(-0.88 * radius, -0.42 * radius, -0.15 * radius, -0.78 * radius, 0, -0.95 * radius);
  s.bezierCurveTo(0.15 * radius, -0.78 * radius, 0.88 * radius, -0.42 * radius, 0.85 * radius, 0.1 * radius);
  s.bezierCurveTo(0.82 * radius, 0.75 * radius, 0, 0.72 * radius, 0, 0.25 * radius);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 18,
  });
  geo.center();
  return geo;
}

export function buildProceduralGiftObject(
  cfg: SceneObjectConfig,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const root = new THREE.Group();
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const accent = cfg.accentColor || '#E11D48';

  switch (cfg.type) {
    case 'rose-bouquet': {
      const stemMat = trackMat(new THREE.MeshStandardMaterial({ color: '#2F6F4E', roughness: 0.55 }));
      const petalMat = trackMat(new THREE.MeshPhysicalMaterial({ color: accent, roughness: 0.35, clearcoat: 0.25 }));
      const innerMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#FF85A1', roughness: 0.3 }));
      const goldRibbonMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F2C96B', metalness: 0.65, roughness: 0.25 }));

      const wrapCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.24, 0.42, 16)), goldRibbonMat);
      wrapCone.rotation.x = Math.PI;
      wrapCone.position.y = -0.12;
      root.add(wrapCone);

      const roseOffsets = [
        [0, 0.22, 0],
        [-0.14, 0.16, 0.1],
        [0.14, 0.16, 0.1],
        [0, 0.15, -0.14],
        [-0.12, 0.14, -0.1],
      ];
      roseOffsets.forEach(([rx, ry, rz], idx) => {
        const bud = new THREE.Group();
        bud.position.set(rx, ry, rz);
        const outer = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 14, 14)), petalMat);
        outer.scale.set(1, 0.88, 1);
        const core = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.055, 0.025, 8, 16)), innerMat);
        core.rotation.x = Math.PI / 2;
        core.position.y = 0.05;
        const leaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.02, 0.06)), stemMat);
        leaf.position.set(idx % 2 === 0 ? 0.1 : -0.1, -0.06, 0);
        leaf.rotation.z = idx % 2 === 0 ? -0.45 : 0.45;
        bud.add(outer, core, leaf);
        root.add(bud);
      });
      break;
    }

    case 'butterfly': {
      const bodyMat = trackMat(new THREE.MeshStandardMaterial({ color: '#27192D', roughness: 0.35 }));
      const wingMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: accent,
          roughness: 0.22,
          metalness: 0.25,
          clearcoat: 0.65,
          side: THREE.DoubleSide,
        }),
      );
      const trimMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FFF4D6', emissive: accent, emissiveIntensity: 0.25 }));

      const body = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.032, 0.24, 6, 12)), bodyMat);
      body.rotation.x = Math.PI / 2;
      root.add(body);

      const leftPivot = new THREE.Group();
      const rightPivot = new THREE.Group();

      const buildWingSide = (sign: number, targetPivot: THREE.Group) => {
        const upper = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.22, 18)), wingMat);
        upper.rotation.x = -Math.PI / 2;
        upper.position.set(sign * 0.2, 0, -0.05);
        upper.scale.set(1.2, 0.85, 1);
        const lower = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.15, 16)), wingMat);
        lower.rotation.x = -Math.PI / 2;
        lower.position.set(sign * 0.14, 0, 0.14);
        const spot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.04, 10, 10)), trimMat);
        spot.scale.set(1, 0.2, 1);
        spot.position.set(sign * 0.22, 0.01, -0.06);
        targetPivot.add(upper, lower, spot);
      };

      buildWingSide(-1, leftPivot);
      buildWingSide(1, rightPivot);
      root.add(leftPivot, rightPivot);
      root.userData.leftWing = leftPivot;
      root.userData.rightWing = rightPivot;
      break;
    }

    case 'hearts': {
      const heartGeo = trackGeo(createHeartGeometry(0.2, 0.08));
      const colors = [accent, '#FB7185', '#FBBF24'];
      const offsets: Array<[number, number, number, number]> = [
        [0, 0.15, 0, 1.1],
        [-0.22, 0.02, 0.08, 0.72],
        [0.22, 0.08, -0.08, 0.8],
      ];
      offsets.forEach(([hx, hy, hz, sc], idx) => {
        const mat = trackMat(
          new THREE.MeshPhysicalMaterial({
            color: colors[idx % colors.length],
            roughness: 0.2,
            metalness: 0.15,
            clearcoat: 0.75,
          }),
        );
        const mesh = new THREE.Mesh(heartGeo, mat);
        mesh.position.set(hx, hy, hz);
        mesh.scale.setScalar(sc);
        mesh.rotation.y = (idx - 1) * 0.35;
        root.add(mesh);
      });
      break;
    }

    case 'luxury-car': {
      const bodyMat = trackMat(new THREE.MeshPhysicalMaterial({ color: accent, roughness: 0.16, metalness: 0.55, clearcoat: 0.9 }));
      const glassMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#1E293B', roughness: 0.1, metalness: 0.3, clearcoat: 1 }));
      const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.7 }));
      const rimMat = trackMat(new THREE.MeshStandardMaterial({ color: '#E2E8F0', metalness: 0.85, roughness: 0.2 }));
      const lightMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEF08A' }));

      const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.13, 0.82)), bodyMat);
      chassis.position.y = 0.08;
      root.add(chassis);

      const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.11, 0.38)), glassMat);
      cabin.position.set(0, 0.19, -0.04);
      root.add(cabin);

      const spoiler = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.03, 0.1)), bodyMat);
      spoiler.position.set(0, 0.2, -0.36);
      root.add(spoiler);

      const headL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.04, 0.03)), lightMat);
      headL.position.set(-0.13, 0.09, 0.415);
      const headR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.04, 0.03)), lightMat);
      headR.position.set(0.13, 0.09, 0.415);
      root.add(headL, headR);

      const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 16));
      wheelGeo.rotateZ(Math.PI / 2);
      const rimGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.065, 12));
      rimGeo.rotateZ(Math.PI / 2);

      const wheels: THREE.Group[] = [];
      const wheelPositions: Array<[number, number, number]> = [
        [-0.22, 0.06, 0.25],
        [0.22, 0.06, 0.25],
        [-0.22, 0.06, -0.25],
        [0.22, 0.06, -0.25],
      ];
      wheelPositions.forEach(([wx, wy, wz]) => {
        const wg = new THREE.Group();
        wg.position.set(wx, wy, wz);
        wg.add(new THREE.Mesh(wheelGeo, wheelMat), new THREE.Mesh(rimGeo, rimMat));
        root.add(wg);
        wheels.push(wg);
      });
      root.userData.wheels = wheels;
      break;
    }

    case 'flying-drone': {
      const shellMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#F8FAFC', roughness: 0.25, metalness: 0.35, clearcoat: 0.6 }));
      const accentMat = trackMat(new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.25 }));
      const rotorMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1E293B', transparent: true, opacity: 0.85 }));

      const core = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.08, 0.28)), shellMat);
      root.add(core);

      const cameraPod = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 12, 12)), accentMat);
      cameraPod.position.set(0, -0.06, 0.08);
      root.add(cameraPod);

      const rotors: THREE.Mesh[] = [];
      const armCoords: Array<[number, number]> = [
        [-0.26, -0.26],
        [0.26, -0.26],
        [-0.26, 0.26],
        [0.26, 0.26],
      ];
      armCoords.forEach(([ax, az]) => {
        const arm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.38, 8)), shellMat);
        arm.rotation.z = Math.PI / 2;
        arm.rotation.y = Math.atan2(-az, ax);
        arm.position.set(ax * 0.5, 0, az * 0.5);
        root.add(arm);

        const motor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10)), accentMat);
        motor.position.set(ax, 0.02, az);
        root.add(motor);

        const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.008, 0.035)), rotorMat);
        blade.position.set(ax, 0.055, az);
        root.add(blade);
        rotors.push(blade);
      });
      root.userData.rotors = rotors;

      // Floating greeting plaque carried under the drone
      const badgeTex = createBadgeTexture(cfg.messageBadge || cfg.label || 'Special Delivery', accent);
      disposables.push(badgeTex);
      const badgeMat = trackMat(new THREE.MeshBasicMaterial({ map: badgeTex, side: THREE.DoubleSide }));
      const plaque = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.46, 0.18)), badgeMat);
      plaque.position.set(0, -0.24, 0);
      root.add(plaque);
      break;
    }

    case 'teddy-bear': {
      const furMat = trackMat(new THREE.MeshStandardMaterial({ color: accent, roughness: 0.85 }));
      const snoutMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FDE6C4', roughness: 0.75 }));
      const darkMat = trackMat(new THREE.MeshBasicMaterial({ color: '#1F1418' }));
      const heartMat = trackMat(new THREE.MeshPhysicalMaterial({ color: '#E11D48', clearcoat: 0.6 }));

      const torso = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 16, 16)), furMat);
      torso.scale.set(1, 1.15, 0.9);
      const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 16, 16)), furMat);
      head.position.y = 0.3;
      const snout = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.075, 12, 12)), snoutMat);
      snout.position.set(0, 0.27, 0.15);
      const nose = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.028, 10, 10)), darkMat);
      nose.position.set(0, 0.3, 0.22);

      const earGeo = trackGeo(new THREE.SphereGeometry(0.065, 12, 12));
      const earL = new THREE.Mesh(earGeo, furMat);
      earL.position.set(-0.14, 0.44, 0);
      const earR = new THREE.Mesh(earGeo, furMat);
      earR.position.set(0.14, 0.44, 0);

      const eyeGeo = trackGeo(new THREE.SphereGeometry(0.022, 10, 10));
      const eyeL = new THREE.Mesh(eyeGeo, darkMat);
      eyeL.position.set(-0.065, 0.34, 0.16);
      const eyeR = new THREE.Mesh(eyeGeo, darkMat);
      eyeR.position.set(0.065, 0.34, 0.16);

      const armGeo = trackGeo(new THREE.SphereGeometry(0.075, 12, 12));
      const armL = new THREE.Mesh(armGeo, furMat);
      armL.position.set(-0.2, 0.08, 0.08);
      const armR = new THREE.Mesh(armGeo, furMat);
      armR.position.set(0.2, 0.08, 0.08);

      const heart = new THREE.Mesh(trackGeo(createHeartGeometry(0.1, 0.04)), heartMat);
      heart.position.set(0, 0.05, 0.22);
      root.add(torso, head, snout, nose, earL, earR, eyeL, eyeR, armL, armR, heart);
      break;
    }

    case 'balloons': {
      const strMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FFF5EC' }));
      const palette = [accent, '#FBBF24', '#38BDF8'];
      const bCoords: Array<[number, number, number]> = [
        [0, 0.35, 0],
        [-0.22, 0.2, 0.08],
        [0.22, 0.24, -0.06],
      ];
      bCoords.forEach(([bx, by, bz], idx) => {
        const bMat = trackMat(
          new THREE.MeshPhysicalMaterial({
            color: palette[idx % palette.length],
            roughness: 0.15,
            clearcoat: 0.9,
          }),
        );
        const orb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 18, 18)), bMat);
        orb.scale.set(0.92, 1.16, 0.92);
        orb.position.set(bx, by, bz);
        const stringMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.42, 6)), strMat);
        stringMesh.position.set(bx, by - 0.34, bz);
        root.add(orb, stringMesh);
      });
      break;
    }

    case 'chocolates': {
      const trayMat = trackMat(new THREE.MeshStandardMaterial({ color: '#D4A853', metalness: 0.72, roughness: 0.25 }));
      const darkChoc = trackMat(new THREE.MeshPhysicalMaterial({ color: accent, roughness: 0.28, clearcoat: 0.5 }));
      const milkChoc = trackMat(new THREE.MeshPhysicalMaterial({ color: '#8D5524', roughness: 0.3, clearcoat: 0.45 }));

      const tray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.06, 0.4)), trayMat);
      root.add(tray);
      for (let r = 0; r < 2; r += 1) {
        for (let c = 0; c < 3; c += 1) {
          const truffle = new THREE.Mesh(
            trackGeo(new THREE.SphereGeometry(0.068, 14, 14)),
            (r + c) % 2 === 0 ? darkChoc : milkChoc,
          );
          truffle.scale.set(1, 0.78, 1);
          truffle.position.set(-0.16 + c * 0.16, 0.065, -0.09 + r * 0.18);
          root.add(truffle);
        }
      }
      break;
    }

    case 'jewelry-ring': {
      const cushionMat = trackMat(new THREE.MeshStandardMaterial({ color: '#581C38', roughness: 0.8 }));
      const bandMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FDE68A', metalness: 0.9, roughness: 0.16 }));
      const gemMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: accent,
          roughness: 0.05,
          metalness: 0.1,
          clearcoat: 1,
          emissive: accent,
          emissiveIntensity: 0.22,
        }),
      );

      const cushion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.1, 0.42)), cushionMat);
      cushion.position.y = -0.08;
      const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.14, 0.028, 14, 28)), bandMat);
      band.position.y = 0.1;
      const gem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.085, 0)), gemMat);
      gem.position.y = 0.27;
      root.add(cushion, band, gem);
      break;
    }

    case 'cartoon-character': {
      const bodyMat = trackMat(new THREE.MeshPhysicalMaterial({ color: accent, roughness: 0.32, clearcoat: 0.45 }));
      const hatMat = trackMat(new THREE.MeshStandardMaterial({ color: '#EC4899', roughness: 0.35 }));
      const whiteMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
      const darkMat = trackMat(new THREE.MeshBasicMaterial({ color: '#111827' }));
      const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FACC15', metalness: 0.7, roughness: 0.25 }));

      for (let i = 0; i < 3; i += 1) {
        const coil = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.1, 0.02, 8, 18)), goldMat);
        coil.rotation.x = Math.PI / 2;
        coil.position.y = -0.15 + i * 0.09;
        root.add(coil);
      }
      const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 18, 18)), bodyMat);
      head.position.y = 0.22;
      const eyeL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 10, 10)), whiteMat);
      eyeL.position.set(-0.08, 0.26, 0.19);
      const eyeR = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 10, 10)), whiteMat);
      eyeR.position.set(0.08, 0.26, 0.19);
      const pupilL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.028, 8, 8)), darkMat);
      pupilL.position.set(-0.075, 0.26, 0.235);
      const pupilR = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.028, 8, 8)), darkMat);
      pupilR.position.set(0.085, 0.28, 0.235);
      const hat = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.13, 0.26, 14)), hatMat);
      hat.position.set(0, 0.5, 0);
      hat.rotation.z = -0.14;
      root.add(head, eyeL, eyeR, pupilL, pupilR, hat);
      break;
    }

    case 'spooky-reveal': {
      const pumpkinMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: accent,
          roughness: 0.4,
          emissive: accent,
          emissiveIntensity: 0.28,
        }),
      );
      const stemMat = trackMat(new THREE.MeshStandardMaterial({ color: '#3F6212', roughness: 0.7 }));
      const glowEyeMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FEF08A' }));
      const wispMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: '#C084FC',
          transparent: true,
          opacity: 0.72,
        }),
      );

      const lantern = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 18, 14)), pumpkinMat);
      lantern.scale.set(1.12, 0.9, 1.05);
      const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.04, 0.12, 8)), stemMat);
      stem.position.y = 0.22;
      const eyeL = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.04, 0.06, 3)), glowEyeMat);
      eyeL.position.set(-0.08, 0.04, 0.21);
      const eyeR = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.04, 0.06, 3)), glowEyeMat);
      eyeR.position.set(0.08, 0.04, 0.21);

      const wisps: THREE.Mesh[] = [];
      for (let w = 0; w < 3; w += 1) {
        const wisp = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06, 12, 12)), wispMat);
        wisp.position.set(Math.cos((w * Math.PI * 2) / 3) * 0.34, 0.24 + w * 0.06, Math.sin((w * Math.PI * 2) / 3) * 0.34);
        root.add(wisp);
        wisps.push(wisp);
      }
      root.userData.wisps = wisps;
      root.add(lantern, stem, eyeL, eyeR);
      break;
    }

    case 'custom-photo':
    default: {
      const frameMat = trackMat(new THREE.MeshStandardMaterial({ color: accent, metalness: 0.72, roughness: 0.24 }));
      const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.56, 0.05)), frameMat);
      root.add(frame);

      const fallbackTex = createPhotoFallbackTexture(cfg.messageBadge || cfg.label, accent);
      disposables.push(fallbackTex);
      const photoMat = trackMat(new THREE.MeshBasicMaterial({ map: fallbackTex }));

      if (cfg.customImageUrl) {
        const loader = new THREE.TextureLoader();
        loader.setCrossOrigin('anonymous');
        loader.load(
          cfg.customImageUrl,
          (loadedTex) => {
            loadedTex.colorSpace = THREE.SRGBColorSpace;
            disposables.push(loadedTex);
            photoMat.map = loadedTex;
            photoMat.needsUpdate = true;
          },
          undefined,
          () => {
            // Keep clean fallback plaque texture if external URL restricts CORS
          },
        );
      }

      const photoPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.56, 0.44)), photoMat);
      photoPlane.position.z = 0.03;
      const photoBack = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.56, 0.44)), photoMat);
      photoBack.position.z = -0.03;
      photoBack.rotation.y = Math.PI;
      root.add(photoPlane, photoBack);
      break;
    }
  }

  return root;
}

export function animateProceduralGiftObject(
  group: THREE.Group,
  cfg: SceneObjectConfig,
  openProgress: number,
  elapsedSec: number,
  effectIntensity: number,
): void {
  const delayFactor = Math.min(0.7, cfg.delaySec * 0.16);
  const rawPhase = (openProgress - delayFactor) / Math.max(0.2, 1 - delayFactor);
  const phase = Math.max(0, Math.min(1, rawPhase));
  const smooth = phase * phase * (3 - 2 * phase);

  if (smooth <= 0.005) {
    group.visible = false;
    group.scale.setScalar(0.001);
    return;
  }
  group.visible = true;

  const spd = Math.max(0.5, Math.min(2, cfg.speed || 1));
  const t = elapsedSec * spd;
  const targetX = cfg.positionOffset.x;
  const targetY = cfg.positionOffset.y;
  const targetZ = cfg.positionOffset.z;
  const baseRotY = (cfg.rotationDeg * Math.PI) / 180;
  const targetScale = Math.max(0.4, Math.min(2, cfg.scale || 1));

  let x = targetX * smooth;
  let y = 0.1 + (targetY - 0.1) * smooth;
  let z = targetZ * smooth;
  let rotY = baseRotY;
  let rotZ = 0;
  let scaleFactor = targetScale * (0.2 + smooth * 0.8);

  switch (cfg.emergeStyle) {
    case 'fly-out': {
      y += Math.sin(t * 2.8) * 0.12 * smooth * effectIntensity;
      x += Math.sin(t * 1.6) * 0.16 * smooth;
      rotY += Math.sin(t * 1.1) * 0.25;
      break;
    }
    case 'pop-up': {
      const overshoot = smooth < 1 ? Math.sin(smooth * Math.PI) * 0.16 : 0;
      y += overshoot + Math.sin(t * 2.2) * 0.04 * smooth;
      break;
    }
    case 'float': {
      y += Math.sin(t * 1.9 + targetX) * 0.14 * smooth;
      rotY += t * 0.55;
      break;
    }
    case 'unfold': {
      scaleFactor = targetScale * smooth;
      rotY = baseRotY + (1 - smooth) * Math.PI + Math.sin(t * 1.4) * 0.12;
      break;
    }
    case 'burst': {
      const bounce = Math.abs(Math.sin(t * 4.2)) * 0.12 * smooth * effectIntensity;
      y += bounce;
      rotZ = Math.sin(t * 5.2) * 0.12 * smooth;
      break;
    }
    case 'drive-out': {
      const driveZ = (smooth - 0.15) * (targetZ + 0.65);
      z = driveZ + Math.sin(t * 1.4) * 0.12 * smooth;
      x = targetX * smooth + Math.sin(t * 1.2) * 0.1;
      y = Math.max(0.25, targetY * smooth * 0.72);
      rotY = baseRotY + Math.cos(t * 1.2) * 0.18;
      break;
    }
    case 'orbit': {
      const radius = Math.max(0.55, Math.hypot(targetX, targetZ));
      const angle = t * 1.35 + baseRotY;
      x = Math.cos(angle) * radius * smooth;
      z = Math.sin(angle) * radius * smooth;
      y = targetY * smooth + Math.sin(t * 2.6) * 0.12;
      rotY = -angle + Math.PI / 2;
      break;
    }
    default:
      break;
  }

  group.position.set(x, y, z);
  group.rotation.set(0, rotY, rotZ);
  group.scale.setScalar(Math.max(0.001, scaleFactor));

  // Secondary micro-animations
  const leftWing = group.userData.leftWing as THREE.Group | undefined;
  const rightWing = group.userData.rightWing as THREE.Group | undefined;
  if (leftWing && rightWing) {
    const flap = Math.sin(t * 14) * 0.65;
    leftWing.rotation.z = flap;
    rightWing.rotation.z = -flap;
  }

  const rotors = group.userData.rotors as THREE.Mesh[] | undefined;
  if (rotors) {
    for (let i = 0; i < rotors.length; i += 1) {
      rotors[i].rotation.y += 0.55 * spd;
    }
  }

  const wheels = group.userData.wheels as THREE.Group[] | undefined;
  if (wheels) {
    for (let i = 0; i < wheels.length; i += 1) {
      wheels[i].rotation.x += 0.18 * spd;
    }
  }

  const wisps = group.userData.wisps as THREE.Mesh[] | undefined;
  if (wisps) {
    for (let i = 0; i < wisps.length; i += 1) {
      const angle = t * 1.8 + (i * Math.PI * 2) / 3;
      wisps[i].position.set(Math.cos(angle) * 0.34, 0.2 + Math.sin(t * 3 + i) * 0.08, Math.sin(angle) * 0.34);
    }
  }
}
