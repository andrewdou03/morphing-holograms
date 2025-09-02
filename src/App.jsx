import * as React from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, extend, useThree } from '@react-three/fiber'
import { OrbitControls, shaderMaterial } from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import gsap from 'gsap'

// GLSL
import vert from './shaders/vertex.glsl'
import frag from './shaders/fragment.glsl'

/* ---------------------------------------------
   Hologram Morphing Points Material
---------------------------------------------- */
const HoloPointsMatImpl = shaderMaterial(
  {
    uTime: 0,
    uProgress: 0,
    uSize: 0.12, // tune base point size
    uResolution: new THREE.Vector2(1, 1),
    uColorA: new THREE.Color('#70c1ff'),
    uColorB: new THREE.Color('#00e5ff'),
    uStripeSpeed: 0.06,
    uStripeFreq: 35.0,
    uFresnelBoost: .7,
    uMinSizePx: 1.4,
    uAlphaMin: 0.06,   // barely-there base alpha
    uAlphaGain: 1.0, 
    uEdgeSoftness: 0.05,
    uGlitch: 0.08, // 0 = off
  },
  vert,
  frag
)
extend({ HoloPointsMatImpl })

const HoloPointsMaterial = React.forwardRef(function HoloPointsMaterial(props, forwardedRef) {
  const { size, gl } = useThree()
  const localRef = React.useRef()
  React.useImperativeHandle(forwardedRef, () => localRef.current, [])

  useFrame(({ clock }) => {
    const m = localRef.current
    if (!m) return
    m.uTime = clock.getElapsedTime()
    const pr = gl.getPixelRatio()
    m.uResolution.set(size.width * pr, size.height * pr)
  })

  return (
    <holoPointsMatImpl
      ref={localRef}
      transparent
      depthWrite={false}
      blending={THREE.AdditiveBlending}
      {...props}
    />
  )
})

/* ---------------------------------------------
   Helpers: build equal-length position buffers
---------------------------------------------- */
function attributeFromGeometry(geometry) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone()
  return g.getAttribute('position')
}

function padToCount(attr, targetCount) {
  const out = new Float32Array(targetCount * 3)
  const src = attr.array
  const count = attr.count
  for (let i = 0; i < targetCount; i++) {
    const i3 = i * 3
    if (i < count) {
      out[i3 + 0] = src[i3 + 0]
      out[i3 + 1] = src[i3 + 1]
      out[i3 + 2] = src[i3 + 2]
    } else {
      const r = Math.floor(Math.random() * count) * 3
      out[i3 + 0] = src[r + 0]
      out[i3 + 1] = src[r + 1]
      out[i3 + 2] = src[r + 2]
    }
  }
  return new THREE.Float32BufferAttribute(out, 3)
}

/* ---------------------------------------------
   Morphing Hologram Points
---------------------------------------------- */
function HoloMorphPoints() {
  const pointsRef = React.useRef()
  const geomRef = React.useRef()
  const matRef = React.useRef()
  const stateRef = React.useRef({ currentIndex: 0 })

  // Build a few shapes (swap these for GLTF later if you want)
  const positions = React.useMemo(() => {
    const posAttrs = [
      attributeFromGeometry(new THREE.SphereGeometry(1.2, 128, 128)),
      attributeFromGeometry(new THREE.TorusKnotGeometry(1.0, 0.35, 256, 32)),
      attributeFromGeometry(new THREE.BoxGeometry(1.8, 1.8, 1.8, 64, 64, 64)),
      attributeFromGeometry(new THREE.ConeGeometry(1.25, 2.0, 128, 32)),
    ]
    const maxCount = posAttrs.reduce((m, a) => Math.max(m, a.count), 0)
    const padded = posAttrs.map(a => padToCount(a, maxCount))
    const sizes = Float32Array.from({ length: maxCount }, () => Math.random())
    return { padded, sizes, maxCount }
  }, [])

  const geometry = React.useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', positions.padded[0])
    g.setAttribute('aPositionTarget', positions.padded[1])
    g.setAttribute('aSize', new THREE.BufferAttribute(positions.sizes, 1))
    return g
  }, [positions])

  React.useEffect(() => {
    if (pointsRef.current) geomRef.current = pointsRef.current.geometry
  }, [])

  const morphTo = React.useCallback((i) => {
    const geom = geomRef.current
    const mat = matRef.current
    if (!geom || !mat) return

    const s = stateRef.current
    geom.setAttribute('position', positions.padded[s.currentIndex])
    geom.setAttribute('aPositionTarget', positions.padded[i])
    geom.attributes.position.needsUpdate = true
    geom.attributes.aPositionTarget.needsUpdate = true

    gsap.killTweensOf(mat)
    mat.uProgress = 0
    gsap.to(mat, { uProgress: 1, duration: 2.6, ease: 'none' })

    s.currentIndex = i
  }, [positions])

  // Auto-cycle shapes
  React.useEffect(() => {
    const ids = [0, 1, 2, 3]
    let idx = 1
    const t = setInterval(() => {
      morphTo(ids[idx % ids.length])
      idx++
    }, 3500)
    return () => clearInterval(t)
  }, [morphTo])

  return (
    <points ref={pointsRef} geometry={geometry}>
      <HoloPointsMaterial ref={matRef} />
    </points>
  )
}

/* ---------------------------------------------
   App
---------------------------------------------- */
export default function App() {
  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', background: '#0f1220' }}>
      <Canvas camera={{ fov: 35, position: [0, 0, 8] }} gl={{ antialias: true }}>
        <color attach="background" args={['#0f1220']} />
        <HoloMorphPoints />
        <EffectComposer disableNormalPass>
          <Bloom intensity={0.3}
            luminanceThreshold={0.62}  // was ~0.72
            luminanceSmoothing={0.05} />
        </EffectComposer>
        <OrbitControls enableDamping makeDefault />
      </Canvas>
    </div>
  )
}
