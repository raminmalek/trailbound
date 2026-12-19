function startTrailbound(THREE) {

  const viewport = document.querySelector('#viewport');
  const overlay = document.querySelector('#overlay');
  const status = document.querySelector('#status');
  const startButton = document.querySelector('#start');
  const energyMeter = document.querySelector('#energy');
  const distanceMeter = document.querySelector('#distance');

  const routeLength = 600;
  const trailWidth = 3.2;
  const center = distance => 5 * Math.sin(distance / 28) + 2 * Math.sin(distance / 12);
  const elevation = distance => 4 * (1 - Math.cos(distance / 29)) + 1.2 * Math.sin(distance / 11);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xc3d1c3);
  scene.fog = new THREE.FogExp2(0xc3d1c3, 0.029);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 145);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.domElement.setAttribute('aria-label', 'Löpare på en skogsstig, sedd bakifrån');
  viewport.prepend(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xffeed2, 0x536d57, 2.2));
  const sunlight = new THREE.DirectionalLight(0xffdfa9, 2);
  sunlight.position.set(-14, 25, -12);
  scene.add(sunlight);

  let seed = 937;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function material(color) {
    return new THREE.MeshStandardMaterial({ color, flatShading: true });
  }

  function mesh(geometry, surface, parent, x, y, z) {
    const object = new THREE.Mesh(geometry, surface);
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  }

  // Each strip follows the same curves used by the runner and obstacles.
  function makeGround() {
    const offsets = [-58, -26, -11, -trailWidth, 0, trailWidth, 11, 26, 58];
    const colors = [0x415b40, 0x4c6446, 0x536f49, 0x947656,
      0xa1845e, 0x58754c, 0x4b6545, 0x40583c].map(color => new THREE.Color(color));
    const vertices = [];
    const shades = [];
    function point(distance, offset) {
      const bank = Math.max(0, Math.abs(offset) - trailWidth);
      return [center(distance) + offset,
        elevation(distance) + Math.sin(distance * 0.18 + offset) * Math.min(bank * 0.09, 1.5),
        -distance];
    }
    for (let distance = -14; distance < routeLength + 100; distance += 2) {
      for (let strip = 0; strip < offsets.length - 1; strip++) {
        const a = point(distance, offsets[strip]);
        const b = point(distance, offsets[strip + 1]);
        const c = point(distance + 2, offsets[strip]);
        const d = point(distance + 2, offsets[strip + 1]);
        for (const triangle of [[a, b, c], [c, b, d]]) {
          const tint = colors[strip].clone().multiplyScalar(0.9 + random() * 0.2);
          for (const vertex of triangle) {
            vertices.push(...vertex);
            shades.push(tint.r, tint.g, tint.b);
          }
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
    geometry.computeVertexNormals();
    scene.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true })));
  }

  makeGround();
  const bark = material(0x584337);
  const birchBark = material(0xd0cec0);
  const spruce = [material(0x254d3f), material(0x305b43), material(0x3e6548)];
  const birchLeaves = material(0x748e52);
  const trunkShape = new THREE.CylinderGeometry(0.12, 0.23, 1, 6);
  const cone = new THREE.ConeGeometry(1, 1, 6);
  const rockShape = new THREE.DodecahedronGeometry(1);
  const stone = material(0x68706b);
  const moss = material(0x637448);
  const wood = material(0x956d49);
  const instances = new Map();
  const transform = new THREE.Object3D();

  function plant(geometry, surface, x, y, z, width, height, depth, angle) {
    const key = surface.id;
    if (!instances.has(key)) instances.set(key, { geometry, surface, matrices: [] });
    transform.position.set(x, y, z);
    transform.scale.set(width, height, depth);
    transform.rotation.set(0, angle, 0);
    transform.updateMatrix();
    instances.get(key).matrices.push(transform.matrix.clone());
  }

  for (let distance = -8; distance < routeLength + 90; distance += 3) {
    for (const side of [-1, 1]) {
      for (let row = 0; row < 3; row++) {
        const offset = side * (5.8 + row * 7 + random() * 6);
        const z = distance + random() * 4;
        const x = center(z) + offset;
        const y = elevation(z);
        const height = 4 + random() * 5.5;
        const angle = random() * Math.PI;
        const birch = random() < 0.19;
        plant(trunkShape, birch ? birchBark : bark, x, y + height * 0.28 - 0.75, -z, 1, height * 0.6 + 1.5, 1, angle);
        if (birch) {
          plant(rockShape, birchLeaves, x, y + height * 0.78, -z, height * 0.19, height * 0.3, height * 0.18, angle);
        } else {
          for (let tier = 0; tier < spruce.length; tier++) {
            const radius = height * (0.25 - tier * 0.051);
            plant(cone, spruce[tier], x, y + height * (0.44 + tier * 0.19), -z,
              radius, height * 0.46, radius, angle);
          }
        }
        if (row === 0) {
          plant(rockShape, moss, center(z) + side * (3.8 + random() * 1.6),
            y + 0.02, -z, 0.8, 0.42, 0.68, angle);
        }
      }
    }
  }

  for (const { geometry, surface, matrices } of instances.values()) {
    const batch = new THREE.InstancedMesh(geometry, surface, matrices.length);
    matrices.forEach((matrix, index) => batch.setMatrixAt(index, matrix));
    scene.add(batch);
  }

  const obstacles = [];
  for (let distance = 17, index = 0; distance < routeLength - 10; distance += 7 + random() * 7, index++) {
    const kind = index % 3;
    const offset = (random() - 0.5) * 3.2;
    const x = center(distance) + offset;
    const height = [0.83, 0.36, 0.62][kind];
    const halfWidth = [0.7, 1.18, 1.55][kind];
    const halfDepth = [0.61, 0.36, 0.39][kind];
    const y = elevation(distance);
    const z = -distance;
    if (kind === 0) {
      const rock = mesh(rockShape, stone, scene, x, y + 0.23, z);
      rock.scale.set(halfWidth, 0.6, halfDepth);
      rock.rotation.y = random();
    } else {
      const radius = kind === 1 ? 0.17 : 0.31;
      const log = mesh(new THREE.CylinderGeometry(radius, radius, halfWidth * 2, 7, 1, true),
        bark, scene, x, y + radius, z);
      log.rotation.z = Math.PI / 2;
      for (const side of [-1, 1]) {
        const end = mesh(new THREE.CircleGeometry(radius, 7), wood, scene,
          x + side * halfWidth, y + radius, z);
        end.rotation.y = side * Math.PI / 2;
      }
      if (kind === 1) {
        const fork = mesh(new THREE.CylinderGeometry(0.04, 0.13, 0.9, 6),
          bark, scene, x + 0.35, y + 0.09, z + 0.12);
        fork.rotation.set(0.68, 0, 1.35);
      }
    }
    obstacles.push({ distance, offset, height, halfWidth, halfDepth, hit: false });
  }

  const finish = new THREE.Group();
  finish.position.set(center(routeLength), elevation(routeLength), -routeLength);
  scene.add(finish);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const amber = material(0xe9b579);
  for (const side of [-1, 1]) {
    mesh(box, amber, finish, side * 2.9, 1.5, 0).scale.set(0.15, 3, 0.15);
  }
  mesh(box, amber, finish, 0, 2.95, 0).scale.set(5.9, 0.25, 0.2);

  const runner = new THREE.Group();
  scene.add(runner);
  const jacket = material(0xea8b3c);
  const trousers = material(0x253743);
  const skin = material(0xdca881);
  const shoes = material(0xf4e6cc);
  mesh(box, jacket, runner, 0, 1.21, 0).scale.set(0.54, 0.64, 0.32);
  mesh(rockShape, skin, runner, 0, 1.76, -0.02).scale.set(0.19, 0.22, 0.19);
  mesh(box, trousers, runner, 0, 1.24, 0.22).scale.set(0.34, 0.43, 0.17);
  const arms = [];
  const legs = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.33, 1.45, 0);
    runner.add(arm);
    mesh(box, jacket, arm, 0, -0.22, 0).scale.set(0.15, 0.47, 0.16);
    arms.push(arm);
    const leg = new THREE.Group();
    leg.position.set(side * 0.15, 0.93, 0);
    runner.add(leg);
    mesh(box, trousers, leg, 0, -0.39, 0).scale.set(0.21, 0.78, 0.21);
    mesh(box, shoes, leg, 0, -0.83, -0.065).scale.set(0.24, 0.16, 0.36);
    legs.push(leg);
  }

  const shadow = mesh(new THREE.CircleGeometry(0.56, 12),
    new THREE.MeshBasicMaterial({ color: 0x25291a, transparent: true, opacity: 0.33 }),
    scene, 0, 0, 0);
  shadow.rotation.x = -Math.PI / 2;

  const keyMap = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowDown: 'walk', KeyS: 'walk', Space: 'jump', ArrowUp: 'jump',
  };
  const keys = new Set();
  const pointers = new Map();
  let active = false;
  let distance = 0;
  let offset = 0;
  let energy = 100;
  let jump = 0;
  let verticalSpeed = 0;
  let stumble = 0;
  let gait = 0;

  function held(control) {
    return [...keys].some(key => keyMap[key] === control) ||
      [...pointers.values()].includes(control);
  }

  function takeOff() {
    if (active && jump === 0 && verticalSpeed === 0) {
      verticalSpeed = 6.4;
      energy = Math.max(0, energy - 1.8);
    }
  }

  window.addEventListener('keydown', event => {
    if (!active || !Object.hasOwn(keyMap, event.code) || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    keys.add(event.code);
    if (!event.repeat && keyMap[event.code] === 'jump') takeOff();
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', () => {
    keys.clear();
    pointers.clear();
  });
  for (const button of document.querySelectorAll('[data-control]')) {
    button.addEventListener('pointerdown', event => {
      if (!active) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, button.dataset.control);
      if (button.dataset.control === 'jump') takeOff();
    });
    button.addEventListener('click', event => {
      if (event.detail === 0 && button.dataset.control === 'jump') takeOff();
    });
    button.addEventListener('lostpointercapture', event => pointers.delete(event.pointerId));
  }

  function updateHud() {
    energyMeter.value = Math.round(energy);
    energyMeter.textContent = energyMeter.value + ' %';
    distanceMeter.value = Math.floor(distance) + ' / ' + routeLength + ' m';
  }

  function start() {
    distance = offset = jump = verticalSpeed = stumble = gait = 0;
    energy = 100;
    keys.clear();
    pointers.clear();
    for (const obstacle of obstacles) obstacle.hit = false;
    active = true;
    overlay.hidden = true;
    updateHud();
    updateView(0, true);
    syncRendering();
  }

  function advance(dt) {
    const walking = held('walk') || energy <= 0;
    const grade = elevation(distance + 0.5) - elevation(distance - 0.5);
    const slowing = Math.min(1, Math.max(0, stumble) * 2);
    const speed = (walking ? 3.3 : 7 + energy * 0.035) * (1 - slowing * 0.47) *
      (1 - Math.max(0, grade) * 0.9);
    const steer = Number(held('right')) - Number(held('left'));
    offset = THREE.MathUtils.clamp(offset + steer * 5.8 * dt, -trailWidth + 0.27, trailWidth - 0.27);
    const previous = distance;
    distance = Math.min(routeLength, distance + speed * dt);
    gait += speed * 1.65 * dt;
    stumble = Math.max(0, stumble - dt);
    if (jump > 0 || verticalSpeed > 0) {
      jump = Math.max(0, jump + verticalSpeed * dt);
      verticalSpeed = jump === 0 ? 0 : verticalSpeed - 17 * dt;
    }
    energy = THREE.MathUtils.clamp(energy + (walking ? 8 : -0.7 - Math.max(grade, 0) * 6) * dt, 0, 100);
    for (const obstacle of obstacles) {
      const depth = obstacle.halfDepth + 0.21;
      if (!obstacle.hit && previous <= obstacle.distance + depth && distance >= obstacle.distance - depth &&
        Math.abs(offset - obstacle.offset) < obstacle.halfWidth + 0.22 && jump < obstacle.height) {
        obstacle.hit = true;
        energy = Math.max(0, energy - 13);
        stumble = 0.8;
      }
    }
    updateHud();
    if (distance === routeLength) {
      active = false;
      status.textContent = 'I mål! Du sprang 600 m med ' + Math.round(energy) + ' % energi kvar.';
      startButton.textContent = 'Spring igen';
      overlay.hidden = false;
      startButton.focus();
    }
  }

  const cameraGoal = new THREE.Vector3();
  function updateView(dt, snap = false) {
    const x = center(distance) + offset;
    const y = elevation(distance);
    runner.position.set(x, y + jump, -distance);
    runner.rotation.y = -Math.atan((center(distance + 0.5) - center(distance - 0.5)) +
      (Number(held('right')) - Number(held('left'))) * 0.38);
    const swing = jump > 0 ? 0.35 : Math.sin(gait) * 0.76;
    for (let index = 0; index < legs.length; index++) {
      const sign = index === 0 ? 1 : -1;
      legs[index].rotation.x = sign * swing;
      arms[index].rotation.x = -sign * swing * 0.83;
    }
    shadow.position.set(x, y + 0.035, -distance);
    shadow.material.opacity = 0.33 - jump * 0.14;
    cameraGoal.set(center(distance - 5) + offset * 0.58, y + 3.6 + jump * 0.25, -distance + 6.1);
    camera.position.lerp(cameraGoal, snap ? 1 : 1 - Math.exp(-7 * dt));
    camera.lookAt(center(distance + 7) + offset * 0.28, y + 1.45, -distance - 7);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = viewport;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (!document.hidden && !active) renderer.render(scene, camera);
  }

  let lastTime = performance.now();
  function renderFrame(time) {
    const dt = Math.min(0.04, Math.max(0, (time - lastTime) / 1000));
    lastTime = time;
    if (!active || document.hidden) {
      syncRendering();
      return;
    }
    advance(dt);
    updateView(dt);
    renderer.render(scene, camera);
    if (!active) syncRendering();
  }

  function syncRendering() {
    if (active && !document.hidden) {
      lastTime = performance.now();
      renderer.setAnimationLoop(renderFrame);
    } else {
      renderer.setAnimationLoop(null);
    }
  }

  document.addEventListener('visibilitychange', () => {
    keys.clear();
    pointers.clear();
    syncRendering();
    if (!document.hidden && !active) renderer.render(scene, camera);
  });
  updateView(0, true);
  new ResizeObserver(resize).observe(viewport);
  resize();
  startButton.addEventListener('click', start);
  status.textContent = 'Spring 600 meter genom skogen. Hoppa över hinder eller styr runt dem.';
  startButton.disabled = false;
}
