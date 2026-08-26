import React, { useRef, useMemo, useState, useEffect } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Grid, Html, Float, ContactShadows } from "@react-three/drei";
import * as THREE from 'three';

// Small helper: map few Downs & Vogel names used in the scene
const DV_SENSOR_META = {
  xmeas_7: { name: 'Reactor Pressure', unit: 'kPa gauge' },
  xmeas_8: { name: 'Reactor Level', unit: '%' },
  xmeas_9: { name: 'Reactor Temperature', unit: '°C' },
  xmeas_11: { name: 'Product Separator Temperature', unit: '°C' },
  xmeas_12: { name: 'Product Separator Level', unit: '%' },
  xmeas_15: { name: 'Stripper Level', unit: '%' },
  xmeas_18: { name: 'Stripper Temperature', unit: '°C' },
  xmeas_19: { name: 'Stripper Steam Flow', unit: 'kg/hr' },
  xmeas_20: { name: 'Compressor Work', unit: 'kW' },
  xmeas_21: { name: 'Reactor Cooling Water Outlet Temperature', unit: '°C' },
  xmeas_22: { name: 'Separator Cooling Water Outlet Temperature', unit: '°C' },
  xmeas_5: { name: 'Recycle Flow (stream 8)', unit: 'kscmh' }
};

