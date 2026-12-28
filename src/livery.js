import * as T from 'three'

// Prices are per-car simulation credits. A purchased formula or vinyl can
// be fitted again for free on the same car, even after a mechanical refit.
export const paints = [
  ['Arctic white', '#f2f5ff'],
  ['Pearl silver', '#bdc6d3'],
  ['Storm gray', '#787e87'],
  ['Graphite', '#444954'],
  ['Obsidian', '#191d25'],
  ['Midnight', '#0b0d12'],
  ['Blush', '#ff9bac'],
  ['Hot pink', '#ff3385'],
  ['Rosso', '#fa281e'],
  ['Candy apple', '#c70d22'],
  ['Oxblood', '#790e24'],
  ['Merlot', '#510f29'],
  ['Ivory', '#ffedcf'],
  ['Solar yellow', '#ffdb12'],
  ['Saffron', '#ffa70a'],
  ['Tangerine', '#ff600c'],
  ['Copper', '#c25e2c'],
  ['Bronze', '#866033'],
  ['Acid lime', '#bfff16'],
  ['Viper green', '#49cf28'],
  ['Emerald', '#00a35f'],
  ['Racing green', '#0b513b'],
  ['Olive', '#5e683f'],
  ['Sage', '#a2baa3'],
  ['Glacier', '#b6e1f5'],
  ['Miami blue', '#17ceee'],
  ['Turquoise', '#04bfb2'],
  ['Petrol', '#116377'],
  ['Cobalt', '#155ce6'],
  ['Deep ocean', '#132e6e'],
  ['Lavender', '#c9b5ff'],
  ['Iris', '#8d71fe'],
  ['Ultraviolet', '#7031e1'],
  ['Plum', '#621d71'],
  ['Magenta', '#c42291'],
  ['Blackberry', '#301a47']
]
// Metallic, roughness, clear coat, clear coat roughness, simulated full respray.
export const finishes = {
  metallic: ['Metallic', 0.69, 0.182, 1, 0.048, 3200],
  gloss: ['Gloss', 0.13, 0.21, 0.98, 0.044, 2350],
  satin: ['Satin', 0.49, 0.384, 0.27, 0.32, 3400],
  matte: ['Matte', 0.09, 0.598, 0.038, 0.47, 3600],
  pearl: ['Pearl', 0.41, 0.22, 1, 0.068, 4500]
}
export const wraps = [
  ['No wrap', 0, 'none'],
  ['Twin stripes', 550, 'twins'],
  ['Club stripe', 425, 'club'],
  ['Heritage', 875, 'heritage'],
  ['Two-tone', 1490, 'tone'],
  ['Rally sweep', 1720, 'rally'],
  ['Circuit', 1650, 'checks'],
  ['Faded', 2600, 'fade'],
  ['Hex weave', 2850, 'hex'],
  ['Arctic camo', 3150, 'camo'],
  ['Speed lines', 1750, 'speed'],
  ['Carbon hood', 675, 'hood']
]
const hex = s => typeof s === 'string' && /^#[\da-f]{6}$/i.test(s)
export function factoryFinish(c) {
  return {
    color: c.color.toLowerCase(),
    finish: 'metallic',
    wrap: 0,
    accent: '#f2f5ff',
    rim: 'stock',
    caliper: 'stock'
  }
}
export function readFinish(c, data) {
  const base = factoryFinish(c)
  return {
    color: hex(data?.color) ? data.color.toLowerCase() : base.color,
    finish: Object.hasOwn(finishes, data?.finish) ? data.finish : base.finish,
    wrap: Number.isInteger(data?.wrap) && wraps[data.wrap] ? data.wrap : 0,
    rim: hex(data?.rim) ? data.rim.toLowerCase() : 'stock',
    caliper: hex(data?.caliper) ? data.caliper.toLowerCase() : 'stock',
    accent: hex(data?.accent) ? data.accent.toLowerCase() : base.accent
  }
}
export const wheelCoats = { rim: ['Rims', 600], caliper: ['Calipers', 350] }
const coatID = (look, k) => (!look[k] || look[k] === 'stock' ? 'stock' : k + '-' + look[k])
const baseID = x => 'respray-' + x.finish + x.color
const wrapID = x => (x.wrap ? 'vinyl-' + x.wrap + x.accent : 'stock')
export const sameFinish = (a, b) =>
  baseID(a) === baseID(b) &&
  wrapID(a) === wrapID(b) &&
  Object.keys(wheelCoats).every(k => coatID(a, k) === coatID(b, k))
export function paintQuote(c, unit, value) {
  const draft = readFinish(c, value)
  const stock = factoryFinish(c)
  const current = readFinish(c, unit.build.livery)
  const items = []
  const known = new Set([...unit.paid, baseID(current), wrapID(current), baseID(stock), 'stock'])
  if (!known.has(baseID(draft)))
    items.push({
      id: baseID(draft),
      name: finishes[draft.finish][0] + ' paint',
      price: finishes[draft.finish][5]
    })
  if (!known.has(wrapID(draft)))
    items.push({ id: wrapID(draft), name: wraps[draft.wrap][0], price: wraps[draft.wrap][1] })
  for (const [k, [name, price]] of Object.entries(wheelCoats)) {
    const id = coatID(draft, k)
    if (!known.has(id) && coatID(current, k) !== id) items.push({ id, name, price })
  }
  return {
    draft,
    items,
    changed: !sameFinish(current, draft),
    stock: sameFinish(stock, draft),
    total: items.reduce((sum, n) => sum + n.price, 0)
  }
}
export function fitFinish(state, c, unit, value) {
  const quote = paintQuote(c, unit, value)
  if (
    unit.id !== c.id ||
    !state.fleet.includes(unit) ||
    unit.build.base ||
    !quote.changed ||
    quote.total > state.balance
  )
    return false
  delete unit.draftPreview
  state.balance -= quote.total
  unit.paid.push(...quote.items.map(o => o.id))
  for (const b of [unit.build, unit.draft])
    if (b) {
      if (quote.stock) delete b.livery
      else b.livery = { ...quote.draft }
    }
  return true
}

