import {
  CustomBlending, DoubleSide, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor,
} from 'three';

/**
 * The iPod's shiny plastics, lit like a product photo: one very large, soft light above on the left, worked out per
 * pixel because the scene's environment is too even for a flat front. No visible lamp shapes on the front: there the
 * light is only a slow change of tone, and the gloss shows where the surface bends.
 */
const STUDIO = `
  float studio(vec3 n, vec3 v) {
    vec3 r = reflect(-v, n);
    vec2 p = r.xy / max(r.z, 0.15) - vec2(-0.55, 0.95);
    return exp(-dot(p, p) * 1.6);
  }
  float mirror(vec3 n, vec3 v) { return 0.04 + 0.96 * pow(1.0 - saturate(abs(dot(n, v))), 5.0); }`;

/** @param {{ fragmentShader: string }} shader @param {string} code Runs right before the pixel's colour is written */
function patch(shader, code, head = '') {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${head}${STUDIO}`)
    .replace('#include <opaque_fragment>', `${code}\n#include <opaque_fragment>`);
}

/**
 * Glossy plastic for buttons and wheel. A pressed button (userData.pressed, core/press.js) sinks into the shade.
 * @param {import('three').Mesh} mesh
 */
export function makeGlossy(mesh) {
  const press = { value: 0 };
  const mat = mesh.material.clone();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPress = press;
    patch(shader, `
      vec3 eye = normalize(vViewPosition);
      outgoingLight *= 1.0 - 0.13 * uPress;
      outgoingLight += mirror(normal, eye) * studio(normal, eye) * 4.0 * (1.0 - 0.35 * uPress);`, 'uniform float uPress;');
  };
  mat.customProgramCacheKey = () => 'ipod-glossy';
  mesh.material = mat;
  mesh.onBeforeRender = () => { press.value = mesh.userData.pressed || 0; };
}

/**
 * Clear acrylic without a transmission pass: almost invisible seen straight on, denser towards the rounded edges,
 * with reflections added on top at full strength. The blurred room is mirrored by the rounded edges only; on the flat
 * front it would lie like a haze over the screen.
 * material.opacity (0..1) fades the whole layer.
 * @param {import('three').Mesh} mesh
 * @param {number} [gloss] strength of the reflections
 */
export function makeAcrylic(mesh, gloss = 1) {
  mesh.material?.dispose();
  const mat = new MeshStandardMaterial({
    color: 0x6c7277, roughness: 0.04, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 0.4,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    side: DoubleSide, // the inside of the side walls is what you see through the clear rim
  });
  mat.onBeforeCompile = (shader) => patch(shader, `
      vec3 eye = normalize(vViewPosition);
      float edge = pow(1.0 - saturate(abs(dot(normal, eye))), 1.5);
      float body = 0.01 + 0.3 * edge;
      vec3 shine = totalSpecular * smoothstep(0.0, 0.12, edge) * (1.0 - edge);
      if (gl_FrontFacing) shine += mirror(normal, eye) * studio(normal, eye) * 0.4 * (1.0 - edge) * (1.0 - 0.5 * smoothstep(0.0, 0.12, edge));
      outgoingLight = (totalDiffuse * body + shine * ${gloss.toFixed(2)}) * opacity;
      diffuseColor.a = body * opacity;`);
  mat.customProgramCacheKey = () => `acrylic-${gloss}`;
  mesh.material = mat;
}
