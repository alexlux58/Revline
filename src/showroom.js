import * as T from 'three'
import { surface as finishMap } from './surfaces.js'
import { Reflector } from 'three/addons/objects/Reflector.js'

// Radiance cards in linear space. They only appear in reflections. Keep the
// long straight strips narrow enough to describe the curves of the panels.
export function stripRoom() {
  const room = new T.Scene()
  room.background = new T.Color().setRGB(0.021, 0.024, 0.035)
  const geometry = new T.BoxGeometry(1, 1, 1)
  const materials = new Set()
  const card = (x, y, z, w, h, d, level, color = 0xf3f7ff) => {
    const mat = new T.MeshBasicMaterial({
      color: new T.Color(color).multiplyScalar(level),
      side: T.DoubleSide
    })
    materials.add(mat)
    const box = new T.Mesh(geometry, mat)
    box.position.set(x, y, z)
    box.scale.set(w, h, d)
    room.add(box)
  }
  card(0, -1.75, 0, 18, 0.04, 20, 0.085)
  for (const side of [-1, 1]) {
    for (const x of [1.72, 1.96, 4.42]) card(x * side, 3.9, 0, 0.096, 0.045, 9, 9)
    for (const z of [4.88, 5.13]) card(0, 3.4, z * side, 8, 0.05, 0.102, 8)
    card(0, 1.75, 6 * side, 5.5, 0.42, 0.05, 1.45)
    card(0, 0.37, 6 * side, 8, 0.055, 0.05, 4)
    card(5.5 * side, 1.85, 0, 0.05, 1.55, 7, 0.49, side === 1 ? 0xdceaff : 0xfff8f2)
    card(5.35 * side, 1.08, 0, 0.05, 0.062, 9, 6)
    card(5.35 * side, -0.3, 0, 0.05, 0.06, 9, 2.2, 0xff641d)
    for (const z of [-4.65, 4.65]) card(5 * side, 1.22, z, 0.11, 3.4, 0.06, 4)
    card(side * 4.6, -0.86, 0, 0.05, 0.51, 7, 0.27)
  }
  room.dispose = () => {
    geometry.dispose()
    materials.forEach(m => m.dispose())
  }
  return room
}

// Render the concrete reflection at reduced resolution and diffuse it in
// the direction of the floor. Keep the walk camera and low mode single-pass.
export function wetFloor(renderer, scene, fast) {
  if (fast || !renderer.extensions.has('EXT_color_buffer_float')) return
  const shader = Reflector.ReflectorShader
  const surface = new Reflector(new T.PlaneGeometry(24, 20), {
    textureWidth: 640,
    textureHeight: 360,
    multisample: 0,
    clipBias: 0.002,
    shader: {
      ...shader,
      uniforms: { ...shader.uniforms, wear: { value: null } },
      vertexShader:
        'varying vec2 stone;\n' +
        shader.vertexShader.replace('vUv = textureMatrix', 'stone = position.xy*.22; vUv = textureMatrix'),
      fragmentShader:
        'varying vec2 stone; uniform sampler2D wear;\n' +
        shader.fragmentShader.replace(
          'gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );',
          `vec2 uv = vUv.xy / vUv.w;
      float grain=texture2D(wear,stone).r;
      uv.y+=(grain-.5)*.026;
      vec3 sum = 2.0*texture2D(tDiffuse,uv).rgb;
      for (int i = 1; i <= 10; i++){
        float phase=float(i)*2.4;
        vec2 offset=vec2(cos(phase)*0.004, sin(phase)*0.016)*sqrt(float(i)*.1);
        sum += texture2D(tDiffuse,uv+offset).rgb;
      }
      gl_FragColor = vec4(sum / 12., .16+.21*grain);`
        )
    }
  })
  surface.material.uniforms.wear.value = finishMap('wear', 1, 1, true)
  surface.position.y = 0.003
  surface.rotation.x = -Math.PI / 2
  surface.material.transparent = true
  surface.material.depthWrite = false
  surface.renderOrder = -2
  scene.add(surface)
  return surface
}
