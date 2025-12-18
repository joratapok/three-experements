import * as THREE from 'three';
import type {Experience} from '../Experience.ts';
import {Particles} from './Particles.ts';

export class World {
  scene: THREE.Scene;
  resources: any;

  particles?: Particles;

  constructor(public experience: Experience) {
    this.scene = experience.scene;
    this.resources = experience.resources;

    this.resources.on('ready', () => {
      this.particles = new Particles(experience);
    });

    this.addLight();
  }

  update() {
    this.particles?.update();
  }

  resize() {
    this.particles?.resize();
  }

  addLight() {
    // const light = new THREE.PointLight(0xffffff, 8, 2000, 0);
    // light.position.set(0, 4, 4);
    // this.scene.add(light);
  }
}
