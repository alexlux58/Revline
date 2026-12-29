import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'

const PI = Math.PI
const { clamp, lerp } = T.MathUtils
const vec = (...coords) => new T.Vector3(...coords)
const rotation = () => new T.Quaternion()
const xAxis = vec(1, 0, 0)
const scalar = (f, t, dt) => lerp(f, t, 1 - Math.exp(-dt * 17))

// The walk rig is measured in metres in the actor's local frame. At heel
// strike the foot is ahead. Its support phase cancels forward travel. Lift
// the heel at toe-off, then bring the knee through for the next contact.
export function gaitSample(cycle, running, stature = 1) {
  const support = lerp(0.54, 0.33, running),
    stride = lerp(1.36, 2.26, running) * stature
  const t = cycle - Math.floor(cycle)
  const swing = clamp((t - support) / (1 - support), 0, 1)
  const wave = Math.sin(PI * swing),
    reach = stride * support * 0.5
  const heel = t < support ? t / support : 1
  const pitch =
    -0.16 * Math.max(0, 1 - heel * 4) +
    0.48 * Math.max(0, (heel - 0.72) / 0.28) ** 2 * (1 - swing) ** 2 +
    0.29 * wave -
    0.16 * swing
  return {
    stride,
    forward:
      t <= support
        ? reach - stride * t
        : -reach * Math.cos(PI * swing) - 0.075 * stature * Math.sin(2 * PI * swing),
    elevation:
      stature *
      (lerp(0.065, 0.245, running) * wave ** 2 +
        Math.max(0, 0.157 * Math.sin(pitch), -0.058 * Math.sin(pitch))),
    pitch
  }
}

// Rotate a bone's bind direction to a target in actor space, then cancel the
// parent transform to get Three's local quaternion. No world-matrix traversal.
function limb(parent, child) {
  const rest = child.position.clone().normalize()
  const temp = rotation(),
    world = rotation()
  return function orient(direction, above) {
    world.setFromUnitVectors(rest, direction.normalize())
    parent.quaternion.copy(temp.copy(above).invert().multiply(world))
    return world
  }
}
function leg(bones, side) {
  const upper = bones['thigh_' + side],
    lower = bones['calf_' + side],
    foot = bones['foot_' + side]
  const femur = lower.position.length(),
    shin = foot.position.length()
  const hip = limb(upper, lower),
    knee = limb(lower, foot)
  const v = vec(),
    pole = vec(),
    footQ = rotation(),
    a = vec()
  const sign = side === 'l' ? 1 : -1
  return (pelvis, target, pitch) => {
    v.copy(target).sub(pelvis.position).sub(a.copy(upper.position).applyQuaternion(pelvis.quaternion))
    const d = clamp(v.length(), 0.08, femur + shin - 0.00001)
    v.normalize()
    // Law of cosines gives the position of the knee along the hip-ankle
    // vector. The pole chooses which side of the straight line it bends on.
    const along = (femur * femur - shin * shin + d * d) / (2 * d)
    pole.set(sign * 0.09, 0, 1)
    pole.addScaledVector(v, -pole.dot(v)).setLength(Math.sqrt(Math.max(0, femur * femur - along * along)))
    const thigh = hip(a.copy(v).multiplyScalar(along).add(pole), pelvis.quaternion)
    const calf = knee(
      a
        .copy(v)
        .multiplyScalar(d - along)
        .sub(pole),
      thigh
    )
    foot.quaternion.copy(calf).invert().multiply(footQ.setFromAxisAngle(xAxis, pitch))
    foot.rotateY(sign * 0.065)
  }
}

function arm(bones, side) {
  const upper = bones['upperarm_' + side],
    lower = bones['lowerarm_' + side],
    hand = bones['hand_' + side]
  const shoulder = limb(upper, lower),
    elbow = limb(lower, hand)
  const sign = side === 'l' ? 1 : -1
  const v = vec(),
    parent = rotation()
  // Curl the finger chains by different amounts so the hand can relax.
  for (const [finger, k] of ['index', 'middle', 'ring', 'pinky'].entries()) {
    for (const n of [1, 2, 3]) {
      const bone = bones[k + '_0' + n + '_' + side]
      bone.rotation.y = -sign * (0.08 + 0.025 * finger) * (n === 2 ? 1.25 : 1)
    }
  }
  return (swing, move, running, torso) => {
    const angle = -0.105 + swing * lerp(0.35, 0.71, running)
    const fore = angle + 0.27 + move * 0.16 + running * 0.91
    parent.copy(torso).multiply(upper.parent.quaternion)
    const humerus = shoulder(v.set(sign * (0.185 + move * 0.06), -Math.cos(angle), Math.sin(angle)), parent)
    elbow(v.set(sign * (0.035 - 0.19 * running), -Math.cos(fore), Math.sin(fore)), humerus)
    hand.rotation.set(-0.21 - 0.11 * running, 0.075 * sign, 0.08 * sign)
  }
}

