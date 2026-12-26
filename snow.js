import * as THREE from 'three';
import { surfaceTypeAt } from './world.js';

export { surfaceTypeAt };

// Returns a MeshStandardMaterial extended with snow shader chunks.
// - Subsurface scattering: bluish light bleed in shadowed areas
// - Micro normal noise: fine sparkle in sunlight
// - Surface mix: groomed piste vs ice vs deep powder
// - Corduroy grooves: parallel Rillen der Pistenraupe auf der praeparierten Piste,
//   Eis erscheint als langgezogene Streifen in Falllinie statt runder Flecken
export const createSnowMaterial = (options = {}) => {
  const material = new THREE.MeshStandardMaterial({
    color: options.color ?? '#e8f0f8',
    roughness: options.roughness ?? 0.85,
    metalness: 0,
    ...options,
  });

  const uniforms = {
    uSnowTime: { value: 0 },
    uSunDirection: { value: new THREE.Vector3(-0.4, 0.7, -0.3).normalize() },
    uSparkleIntensity: { value: options.sparkleIntensity ?? 1.0 },
  };

  material.userData.snowUniforms = uniforms;

  const previousCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (previousCompile) previousCompile.call(material, shader, renderer);

    shader.uniforms.uSnowTime = uniforms.uSnowTime;
    shader.uniforms.uSunDirection = uniforms.uSunDirection;
    shader.uniforms.uSparkleIntensity = uniforms.uSparkleIntensity;

    // --- Vertex: pass world position to fragment ---
    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      #if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
        vSnowWorldPosition = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
      #endif`,
    );
    shader.vertexShader = 'varying vec3 vSnowWorldPosition;\n' + shader.vertexShader;

    // --- Fragment: surface type, sparkle, SSS ---
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      varying vec3 vSnowWorldPosition;
      uniform float uSnowTime;
      uniform vec3 uSunDirection;
      uniform float uSparkleIntensity;

      float snowHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float snowNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(snowHash(i), snowHash(i + vec2(1.0, 0.0)), u.x),
          mix(snowHash(i + vec2(0.0, 1.0)), snowHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      // Surface type: 0=piste, 1=ice, 2=powder
      float snowSurfaceType(vec2 xz) {
        float cx = 45.0 * sin(xz.y * 0.008);
        float onPiste = step(abs(xz.x - cx), 15.0);
        // Ice as streaks elongated along z (fall line), not round blobs
        float iceNoise = sin(xz.x * 0.8 + xz.y * 0.06) * cos(xz.y * 0.08 - xz.x * 0.2);
        float isIce = step(0.82, iceNoise) * onPiste;
        return mix(2.0, mix(0.0, 1.0, isIce), onPiste);
      }

      // Corduroy grooves of the piste cat: lane offset from the piste center line,
      // grooves follow the piste curve and run along the fall line
      float snowGrooveLane(vec2 xz) {
        return xz.x - 45.0 * sin(xz.y * 0.008);
      }

      float snowGrooveMask(vec2 xz) {
        float piste = 1.0 - step(0.5, snowSurfaceType(xz));
        float fade = 1.0 - smoothstep(15.0, 45.0, length(vSnowWorldPosition - cameraPosition));
        return piste * fade;
      }`,
    );

    // Subtle darkening in the groove valleys of the corduroy pattern
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        float grooveMask = snowGrooveMask(vSnowWorldPosition.xz);
        float grooveValley = 0.5 - 0.5 * sin(snowGrooveLane(vSnowWorldPosition.xz) * 15.7079633);
        diffuseColor.rgb *= 1.0 - 0.06 * grooveValley * grooveMask;
      }`,
    );

    // Modify roughness based on surface type (ice = smoother)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
      float sType = snowSurfaceType(vSnowWorldPosition.xz);
      float iceMask = step(0.5, sType) * (1.0 - step(1.5, sType));
      float powderMask = step(1.5, sType);
      roughnessFactor = mix(roughnessFactor, 0.15, iceMask);
      roughnessFactor = mix(roughnessFactor, 1.0, powderMask * 0.4);
      // Groove valleys are slightly rougher than the groomed ribs
      float grooveMask = snowGrooveMask(vSnowWorldPosition.xz);
      float grooveValley = 0.5 - 0.5 * sin(snowGrooveLane(vSnowWorldPosition.xz) * 15.7079633);
      roughnessFactor = mix(roughnessFactor, 1.0, grooveValley * grooveMask * 0.3);`,
    );

    // Micro-normal perturbation for sparkle + surface detail
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      {
        vec2 sparkleUV = vSnowWorldPosition.xz * 8.0;
        float n1 = snowNoise(sparkleUV + uSnowTime * 0.05);
        float n2 = snowNoise(sparkleUV * 2.3 - uSnowTime * 0.03);
        float sparkleMask = step(0.93, n1 * n2 * 1.8) * uSparkleIntensity;
        float powderRough = snowNoise(vSnowWorldPosition.xz * 3.0) * powderMask;
        vec3 pert = vec3(
          (snowNoise(sparkleUV + 1.7) - 0.5) * 0.15 * (1.0 - iceMask),
          0.0,
          (snowNoise(sparkleUV + 4.2) - 0.5) * 0.15 * (1.0 - iceMask)
        );
        normal = normalize(normal + pert * (0.3 + powderRough));
        // Corduroy ribs: world-space slope across the lane, transformed to view space
        float grooveMask = snowGrooveMask(vSnowWorldPosition.xz);
        float grooveSlope = cos(snowGrooveLane(vSnowWorldPosition.xz) * 15.7079633);
        vec3 grooveGradWorld = vec3(grooveSlope, 0.0, 0.0);
        normal = normalize(normal + (viewMatrix * vec4(grooveGradWorld, 0.0)).xyz * 0.08 * grooveMask);
        // Sparkle: add tiny specular glints
        float sparkle = sparkleMask * pow(max(dot(reflect(-uSunDirection, normal), normalize(vViewPosition)), 0.0), 80.0);
        totalEmissiveRadiance += vec3(0.9, 0.95, 1.0) * sparkle * 2.0;
      }`,
    );

    // Subsurface scattering: bluish tint in shadowed/backlit areas
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      {
        float sType = snowSurfaceType(vSnowWorldPosition.xz);
        float sssMask = (1.0 - smoothstep(0.0, 1.0, dot(normal, uSunDirection))) * (1.0 - step(0.5, sType) * step(sType, 1.5));
        // Blue-ish light bleed in shadowed snow
        reflectedLight.indirectDiffuse += vec3(0.15, 0.22, 0.38) * sssMask * 0.4;
      }`,
    );
  };

  material.customProgramCacheKey = () => 'snow-pbr-v2';
  material.needsUpdate = true;

  return {
    material,
    update: (time) => {
      uniforms.uSnowTime.value = time;
    },
    setSunDirection: (dir) => {
      uniforms.uSunDirection.value.copy(dir).normalize();
    },
  };
};