// ==================================================
// INDIVIDUAL CHEMICAL PLANT UNIT (Reactor, Stripper, etc.)
// Adds shadows, PBR tweaks, clickable inspect, and small dynamic animations
// ==================================================
function UnitVessel({ id, title, position, scale = [1, 1, 1], type = "cylinder", color = "#1e293b", isAnomaly, metricLabel, metricValue }) {
  const glowColor = isAnomaly ? "#ff6b81" : "#2dd4bf"; // amber/teal toned
  const groupRef = useRef();

  // compressor impeller animation
  const impellerRef = useRef();
  useFrame((state, delta) => {
    if (type === 'compressor' && impellerRef.current) {
      // rotate impeller based on metricValue (work) or a default speed
      const speed = (Number(metricValue) || 80) * 0.02;
      impellerRef.current.rotation.z += delta * speed;
    }
  });

  // small floating steam for stripper
  function StripperSteam() {
    const pRef = useRef([]);
    const t = useRef(Array.from({ length: 8 }, () => Math.random()));
    useFrame((_, delta) => {
      for (let i = 0; i < 8; i++) {
        t.current[i] = (t.current[i] + delta * (0.15 + i * 0.02)) % 1;
        const y = 2.8 + t.current[i] * 1.6;
        const x = (i - 4) * 0.05;
        const ref = pRef.current[i];
        if (ref) {
          ref.position.set(x, y, (Math.sin(t.current[i] * Math.PI * 2) * 0.02));
          ref.material.opacity = 0.25 + Math.sin(t.current[i] * Math.PI) * 0.15;
        }
      }
    });
    return (
      <group>
        {Array.from({ length: 8 }).map((_, i) => (
          <mesh key={i} ref={(el) => (pRef.current[i] = el)}>
            <sphereGeometry args={[0.06, 8, 8]} />
            <meshStandardMaterial color="#e6e6e6" transparent opacity={0.25} roughness={0.9} metalness={0} />
          </mesh>
        ))}
      </group>
    );
  }

  return (
    <group position={position} ref={groupRef}>
      {/* Vessel Body variations with cast/receive shadows and PBR materials */}
      {type === "reactor" && (
        <group>
          <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[1, 1, 2.2, 32]} />
            <meshStandardMaterial color={color} metalness={0.85} roughness={0.18} />
          </mesh>
          <mesh position={[0, 2.6, 0]} castShadow receiveShadow>
            <sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#374151" metalness={0.92} roughness={0.12} />
          </mesh>
          <mesh position={[0, 0.4, 0]} rotation={[Math.PI, 0, 0]} castShadow receiveShadow>
            <sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#374151" metalness={0.92} roughness={0.12} />
          </mesh>
        </group>
      )}

      {type === "stripper" && (
              <group>
                <mesh position={[0, 2.2, 0]} castShadow receiveShadow>
                  <cylinderGeometry args={[0.7, 0.7, 4, 48]} />
                  <meshStandardMaterial color="#0b1220" metalness={0.86} roughness={0.14} />
                </mesh>
                <StripperSteam />
              </group>
            )}

      {type === "separator" && (
        <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.9, 0.9, 1.8, 40]} />
          <meshStandardMaterial color="#111827" metalness={0.8} roughness={0.2} />
        </mesh>
      )}

      {type === "compressor" && (
        <group>
          <mesh position={[0, 0.8, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
            <cylinderGeometry args={[0.7, 0.9, 1.6, 40]} />
            <meshStandardMaterial color="#1f2937" metalness={0.95} roughness={0.08} />
          </mesh>

          {/* Impeller (visual) */}
          <group position={[0, 0.8, 0]} rotation={[0, 0, 0]}>
            <mesh ref={impellerRef} castShadow>
              <cylinderGeometry args={[0.48, 0.48, 0.06, 24]} />
              <meshStandardMaterial color="#d1d5db" metalness={0.9} roughness={0.2} />
            </mesh>
            {/* blades */}
            {Array.from({ length: 6 }).map((_, i) => (
              <mesh key={i} rotation={[0, 0, (i / 6) * Math.PI * 2]} position={[0.22, 0.8, 0]} castShadow>
                <boxGeometry args={[0.02, 0.02, 0.4]} />
                <meshStandardMaterial color="#9ca3af" metalness={0.9} roughness={0.25} />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {/* Support Legs */}
      {[-0.6, 0.6].map((x, i) => (
        <mesh key={i} position={[x, 0.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.15, 0.4, 0.15]} />
          <meshStandardMaterial color="#0b1220" />
        </mesh>
      ))}

      {/* Telemetry Status Ring */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.12, 1.28, 48]} />
        <meshStandardMaterial color={glowColor} emissive={glowColor} emissiveIntensity={isAnomaly ? 1.6 : 0.8} roughness={0.9} />
      </mesh>

      {/* Sensor Beacon (more subtle now) */}
      <mesh position={[0, type === "stripper" ? 4.4 : 2.8, 0]}> 
        <sphereGeometry args={[0.12, 12, 12]} />
        <meshStandardMaterial color={glowColor} emissive={glowColor} emissiveIntensity={isAnomaly ? 2.6 : 0.6} roughness={0.8} />
      </mesh>

      {/* 3D Floating HUD Tag (title-only, non-interactive) */}
      <Html position={[0, type === "stripper" ? 4.9 : 3.3, 0]} center distanceFactor={16}>
        <div style={{
          background: "rgba(6, 9, 15, 0.95)",
          border: `1px solid ${glowColor}`,
          color: "#fff",
          padding: "6px 10px",
          borderRadius: "6px",
          fontSize: "11px",
          fontWeight: "600",
          fontFamily: "Space Grotesk, monospace"
        }}>
          <div style={{fontSize:12}}>{title}</div>
        </div>
      </Html>

      {/* Minimal HUD: no sensor values to avoid visual overload */}

    </group>
  );
}

// ==================================================
// INTERCONNECTING PIPING NETWORK
// ==================================================
function Pipe({ start, end, color = "#3b82f6", flowValue = 1.0, particles = 28 }) {
  // create a gentle curve between start and end
  const startV = new THREE.Vector3(...start);
  const endV = new THREE.Vector3(...end);
  const midV = startV.clone().lerp(endV, 0.5);
  midV.y += 0.6;

  const curve = useMemo(() => new THREE.CatmullRomCurve3([startV, midV, endV]), [start, end]);
  const tubeGeom = useMemo(() => new THREE.TubeGeometry(curve, 256, 0.08 + Math.min(0.28, Math.abs(flowValue) * 0.0015), 12, false), [curve, flowValue]);
  const innerGeom = useMemo(() => new THREE.TubeGeometry(curve, 256, 0.03, 8, false), [curve]);

  // particle refs
  const particlesRef = useRef([]);
  const tRef = useRef(Array.from({ length: particles }, () => Math.random()));

  useFrame((state, delta) => {
    const speed = Math.max(0.03, Math.abs(flowValue) * 0.0035);
    for (let i = 0; i < particles; i++) {
      tRef.current[i] = (tRef.current[i] + delta * speed * (0.6 + ((i % 6) * 0.14))) % 1;
      const p = curve.getPointAt(tRef.current[i]);
      const tang = curve.getTangentAt(tRef.current[i]);
      const ref = particlesRef.current[i];
      if (ref) {
        ref.position.set(p.x, p.y, p.z);
        // orient particle along tangent
        const lookAtPos = new THREE.Vector3(p.x + tang.x, p.y + tang.y, p.z + tang.z);
        ref.lookAt(lookAtPos);
        // scale elongated along flow
        const base = 0.02 + Math.abs(flowValue) * 0.00014;
        ref.scale.set(1, 1, 6 * base);
        ref.material.opacity = 0.5 + (Math.sin(tRef.current[i] * Math.PI * 2) * 0.2);
      }
    }
  });

  const innerOpacity = Math.min(0.9, 0.12 + Math.abs(flowValue) * 0.0009);
  const innerColor = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.25);

  return (
    <group>
      {/* outer pipe */}
      <mesh geometry={tubeGeom} castShadow receiveShadow>
        <meshStandardMaterial color={'#22272e'} metalness={0.9} roughness={0.18} />
      </mesh>

      {/* inner emissive flow core */}
      <mesh geometry={innerGeom}>
        <meshBasicMaterial color={innerColor} transparent opacity={innerOpacity} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>

      {/* oriented elongated particles for flow */}
      {Array.from({ length: particles }).map((_, i) => (
        <mesh key={i} ref={(el) => (particlesRef.current[i] = el)}>
          <boxGeometry args={[0.02, 0.02, 0.2]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.2} transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  );
}

// ==================================================
// CAMERA CONTROLLER (smooth focus on select)
// ==================================================
function CameraController({ selectedPos }) {
  const { camera } = useThree();
  const targetRef = useRef(new THREE.Vector3());
  useFrame((_, delta) => {
    if (selectedPos) {
      // desired camera position offsets
      const desired = new THREE.Vector3(selectedPos[0] + 0, selectedPos[1] + 2.5, selectedPos[2] + 3.5);
      camera.position.lerp(desired, 0.08);
      targetRef.current.lerp(new THREE.Vector3(selectedPos[0], selectedPos[1] + 1.6, selectedPos[2]), 0.08);
      camera.lookAt(targetRef.current);
    } else {
      // default orbit camera home
      const home = new THREE.Vector3(0, 9, 14);
      camera.position.lerp(home, 0.04);
      camera.lookAt(0, 0.9, 0);
    }
  });
  return null;
}

// ==================================================
// MAIN TEP 3D PLANT VIEWPORT
// ==================================================
export default function TEPPlant3D({ sensorData = {}, isAnomaly = false, machines = [], selectedMachine = null, onSelect = () => {} }) {
  // Map machines to quick lookup by id for per-pipe flows
  const machineMap = useMemo(() => {
    const m = {};
    (machines || []).forEach((mc) => (m[mc.machine_id] = mc));
    return m;
  }, [machines]);

  // helper to get a representative flow value for a connection
  const flowFor = (fromId, toId) => {
    if (fromId === 4 || toId === 4) return Number(machineMap[4]?.sensor_data?.xmeas_5 ?? machineMap[fromId]?.sensor_data?.xmeas_5 ?? 30);
    if (toId === 5) return Number(machineMap[toId]?.sensor_data?.xmeas_19 ?? machineMap[fromId]?.sensor_data?.xmeas_19 ?? 120);
    return Number(machineMap[fromId]?.sensor_data?.xmeas_9 ?? 100);
  };

  // selected machine position mapping (same layout as before)
  const posMap = {
    1: [-6, 0, -2],
    2: [-2, 0, -4],
    3: [2, 0, -2],
    4: [-2, 0, 2],
    5: [6, 0, 1]
  };

  return (
    <div style={{ width: "100%", height: "420px", background: "#05070c", borderRadius: "8px", overflow: "hidden" }}>
      <Canvas shadows camera={{ position: [0, 9, 14], fov: 50 }} gl={{ antialias: true, powerPreference: 'high-performance' }}>
        {/* Lighting: HDR-like with warm key and cool fill */}
        <hemisphereLight skyColor={0xa0a0ff} groundColor={0x101014} intensity={0.45} />
        <directionalLight position={[12, 18, 6]} intensity={1.2} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} />
        <spotLight position={[-8, 12, 8]} angle={0.45} penumbra={0.5} intensity={0.6} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} />

        {/* Soft contact shadow for grounding */}
        <ContactShadows position={[0, -0.01, 0]} opacity={0.7} width={18} blur={2.5} far={6} />

        {/* Industrial Grid Floor */}
        <Grid
          position={[0, 0, 0]}
          args={[22, 22]}
          cellSize={1}
          cellThickness={1}
          cellColor="#0b1220"
          sectionSize={5}
          sectionThickness={1.5}
          sectionColor="#0f172a"
          fadeDistance={25}
        />

        {/* --- TEP 5-UNIT OPERATIONS --- */}
        <UnitVessel
          id={1}
          title="Reactor"
          type="reactor"
          position={posMap[1]}
          isAnomaly={isAnomaly}
          metricLabel="xmeas_9 (Reactor Temp)"
          metricValue={machineMap[1]?.sensor_data?.xmeas_9 ?? sensorData["xmeas_9"]}
        />

        <UnitVessel
          id={2}
          title="Condenser"
          type="separator"
          position={posMap[2]}
          isAnomaly={isAnomaly}
          metricLabel="xmeas_11 (Temp)"
          metricValue={machineMap[2]?.sensor_data?.xmeas_11 ?? sensorData["xmeas_11"]}
        />

        <UnitVessel
          id={3}
          title="Separator"
          type="separator"
          position={posMap[3]}
          isAnomaly={isAnomaly}
          metricLabel="xmeas_12 (Level)"
          metricValue={machineMap[3]?.sensor_data?.xmeas_12 ?? sensorData["xmeas_12"]}
        />

        <UnitVessel
          id={4}
          title="Compressor"
          type="compressor"
          position={posMap[4]}
          isAnomaly={isAnomaly}
          metricLabel="xmeas_20 (Work)"
          metricValue={machineMap[4]?.sensor_data?.xmeas_20 ?? sensorData["xmeas_20"]}
        />

        <UnitVessel
          id={5}
          title="Stripper"
          type="stripper"
          position={posMap[5]}
          isAnomaly={isAnomaly}
          metricLabel="xmeas_15 (Level)"
          metricValue={machineMap[5]?.sensor_data?.xmeas_15 ?? sensorData["xmeas_15"]}
        />

        {/* --- PROCESS PIPING CONNECTIONS --- */}
        <Pipe start={[-6, 1.8, -2]} end={[-2, 1.2, -4]} flowValue={flowFor(1,2)} /> {/* Reactor -> Condenser */}
        <Pipe start={[-2, 1.2, -4]} end={[2, 1.2, -2]} flowValue={flowFor(2,3)} />  {/* Condenser -> Separator */}
        <Pipe start={[2, 1.8, -2]} end={[-2, 0.8, 2]} flowValue={flowFor(3,4)} />   {/* Separator Vapor -> Compressor */}
        <Pipe start={[-2, 0.8, 2]} end={[-6, 1.2, -2]} flowValue={flowFor(4,1)} />   {/* Compressor -> Reactor Recycle */}
        <Pipe start={[2, 0.6, -2]} end={[6, 1.8, 1]} flowValue={flowFor(3,5)} />    {/* Separator Liquid -> Stripper */}

        <OrbitControls enablePan enableZoom maxPolarAngle={Math.PI / 2.05} minDistance={4} maxDistance={35} />
      </Canvas>
    </div>
  );
}

// NOTE: helper sensorValueFor used in UnitVessel sensor pins (kept local to file)
function sensorValueFor(key) {
  // try to read from global sensors if available via window (fallback) — the frontend passes machine data anyway
  try {
    if (window.__LATEST_SENSOR_SNAPSHOT && window.__LATEST_SENSOR_SNAPSHOT[key] !== undefined) return window.__LATEST_SENSOR_SNAPSHOT[key];
  } catch (e) { }
  return undefined;
}
