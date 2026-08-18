import React, { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Grid, Html, Float } from "@react-three/drei";

// ==================================================
// INDIVIDUAL CHEMICAL PLANT UNIT (Reactor, Stripper, etc.)
// ==================================================
function UnitVessel({ title, position, scale = [1, 1, 1], type = "cylinder", color = "#1e293b", isAnomaly, metricLabel, metricValue }) {
  const glowColor = isAnomaly ? "#ff0055" : "#00f3ff";

  return (
    <group position={position}>
      {/* Vessel Body */}
      {type === "reactor" && (
        <group>
          {/* Main Reactor Body */}
          <mesh position={[0, 1.5, 0]}>
            <cylinderGeometry args={[1, 1, 2.2, 32]} />
            <meshStandardMaterial color={color} metalness={0.8} roughness={0.2} />
          </mesh>
          {/* Reactor Top & Bottom Domes */}
          <mesh position={[0, 2.6, 0]}>
            <sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#334155" metalness={0.9} />
          </mesh>
          <mesh position={[0, 0.4, 0]} rotation={[Math.PI, 0, 0]}>
            <sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#334155" metalness={0.9} />
          </mesh>
        </group>
      )}

      {type === "stripper" && (
        /* Tall Column for Stripper Unit */
        <mesh position={[0, 2.2, 0]}>
          <cylinderGeometry args={[0.7, 0.7, 4, 32]} />
          <meshStandardMaterial color="#111827" metalness={0.85} roughness={0.15} />
        </mesh>
      )}

      {type === "separator" && (
        /* Separation Drum */
        <mesh position={[0, 1.2, 0]}>
          <cylinderGeometry args={[0.9, 0.9, 1.8, 32]} />
          <meshStandardMaterial color="#1e293b" metalness={0.8} />
        </mesh>
      )}

      {type === "compressor" && (
        /* Centrifugal Compressor Casing */
        <mesh position={[0, 0.8, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.7, 0.9, 1.6, 32]} />
          <meshStandardMaterial color="#334155" metalness={0.9} />
        </mesh>
      )}

      {/* Support Legs */}
      {[-0.6, 0.6].map((x, i) => (
        <mesh key={i} position={[x, 0.2, 0]}>
          <boxGeometry args={[0.15, 0.4, 0.15]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
      ))}

      {/* Telemetry Status Ring */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.1, 1.25, 32]} />
        <meshBasicMaterial color={glowColor} side={2} />
      </mesh>

      {/* Sensor Beacon */}
      <mesh position={[0, type === "stripper" ? 4.4 : 2.8, 0]}>
        <sphereGeometry args={[0.15, 16, 16]} />
        <meshStandardMaterial color={glowColor} emissive={glowColor} emissiveIntensity={isAnomaly ? 3 : 1} />
      </mesh>

      {/* 3D Floating HUD Tag */}
      <Html position={[0, type === "stripper" ? 4.9 : 3.3, 0]} center distanceFactor={16}>
        <div style={{
          background: "rgba(6, 9, 15, 0.9)",
          border: `1px solid ${glowColor}`,
          color: "#fff",
          padding: "4px 8px",
          borderRadius: "4px",
          fontSize: "10px",
          fontWeight: "bold",
          fontFamily: "monospace",
          whiteSpace: "nowrap",
          boxShadow: `0 0 10px ${glowColor}44`
        }}>
          <div>{title}</div>
          {metricLabel && (
            <div style={{ color: glowColor, fontSize: "9px", marginTop: "2px" }}>
              {metricLabel}: {metricValue !== undefined ? Number(metricValue).toFixed(2) : "N/A"}
            </div>
          )}
        </div>
      </Html>
    </group>
  );
}

