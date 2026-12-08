'use strict';

const TOTAL_LAPS = 3;
const COUNTDOWN_SECONDS = 3;
const STORAGE_KEY = 'rallye.records';

/** Kameraperspektiven, umschaltbar mit C. */
const CAMERA_MODES = [
  { name: 'Verfolger', dist: 95, height: 40, lookAhead: 45, lookHeight: 14, fov: 62, fovBoost: 14 },
  { name: 'Verfolger weit', dist: 165, height: 100, lookAhead: 60, lookHeight: 10, fov: 62, fovBoost: 14 },
  { name: 'Cockpit', cockpit: true, fov: 72, fovBoost: 8 },
  { name: 'Motorhaube', hood: true, fov: 66, fovBoost: 12 },
];

class Game {
  constructor() {
    this.input = new Input();
    this.track = new Track(TRACK_DEF);
    this.car = new Car();
    this.sound = new EngineSound();
    this.records = loadRecords();

    // Audio muss innerhalb einer echten Nutzeraktion entsperrt werden (v. a. Safari)
    const unlockAudio = () => this.sound.init();
    window.addEventListener('keydown', unlockAudio);
    window.addEventListener('pointerdown', unlockAudio);

    // --- Three.js
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.id = 'game';
    document.body.prepend(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 1, 9000);
    this.world = new World(this.scene, this.track, this.renderer);
    this.colliders = this.track.trees.map((t) => ({ x: t.x, y: t.y, r: t.r * 0.8 }))
      .concat(this.world.gatePosts);

    this.carModel = new CarModel();
    this.scene.add(this.carModel.root);
    this.dust = new Dust();
    this.scene.add(this.dust.points);
    this.skids = new SkidMarks();
    this.scene.add(this.skids.mesh);

    this.minimapCanvas = document.getElementById('minimap');
    this.minimapCtx = this.minimapCanvas.getContext('2d');
    this.minimapCanvas.width = this.track.minimap.canvas.width + 16;
    this.minimapCanvas.height = this.track.minimap.canvas.height + 16;

    this.ui = {
      hud: document.getElementById('hud'),
      lap: document.getElementById('hud-lap'),
      time: document.getElementById('hud-time'),
      lapTime: document.getElementById('hud-laptime'),
      best: document.getElementById('hud-best'),
      speed: document.getElementById('hud-speed'),
      surface: document.getElementById('hud-surface'),
      gear: document.getElementById('hud-gear'),
      rpm: document.getElementById('hud-rpm'),
      message: document.getElementById('message'),
      overlay: document.getElementById('overlay'),
      overlayTitle: document.getElementById('overlay-title'),
      overlaySub: document.getElementById('overlay-sub'),
      overlayBody: document.getElementById('overlay-body'),
      startHint: document.querySelector('#overlay .start-hint'),
    };

    this.state = 'menu';
    this.cameraMode = 0;
    this.camHeading = 0;
    this.menuOrbit = 0;
    this.shakeTime = 0;
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.resetRace();

    window.addEventListener('resize', () => this.resize());
    this.resize();

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- Ablauf

  resetRace() {
    const startIndex = 3;
    const p = this.track.points[startIndex];
    this.car.reset(p.x, p.y, this.track.directionAt(startIndex));
    this.camHeading = this.car.heading;
    this.snapCamera = true;
    this.carModel.resetPose();

    this.lap = 1;
    this.nextCheckpoint = 0;
    this.lastCheckpointIndex = 0;
    this.raceTime = 0;
    this.lapStart = 0;
    this.lapTimes = [];
    this.countdown = COUNTDOWN_SECONDS;
    this.wrongWayTimer = 0;
    this.messageTimer = 0;
    this.surface = SURFACES.road;

    this.dust.clear();
    this.skids.clear();
    this.world.markerPosts.reset();
    this.prevWheels = null;
  }

  startRace() {
    this.sound.init();
    this.resetRace();
    this.state = 'countdown';
    this.ui.overlay.classList.add('hidden');
    this.ui.hud.classList.remove('hidden');
    this.minimapCanvas.classList.remove('hidden');
  }

  finishRace() {
    this.state = 'finished';
    const total = this.raceTime;
    const bestLap = Math.min(...this.lapTimes);
    const newBestLap = this.records.bestLap == null || bestLap < this.records.bestLap;
    const newBestRace = this.records.bestRace == null || total < this.records.bestRace;
    if (newBestLap) this.records.bestLap = bestLap;
    if (newBestRace) this.records.bestRace = total;
    saveRecords(this.records);

    const rows = this.lapTimes.map((t, i) =>
      `<tr class="${t === bestLap ? 'best' : ''}"><td>Runde ${i + 1}</td><td>${Utils.formatTime(t)}</td></tr>`
    ).join('');
    this.ui.overlayTitle.textContent = 'ZIEL!';
    this.ui.overlaySub.textContent = `Gesamtzeit ${Utils.formatTime(total)}`;
    this.ui.overlayBody.innerHTML = `
      ${newBestRace ? '<p class="record">Neuer Streckenrekord!</p>' : ''}
      <table class="results">
        ${rows}
        <tr class="total"><td>Gesamt</td><td>${Utils.formatTime(total)}</td></tr>
        <tr><td>Rekord Rennen</td><td>${Utils.formatTime(this.records.bestRace)}</td></tr>
        <tr><td>Rekord Runde</td><td>${Utils.formatTime(this.records.bestLap)}</td></tr>
      </table>`;
    this.ui.startHint.innerHTML = 'Drücke <kbd>Enter</kbd> für ein neues Rennen';
    this.ui.overlay.classList.remove('hidden');
    this.showMessage('', 0);
  }

  togglePause() {
    if (this.state === 'racing' || this.state === 'countdown') {
      this.pausedFrom = this.state;
      this.state = 'paused';
      this.ui.overlayTitle.textContent = 'PAUSE';
      this.ui.overlaySub.textContent = 'P oder Esc zum Weiterfahren';
      this.ui.overlayBody.innerHTML = '';
      this.ui.startHint.innerHTML = 'Drücke <kbd>Enter</kbd> für einen Neustart';
      this.ui.overlay.classList.remove('hidden');
    } else if (this.state === 'paused') {
      this.state = this.pausedFrom;
      this.ui.overlay.classList.add('hidden');
    }
  }

  resetToCheckpoint() {
    const i = (this.lastCheckpointIndex + 2) % this.track.N;
    const p = this.track.points[i];
    this.car.reset(p.x, p.y, this.track.directionAt(i));
    this.camHeading = this.car.heading;
    this.snapCamera = true;
    this.carModel.resetPose();
    this.prevWheels = null;
  }

  showMessage(text, seconds, cls = '') {
    this.ui.message.textContent = text;
    this.ui.message.className = cls;
    if (!text) this.ui.message.classList.add('hidden');
    this.messageTimer = seconds;
  }

  // ---------------------------------------------------------------- Update

  loop(now) {
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.update(dt);
    this.render(dt);
    this.input.endFrame();
    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    const input = this.input;

    if (input.wasPressed('KeyM')) {
      this.sound.init();
      this.sound.toggleMute();
      this.showMessage(this.sound.muted ? 'Ton aus' : 'Ton an', 0.8, 'small');
    }
    if (input.wasPressed('KeyC')) {
      this.cameraMode = (this.cameraMode + 1) % CAMERA_MODES.length;
      this.snapCamera = true;
      this.showMessage(`Kamera: ${CAMERA_MODES[this.cameraMode].name}`, 0.9, 'small');
    }

    if (this.state === 'menu' || this.state === 'finished' || this.state === 'paused') {
      if (input.wasPressed('Enter', 'NumpadEnter')) {
        this.startRace();
        return;
      }
    }
    if (input.wasPressed('KeyP', 'Escape')) this.togglePause();

    if (this.messageTimer > 0) {
      this.messageTimer -= dt;
      if (this.messageTimer <= 0) this.showMessage('', 0);
    }

    if (this.state === 'paused' || this.state === 'menu') {
      this.sound.update(0, 0, false);
      this.menuOrbit += dt * 0.25;
      return;
    }

    if (this.state === 'countdown') {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      const after = Math.ceil(this.countdown);
      if (this.countdown <= 0) {
        this.state = 'racing';
        this.showMessage('LOS!', 0.8);
      } else if (after !== before || this.countdown + dt >= COUNTDOWN_SECONDS) {
        this.showMessage(String(after), 1.1);
      }
    }

    const racing = this.state === 'racing';
    if (racing) {
      this.raceTime += dt * 1000;
      if (input.wasPressed('KeyR')) this.resetToCheckpoint();
    }

    const near = this.track.nearest(this.car.x, this.car.y);
    this.surface = this.track.surfaceAt(near.dist, near.index);
    this.car.update(dt, racing ? input : NO_INPUT, this.surface);
    this.handleCollisions();
    this.world.markerPosts.update(dt, this.car);

    if (racing) {
      this.updateProgress(this.track.nearest(this.car.x, this.car.y));
      this.updateWrongWay(dt, near.index);
    }

    this.updateEffects(dt);
    this.sound.update(this.car.rpm / CAR.maxRpm, this.car.throttle, true, this.car.boost);
    this.updateHud();
  }

  updateProgress(near) {
    const { track } = this;
    const ahead = (target) => (near.index - target + track.N) % track.N;
    const onTrack = near.dist < track.roadWidth;

    if (this.nextCheckpoint < track.checkpoints.length) {
      const cp = track.checkpoints[this.nextCheckpoint];
      if (onTrack && ahead(cp) < 20) {
        this.nextCheckpoint++;
        this.lastCheckpointIndex = cp;
        this.showMessage(`Checkpoint ${this.nextCheckpoint}/${track.checkpoints.length}`, 1, 'small');
      }
    } else if (onTrack && ahead(0) < 20) {
      const lapTime = this.raceTime - this.lapStart;
      this.lapTimes.push(lapTime);
      this.lapStart = this.raceTime;
      this.nextCheckpoint = 0;
      this.lastCheckpointIndex = 0;

      if (this.lap >= TOTAL_LAPS) {
        this.finishRace();
      } else {
        this.lap++;
        const best = Math.min(...this.lapTimes);
        const label = this.lap === TOTAL_LAPS ? 'Letzte Runde!' : `Runde ${this.lap}`;
        const star = lapTime === best && this.lapTimes.length > 1 ? ' ★' : '';
        this.showMessage(`${label}  ${Utils.formatTime(lapTime)}${star}`, 1.8, 'small');
      }
    }
  }

  updateWrongWay(dt, index) {
    const dir = this.track.directionAt(index);
    const dot = (this.car.vx * Math.cos(dir) + this.car.vy * Math.sin(dir)) / (this.car.speed || 1);
    if (this.car.speed > 80 && dot < -0.5) this.wrongWayTimer += dt;
    else this.wrongWayTimer = 0;
    if (this.wrongWayTimer > 1 && this.messageTimer <= 0) {
      this.showMessage('Falsche Richtung!', 0.5, 'small warn');
    }
  }

  handleCollisions() {
    const car = this.car;
    for (const c of this.colliders) {
      const dx = car.x - c.x;
      const dy = car.y - c.y;
      const minD = c.r + CAR.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minD * minD) continue;
      const d = Math.sqrt(d2) || 0.001;
      const nx = dx / d;
      const ny = dy / d;
      car.x = c.x + nx * minD;
      car.y = c.y + ny * minD;
      const vn = car.vx * nx + car.vy * ny;
      if (vn < 0) {
        car.vx -= 1.4 * vn * nx;
        car.vy -= 1.4 * vn * ny;
        car.vx *= 0.6;
        car.vy *= 0.6;
        car.onCollision();
      }
    }

    // Weltgrenzen
    const m = 20;
    if (car.x < m || car.x > this.track.width - m) {
      car.x = Utils.clamp(car.x, m, this.track.width - m);
      car.vx *= -0.3;
    }
    if (car.y < m || car.y > this.track.height - m) {
      car.y = Utils.clamp(car.y, m, this.track.height - m);
      car.vy *= -0.3;
    }
  }

