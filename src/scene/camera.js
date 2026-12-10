// Camera rail: eases between focus points (target + framing radius) with a slight idle sway.
import * as THREE from 'three';

const DIR = new THREE.Vector3(0, 1.0, 1.15).normalize(); // look-down angle
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

export class CameraRig {
  constructor(camera, reducedMotion) {
    this.camera = camera;
    this.reduced = reducedMotion;
    this.target = new THREE.Vector3();
    this.radius = 10;
    this.from = { target: new THREE.Vector3(), radius: 10 };
    this.to = { target: new THREE.Vector3(), radius: 10 };
    this.k = 1;
    this.duration = 1.2;
    this.availableAspect = 1; // usable width / full height
    this.dist = 30;
    this.vFrac = 1; // fraction of the screen height the map may use
  }

  /** Move to a framing. `instant` (or reduced motion) jumps. */
  go(target, radius, { instant = false } = {}) {
    this.from.target.copy(this.target);
    this.from.radius = this.radius;
    this.to.target.copy(target);
    this.to.radius = radius;
    this.k = instant || this.reduced ? 1 : 0;
    if (this.k === 1) {
      this.target.copy(target);
      this.radius = radius;
    }
  }

  get moving() {
    return this.k < 1;
  }

  update(dt, t) {
    if (this.k < 1) {
      this.k = Math.min(1, this.k + dt / this.duration);
      const e = ease(this.k);
      this.target.lerpVectors(this.from.target, this.to.target, e);
      this.radius = THREE.MathUtils.lerp(this.from.radius, this.to.radius, e);
    }
    // Distance that fits a sphere of `radius` in the narrower of the two half-FOVs.
    const tHalf = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const vHalf = Math.atan(tHalf * this.vFrac);
    const hHalf = Math.atan(tHalf * this.availableAspect);
    const dist = this.radius / Math.sin(Math.min(vHalf, hHalf));
    this.dist = dist;
    const sway = this.reduced ? 0 : Math.sin(t * 0.25) * 0.35;
    this.camera.position.copy(this.target).addScaledVector(DIR, dist);
    this.camera.position.x += sway;
    this.camera.lookAt(this.target);
  }
}
