"use client"

import { useRef, useMemo } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import { Float, MeshDistortMaterial, MeshWobbleMaterial, Sphere, Box, RoundedBox } from "@react-three/drei"
import * as THREE from "three"

function ParticleField() {
  const count = 200
  const mesh = useRef<THREE.Points>(null)

  const particles = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 20
      positions[i * 3 + 1] = (Math.random() - 0.5) * 20
      positions[i * 3 + 2] = (Math.random() - 0.5) * 20
      // Blue-white palette
      const t = Math.random()
      colors[i * 3] = 0.16 + t * 0.6     // R
      colors[i * 3 + 1] = 0.59 + t * 0.4  // G
      colors[i * 3 + 2] = 1.0              // B
    }
    return { positions, colors }
  }, [])

  useFrame((state) => {
    if (mesh.current) {
      mesh.current.rotation.y = state.clock.elapsedTime * 0.02
      mesh.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.01) * 0.1
    }
  })

  return (
    <points ref={mesh}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={particles.positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-color"
          count={count}
          array={particles.colors}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.04}
        vertexColors
        transparent
        opacity={0.6}
        sizeAttenuation
      />
    </points>
  )
}

function GlowingSphere() {
  const meshRef = useRef<THREE.Mesh>(null)

  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.y = state.clock.elapsedTime * 0.15
      meshRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.2) * 0.1
    }
  })

  return (
    <Float speed={1.5} rotationIntensity={0.3} floatIntensity={0.8}>
      <Sphere ref={meshRef} args={[1.8, 64, 64]} position={[0, 0, 0]}>
        <MeshDistortMaterial
          color="#2997ff"
          roughness={0.1}
          metalness={0.8}
          distort={0.3}
          speed={2}
          transparent
          opacity={0.85}
        />
      </Sphere>
    </Float>
  )
}

function FloatingTaskCard({ position, rotation, color, delay }: {
  position: [number, number, number]
  rotation: [number, number, number]
  color: string
  delay: number
}) {
  const meshRef = useRef<THREE.Mesh>(null)

  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 0.8 + delay) * 0.15
      meshRef.current.rotation.x = rotation[0] + Math.sin(state.clock.elapsedTime * 0.3 + delay) * 0.05
      meshRef.current.rotation.y = rotation[1] + state.clock.elapsedTime * 0.1
    }
  })

  return (
    <RoundedBox
      ref={meshRef}
      args={[1.2, 0.8, 0.05]}
      radius={0.06}
      position={position}
      rotation={rotation}
      castShadow
    >
      <meshPhysicalMaterial
        color={color}
        roughness={0.15}
        metalness={0.1}
        transparent
        opacity={0.7}
        clearcoat={1}
        clearcoatRoughness={0.1}
      />
    </RoundedBox>
  )
}

function OrbitingRing({ radius, speed, color, thickness }: {
  radius: number
  speed: number
  color: string
  thickness: number
}) {
  const ringRef = useRef<THREE.Mesh>(null)

  useFrame((state) => {
    if (ringRef.current) {
      ringRef.current.rotation.x = Math.PI / 2 + Math.sin(state.clock.elapsedTime * speed * 0.5) * 0.3
      ringRef.current.rotation.z = state.clock.elapsedTime * speed
    }
  })

  return (
    <mesh ref={ringRef}>
      <torusGeometry args={[radius, thickness, 16, 100]} />
      <meshPhysicalMaterial
        color={color}
        roughness={0.2}
        metalness={0.6}
        transparent
        opacity={0.3}
      />
    </mesh>
  )
}

function SceneContent() {
  return (
    <>
      <ambientLight intensity={0.3} />
      <directionalLight position={[5, 5, 5]} intensity={0.8} color="#ffffff" />
      <pointLight position={[-3, 2, 4]} intensity={0.5} color="#2997ff" />
      <pointLight position={[3, -2, -4]} intensity={0.3} color="#5ac8fa" />

      <GlowingSphere />

      <OrbitingRing radius={2.8} speed={0.15} color="#2997ff" thickness={0.015} />
      <OrbitingRing radius={3.2} speed={-0.1} color="#5ac8fa" thickness={0.01} />
      <OrbitingRing radius={3.6} speed={0.08} color="#0071e3" thickness={0.012} />

      <FloatingTaskCard position={[-2.5, 1.2, 1]} rotation={[0.1, 0.3, 0]} color="#2997ff" delay={0} />
      <FloatingTaskCard position={[2.8, -0.5, 0.5]} rotation={[-0.1, -0.2, 0.05]} color="#5ac8fa" delay={1.5} />
      <FloatingTaskCard position={[-1.5, -1.5, 1.5]} rotation={[0.05, 0.4, -0.1]} color="#0071e3" delay={3} />
      <FloatingTaskCard position={[1.8, 1.8, -0.5]} rotation={[-0.05, -0.3, 0.1]} color="#34d399" delay={4.5} />

      <ParticleField />
    </>
  )
}

export function HeroScene() {
  return (
    <div className="absolute inset-0 z-0">
      <Canvas
        camera={{ position: [0, 0, 7], fov: 45 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        style={{ background: "transparent" }}
      >
        <SceneContent />
      </Canvas>
    </div>
  )
}
