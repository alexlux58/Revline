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
    focus: { value: new T.Vector2() },
    tangent: { value: 0 },
    farChase: { value: 0 }
  }
  const shader = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 st;
   void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
   uniform sampler2D frame,depth;
   uniform float shutter,hood,night,tangent,farChase;
   uniform vec2 focus;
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
    // Near objects cross the image fastest. Keep the tracked car, dash
    // and vanishing point clear, including on narrow portrait displays.
    float aspect=px.y/px.x;
    float carWidth=mix(.22,.155,farChase);
    float subject=(1.-smoothstep(carWidth,carWidth+.09,abs(center.x)*aspect))*(1.-smoothstep(.52,.61,st.y));
    float protect=max(1.-smoothstep(1.,1.52,d),subject*hood*(1.-smoothstep(7.+farChase*5.,11.+farChase*5.,d)));
    vec2 direction=st-focus;
    float rim=smoothstep(.10,.54,length(direction));
    vec2 v=direction*clamp(shutter/max(3.,d),-.15,.15);
    v.x-=tangent*(.5+direction.x*direction.x*aspect);
    v*=rim*(1.-protect);
    if(abs(shutter)>.06&&d<220.&&dot(v,v)>1e-6){
      // Stagger taps to avoid discrete copies of high contrast street lamps.
      float phase=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
      vec3 mixColor=light*1.5;
      for(int k=1;k<=5;k++){
        vec2 delta=v*(float(k)+phase)*.096;
        mixColor+=texture2D(frame,st+delta).rgb+texture2D(frame,st-delta).rgb;
      }
      light=mixColor/11.5;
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
    render(scene, cam, speed, near, dark, turn = 0, far = false) {
      const w = renderer.domElement.width,
        h = renderer.domElement.height
      if (w !== target.width || h !== target.height) target.setSize(w, h)
      uniforms.px.value.set(1 / w, 1 / h)
      uniforms.planes.value.set(cam.near, cam.far)
      uniforms.hood.value = near ? 0 : 1
      uniforms.farChase.value = far ? 1 : 0
      const shutter = 0.014 + 0.021 * Math.min(1, Math.abs(speed) / 44)
      uniforms.focus.value.set(0.5 - turn * 0.06, near ? 0.52 : far ? 0.665 : 0.56)
      uniforms.shutter.value = speed * shutter
      uniforms.tangent.value = turn * shutter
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
