import * as T from 'three'

// A second view through the road plane supplies reflections for wet asphalt.
// Only the road uses it. Project in world space so a skipped frame remains
// attached to the street as the main camera moves.
export function wetPavement(renderer, scene, fast) {
  const road = scene.userData.asphalt
  if (!road) return
  const mat = road.material
  mat.roughness = fast ? 0.32 : 0.53
  mat.color.multiplyScalar(fast ? 0.69 : 0.52)
  mat.normalScale?.setScalar(0.14)
  if (fast || !mat.normalMap || !renderer.extensions.has('EXT_color_buffer_float')) return
  const view = new T.PerspectiveCamera()
  const vp = new T.Matrix4()
  const target = new T.WebGLRenderTarget(640, 360, {
    type: T.HalfFloatType,
    minFilter: T.LinearMipmapLinearFilter,
    generateMipmaps: true
  })
  mat.onBeforeCompile = shader => {
    shader.uniforms.roadView = { value: vp }
    shader.uniforms.roadMirror = { value: target.texture }
    shader.vertexShader =
      'varying vec3 streetPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n streetPos=position;')
    shader.fragmentShader =
      'varying vec3 streetPos; uniform mat4 roadView; uniform sampler2D roadMirror;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
     vec4 proj=roadView*vec4(streetPos,1.);
     vec2 uvRoad=proj.xy/proj.w*.5+.5;
     vec2 ripple=texture2D(normalMap,vNormalMapUv*.44).xy-.5;
     float damp=smoothstep(.31,.55,texture2D(map,vMapUv*.31).r*2.8+texture2D(normalMap,vNormalMapUv*.058).r*.34);
     float rough=1.-damp;
     vec2 shift=ripple*vec2(.038,.095)*(.65+rough);
     vec2 hit=clamp(uvRoad+shift,.002,.998);
     vec3 mirrorLight=textureLod(roadMirror,hit,1.+rough*1.45).rgb;
     float angle=abs(normalize(cameraPosition-streetPos).y);
     float fr=.036+.59*pow(1.-angle,4.);
     float veil=fr*(.22+.63*damp)*smoothstep(0.,.03,uvRoad.y);
     outgoingLight=mix(outgoingLight,mirrorLight,veil);
     #include <opaque_fragment>
   `
      )
  }
  const dir = new T.Vector3(),
    plane = new T.Plane(),
    clip = new T.Vector4(),
    q = new T.Vector4()
  let previous = -1
  return {
    draw(cam, clock, slow, force = false) {
      if (!force && clock - previous < (slow ? 0.075 : 0.022)) return
      previous = clock
      cam.updateMatrixWorld()
      view.position.copy(cam.position)
      view.position.y *= -1
      cam.getWorldDirection(dir)
      dir.y *= -1
      view.up.set(0, 1, 0).applyQuaternion(cam.quaternion)
      view.up.y *= -1
      view.lookAt(dir.add(view.position))
      view.updateMatrixWorld()
      view.projectionMatrix.copy(cam.projectionMatrix)
      vp.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse)
      // Oblique near plane rejects the underside of the road and ground.
      plane.setComponents(0, 1, 0, -0.006).applyMatrix4(view.matrixWorldInverse)
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
      const m = view.projectionMatrix.elements
      q.set(Math.sign(clip.x) / m[0], Math.sign(clip.y) / m[5], -1, (1 + m[10]) / m[14])
      clip.multiplyScalar(2 / clip.dot(q))
      m[2] = clip.x
      m[6] = clip.y
      m[10] = clip.z + 1
      m[14] = clip.w
      view.projectionMatrixInverse.copy(view.projectionMatrix).invert()
      const shadow = renderer.shadowMap.autoUpdate,
        old = renderer.getRenderTarget()
      const show = cam.visible
      renderer.shadowMap.autoUpdate = false
      cam.visible = false
      road.visible = false
      renderer.setRenderTarget(target)
      renderer.render(scene, view)
      renderer.setRenderTarget(old)
      renderer.shadowMap.autoUpdate = shadow
      cam.visible = show
      road.visible = true
    },
    dispose() {
      target.dispose()
    }
  }
}
