// GLTF/GLB Asset Pipeline for Blender-exported custom models.
// When Blender MCP is running and assets are exported to public/models/<name>.glb,
// this loader automatically loads and caches them. Otherwise it cleanly returns null
// so the engine uses its high-detail procedural Three.js assets with zero console errors.

import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export class AssetLoader {
  constructor() {
    this.loader = new GLTFLoader();
    this.cache = new Map();
    this.missing = new Set();
  }

  /**
   * Attempt to load a Blender-exported GLB from /models/<name>.glb.
   * Returns a cloned THREE.Object3D or null if no custom GLB exists yet.
   */
  async loadOptionalGLB(name) {
    if (this.cache.has(name)) {
      return this.cache.get(name).clone(true);
    }
    if (this.missing.has(name)) {
      return null;
    }

    const url = `/models/${name}.glb`;
    try {
      const head = await fetch(url, { method: 'HEAD' });
      const contentType = head.headers.get('content-type') || '';
      if (!head.ok || contentType.includes('text/html')) {
        this.missing.add(name);
        return null;
      }
      const gltf = await this.loader.loadAsync(url);
      this.cache.set(name, gltf.scene);
      return gltf.scene.clone(true);
    } catch {
      this.missing.add(name);
      return null;
    }
  }
}
