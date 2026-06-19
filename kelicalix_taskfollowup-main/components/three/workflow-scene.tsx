"use client"

import { useRef, useMemo } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import { Float, RoundedBox, Sphere } from "@react-three/drei"
import * as THREE from "three"

function ConnectionLine({ start, end, color }: {
  start: [number, number, number]
  end: [number, number, number]
  color: string
}) {
  const lineRef = useRef<THREE.Line>(null)
  const points = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(...start),
      new THREE.Vector3(
        (start[0] + end[0]) / 2,
        (start[1] + end[1]) / 2 + 0.5,
        (start[2] + end[2]) / 2
      ),
      new THREE.Vector3(...end)
    )
    return curve.getPoints(30)
  }, [start, end])

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints(points)
    return geo
  }, [points])

  return (
    <primitive ref={lineRef} object={new THREE.Line(geometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.4 }))} />
  )
}

function TravelingOrb({ start, end, color, speed, delay }: {
  start: [number, number, number]
  end: [number, number, number]
  color: string
  speed: number
  delay: number
}) {
  const meshRef = useRef<THREE.Mesh>(null)
  const curve = useMemo(() => {
    return new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(...start),
      new THREE.Vector3(
        (start[0] + end[0]) / 2,
        (start[1] + end[1]) / 2 + 0.5,
        (start[2] + end[2]) / 2
      ),
      new THREE.Vector3(...end)
    )
  }, [start, end])

  useFrame((state) => {
    if (meshRef.current) {
      const t = ((state.clock.elapsedTime * speed + delay) % 3) / 3
      const point = curve.getPoint(t)
      meshRef.current.position.copy(point)
    }
  })

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[0.06, 12, 12]} />
      <meshPhysicalMaterial
        color={color}
        emissive={color}
        emissiveIntensity={1.5}
        roughness={0.1}
      />
    </mesh>
  )
}

function WorkflowNode({ position, color, label, icon }: {
  position: [number, number, number]
  color: string
  label: string
  icon: string
}) {
  const groupRef = useRef<THREE.Group>(null)

  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 0.5 + position[0]) * 0.08
    }
  })

  return (
    <Float speed={1.5} rotationIntensity={0.05} floatIntensity={0.2}>
      <group ref={groupRef} position={position}>
        {/* Node background */}
        <RoundedBox args={[1.4, 0.9, 0.06]} radius={0.1}>
          <meshPhysicalMaterial
            color="#0a0a1a"
            roughness={0.1}
            metalness={0.5}
            clearcoat={1}
            clearcoatRoughness={0.1}
          />
        </RoundedBox>

        {/* Color accent bar */}
        <RoundedBox args={[1.3, 0.06, 0.005]} radius={0.02} position={[0, 0.35, 0.035]}>
          <meshPhysicalMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.6}
            roughness={0.2}
          />
        </RoundedBox>

        {/* Icon circle */}
        <mesh position={[0, 0.05, 0.04]}>
          <circleGeometry args={[0.18, 24]} />
          <meshPhysicalMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.3}
            transparent
            opacity={0.2}
          />
        </mesh>

        {/* Inner icon dot */}
        <mesh position={[0, 0.05, 0.045]}>
          <circleGeometry args={[0.08, 16]} />
          <meshPhysicalMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.8}
          />
        </mesh>

        {/* Label bar */}
        <RoundedBox args={[0.8, 0.1, 0.005]} radius={0.02} position={[0, -0.2, 0.035]}>
          <meshPhysicalMaterial
            color="#1a1a3a"
            roughness={0.3}
          />
        </RoundedBox>
      </group>
    </Float>
  )
}

function WorkflowContent() {
  const nodes: { pos: [number, number, number]; color: string; label: string; icon: string }[] = [
    { pos: [-3, 0.5, 0], color: "#2997ff", label: "Create", icon: "+" },
    { pos: [-1, -0.3, 0.3], color: "#f59e0b", label: "Assign", icon: "→" },
    { pos: [1, 0.5, 0], color: "#8b5cf6", label: "Track", icon: "◉" },
    { pos: [3, -0.3, 0.3], color: "#10b981", label: "Complete", icon: "✓" },
  ]

  const connections: { start: [number, number, number]; end: [number, number, number]; color: string }[] = [
    { start: [-2.2, 0.5, 0], end: [-1.8, -0.3, 0.3], color: "#2997ff" },
    { start: [-0.2, -0.3, 0.3], end: [0.2, 0.5, 0], color: "#f59e0b" },
    { start: [1.8, 0.5, 0], end: [2.2, -0.3, 0.3], color: "#8b5cf6" },
  ]

  return (
    <>
      <ambientLight intensity={0.25} />
      <directionalLight position={[5, 5, 5]} intensity={0.5} />
      <pointLight position={[0, 2, 3]} intensity={0.4} color="#2997ff" />
      <pointLight position={[0, -2, 3]} intensity={0.3} color="#5ac8fa" />

      {nodes.map((node, i) => (
        <WorkflowNode key={i} position={node.pos} color={node.color} label={node.label} icon={node.icon} />
      ))}

      {connections.map((conn, i) => (
        <ConnectionLine key={i} start={conn.start} end={conn.end} color={conn.color} />
      ))}

      {connections.map((conn, i) => (
        <TravelingOrb
          key={`orb-${i}`}
          start={conn.start}
          end={conn.end}
          color={conn.color}
          speed={0.4}
          delay={i * 1.2}
        />
      ))}
    </>
  )
}

export function WorkflowScene() {
  return (
    <div className="w-full h-[350px] md:h-[400px]">
      <Canvas
        camera={{ position: [0, 0, 6], fov: 45 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        style={{ background: "transparent" }}
      >
        <WorkflowContent />
      </Canvas>
    </div>
  )
}
