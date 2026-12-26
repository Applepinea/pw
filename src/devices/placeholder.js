import {
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';

// Only what is used here: handing the whole namespace around would stop tree-shaking.
const KIT = {
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
};

/**
 * Build placeholder 3D box devices obeying PLAN.md section 4 node conventions.
 * Real GLBs can replace these directly without changing device modules.
 */

function makeScreenTexture(label, sub, bg, fg, w = 256, h = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = fg;
    ctx.lineWidth = Math.max(2, Math.round(Math.min(w, h) * 0.025));
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(h * 0.14)}px ui-monospace, monospace`;
    ctx.fillText(label, w / 2, h * 0.44);
    ctx.font = `500 ${Math.round(h * 0.075)}px ui-monospace, monospace`;
    ctx.globalAlpha = 0.72;
    ctx.fillText(sub, w / 2, h * 0.62);
  }
  return canvas;
}

function makeScreenMesh(THREE, name, w, h, label, sub, bg, fg) {
  const texCanvas = makeScreenTexture(label, sub, bg, fg, 256, Math.max(128, Math.round(256 * (h / w))));
  const tex = new THREE.CanvasTexture(texCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  mesh.name = name;
  return mesh;
}

function makeBtn(THREE, name, geo, mat, x, y, z, pressAxis, pressDepth = 0.0005) {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  m.position.set(x, y, z);
  m.userData.pressAxis = pressAxis;
  m.userData.pressDepth = pressDepth;
  return m;
}

function buildIpod(THREE) {
  const root = new THREE.Group();
  root.name = 'device';

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe8e8e4, roughness: 0.25, metalness: 0.05 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.18, metalness: 0.9 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d0, roughness: 0.45, metalness: 0.05 });
  const btnMat = new THREE.MeshStandardMaterial({ color: 0xc2c2be, roughness: 0.4, metalness: 0.1 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.061, 0.102, 0.018), bodyMat);
  body.name = 'body';
  root.add(body);

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.060, 0.101, 0.003), steelMat);
  back.name = 'back_plate';
  back.position.z = -0.0095;
  root.add(back);

  const screen = makeScreenMesh(THREE, 'screen', 0.041, 0.033, 'iPod', 'PLACEHOLDER', '#cdd1d4', '#1b1d20');
  screen.position.set(0, 0.023, 0.0094);
  root.add(screen);

  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.059, 0.100),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.08 }),
  );
  glass.name = 'front_glass';
  glass.position.z = 0.0098;
  root.add(glass);

  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.0206, 0.0206, 0.0014, 36), wheelMat);
  wheel.rotation.x = Math.PI / 2;
  wheel.name = 'wheel';
  wheel.position.set(0, -0.022, 0.0094);
  root.add(wheel);

  const wheelCenter = new THREE.Object3D();
  wheelCenter.name = 'wheel_center';
  wheelCenter.position.set(0, -0.022, 0.0102);
  wheelCenter.userData.radiusInner = 0.0077;
  wheelCenter.userData.radiusOuter = 0.0206;
  root.add(wheelCenter);

  const axis = [0, 0, -1];
  const smallGeo = new THREE.BoxGeometry(0.011, 0.006, 0.0015);
  root.add(makeBtn(THREE, 'btn_menu', smallGeo, btnMat, 0, -0.0075, 0.0102, axis));
  root.add(makeBtn(THREE, 'btn_play', smallGeo, btnMat, 0, -0.0365, 0.0102, axis));
  root.add(makeBtn(THREE, 'btn_prev', smallGeo, btnMat, -0.0145, -0.022, 0.0102, axis));
  root.add(makeBtn(THREE, 'btn_next', smallGeo, btnMat, 0.0145, -0.022, 0.0102, axis));
  const selGeo = new THREE.CylinderGeometry(0.0074, 0.0074, 0.0018, 24);
  selGeo.rotateX(Math.PI / 2);
  root.add(makeBtn(THREE, 'btn_select', selGeo, bodyMat, 0, -0.022, 0.0104, axis));

  return root;
}

function buildNdsl(THREE) {
  const root = new THREE.Group();
  root.name = 'device';

  const shellMat = new THREE.MeshStandardMaterial({ color: 0xbfd8e8, roughness: 0.28, metalness: 0.08 });
  const btnMat = new THREE.MeshStandardMaterial({ color: 0xe6eff5, roughness: 0.4, metalness: 0.05 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.130, 0.012, 0.073), shellMat);
  base.name = 'base';
  base.position.set(0, -0.006, 0);
  root.add(base);

  const screenBottom = makeScreenMesh(THREE, 'screen_bottom', 0.060, 0.046, 'NDSL BOT', 'PLACEHOLDER', '#1b2638', '#a8d5ff');
  screenBottom.rotation.x = -Math.PI / 2;
  screenBottom.position.set(0, 0.0004, 0);
  root.add(screenBottom);

  const lidPivot = new THREE.Object3D();
  lidPivot.name = 'lid_pivot';
  lidPivot.position.set(0, 0.001, -0.0365);
  lidPivot.userData.openAngle = -2.0128;
  root.add(lidPivot);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.130, 0.010, 0.073), shellMat);
  lid.name = 'lid';
  lid.position.set(0, 0.005, 0.0365);
  lidPivot.add(lid);

  const screenTop = makeScreenMesh(THREE, 'screen_top', 0.062, 0.045, 'NDSL TOP', 'PLACEHOLDER', '#131d2d', '#d8f0ff');
  screenTop.rotation.x = Math.PI / 2;
  screenTop.position.set(0, -0.0004, 0.0365);
  lidPivot.add(screenTop);

  const down = [0, -1, 0];
  const back = [0, 0, 1];
  const roundBtn = new THREE.CylinderGeometry(0.0042, 0.0042, 0.002, 16);
  root.add(makeBtn(THREE, 'btn_a', roundBtn, btnMat, 0.052, 0.001, -0.002, down));
  root.add(makeBtn(THREE, 'btn_b', roundBtn, btnMat, 0.044, 0.001, 0.006, down));
  root.add(makeBtn(THREE, 'btn_x', roundBtn, btnMat, 0.044, 0.001, -0.010, down));
  root.add(makeBtn(THREE, 'btn_y', roundBtn, btnMat, 0.036, 0.001, -0.002, down));
  const dpadGeo = new THREE.BoxGeometry(0.018, 0.002, 0.018);
  root.add(makeBtn(THREE, 'btn_dpad', dpadGeo, btnMat, -0.046, 0.001, 0, down));
  const tinyGeo = new THREE.CylinderGeometry(0.0025, 0.0025, 0.0018, 12);
  root.add(makeBtn(THREE, 'btn_start', tinyGeo, btnMat, 0.042, 0.001, 0.019, down));
  root.add(makeBtn(THREE, 'btn_select', tinyGeo, btnMat, 0.042, 0.001, 0.026, down));
  const shGeo = new THREE.BoxGeometry(0.022, 0.006, 0.004);
  root.add(makeBtn(THREE, 'btn_l', shGeo, btnMat, -0.052, -0.002, -0.038, back));
  root.add(makeBtn(THREE, 'btn_r', shGeo, btnMat, 0.052, -0.002, -0.038, back));

  return root;
}

function buildF1(THREE) {
  const root = new THREE.Group();
  root.name = 'device';

  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.42, metalness: 0.35 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xff8000, roughness: 0.35, metalness: 0.2 });
  const btnColors = [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0xff8000, 0x8e24aa];

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.280, 0.148, 0.036), carbonMat);
  body.name = 'body';
  root.add(body);

  const screen = makeScreenMesh(THREE, 'screen', 0.104, 0.056, 'GEAR 7', '12,400 RPM', '#0c0f14', '#4cff7a');
  screen.position.set(0, 0.026, 0.0185);
  root.add(screen);

  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.108, 0.060),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.06 }),
  );
  glass.name = 'screen_glass';
  glass.position.set(0, 0.026, 0.0192);
  root.add(glass);

  const axis = [0, 0, -1];
  const btnGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.004, 16);
  btnGeo.rotateX(Math.PI / 2);
  [0.032, 0.004, -0.024].forEach((y, i) => {
    const ml = new THREE.MeshStandardMaterial({ color: btnColors[i], roughness: 0.35 });
    const mr = new THREE.MeshStandardMaterial({ color: btnColors[i + 3], roughness: 0.35 });
    root.add(makeBtn(THREE, `btn_l${i + 1}`, btnGeo, ml, -0.088, y, 0.0195, axis, 0.0008));
    root.add(makeBtn(THREE, `btn_r${i + 1}`, btnGeo, mr, 0.088, y, 0.0195, axis, 0.0008));
  });

  const knobGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.008, 18);
  knobGeo.rotateX(Math.PI / 2);
  [-0.038, 0, 0.038].forEach((x, i) => {
    root.add(makeBtn(THREE, `knob_${i + 1}`, knobGeo, accentMat, x, -0.036, 0.021, axis, 0.0008));
  });

  const togGeo = new THREE.BoxGeometry(0.010, 0.016, 0.008);
  root.add(makeBtn(THREE, 'toggle_l', togGeo, accentMat, -0.066, -0.048, 0.020, axis, 0.0006));
  root.add(makeBtn(THREE, 'toggle_r', togGeo, accentMat, 0.066, -0.048, 0.020, axis, 0.0006));

  const padGeo = new THREE.BoxGeometry(0.042, 0.024, 0.004);
  root.add(makeBtn(THREE, 'paddle_l', padGeo, carbonMat, -0.095, 0.008, -0.024, [0, 0, 1], 0.001));
  root.add(makeBtn(THREE, 'paddle_r', padGeo, carbonMat, 0.095, 0.008, -0.024, [0, 0, 1], 0.001));

  return root;
}

function buildHasselblad(THREE) {
  const root = new THREE.Group();
  root.name = 'device';

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1d1d20, roughness: 0.72, metalness: 0.1 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd0d6, roughness: 0.2, metalness: 0.88 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x121820, roughness: 0.1, metalness: 0.4 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.092, 0.096), bodyMat);
  body.name = 'body';
  root.add(body);

  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.056, 28), chromeMat);
  lens.rotation.x = Math.PI / 2;
  lens.name = 'lens';
  lens.position.set(0, 0, 0.072);
  root.add(lens);

  const lensFront = new THREE.Mesh(new THREE.CircleGeometry(0.026, 28), glassMat);
  lensFront.position.set(0, 0, 0.1005);
  root.add(lensFront);

  const screen = makeScreenMesh(THREE, 'screen', 0.056, 0.056, '500C/M', 'GROUND GLASS', '#d5d8d2', '#262825');
  screen.rotation.x = -Math.PI / 2;
  screen.position.set(0, 0.0468, -0.004);
  root.add(screen);

  const hoodPivot = new THREE.Object3D();
  hoodPivot.name = 'hood_lid_pivot';
  hoodPivot.position.set(0, 0.048, -0.034);
  hoodPivot.userData.openAngle = -1.65;
  root.add(hoodPivot);

  const hoodLid = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.005, 0.064), bodyMat);
  hoodLid.name = 'hood_lid';
  hoodLid.position.set(0, 0.002, 0.032);
  hoodPivot.add(hoodLid);

  const shutterGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.006, 16);
  shutterGeo.rotateX(Math.PI / 2);
  root.add(makeBtn(THREE, 'btn_shutter', shutterGeo, chromeMat, 0.034, -0.030, 0.050, [0, 0, -1], 0.001));

  const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 20), chromeMat);
  crank.rotation.z = Math.PI / 2;
  crank.name = 'crank';
  crank.position.set(0.050, -0.012, 0.012);
  root.add(crank);

  const focus = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 24), bodyMat);
  focus.rotation.x = Math.PI / 2;
  focus.name = 'knob_focus';
  focus.position.set(0, 0, 0.066);
  root.add(focus);

  return root;
}

const BUILDERS = {
  ipod: buildIpod,
  ndsl: buildNdsl,
  f1: buildF1,
  hasselblad: buildHasselblad,
};

/**
 * Create a placeholder device matching PLAN.md section 4.
 * @param {{ id: string }} def
 * @returns {import('three').Group}
 */
export function buildPlaceholder(def) {
  const THREE = KIT;
  const builder = BUILDERS[def?.id];
  if (!builder) {
    const group = new THREE.Group();
    group.name = 'device';
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.4 }),
    );
    const screen = makeScreenMesh(THREE, 'screen', 0.05, 0.05, def?.id || 'DEV', 'PLACEHOLDER', '#222', '#fff');
    screen.position.z = 0.041;
    group.add(box, screen);
    return group;
  }
  return builder(THREE);
}