// Coordinates are copied from the original panel. During a collision each
// triangle keeps its own ink, so the pattern folds with the dent. All distances
// are in local metres. A stripe crosses panel boundaries without a UV seam.
const ink = `
varying vec3 rlPanel;
uniform vec3 rlInk;
uniform float rlStyle;
uniform vec2 rlSize;
float rlEdge(float x,float w){
 float aa=max(.001,fwidth(x)*.55);
 return 1.0-smoothstep(w-aa,w+aa,abs(x));
}
float rlNoise(vec2 cell){ return fract(52.982 * fract(dot(cell,vec2(.06711,.00584)))); }
vec3 rlCoat(vec3 base){
 float x=rlPanel.x, y=rlPanel.y/rlSize.y, z=rlPanel.z/rlSize.x;
 vec2 p=vec2(rlPanel.z,rlPanel.y+abs(x)*.83);
 float v=0.;
 int k=int(rlStyle);
 if(k==0)return base;
 if(k==1) v=max(rlEdge(abs(x)-.162,.127),rlEdge(abs(x)-.327,.009));
 if(k==2) v=max(rlEdge(x-.286,.139),rlEdge(x-.075,.028));
 if(k==3){
   v=max(rlEdge(x,.17),rlEdge(abs(x)-.215,.012));
   float rocker=rlEdge(y-.21,.038)+rlEdge(y-.277,.009);
   v=max(v,rocker*smoothstep(.36,.62,abs(x)));
 }
 if(k==4) v=smoothstep(.60,.615,y+z*.055);
 if(k==5){
   float sweep=z-y*.42+abs(x)*.115;
   v=max(smoothstep(.13,.137,sweep),rlEdge(sweep-.09,.015));
   v=max(v,rlEdge(sweep-.034,.007));
 }
 if(k==6){
   vec2 grid=p*6.5;
   float checks=mod(floor(grid.x)+floor(grid.y),2.);
   v=checks*smoothstep(.16,.62,z+.45*y+.24);
   v=max(v,rlEdge(abs(x)-.12,.074));
 }
 if(k==7) v=smoothstep(-.68,.68,z+.25*(y-.4));
 if(k==8){
   vec2 q=p*6.0; vec2 d=vec2(1.,1.73205);
   vec2 a=mod(q,d)-.5*d,b=mod(q-d*.5,d)-.5*d;
   vec2 h=abs(dot(a,a)<dot(b,b)?a:b);
   v=.15+.78*smoothstep(.43,.485,max(dot(h,vec2(.5,.866025)),h.x));
 }
 if(k==9){
   vec2 q=p*4.8;
   float f=.53*rlNoise(floor(q*.76))+.32*rlNoise(floor(q*2.))+.15*rlNoise(floor(q*5.));
   v=step(.32,f)*.28+step(.51,f)*.31+step(.67,f)*.4;
 }
 if(k==10){
   float stripe=rlPanel.z-.65*p.y;
   float n=clamp((stripe+1.4)*.32,0.,1.);
   v=rlEdge(fract(stripe*4.0)-.5,n*.37)*smoothstep(-.8,-.22,z);
   v=max(v,rlEdge(x,.068));
 }
 if(k==11){
    float hood=rlEdge(x,.705)*smoothstep(.3,.42,y)*smoothstep(.19,.22,-z)*(1.-smoothstep(.845,.9,-z));
    float weave=mod(floor(x*105.)+floor(rlPanel.z*105.),2.);
    return mix(base,rlInk*(.47+.53*weave),hood);
 }
 return mix(base,rlInk,clamp(v,0.,1.));
}
`
export function paintPanels(body, car, length, height) {
  const mats = [],
    uniforms = {
      rlInk: { value: new T.Color() },
      rlStyle: { value: 0 },
      rlSize: { value: new T.Vector2(length / 2, height) }
    }
  for (const m of body.children) {
    if (
      m !== body.children[0] &&
      !/(?: skin|· p|· closed hood|· intake deck)$/.test(m.name) &&
      !m.userData.paint
    )
      continue
    const mat = m.material
    m.geometry.setAttribute('rlRest', m.geometry.attributes.position.clone())
    mat.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader =
        'attribute vec3 rlRest;\nvarying vec3 rlPanel;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrlPanel=rlRest;')
      shader.fragmentShader =
        ink +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          'diffuseColor.rgb=rlCoat(diffuseColor.rgb);\n#include <color_fragment>'
        )
    }
    mat.customProgramCacheKey = () => 'revline-body-ink-v1'
    mats.push(mat)
  }
  const update = look => {
    const v = readFinish(car, look)
    const [, metalness, roughness, clearcoat, clearcoatRoughness] = finishes[v.finish]
    uniforms.rlInk.value.set(v.accent)
    uniforms.rlStyle.value = v.wrap
    for (const mat of mats) {
      mat.color.set(v.color)
      Object.assign(mat, { metalness, roughness, clearcoat, clearcoatRoughness })
      if (mat.isMeshPhysicalMaterial) {
        const pearl = v.finish === 'pearl' ? 0.52 : 0
        if (!!mat.iridescence !== !!pearl) mat.needsUpdate = true
        mat.iridescence = pearl
        mat.iridescenceIOR = 1.44
        mat.iridescenceThicknessMinimum = 220
        mat.iridescenceThicknessMaximum = 430
      }
    }
  }
  update(car.livery)
  return update
}
