# Blender GLB Asset Pipeline

When the **Blender Lab MCP** server is connected, custom `.glb` assets exported from Blender can be placed in this folder (`public/models/`).

`src/engine/AssetLoader.js` automatically checks `/models/<name>.glb` and caches loaded GLTF scenes, falling back cleanly to the built-in procedural Three.js models when no custom `.glb` is present.

Recommended export settings in Blender:
- Format: **glTF Binary (.glb)**
- Include: Selected Objects, Apply Modifiers
- Transform: **+Y Up**
- Geometry: Apply Scale, Export Normals & UVs
- Compression: Keep textures sized 512–1024px for smooth web performance

Expected pen orientation:
- Align pen barrel along the **local X axis** (tip at `+length/2`, tail/clicker at `-length/2`), pocket clip facing **+Y**.