// ==================================================
// INTERCONNECTING PIPING NETWORK
// ==================================================
function Pipe({ start, end, color = "#3b82f6" }) {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const dz = end[2] - start[2];
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz);

  return (
    <mesh
      position={[(start[0] + end[0]) / 2, (start[1] + end[1]) / 2, (start[2] + end[2]) / 2]}
      rotation={[0, Math.atan2(dx, dz), Math.asin(dy / (len || 1))]}
    >
      <cylinderGeometry args={[0.08, 0.08, len, 16]} />
      <meshStandardMaterial color={color} metalness={0.9} roughness={0.1} />
    </mesh>
  );
}

// ==================================================
// MAIN TEP 3D PLANT VIEWPORT
// ==================================================
export default function TEPPlant3D({ sensorData = {}, isAnomaly = false }) {
  return (
    <div style={{ width: "100%", height: "360px", background: "#05070c", borderRadius: "8px", overflow: "hidden" }}>
      <Canvas camera={{ position: [0, 9, 14], fov: 45 }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[10, 15, 10]} intensity={1.2} />
        <pointLight position={[0, 6, 0]} color="#00f3ff" intensity={1.5} />

        {/* Industrial Grid Floor */}
        <Grid
          position={[0, 0, 0]}
          args={[22, 22]}
          cellSize={1}
          cellThickness={1}
          cellColor="#1e293b"
          sectionSize={5}
          sectionThickness={1.5}
          sectionColor="#00f3ff"
          fadeDistance={25}
        />

        {/* --- TEP 5-UNIT OPERATIONS --- */}

        {/* Unit 1: A/C Feed Reactor */}
        <UnitVessel
          title="REACTOR (UNIT 1)"
          type="reactor"
          position={[-6, 0, -2]}
          isAnomaly={isAnomaly}
          metricLabel="xmeas_9 (Temp)"
          metricValue={sensorData["xmeas_9"]}
        />

        {/* Unit 2: Condenser */}
        <UnitVessel
          title="CONDENSER (UNIT 2)"
          type="separator"
          position={[-2, 0, -4]}
          isAnomaly={isAnomaly}
          metricLabel="xmeas_11 (Cooling)"
          metricValue={sensorData["xmeas_11"]}
        />

        {/* Unit 3: Vapor-Liquid Separator */}
        <UnitVessel
          title="SEPARATOR (UNIT 3)"
          type="separator"
          position={[2, 0, -2]}
          isAnomaly={isAnomaly}
          metricLabel="xmeas_12 (Level)"
          metricValue={sensorData["xmeas_12"]}
        />

        {/* Unit 4: Recycle Compressor */}
        <UnitVessel
          title="COMPRESSOR (UNIT 4)"
          type="compressor"
          position={[-2, 0, 2]}
          isAnomaly={isAnomaly}
          metricLabel="xmeas_20 (Work)"
          metricValue={sensorData["xmeas_20"]}
        />

        {/* Unit 5: Product Stripper Column */}
        <UnitVessel
          title="STRIPPER (UNIT 5)"
          type="stripper"
          position={[6, 0, 1]}
          isAnomaly={isAnomaly}
          metricLabel="xmeas_15 (Level)"
          metricValue={sensorData["xmeas_15"]}
        />

        {/* --- PROCESS PIPING CONNECTIONS --- */}
        <Pipe start={[-6, 1.8, -2]} end={[-2, 1.2, -4]} /> {/* Reactor -> Condenser */}
        <Pipe start={[-2, 1.2, -4]} end={[2, 1.2, -2]} />  {/* Condenser -> Separator */}
        <Pipe start={[2, 1.8, -2]} end={[-2, 0.8, 2]} />   {/* Separator Vapor -> Compressor */}
        <Pipe start={[-2, 0.8, 2]} end={[-6, 1.2, -2]} />   {/* Compressor -> Reactor Recycle */}
        <Pipe start={[2, 0.6, -2]} end={[6, 1.8, 1]} />    {/* Separator Liquid -> Stripper */}

        <OrbitControls enablePan enableZoom maxPolarAngle={Math.PI / 2.05} minDistance={6} maxDistance={25} />
      </Canvas>
    </div>
  );
}