import * as THREE from 'three';
import {GPUComputationRenderer} from 'three/addons/misc/GPUComputationRenderer.js';

import type {Experience} from '../Experience.ts';
import vertexShader from './shaders/particles/vertex.glsl';
import fragmentShader from './shaders/particles/fragment.glsl';
import gpgpuParticlesShader from './shaders/gpgpu/particles.glsl';
import type {Sizes} from '../utils/Sizes.ts';
import type {Debug} from '../utils/Debug.ts';
import type {Variable} from 'three/addons/misc/GPUComputationRenderer.js';
import type {Renderer} from '../Renderer.ts';
import type {Resources} from '../utils/Resources.ts';
import type {GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import type {Time} from '../utils/Time.ts';

export class Particles {
  private readonly scene: THREE.Scene;
  private readonly sizes: Sizes;
  private readonly debug: Debug;
  private readonly renderer: Renderer;
  private readonly resources: Resources;
  private readonly time: Time;

  private gpgpuGeometry!: THREE.SphereGeometry;
  private geometry!: THREE.BufferGeometry;
  private material!: THREE.ShaderMaterial;
  instance!: THREE.Points;

  private count!: number;
  private gpgpuSize!: number;
  private gpgpuComputation!: GPUComputationRenderer;
  private particlesVariable!: Variable;
  private particlesUvArray!: Float32Array;
  private sizesArray!: Float32Array;

  constructor(public experience: Experience) {
    this.scene = experience.scene;
    this.sizes = experience.sizes;
    this.debug = experience.debug;
    this.renderer = experience.renderer;
    this.resources = experience.resources;
    this.time = experience.time;

    this.createGPGPUGeometry();
    this.gpuCompute();
    this.geometryCompute();
    this.debugPlane();

    this.createGeometry();
    this.createMaterial();
    this.createMesh();
  }

  private createGPGPUGeometry() {
    // Geometry Для создания текстуры gpgpu
    // this.gpgpuGeometry = new THREE.SphereGeometry(3);
    const model = this.resources.items['model'] as GLTF;
    const firstChild = model.scene.children[0];

    // Проверка на случай, если структура модели изменится
    if (!(firstChild instanceof THREE.Mesh)) {
      throw new Error('Expected first child to be a Mesh');
    }

    this.gpgpuGeometry = firstChild.geometry;
    this.count = this.gpgpuGeometry.attributes.position.count;
  }

  private gpuCompute() {
    this.gpgpuSize = Math.ceil(Math.sqrt(this.count));
    this.gpgpuComputation = new GPUComputationRenderer(
      this.gpgpuSize,
      this.gpgpuSize,
      this.renderer.instance
    );
    const baseParticlesTexture = this.gpgpuComputation.createTexture();
    const positionArr = this.gpgpuGeometry.attributes.position.array;

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const i4 = i * 4;
      // position based on geometry
      if (!baseParticlesTexture.image.data) {
        console.error(
          'Particles: baseParticlesTexture.image.data is undefined. This should not happen.'
        );
        return;
      }

      baseParticlesTexture.image.data[i4] = positionArr[i3];
      baseParticlesTexture.image.data[i4 + 1] = positionArr[i3 + 1];
      baseParticlesTexture.image.data[i4 + 2] = positionArr[i3 + 2];
      baseParticlesTexture.image.data[i4 + 3] = Math.random();
    }

    this.createVariable(baseParticlesTexture);
  }

  private createVariable(baseParticlesTexture: THREE.DataTexture) {
    this.particlesVariable = this.gpgpuComputation.addVariable(
      'uParticles',
      gpgpuParticlesShader,
      baseParticlesTexture
    );
    this.gpgpuComputation.setVariableDependencies(this.particlesVariable, [this.particlesVariable]);

    // uniforms
    this.particlesVariable.material.uniforms.uTime = new THREE.Uniform(0);
    this.particlesVariable.material.uniforms.uDelta = new THREE.Uniform(0);
    this.particlesVariable.material.uniforms.uBase = new THREE.Uniform(baseParticlesTexture);
    this.particlesVariable.material.uniforms.uInfluence = new THREE.Uniform(0.5);
    this.particlesVariable.material.uniforms.uStrength = new THREE.Uniform(2);
    this.particlesVariable.material.uniforms.uFrequency = new THREE.Uniform(0.5);
    this.gpgpuComputation.init();

    // debug
    if (this.debug.active) {
      this.debug.ui
        ?.add(this.particlesVariable.material.uniforms.uInfluence, 'value')
        .name('particles influence')
        .min(0)
        .max(1)
        .step(0.001);
      this.debug.ui
        ?.add(this.particlesVariable.material.uniforms.uStrength, 'value')
        .name('strength')
        .min(0)
        .max(10)
        .step(0.1);
      this.debug.ui
        ?.add(this.particlesVariable.material.uniforms.uFrequency, 'value')
        .name('frequency')
        .min(0)
        .max(1)
        .step(0.001);
    }
  }

  private geometryCompute() {
    this.particlesUvArray = new Float32Array(this.count * 2);
    this.sizesArray = new Float32Array(this.count);

    for (let y = 0; y < this.gpgpuSize; y++) {
      for (let x = 0; x < this.gpgpuSize; x++) {
        const i = y * this.gpgpuSize + x;
        const i2 = i * 2;

        const uvX = (x + 0.5) / this.gpgpuSize;
        const uvY = (y + 0.5) / this.gpgpuSize;

        this.particlesUvArray[i2] = uvX;
        this.particlesUvArray[i2 + 1] = uvY;

        // Random particle size
        this.sizesArray[i] = Math.random();
      }
    }
  }

  private debugPlane() {
    const debugPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3, 3),
      new THREE.MeshBasicMaterial({
        map: this.gpgpuComputation.getCurrentRenderTarget(this.particlesVariable).texture,
      })
    );
    debugPlane.visible = false;
    debugPlane.position.x = 3;
    this.scene.add(debugPlane);
  }

  // Mesh
  private createGeometry() {
    // Geometry Для объекта
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setDrawRange(0, this.count);
    this.geometry.setAttribute('aParticlesUv', new THREE.BufferAttribute(this.particlesUvArray, 2));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizesArray, 1));
    this.geometry.setAttribute('aColor', this.gpgpuGeometry.attributes.color);
  }

  private createMaterial() {
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: new THREE.Uniform(0),
        uSize: new THREE.Uniform(0.07),
        uResolution: new THREE.Uniform(new THREE.Vector2(this.sizes.width, this.sizes.height)),
        uParticlesTexture: new THREE.Uniform(
          this.gpgpuComputation.getCurrentRenderTarget(this.particlesVariable).texture
        ),
      },
    });

    if (this.debug.active) {
      this.debug.ui
        ?.add(this.material.uniforms.uSize, 'value')
        .name('particle size')
        .min(0)
        .max(1)
        .step(0.001);
    }
  }

  private createMesh() {
    this.instance = new THREE.Points(this.geometry, this.material);
    this.scene.add(this.instance);
  }

  update() {
    this.particlesVariable.material.uniforms.uTime.value = this.time.elapsed * 0.001;
    this.particlesVariable.material.uniforms.uDelta.value = this.time.delta * 0.001;

    this.gpgpuComputation.compute();
    this.material.uniforms.uParticlesTexture.value = this.gpgpuComputation.getCurrentRenderTarget(
      this.particlesVariable
    ).texture;
  }

  resize() {
    this.material.uniforms.uResolution.value.set(this.sizes.width, this.sizes.height);
  }
}
