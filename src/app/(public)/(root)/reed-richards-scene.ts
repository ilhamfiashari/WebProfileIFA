import * as T from "three";

/** Procedural resin collectible. Elastic sleeves are real deforming tube
 * meshes: the radius narrows with extension, and hands follow each tangent. */
export function createReedScene(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.shadowMap.enabled = true;
  // PCFSoftShadowMap is deprecated since three r186 (it already falls back to this).
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1.7, 1.7, 3.2, -.1, .1, 40);
  camera.position.set(0, 3.6, 11);
  camera.lookAt(0, 1.35, 0);
  const figure = new T.Group();
  scene.add(figure);

  const blue = new T.MeshPhysicalMaterial({ color: 0x1553a1, roughness: .47, metalness: .12, clearcoat: .24 });
  const dark = new T.MeshPhysicalMaterial({ color: 0x101c2c, roughness: .32, metalness: .23 });
  const skin = new T.MeshPhysicalMaterial({ color: 0xd4a17d, roughness: .61, clearcoat: .08 });
  const hair = new T.MeshStandardMaterial({ color: 0x24232a, roughness: .65 });
  const silver = new T.MeshStandardMaterial({ color: 0xadaeb1, roughness: .64 });
  const white = new T.MeshStandardMaterial({ color: 0xe9f1f4, roughness: .4 });
  const black = new T.MeshStandardMaterial({ color: 0x0b1018, roughness: .4 });
  const iris = new T.MeshPhysicalMaterial({ color: 0x4285aa, roughness: .22 });
  const trim = new T.MeshStandardMaterial({ color: 0x75c6ed, metalness: .7, roughness: .23, emissive: 0x15324b, emissiveIntensity: .5 });

  const add = <M extends T.Material>(geometry: T.BufferGeometry, material: M, x: number, y: number, z: number, parent: T.Object3D = figure) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const ellipsoid = (material: T.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, parent: T.Object3D = figure) => {
    const mesh = add(new T.SphereGeometry(1, 28, 20), material, x, y, z, parent);
    mesh.scale.set(sx, sy, sz);
    return mesh;
  };
  // Weighted black pedestal and a thin machined rim stay completely still.
  add(new T.CylinderGeometry(.58, .63, .12, 64), dark, 0, .06, 0);
  add(new T.CylinderGeometry(.585, .585, .018, 64), trim, 0, .127, 0);
  for (const side of [-1, 1]) {
    ellipsoid(dark, side * .19, .24, .07, .135, .14, .23);
    add(new T.CapsuleGeometry(.105, .57, 8, 16), blue, side * .18, .68, 0);
    add(new T.CylinderGeometry(.116, .122, .24, 24), dark, side * .18, .36, 0);
  }
  ellipsoid(blue, 0, 1.5, 0, .36, .51, .21);
  ellipsoid(blue, 0, 1.84, 0, .42, .19, .22);
  add(new T.CylinderGeometry(.265, .27, .09, 32), dark, 0, 1.12, 0).scale.z = .72;
  add(new T.CylinderGeometry(.14, .17, .13, 32), dark, 0, 2.01, 0);
  add(new T.CylinderGeometry(.105, .12, .13, 24), skin, 0, 2.09, 0);
  const headStart = figure.children.length;
  ellipsoid(skin, 0, 2.41, .01, .295, .365, .265);
  ellipsoid(skin, 0, 2.23, .035, .22, .18, .21);
  for (const side of [-1, 1]) {
    ellipsoid(skin, side * .289, 2.4, 0, .05, .09, .065);
    ellipsoid(white, side * .107, 2.44, .247, .067, .032, .021);
    ellipsoid(iris, side * .105, 2.442, .266, .025, .027, .009);
    ellipsoid(black, side * .105, 2.442, .274, .012, .018, .005);
    ellipsoid(white, side * .097, 2.452, .28, .006, .007, .003);
    const brow = ellipsoid(hair, side * .108, 2.502, .251, .075, .017, .017);
    brow.rotation.z = -side * .12;
    ellipsoid(silver, side * .26, 2.53, -.001, .043, .15, .18);
  }
  ellipsoid(skin, 0, 2.36, .28, .041, .066, .06);
  const mouth = add(new T.TorusGeometry(.064, .009, 6, 24, Math.PI * .72), skin.clone(), 0, 2.25, .226);
  mouth.material.color.setHex(0x8f5b49);
  mouth.rotation.z = Math.PI * 1.14;
  // Swept sculpted locks; silver temples remain visible below them.
  ellipsoid(hair, 0, 2.67, -.04, .287, .16, .25);
  for (let i = 0; i < 8; i++) {
    const lock = ellipsoid(hair, -.22 + i * .058, 2.73 + .035 * Math.sin(i / 2), .052, .064, .105, .2);
    lock.rotation.z = -.35;
    lock.rotation.x = -.15;
  }
  const head = new T.Group();
  head.position.set(0, 2.4, 0);
  for (const part of figure.children.slice(headStart)) {
    part.position.y -= 2.4;
    head.add(part);
  }
  head.scale.setScalar(1.12);
  head.rotation.order = "YXZ";
  const neutralPitch = -Math.atan2(camera.position.y - 2.4, camera.position.z);
  head.rotation.x = neutralPitch;
  figure.add(head);
  // Emblem drawn in a local texture; no external image or font request.
  const emblemCanvas = document.createElement("canvas");
  emblemCanvas.width = emblemCanvas.height = 128;
  const ctx = emblemCanvas.getContext("2d")!;
  ctx.fillStyle = "#ecf5fa"; ctx.beginPath(); ctx.arc(64, 64, 60, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#12305c"; ctx.lineWidth = 6; ctx.stroke();
  ctx.fillStyle = "#12305c"; ctx.font = "bold 91px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("4", 65, 69);
  const emblemTexture = new T.CanvasTexture(emblemCanvas);
  emblemTexture.colorSpace = T.SRGBColorSpace;
  add(new T.CircleGeometry(.107, 40), new T.MeshStandardMaterial({ map: emblemTexture, transparent: true, roughness: .4 }), .11, 1.8, .225);

  type Arm = { mesh: T.Mesh<T.BufferGeometry, T.MeshPhysicalMaterial>; hand: T.Group; side: number };
  const arms: Arm[] = [];
  const segments = 40;
  const sides = 12;
  for (const side of [-1, 1]) {
    const geometry = new T.BufferGeometry();
    const positions = new Float32Array((segments + 1) * (sides + 1) * 3);
    const normals = new Float32Array(positions.length);
    geometry.setAttribute("position", new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage));
    geometry.setAttribute("normal", new T.BufferAttribute(normals, 3).setUsage(T.DynamicDrawUsage));
    const indices: number[] = [];
    for (let i = 0; i < segments; i++) for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j; const b = a + sides + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
    geometry.setIndex(indices);
    const mesh = add(geometry, blue, 0, 0, 0);
    mesh.frustumCulled = false;
    const hand = new T.Group(); figure.add(hand);
    ellipsoid(dark, 0, 0, 0, .12, .055, .1, hand);
    ellipsoid(skin, 0, -.12, 0, .105, .12, .062, hand);
    for (let i = 0; i < 4; i++) {
      const finger = add(new T.CapsuleGeometry(.021, .11 + Math.sin(i) * .02, 4, 8), skin, -.068 + i * .044, -.255, .012, hand);
      finger.rotation.z = (1.5 - i) * .06;
    }
    const thumb = add(new T.CapsuleGeometry(.03, .085, 4, 8), skin, -.116, -.13, .03, hand);
    thumb.rotation.z = -.65;
    arms.push({ mesh, hand, side });
  }

  scene.add(new T.HemisphereLight(0xe5f3ff, 0x354561, 2));
  const key = new T.DirectionalLight(0xffeddb, 4.5);
  key.position.set(3, 7, 5); key.castShadow = true;
  key.shadow.mapSize.set(512, 512);
  key.shadow.camera.left = key.shadow.camera.bottom = -2;
  key.shadow.camera.right = key.shadow.camera.top = 3;
  key.shadow.normalBias = .035; key.shadow.radius = 4; scene.add(key);
  const rim = new T.DirectionalLight(0x8acaff, 2.5); rim.position.set(-4, 3, -2); scene.add(rim);
  const floor = add(new T.PlaneGeometry(4, 4), new T.ShadowMaterial({ opacity: .14 }), 0, -.005, 0, scene);
  floor.rotation.x = -Math.PI / 2;

  const point = new T.Vector3(); const tangent = new T.Vector3();
  const normal = new T.Vector3(); const binormal = new T.Vector3();
  const up = new T.Vector3(0, -1, 0);
  let elapsed = 0; let last = 0; let frame = 0; let running = false; let disposed = false;
  const lookTarget = { yaw: 0, pitch: 0 };

  const updateHead = (dt: number) => {
    const smoothing = 1 - Math.exp(-7 * dt);
    head.rotation.y += (lookTarget.yaw - head.rotation.y) * smoothing;
    head.rotation.x += (neutralPitch + lookTarget.pitch - head.rotation.x) * smoothing;
  };

  const deform = () => {
    for (const arm of arms) {
      const phase = elapsed * .95 + (arm.side > 0 ? Math.PI : 0);
      const stretch = Math.pow((Math.sin(phase) + 1) / 2, 1.5);
      const reach = .75 + stretch * .5;
      const curve = new T.CatmullRomCurve3([
        new T.Vector3(arm.side * .34, 1.84, 0),
        new T.Vector3(arm.side * .63, 1.65 + stretch * .1, .04),
        new T.Vector3(arm.side * (.65 + reach * .33), 1.36 + stretch * .31 + .09 * Math.sin(phase - .8), .13),
        new T.Vector3(arm.side * (.6 + reach * .68), 1.46 + stretch * .35, .18),
        new T.Vector3(arm.side * (.61 + reach), 1.55 + stretch * .5, .19),
      ]);
      const position = arm.mesh.geometry.getAttribute("position") as T.BufferAttribute;
      const normals = arm.mesh.geometry.getAttribute("normal") as T.BufferAttribute;
      for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        curve.getPoint(u, point); curve.getTangent(u, tangent).normalize();
        normal.set(tangent.y, -tangent.x, 0).normalize();
        binormal.crossVectors(tangent, normal).normalize();
        const radius = (.115 - u * .045) / Math.sqrt(1 + stretch * .5 * u);
        for (let j = 0; j <= sides; j++) {
          const a = j / sides * Math.PI * 2; const c = Math.cos(a); const s = Math.sin(a);
          const nx = normal.x * c + binormal.x * s;
          const ny = normal.y * c + binormal.y * s;
          const nz = normal.z * c + binormal.z * s;
          const index = i * (sides + 1) + j;
          position.setXYZ(index, point.x + radius * nx, point.y + radius * ny, point.z + radius * nz);
          normals.setXYZ(index, nx, ny, nz);
        }
      }
      position.needsUpdate = normals.needsUpdate = true;
      arm.hand.position.copy(curve.getPoint(1));
      arm.hand.quaternion.setFromUnitVectors(up, curve.getTangent(1).normalize());
    }
    renderer.render(scene, camera);
  };
  const tick = (now: number) => {
    if (!running || disposed) return;
    frame = requestAnimationFrame(tick);
    if (now - last < 33) return;
    const dt = Math.min((now - last) / 1000, .06);
    elapsed += dt; last = now;
    updateHead(dt);
    deform();
  };
  const resize = () => {
    const width = canvas.clientWidth; const height = canvas.clientHeight;
    if (!width || !height || disposed) return;
    const aspect = width / height;
    // Reserve a full 2.55 world units on either side, including finger tips
    // at maximum extension. This remains safe if the canvas aspect changes.
    const halfHeight = Math.max(1.95, 2.55 / aspect);
    camera.left = -halfHeight * aspect; camera.right = halfHeight * aspect;
    camera.top = halfHeight; camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    deform();
  };
  const resizer = new ResizeObserver(resize); resizer.observe(canvas); resize();
  return {
    setLookTarget(x: number, y: number) {
      lookTarget.yaw = T.MathUtils.clamp(x, -1, 1) * .3;
      lookTarget.pitch = T.MathUtils.clamp(y, -1, 1) * .16;
    },
    setRunning(value: boolean) {
      if (running === value || disposed) return;
      running = value;
      if (running) { last = performance.now(); frame = requestAnimationFrame(tick); }
      else cancelAnimationFrame(frame);
    },
    dispose() {
      disposed = true; running = false; cancelAnimationFrame(frame); resizer.disconnect();
      const geometries = new Set<T.BufferGeometry>(); const materials = new Set<T.Material>();
      scene.traverse((object) => { if (object instanceof T.Mesh) {
        geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
      } });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      emblemTexture.dispose(); renderer.dispose();
    },
  };
}