// Bind once per selection. No changes to the GLB library shared by later
// visits. The root moves only after navigation has resolved obstacles.
export function animateCrew(skin) {
  const bones = {},
    blinks = []
  skin.traverse(o => {
    if (o.isBone) bones[o.name] = o
    if (o.morphTargetDictionary?.blink !== undefined) blinks.push(o)
  })
  const { pelvis, spine_01: back, spine_02: mid, spine_03: chest, neck_01: neck, head } = bones
  const origin = pelvis.position.clone()
  const stature = origin.y / 0.938
  const legs = [leg(bones, 'l'), leg(bones, 'r')],
    arms = [arm(bones, 'l'), arm(bones, 'r')]
  const ankles = [vec(), vec()],
    torso = rotation()
  let cycle = 0,
    move = 0,
    running = 0,
    clock = 0
  return function pose(dt, travel, look) {
    clock += dt
    const speed = dt > 0 ? travel / dt : 0
    move = scalar(move, clamp(speed / 1.1, 0, 1), dt)
    running = scalar(running, clamp((speed - 1.95) / 1.4, 0, 1), dt)
    cycle = (cycle + travel / (lerp(1.36, 2.26, running) * stature)) % 1
    const phase = cycle * PI * 2,
      swing = Math.cos(phase) * move,
      breathe = Math.sin(clock * 2.35)
    const rest = 1 - move
    const shift = rest * (0.022 + 0.006 * Math.sin(clock * 1.55)) + move * 0.036 * Math.sin(phase + 0.31)
    pelvis.position.copy(origin)
    pelvis.position.x += shift
    pelvis.position.y +=
      stature * (-0.027 + move * (-0.023 - 0.025 * Math.cos(phase * 2 - 1.08)) + 0.0025 * breathe)
    pelvis.rotation.set(0, -swing * 0.115, 0.037 * rest - 0.034 * Math.sin(phase) * move)
    back.rotation.set(0.04 + 0.23 * running + 0.011 * breathe, 0.11 * swing, -0.039 * rest)
    mid.rotation.set(0.015, 0.053 * swing, 0.012 * rest)
    chest.rotation.set(
      -0.055 - 0.11 * running - 0.016 * breathe,
      0.077 * swing + 0.043 * Math.sin(clock * 0.6) * rest,
      -0.026 * move * Math.sin(phase)
    )
    torso
      .copy(pelvis.quaternion)
      .multiply(back.quaternion)
      .multiply(mid.quaternion)
      .multiply(chest.quaternion)
    neck.rotation.y = scalar(neck.rotation.y, clamp(look, -1, 1) * 0.19, dt)
    head.rotation.set(
      -0.007 + 0.045 * Math.sin(clock * 1.1) * rest - 0.14 * running,
      -0.09 * swing + neck.rotation.y + 0.085 * Math.sin(clock * 0.86) * rest,
      -0.03 * Math.sin(clock * 0.72)
    )
    const blink = clock % 4.57
    const close = Math.max(0, 1 - Math.abs(blink - 2.8) / 0.105, 1 - Math.abs(blink - 0.6) / 0.09)
    for (const o of blinks) o.morphTargetInfluences[o.morphTargetDictionary.blink] = close
    const poses = [gaitSample(cycle, running, stature), gaitSample(cycle + 0.5, running, stature)]
    for (let i = 0; i < 2; i++) {
      const sign = i ? -1 : 1,
        stance = poses[i]
      const ankle = ankles[i].set(
        sign * lerp(0.143, 0.093, move) * stature,
        0.071 * stature + stance.elevation * move,
        0.018 * stature + stance.forward * move + sign * 0.044 * rest
      )
      const joint = bones[i ? 'thigh_r' : 'thigh_l'].position
      const dz = ankle.z - pelvis.position.z - joint.z
      pelvis.position.y = Math.min(
        pelvis.position.y,
        ankle.y + Math.sqrt(Math.max(0.1, (0.855 * stature) ** 2 - dz * dz)) - joint.y
      )
    }
    for (let i = 0; i < 2; i++) {
      legs[i](pelvis, ankles[i], poses[i].pitch * move)
      arms[i](i ? swing : -swing, move, running, torso)
    }
  }
}

