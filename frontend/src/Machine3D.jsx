import React, { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Float, MeshDistortMaterial } from "@react-three/drei";

// Animated 3D Machine Assembly
function MachineMesh({ isAnomaly }) {
  const rotorRef = useRef();
  const coreRef = useRef();

  // Rotate rotor every frame — faster when anomaly detected
  useFrame((state, delta) => {
    if (rotorRef.current) {
      rotorRef.current.rotation.y += delta * (isAnomaly ? 4 : 1);
    }
    if (coreRef.current) {
      coreRef.current.rotation.x += delta * 0.5;
    }
  });

  const primaryColor = isAnomaly ? "#ff0055" : "#00f3ff";

  return (
    
      {/* Base Stand */}
      
        
        
      

      {/* Outer Protective Casing */}
      
        
        
      

      {/* Rotating Rotor / Turbine Blades */}
      
        
          
          
        
        {[0, 60, 120, 180, 240, 300].map((deg, i) => (
          
            
            
          
        ))}
      

      {/* Glowing Reactor Core */}
      
        
          
          
        
      
    
  );
}

// Main 3D Canvas Viewport
export default function Machine3D({ isAnomaly }) {
  return (
    
      
        {/* Ambient & Directional Lighting */}
        
        
        

        {/* The 3D Machine */}
        

        {/* Mouse/Touch Rotation & Zoom Controls */}
        
      
    
  );
}