  updateEffects(dt) {
    const car = this.car;
    const wheels = car.rearWheels();
    // Ab ca. 4 m/s Querrutschen, beim Durchdrehen oder mit Handbremse gibt es Spuren und Staub
    const drifting = car.slip > 4 * WORLD_SCALE || (car.wheelspin && car.speed > 10 && car.speed < 15 * WORLD_SCALE) ||
      (this.input.handbrake && car.speed > 60 && this.state === 'racing');

    if (this.prevWheels && drifting) {
      for (let i = 0; i < 2; i++) {
        this.skids.add(this.prevWheels[i].x, this.prevWheels[i].y, wheels[i].x, wheels[i].y, 4.5, this.surface.skid);
      }
    }
    this.prevWheels = wheels;

    const dustAmount = (drifting ? 1 : 0) +
      (car.speed / CAR.maxSpeed) * (this.surface === SURFACES.road ? 0.7 : 0.35);
    // Auf Asphalt staubt es nicht (dust = null), dort bleiben nur Reifenspuren
    if (this.surface.dust && Math.random() < dustAmount) {
      for (const w of wheels) this.dust.spawn(w.x, w.y, car.vx, car.vy, this.surface.dust);
    }
    this.dust.update(dt);
  }

  updateHud() {
    this.ui.lap.textContent = `${Math.min(this.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`;
    this.ui.time.textContent = Utils.formatTime(this.raceTime);
    this.ui.lapTime.textContent = Utils.formatTime(this.raceTime - this.lapStart);
    const candidates = [this.records.bestLap];
    if (this.lapTimes.length) candidates.push(Math.min(...this.lapTimes));
    const best = candidates.filter((v) => v != null);
    this.ui.best.textContent = Utils.formatTime(best.length ? Math.min(...best) : null);
    this.ui.speed.textContent = this.car.kmh;
    this.ui.gear.textContent = this.car.gearLabel;
    const rpmRatio = this.car.rpm / CAR.maxRpm;
    this.ui.rpm.style.width = `${Math.round(rpmRatio * 100)}%`;
    this.ui.rpm.classList.toggle('shift', this.car.rpm > CAR.shiftUpRpm - 400);
    this.ui.surface.textContent = this.surface.name;
  }