// Project embroidered stripes in the garment's bind coordinates so the
// marks bend with the cloth and never float over the moving shoulder.
function teamKit(material, index) {
  const upper = new T.Color([0xdce3ed, 0x9ad4e5, 0xf15d30, 0x535e70][index])
  const bib = new T.Color([0x536480, 0x505061, 0x393942, 0x6f7e86][index])
  const trim = new T.Color(index === 2 ? 0xf8e6cc : 0xff5624)
  material.onBeforeCompile = shader => {
    shader.uniforms.crewShirt = { value: upper }
    shader.uniforms.crewBib = { value: bib }
    shader.uniforms.crewTrim = { value: trim }
    shader.uniforms.crewScale = { value: index % 2 ? 0.882 : 1 }
    shader.vertexShader =
      'varying vec3 crewLocal;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncrewLocal=position;')
    shader.fragmentShader =
      'varying vec3 crewLocal; uniform vec3 crewShirt,crewBib,crewTrim; uniform float crewScale;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
     vec3 p=crewLocal/crewScale;
     vec3 texel=diffuseColor.rgb;
     float lum=dot(texel,vec3(.26,.58,.16));
     float denim=smoothstep(.03,.16,texel.b-texel.r);
     vec3 fabric=mix(texel*crewShirt,lum*crewBib*1.85,denim);
     float cuff=1.-smoothstep(.004,.008,abs(p.y-1.304));
     if(abs(p.x)>.202) fabric=mix(fabric,crewTrim*lum,cuff*.95);
     float y=p.z>0.?1.158:1.285;
     vec2 mark=vec2(p.x*(p.z>0.?-1.:1.),p.y-y);
     mark.x -= mark.y*.4;
     float stripe=abs(mod(mark.x+.013,.026)-.013);
     if(abs(mark.x)<.037 && abs(mark.y)<.022) fabric=mix(fabric,crewTrim*(.84+lum*.5),1.-smoothstep(.006,.009,stripe));
     diffuseColor.rgb=fabric;`
      )
  }
}

// All accessories are parented to the head, with separate cushioned ear
// cups, hard shells, hinged supports and a flexible microphone boom.
function pitRadio(head, small) {
  const hardware = new T.Group()
  hardware.scale.setScalar(small ? 0.91 : 1)
  hardware.position.set(0, 0, -0.028)
  head.add(hardware)
  const graphite = new T.MeshStandardMaterial({ color: 0x171a20, roughness: 0.62 })
  const shell = new T.MeshStandardMaterial({ color: 0xe74c1f, roughness: 0.32, metalness: 0.2 })
  const steel = new T.MeshStandardMaterial({ color: 0xa6b1bd, roughness: 0.31, metalness: 0.68 })
  const form = new T.SphereGeometry(1, 18, 12)
  function add(geometry, material) {
    const m = new T.Mesh(geometry, material)
    hardware.add(m)
    m.castShadow = true
    return m
  }
  function pad(x, y, z, a, b, c, m) {
    const part = add(form, m)
    part.position.set(x, y, z)
    part.scale.set(a, b, c)
    return part
  }
  function wire(points, radius, material) {
    const curve = new T.CatmullRomCurve3(points.map(q => vec(...q)))
    add(new T.TubeGeometry(curve, 18, radius, 7, false), material)
  }
  wire(
    [
      [-0.095, 0.04, 0],
      [-0.096, 0.136, 0],
      [0, 0.187, 0],
      [0.096, 0.136, 0],
      [0.095, 0.04, 0]
    ],
    0.011,
    graphite
  )
  for (const side of [-1, 1]) {
    pad(side * 0.085, 0.035, 0, 0.021, 0.055, 0.046, graphite)
    pad(side * 0.103, 0.035, 0, 0.019, 0.049, 0.041, shell)
    pad(side * 0.116, 0.035, 0, 0.01, 0.032, 0.029, graphite)
    pad(side * 0.124, 0.035, 0, 0.004, 0.009, 0.009, steel)
    wire(
      [
        [side * 0.095, 0.108, 0],
        [side * 0.119, 0.089, 0],
        [side * 0.125, 0.044, 0]
      ],
      0.003,
      steel
    )
  }
  wire(
    [
      [0.116, 0.021, 0.014],
      [0.097, -0.005, 0.063],
      [0.056, -0.025, 0.11],
      [0.015, -0.026, 0.131]
    ],
    0.003,
    graphite
  )
  pad(0.014, -0.026, 0.13, 0.015, 0.009, 0.009, graphite)
  return () => {
    const geometry = new Set()
    hardware.traverse(o => {
      if (o.geometry) geometry.add(o.geometry)
    })
    for (const g of geometry) g.dispose()
    for (const m of [shell, graphite, steel]) m.dispose()
  }
}

export function createCrew(asset, index) {
  const skin = clone(asset.scene)
  const mats = new Set(),
    skeletons = new Set()
  const variant = index >= 2
  skin.traverse(o => {
    o.userData.reused = true
    if (!o.isSkinnedMesh) return
    o.castShadow = o.receiveShadow = true
    o.frustumCulled = false
    skeletons.add(o.skeleton)
    const m = (o.material = o.material.clone())
    mats.add(m)
    if (m.name === 'Uniform') teamKit(m, index)
    if (m.name === 'Boots') m.color.setHex(0x705850)
    if (m.name === 'Hair') m.color.setHex(variant ? 0x241610 : 0x58342b)
    if (m.name === 'Skin' && variant) m.color.setHex(0xa97455)
  })
  const removeRadio = variant ? pitRadio(skin.getObjectByName('head'), index % 2) : null
  const update = animateCrew(skin)
  if (index % 2) skin.scale.setScalar(1.055)
  update(0, 0, 0)
  return {
    skin,
    update,
    dispose() {
      removeRadio?.()
      for (const s of skeletons) s.dispose()
      for (const m of mats) m.dispose()
    }
  }
}
