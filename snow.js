import * as THREE from 'three';
import { surfaceTypeAt } from './world.js';

export { surfaceTypeAt };

// Returns a MeshStandardMaterial extended with snow shader chunks.
// - Subsurface scattering: bluish light bleed in shadowed/backlit areas
// - Micro normal noise: fine sparkle in sunlight with distance filtering
// - Surface mix: soft transitions between groomed piste, ice and deep powder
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
      vec4 snowLocalPosition = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        snowLocalPosition = instanceMatrix * snowLocalPosition;
      #endif
      vSnowWorldPosition = ( modelMatrix * snowLocalPosition ).xyz;`,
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

      // Continuous weights for groomed piste, ice and deep powder.
      // Soft edges avoid hard bands between the surface types.
      vec3 snowSurfaceWeights(vec2 xz) {
        float cx = 45.0 * sin(xz.y * 0.008);
        float edgeNoise = (snowNoise(xz * 0.35) - 0.5) * 1.4;
        float piste = 1.0 - smoothstep(14.0, 16.0, abs(xz.x - cx) + edgeNoise);
        // Ice streaks follow the fall line instead of forming round blobs.
        float iceNoise = sin(xz.x * 0.8 + xz.y * 0.06) * cos(xz.y * 0.08 - xz.x * 0.2);
        float iceAmount = smoothstep(0.80, 0.90, iceNoise);
        float ice = iceAmount * piste;
        return vec3(piste * (1.0 - iceAmount), ice, 1.0 - piste);
      }

      // Corduroy grooves of the piste cat follow the piste center line.
      float snowGrooveLane(vec2 xz) {
        return xz.x - 45.0 * sin(xz.y * 0.008);
      }

      float snowGrooveMask(float groomed) {
        float fade = 1.0 - smoothstep(15.0, 45.0, length(vSnowWorldPosition - cameraPosition));
        return groomed * fade;
      }

      // Finite-difference noise gradient for fine snow micro-normals.
      vec2 snowMicroGradient(vec2 p) {
        float epsilon = 0.08;
        float center = snowNoise(p);
        return vec2(
          snowNoise(p + vec2(epsilon, 0.0)) - center,
          snowNoise(p + vec2(0.0, epsilon)) - center
        ) / epsilon;
      }`,
    );

    // Subtle darkening in the groove valleys of the corduroy pattern
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec3 snowWeights = snowSurfaceWeights(vSnowWorldPosition.xz);
      float snowGroomedMask = snowWeights.x;
      float snowIceMask = snowWeights.y;
      float snowPowderMask = snowWeights.z;
      {
        float grain = snowNoise(vSnowWorldPosition.xz * 1.7);
        vec3 groomedColor = diffuseColor.rgb * (0.97 + grain * 0.05);
        vec3 iceColor = mix(diffuseColor.rgb, vec3(0.62, 0.76, 0.90), 0.32);
        vec3 powderColor = diffuseColor.rgb * (1.02 + grain * 0.08);
        diffuseColor.rgb = groomedColor * snowWeights.x + iceColor * snowWeights.y + powderColor * snowWeights.z;
        float grooveMask = snowGrooveMask(snowGroomedMask);
        float grooveValley = 0.5 - 0.5 * sin(snowGrooveLane(vSnowWorldPosition.xz) * 15.7079633);
        diffuseColor.rgb *= 1.0 - 0.06 * grooveValley * grooveMask;
      }`,
    );

    // Modify roughness based on surface type (ice = smoother)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
      float groomedRoughness = mix(roughnessFactor, 0.72, 0.45);
      roughnessFactor = groomedRoughness * snowGroomedMask + 0.16 * snowIceMask + snowPowderMask;
      // Groove valleys are slightly rougher than the groomed ribs.
      float grooveMask = snowGrooveMask(snowGroomedMask);
      float grooveValley = 0.5 - 0.5 * sin(snowGrooveLane(vSnowWorldPosition.xz) * 15.7079633);
      roughnessFactor = clamp(roughnessFactor + grooveValley * grooveMask * 0.12, 0.05, 1.0);`,
    );

    // Micro-normal perturbation for sparkle + surface detail
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      {
        float detailFade = 1.0 - smoothstep(35.0, 120.0, length(vSnowWorldPosition - cameraPosition));
        vec2 microGradient = snowMicroGradient(vSnowWorldPosition.xz * 5.0);
        float microStrength = mix(0.018, 0.055, snowPowderMask) * (1.0 - snowIceMask) * detailFade;
        vec3 microWorld = vec3(microGradient.x, 0.0, microGradient.y) * microStrength;
        normal = normalize(normal + (viewMatrix * vec4(microWorld, 0.0)).xyz);

        // Corduroy ribs: world-space slope across the lane, transformed to view space.
        float grooveMask = snowGrooveMask(snowGroomedMask);
        float grooveSlope = cos(snowGrooveLane(vSnowWorldPosition.xz) * 15.7079633);
        vec3 grooveGradWorld = vec3(grooveSlope, 0.0, 0.0);
        normal = normalize(normal + (viewMatrix * vec4(grooveGradWorld, 0.0)).xyz * 0.08 * grooveMask);

        // Sparkle is view-dependent and fades with distance to avoid shimmering aliasing.
        vec2 sparkleUV = vSnowWorldPosition.xz * 18.0;
        float n1 = snowNoise(sparkleUV);
        float n2 = snowNoise(sparkleUV * 2.3 + 17.0);
        float sparkleMask = smoothstep(0.82, 0.98, n1 * n2 * 1.8)
          * uSparkleIntensity * detailFade * (1.0 - snowIceMask * 0.65);
        vec3 worldNormal = normalize(vec3(vec4(normal, 0.0) * viewMatrix));
        vec3 worldView = normalize(vec3(vec4(normalize(vViewPosition), 0.0) * viewMatrix));
        float sunGlint = pow(max(dot(reflect(-uSunDirection, worldNormal), worldView), 0.0), 120.0);
        totalEmissiveRadiance += vec3(0.9, 0.95, 1.0) * sparkleMask * sunGlint * 1.8;
      }`,
    );

    // Subsurface scattering: bluish tint in shadowed/backlit areas
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      {
        vec3 worldNormal = normalize(vec3(vec4(normal, 0.0) * viewMatrix));
        vec3 worldView = normalize(vec3(vec4(normalize(vViewPosition), 0.0) * viewMatrix));
        float sunFacing = dot(worldNormal, uSunDirection);
        float shadowTint = 1.0 - smoothstep(-0.15, 0.65, sunFacing);
        float backScatter = pow(max(dot(worldView, -uSunDirection), 0.0), 3.0);
        float snowMask = snowGroomedMask + snowPowderMask;
        float sssMask = snowMask * (0.25 + 0.75 * shadowTint) * (0.35 + 0.65 * backScatter);
        // Blue-ish light bleed in shadowed and backlit snow.
        reflectedLight.indirectDiffuse += vec3(0.12, 0.20, 0.36) * sssMask * 0.32;
      }`,
    );
  };

  material.customProgramCacheKey = () => 'snow-pbr-v3';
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