  // ---------------------------------------------------------------- Render

  updateCamera(dt) {
    const { car, camera } = this;
    const fx = Math.cos(this.camHeading);
    const fz = Math.sin(this.camHeading);

    if (this.state === 'menu') {
      // Langsame Kamerafahrt um das Auto im Hauptmenü
      const a = this.menuOrbit;
      camera.position.set(car.x + Math.cos(a) * 130, 45, car.y + Math.sin(a) * 130);
      camera.up.set(0, 1, 0);
      camera.lookAt(car.x, 12, car.y);
      this.snapCamera = true;
      return;
    }

    const mode = CAMERA_MODES[this.cameraMode];
    // Sichtfeld wird mit der Geschwindigkeit etwas weiter
    const fov = mode.fov + mode.fovBoost * Utils.clamp(car.speed / CAR.maxSpeed, 0, 1);
    camera.fov = this.snapCamera ? fov : camera.fov + (fov - camera.fov) * (1 - Math.exp(-3 * dt));
    camera.updateProjectionMatrix();

    if (mode.cockpit) {
      // First Person: Kamera sitzt fest am Kopf des Fahrers und wankt mit der Karosserie
      this.carModel.cockpitView(this.camPos, this.camLook, camera.up);
      // Leichtes Rütteln je nach Tempo und Untergrund
      this.shakeTime += dt;
      const rough = this.surface === SURFACES.asphalt ? 0.03 : this.surface === SURFACES.road ? 0.1
        : this.surface === SURFACES.verge ? 0.25 : 0.4;
      const amp = rough * Utils.clamp(car.speed / CAR.maxSpeed, 0, 1);
      const t = this.shakeTime;
      this.camPos.y += amp * (Math.sin(t * 37) + 0.5 * Math.sin(t * 61));
      this.camPos.x += amp * 0.4 * Math.sin(t * 43);
      this.camHeading = car.heading;
      this.snapCamera = false;
      camera.position.copy(this.camPos);
      camera.lookAt(this.camLook);
      return;
    }
    camera.up.set(0, 1, 0);

    // Kamera-Ausrichtung folgt dem Auto (beim Driften leicht Richtung Bewegung)
    let target = car.heading;
    if (car.speed > 60 && car.vF > 0) {
      const velAngle = Math.atan2(car.vy, car.vx);
      target += Math.atan2(Math.sin(velAngle - target), Math.cos(velAngle - target)) * 0.35;
    }
    const diff = Math.atan2(Math.sin(target - this.camHeading), Math.cos(target - this.camHeading));
    this.camHeading += diff * (mode.hood ? 1 : 1 - Math.exp(-4 * dt));
    if (this.snapCamera) this.camHeading = target;

    let pos;
    let look;
    if (mode.hood) {
      const hx = Math.cos(car.heading);
      const hz = Math.sin(car.heading);
      pos = new THREE.Vector3(car.x + hx * 12, 19.5, car.y + hz * 12);
      look = new THREE.Vector3(car.x + hx * 120, 14, car.y + hz * 120);
      this.camPos.copy(pos);
      this.camLook.copy(look);
    } else {
      pos = new THREE.Vector3(car.x - fx * mode.dist, mode.height, car.y - fz * mode.dist);
      look = new THREE.Vector3(car.x + fx * mode.lookAhead, mode.lookHeight, car.y + fz * mode.lookAhead);
      if (this.snapCamera) {
        this.camPos.copy(pos);
        this.camLook.copy(look);
      } else {
        this.camPos.lerp(pos, 1 - Math.exp(-10 * dt));
        this.camLook.lerp(look, 1 - Math.exp(-12 * dt));
      }
    }
    this.snapCamera = false;

    camera.position.copy(this.camPos);
    camera.lookAt(this.camLook);
  }

