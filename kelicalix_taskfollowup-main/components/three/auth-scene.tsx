"use client"

import { useRef, useMemo } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import { Float, MeshDistortMaterial, Sphere } from "@react-three/drei"
import * as THREE from "three"

function AuthParticles() {
  const count = 120
  const mesh = useRef<THREE.Points>(null)

  const particles = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 16
      positions[i * 3 + 1] = (Math.random() - 0.5) * 16
      positions[i * 3 + 2] = (Math.random() - 0.5) * 16
      const t = Math.random()
      colors[i * 3] = 0.16 + t * 0.6
      colors[i * 3 + 1] = 0.59 + t * 0.4
      colors[i * 3 + 2] = 1.0
    }
    return { positions, colors }
  }, [])

  useFrame((state) => {
    if (mesh.current) {
      mesh.current.rotation.y = state.clock.elapsedTime * 0.015
      mesh.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.008) * 0.08
    }
  })

  return (
    <points ref={mesh}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={particles.positions} itemSize={3} />
        <bufferAttribute attach="attributes-color" count={count} array={particles.colors} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial size={0.035} vertexColors transparent opacity={0.5} sizeAttenuation />
    </points>
  )
}

function FloatingOrb({ position, color, size, speed }: {
  position: [number, number, number]
  color: string
  size: number
  speed: number
}) {
  const meshRef = useRef<THREE.Mesh>(null)

  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * speed) * 0.4
      meshRef.current.position.x = position[0] + Math.cos(state.clock.elapsedTime * speed * 0.7) * 0.2
      meshRef.current.rotation.y = state.clock.elapsedTime * 0.1
    }
  })

  return (
    <Float speed={1.2} rotationIntensity={0.2} floatIntensity={0.5}>
      <Sphere ref={meshRef} args={[size, 32, 32]} position={position}>
        <MeshDistortMaterial
          color={color}
          roughness={0.15}
          metalness={0.8}
          distort={0.25}
          speed={1.5}
          transparent
          opacity={0.6}
        />
      </Sphere>
    </Float>
  )
}

function GlowRing({ radius, speed, color }: { radius: number; speed: number; color: string }) {
  const ringRef = useRef<THREE.Mesh>(null)

  useFrame((state) => {
    if (ringRef.current) {
      ringRef.current.rotation.x = Math.PI / 2 + Math.sin(state.clock.elapsedTime * speed * 0.5) * 0.2
      ringRef.current.rotation.z = state.clock.elapsedTime * speed
    }
  })

  return (
    <mesh ref={ringRef}>
      <torusGeometry args={[radius, 0.008, 16, 100]} />
      <meshPhysicalMaterial color={color} roughness={0.2} metalness={0.6} transparent opacity={0.2} />
    </mesh>
  )
}

function AuthSceneContent() {
  return (
    <>
      <ambientLight intensity={0.2} />
      <directionalLight position={[5, 5, 5]} intensity={0.5} color="#ffffff" />
      <pointLight position={[-3, 2, 4]} intensity={0.4} color="#2997ff" />
      <pointLight position={[3, -2, -4]} intensity={0.2} color="#5ac8fa" />

      <FloatingOrb position={[-2, 0.5, -1]} color="#2997ff" size={0.8} speed={0.6} />
      <FloatingOrb position={[2.5, -0.8, -2]} color="#5ac8fa" size={0.5} speed={0.8} />
      <FloatingOrb position={[0, 1.5, -3]} color="#0071e3" size={0.35} speed={1.0} />
      <FloatingOrb position={[-1.5, -1.5, -1.5]} color="#34d399" size={0.25} speed={0.9} />

      <GlowRing radius={3} speed={0.08} color="#2997ff" />
      <GlowRing radius={3.5} speed={-0.06} color="#5ac8fa" />

      <AuthParticles />
    </>
  )
}

export function AuthScene() {
  return (
    <div className="absolute inset-0 z-0">
      <Canvas
        camera={{ position: [0, 0, 6], fov: 45 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        style={{ background: "transparent" }}
      >
        <AuthSceneContent />
      </Canvas>
    </div>
  )
}
