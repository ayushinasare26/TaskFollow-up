"use client"

import { useRef } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import { Float, RoundedBox, Text, MeshDistortMaterial } from "@react-three/drei"
import * as THREE from "three"

function DashboardMockup() {
  const groupRef = useRef<THREE.Group>(null)

  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.3) * 0.15
      groupRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.2) * 0.05
    }
  })

  return (
    <Float speed={1} rotationIntensity={0.1} floatIntensity={0.3}>
      <group ref={groupRef} position={[0, 0, 0]}>
        {/* Main screen */}
        <RoundedBox args={[4.5, 3, 0.08]} radius={0.12} position={[0, 0, 0]}>
          <meshPhysicalMaterial
            color="#111111"
            roughness={0.05}
            metalness={0.9}
            clearcoat={1}
            clearcoatRoughness={0.05}
          />
        </RoundedBox>

        {/* Screen surface */}
        <RoundedBox args={[4.2, 2.7, 0.01]} radius={0.08} position={[0, 0, 0.05]}>
          <meshPhysicalMaterial
            color="#0a0a1a"
            roughness={0.1}
            metalness={0.1}
            emissive="#050520"
            emissiveIntensity={0.5}
          />
        </RoundedBox>

        {/* Sidebar */}
        <RoundedBox args={[0.8, 2.5, 0.01]} radius={0.04} position={[-1.65, 0, 0.06]}>
          <meshPhysicalMaterial color="#111133" roughness={0.3} emissive="#0a0a2a" emissiveIntensity={0.3} />
        </RoundedBox>

        {/* Sidebar items */}
        {[-0.8, -0.4, 0, 0.4, 0.8].map((y, i) => (
          <RoundedBox key={i} args={[0.5, 0.15, 0.005]} radius={0.03} position={[-1.65, y, 0.07]}>
            <meshPhysicalMaterial
              color={i === 0 ? "#2997ff" : "#222244"}
              roughness={0.3}
              emissive={i === 0 ? "#2997ff" : "#111122"}
              emissiveIntensity={i === 0 ? 0.5 : 0.1}
            />
          </RoundedBox>
        ))}

        {/* Header bar */}
        <RoundedBox args={[3.2, 0.3, 0.01]} radius={0.04} position={[0.45, 1.15, 0.06]}>
          <meshPhysicalMaterial color="#111133" roughness={0.3} emissive="#0a0a2a" emissiveIntensity={0.2} />
        </RoundedBox>

        {/* Kanban columns */}
        {[
          { x: -0.4, color: "#2997ff", label: "Todo", cards: 3 },
          { x: 0.8, color: "#f59e0b", label: "In Progress", cards: 2 },
          { x: 2.0, color: "#10b981", label: "Done", cards: 2 },
        ].map((col, ci) => (
          <group key={ci}>
            {/* Column header */}
            <RoundedBox args={[1.0, 0.2, 0.005]} radius={0.03} position={[col.x, 0.8, 0.07]}>
              <meshPhysicalMaterial
                color={col.color}
                roughness={0.3}
                emissive={col.color}
                emissiveIntensity={0.3}
                transparent
                opacity={0.8}
              />
            </RoundedBox>

            {/* Task cards */}
            {Array.from({ length: col.cards }).map((_, i) => (
              <RoundedBox
                key={i}
                args={[0.95, 0.35, 0.008]}
                radius={0.04}
                position={[col.x, 0.35 - i * 0.45, 0.07]}
              >
                <meshPhysicalMaterial
                  color="#1a1a3a"
                  roughness={0.2}
                  emissive="#0f0f2f"
                  emissiveIntensity={0.2}
                  clearcoat={0.5}
                />
              </RoundedBox>
            ))}

            {/* Priority dots on cards */}
            {Array.from({ length: col.cards }).map((_, i) => (
              <mesh key={`dot-${i}`} position={[col.x - 0.35, 0.42 - i * 0.45, 0.08]}>
                <circleGeometry args={[0.03, 16]} />
                <meshBasicMaterial color={col.color} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Floating notification badge */}
        <Float speed={3} rotationIntensity={0} floatIntensity={0.5}>
          <mesh position={[2.4, 1.6, 0.2]}>
            <sphereGeometry args={[0.12, 16, 16]} />
            <meshPhysicalMaterial
              color="#ef4444"
              emissive="#ef4444"
              emissiveIntensity={0.8}
              roughness={0.2}
            />
          </mesh>
        </Float>
      </group>
    </Float>
  )
}

function BackgroundGlow() {
  return (
    <>
      <mesh position={[0, 0, -3]}>
        <planeGeometry args={[15, 15]} />
        <meshBasicMaterial color="#020210" />
      </mesh>
      <mesh position={[-2, -1, -2]}>
        <sphereGeometry args={[2, 32, 32]} />
        <MeshDistortMaterial
          color="#2997ff"
          transparent
          opacity={0.05}
          distort={0.4}
          speed={1}
        />
      </mesh>
      <mesh position={[2, 1, -2]}>
        <sphereGeometry args={[1.5, 32, 32]} />
        <MeshDistortMaterial
          color="#5ac8fa"
          transparent
          opacity={0.04}
          distort={0.3}
          speed={1.5}
        />
      </mesh>
    </>
  )
}

export function FeatureScene() {
  return (
    <div className="w-full h-[500px] md:h-[600px]">
      <Canvas
        camera={{ position: [0, 0, 5], fov: 50 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        style={{ background: "transparent" }}
      >
        <ambientLight intensity={0.2} />
        <directionalLight position={[5, 5, 5]} intensity={0.6} />
        <pointLight position={[-3, 2, 4]} intensity={0.4} color="#2997ff" />
        <pointLight position={[3, -2, 2]} intensity={0.3} color="#5ac8fa" />
        <DashboardMockup />
        <BackgroundGlow />
      </Canvas>
    </div>
  )
}