  render(dt) {
    const cockpit = this.state !== 'menu' && CAMERA_MODES[this.cameraMode].cockpit === true;
    this.carModel.setCockpitView(cockpit);
    this.carModel.update(this.car, this.state === 'paused' ? 0 : dt);
    this.updateCamera(this.state === 'paused' ? 0 : dt);
    this.world.followSun(this.car.x, this.car.y);
    this.dust.setScale(this.renderer.domElement.height, this.camera.fov);
    this.renderer.render(this.scene, this.camera);
    if (this.state !== 'menu') this.drawMinimap();
  }

  drawMinimap() {
    const ctx = this.minimapCtx;
    const mm = this.track.minimap;
    const c = this.minimapCanvas;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(mm.canvas, 8, 8);

    if (this.nextCheckpoint < this.track.checkpoints.length) {
      const cp = this.track.points[this.track.checkpoints[this.nextCheckpoint]];
      ctx.strokeStyle = '#f5c542';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(8 + cp.x * mm.scale, 8 + cp.y * mm.scale, 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Auto als Pfeil in Fahrtrichtung
    ctx.save();
    ctx.translate(8 + this.car.x * mm.scale, 8 + this.car.y * mm.scale);
    ctx.rotate(this.car.heading);
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function loadRecords() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveRecords(records) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // z. B. im privaten Modus nicht verfügbar – dann eben ohne Rekorde
  }
}

window.addEventListener('load', () => {
  const fail = (msg) => {
    document.getElementById('overlay-title').textContent = 'Fehler';
    document.getElementById('overlay-sub').textContent = msg;
    document.getElementById('overlay-body').innerHTML = '';
    document.querySelector('#overlay .start-hint').textContent = '';
  };
  if (typeof THREE === 'undefined') {
    fail('Die 3D-Bibliothek (lib/three.min.js) konnte nicht geladen werden.');
    return;
  }
  try {
    new Game();
  } catch (e) {
    console.error(e);
    fail('WebGL wird von diesem Browser bzw. dieser Grafikkarte nicht unterstützt.');
  }
});
