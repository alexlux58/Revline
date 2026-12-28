import * as T from 'three'

// One depth-aware screen pass. A short shutter exposure blurs nearby moving
// scenery while the chased car stays stable relative to the camera.
export function cameraPass(renderer, fast) {
  if (fast || !renderer.extensions.has('EXT_color_buffer_float')) {
    return { render: (scene, camera) => renderer.render(scene, camera), dispose() {} }
  }
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    samples: Math.min(4, renderer.capabilities.maxSamples),
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType)
  })
  const screen = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const shape = new T.PlaneGeometry(2, 2)
  const uniforms = {
    frame: { value: target.texture },
    depth: { value: target.depthTexture },
    px: { value: new T.Vector2() },
    planes: { value: new T.Vector2() },
    shutter: { value: 0 },
    hood: { value: 0 },
    night: { value: 0 },
    forward: { value: 0 }
  }
  const shader = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 st;
   void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
   uniform sampler2D frame,depth;
   uniform float shutter,hood,night,forward;
   uniform vec2 px,planes;
   varying vec2 st;
   float rangeAt(vec2 uv) {
     float d=texture2D(depth,uv).r;
     return planes.x*planes.y/max(planes.x,planes.y-d*(planes.y-planes.x));
   }
   float edge(float gap,float radius){
      return smoothstep(.008,.19,gap/radius)*(1.-smoothstep(.29,1.1,gap/radius));
   }
   void main(){
    vec3 light=texture2D(frame,st).rgb;
    float d=rangeAt(st);
    vec2 center=st-vec2(.5,.419);
    float subject=(1.-smoothstep(.068,.20,abs(center.x)))*(1.-smoothstep(.51,.61,st.y));
    float protect=max(1.-smoothstep(.9,1.25,d),subject*hood*(1.-smoothstep(6.,10.,d)));
    float travel=clamp(shutter/max(2.,d),-.032,.032);
    vec2 v=(st-vec2(.5,mix(.57,.51,forward)))*travel*(1.-protect);
    if(abs(shutter)>.09&&d<190.){
      vec3 mixColor=light*2.;
      for(int k=1;k<4;k++){
        vec2 delta=v*float(k)*.16;
        mixColor+=texture2D(frame,st+delta).rgb+texture2D(frame,st-delta).rgb;
      }
      light=mixColor*.125;
    }
    // Pairs of opposed samples suppress occlusion on a single tilted plane.
    vec3 bleed=vec3(0.);
    float occ=0.;
    float radius=clamp(.22+.010*d,.18,1.25);
    vec2 stepSize=px*clamp(114./max(1.,d),2.,16.);
    for(int i=0;i<5;i++){
       float angle=float(i)*1.942;
       vec2 axis=vec2(cos(angle),sin(angle))*(.45+float(i)*.16);
       float a=rangeAt(st+stepSize*axis),b=rangeAt(st-stepSize*axis);
       float w=smoothstep(.02,.26,(2.*d-a-b)/radius);
       occ+=w*(edge(d-a,radius)+edge(d-b,radius));
       vec2 ray=axis*px*(6.+night*6.);
       vec3 halo=texture2D(frame,st+ray).rgb+texture2D(frame,st-ray).rgb;
       bleed+=max(halo-vec3(1.38),vec3(0.));
    }
    light*=1.-min(.39,occ*.077)*(1.-smoothstep(35.,86.,d));
    light+=bleed*(.011+.023*night);
    light*=1.-.48*dot(center,center);
    float luma=dot(light,vec3(.2126,.7152,.0722));
    light=mix(vec3(luma),light,.947);
    light*=mix(vec3(.94,.985,1.07),vec3(1.025,1.008,.984),smoothstep(.025,.29,luma));
    gl_FragColor=vec4(max(vec3(0.),light),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb=.982*gl_FragColor.rgb+vec3(.016,.018,.021);
   }`
  })
  const quad = new T.Mesh(shape, shader)
  quad.frustumCulled = false
  screen.add(quad)
  return {
    render(scene, cam, speed, near, dark) {
      const w = renderer.domElement.width,
        h = renderer.domElement.height
      if (w !== target.width || h !== target.height) target.setSize(w, h)
      uniforms.px.value.set(1 / w, 1 / h)
      uniforms.planes.value.set(cam.near, cam.far)
      uniforms.hood.value = near ? 0 : 1
      uniforms.forward.value = near ? 1 : 0
      uniforms.shutter.value = speed / 104
      uniforms.night.value = dark ? 1 : 0
      renderer.setRenderTarget(target)
      renderer.render(scene, cam)
      renderer.setRenderTarget(null)
      renderer.render(screen, ortho)
    },
    dispose() {
      target.dispose()
      shader.dispose()
      shape.dispose()
    }
  }
}
