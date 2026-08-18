import React, { useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Grid, Html, Float } from "@react-three/drei";

// ==================================================
// INDIVIDUAL MACHINE CELL IN THE FACTORY
// ==================================================
function MachineCell({ id, position, status, selected, onSelect }) {
  const rotorRef = useRef();
  const isAnomaly = status === "ANOMALY";
  const themeColor = isAnomaly ? "#ff0055" : "#00f3ff";

  // Spin inner core animation
  useFrame((_, delta) => {
    if (rotorRef.current) {
      rotorRef.current.rotation.y += delta * (isAnomaly ? 3 : 1);
    }
  });

  return (
    <group position={position} onClick={() => onSelect(id)}>
      {/* Selection Glow Cylinder */}
      {selected && (
        <mesh position={[0, 0.05, 0]}>
          <ringGeometry args={[1.2, 1.3, 32]} />
          <meshBasicMaterial color={themeColor} side={2} />
        </mesh>
      )}

      {/* Machine Heavy Base */}
      <mesh position={[0, 0.25, 0]}>
        <boxGeometry args={[2, 0.5, 2]} />
        <meshStandardMaterial color="#121824" metalness={0.8} roughness={0.2} />
      </mesh>

      {/* Main Machine Housing */}
      <mesh position={[0, 1, 0]}>
        <boxGeometry args={[1.4, 1, 1.4]} />
        <meshStandardMaterial color="#1a2335" metalness={0.9} roughness={0.3} />
      </mesh>

      {/* Rotating Turbine Core */}
      <group ref={rotorRef} position={[0, 1.8, 0]}>
        <mesh>
          <cylinderGeometry args={[0.4, 0.4, 0.6, 16]} />
          <meshStandardMaterial color="#2d3b54" metalness={0.9} />
        </mesh>
        {[0, 90, 180, 270].map((angle, i) => (
          <mesh key={i} rotation={[0, (angle * Math.PI) / 180, 0]} position={[0, 0, 0]}>
            <boxGeometry args={[1.2, 0.08, 0.15]} />
            <meshStandardMaterial color="#3d4f70" metalness={0.8} />
          </mesh>
        ))}
      </group>

      {/* Status Warning Light */}
      <mesh position={[0, 2.3, 0]}>
        <sphereGeometry args={[0.15, 16, 16]} />
        <meshStandardMaterial
          color={themeColor}
          emissive={themeColor}
          emissiveIntensity={isAnomaly ? 3 : 1}
        />
      </mesh>

      {/* Floating 3D HUD Label above Machine */}
      <Html position={[0, 2.8, 0]} center distanceFactor={15}>
        <div
          style={{
            background: "rgba(6, 8, 13, 0.85)",
            border: `1px solid ${selected ? themeColor : "#25324d"}`,
            color: selected ? themeColor : "#aeb7c8",
            padding: "4px 8px",
            borderRadius: "4px",
            fontSize: "10px",
            fontWeight: "bold",
            letterSpacing: "1px",
            cursor: "pointer",
            whiteSpace: "nowrap",
            boxShadow: selected ? `0 0 10px ${themeColor}66` : "none",
            userSelect: "none",
          }}
        >
          UNIT-{id} · {status}
        </div>
      </Html>
    </group>
  );
}

// ==================================================
// CONVEYOR BELT SYSTEM
// ==================================================
function ConveyorBelt({ start, end }) {
  const crateRef = useRef();

  useFrame(({ clock }) => {
    const t = (clock.getElapsedTime() * 0.3) % 1;
    if (crateRef.current) {
      crateRef.current.position.x = start[0] + (end[0] - start[0]) * t;
      crateRef.current.position.z = start[2] + (end[2] - start[2]) * t;
    }
  });

  return (
    <group>
      {/* Conveyor Track */}
      <mesh position={[(start[0] + end[0]) / 2, 0.1, (start[2] + end[2]) / 2]}>
        <boxGeometry args={[Math.abs(end[0] - start[0]) || 0.4, 0.1, Math.abs(end[2] - start[2]) || 0.4]} />
        <meshStandardMaterial color="#0e131d" metalness={0.5} />
      </mesh>

      {/* Moving Cargo Crate */}
      <mesh ref={crateRef} position={[start[0], 0.3, start[2]]}>
        <boxGeometry args={[0.3, 0.3, 0.3]} />
        <meshStandardMaterial color="#00f3ff" wireframe />
      </mesh>
    </group>
  );
}

// ==================================================
// OVERHEAD INDUSTRIAL STRUCTURE (Gantry & Pillars)
// ==================================================
function FactoryStructure() {
  return (
    <group>
      {/* Structural Corner Pillars */}
      {[
        [-8, -8],
        [8, -8],
        [-8, 8],
        [8, 8],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 3, z]}>
          <boxGeometry args={[0.4, 6, 0.4]} />
          <meshStandardMaterial color="#161e2e" metalness={0.8} />
        </mesh>
      ))}

      {/* Overhead Gantry Beams */}
      <mesh position={[0, 6, -8]}>
        <boxGeometry args={[16.4, 0.3, 0.4]} />
        <meshStandardMaterial color="#1d273b" />
      </mesh>
      <mesh position={[0, 6, 8]}>
        <boxGeometry args={[16.4, 0.3, 0.4]} />
        <meshStandardMaterial color="#1d273b" />
      </mesh>
    </group>
  );
}

// ==================================================
// MAIN 3D FACTORY SCENE
// ==================================================
export default function Factory3D({ machines, selectedMachineId, onSelectMachine }) {
  // Map machine data to 3D layout coordinates
  const layoutPositions = [
    [-4, 0, -3],
    [0, 0, -3],
    [4, 0, -3],
    [-4, 0, 3],
    [0, 0, 3],
    [4, 0, 3],
  ];

  return (
    <div style={{ width: "100%", height: "350px", background: "#04060a", borderRadius: "8px", overflow: "hidden" }}>
      <Canvas camera={{ position: [0, 8, 12], fov: 45 }}>
        {/* Lighting setup */}
        <ambientLight intensity={0.5} />
        <directionalLight position={[10, 15, 10]} intensity={1.2} />
        <pointLight position={[0, 5, 0]} color="#00f3ff" intensity={1} />

        {/* Industrial Cyber Grid Floor */}
        <Grid
          position={[0, 0, 0]}
          args={[20, 20]}
          cellSize={1}
          cellThickness={1}
          cellColor="#1a2538"
          sectionSize={5}
          sectionThickness={1.5}
          sectionColor="#00f3ff"
          fadeDistance={25}
        />

        {/* Facility Architecture */}
        <FactoryStructure />

        {/* Conveyor Lines between cells */}
        <ConveyorBelt start={[-4, 0, -3]} end={[0, 0, -3]} />
        <ConveyorBelt start={[0, 0, -3]} end={[4, 0, -3]} />
        <ConveyorBelt start={[-4, 0, 3]} end={[0, 0, 3]} />

        {/* Render Machine Cells */}
        {machines.map((machine, index) => (
          <MachineCell
            key={machine.machine_id}
            id={machine.machine_id}
            position={layoutPositions[index % layoutPositions.length]}
            status={machine.status}
            selected={selectedMachineId === machine.machine_id}
            onSelect={onSelectMachine}
          />
        ))}

        {/* Camera Control */}
        <OrbitControls
          enablePan={true}
          enableZoom={true}
          maxPolarAngle={Math.PI / 2.1}
          minDistance={5}
          maxDistance={22}
        />
      </Canvas>
    </div>
  );
}