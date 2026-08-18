import React, { useEffect, useState } from "react";
import TEPPlant3D from "./TEPPlant3D";
import "./App.css";

const API_URL = "http://127.0.0.1:8000";

export default function App() {
  const [machines, setMachines] = useState([]);
  const [selectedMachine, setSelectedMachine] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [time, setTime] = useState(new Date().toLocaleTimeString());

  // Clock updating loop
  useEffect(() => {
    const clockTimer = setInterval(() => {
      setTime(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(clockTimer);
  }, []);

  // Fetch telemetry data from FastAPI backend
  const fetchTelemetry = async () => {
    try {
      setError("");
      const response = await fetch(`${API_URL}/machines`);
      if (!response.ok) throw new Error("Failed to connect to backend server");

      const data = await response.json();
      setMachines(data);

      if (data.length > 0) {
        setSelectedMachine((prev) => {
          if (!prev) return data[0];
          const match = data.find((m) => m.machine_id === prev.machine_id);
          return match || data[0];
        });
      }
    } catch (err) {
      console.error(err);
      setError("Cannot reach FastAPI server. Ensure main.py is running on port 8000.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTelemetry();
    const interval = setInterval(fetchTelemetry, 3000);
    return () => clearInterval(interval);
  }, []);

  const isAnomaly = selectedMachine?.status === "ANOMALY";
  const themeColor = isAnomaly ? "var(--neon-red)" : "var(--neon-cyan)";

  // Loading State
  if (loading && machines.length === 0) {
    return (
      <div className="center-screen">
        <div className="loader-container">
          <div className="loader-ring"></div>
          <p className="loader-text">INITIALIZING TEP 3D DIGITAL TWIN HUD...</p>
        </div>
      </div>
    );
  }

  // Error State
  if (error && machines.length === 0) {
    return (
      <div className="center-screen">
        <div className="error-card">
          <div className="error-title">⚠️ BACKEND DISCONNECTED</div>
          <p className="error-msg">{error}</p>
          <button className="cyber-btn" onClick={fetchTelemetry}>
            RECONNECT TERMINAL
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      {/* Background Grid Overlay */}
      <div className="bg-grid-overlay" />

      {/* HEADER */}
      <header>
        <div>
          <div className="subtitle">TENNESSEE EASTMAN PROCESS (TEP)</div>
          <h1>
            DIGITAL TWIN <span className="version-tag" style={{ color: themeColor }}>v3.0 3D</span>
          </h1>
        </div>

        <div className="header-actions">
          <div className="clock-display">{time}</div>
          <div className="online-badge" style={{ borderColor: themeColor, color: themeColor }}>
            <span className="online-dot" style={{ backgroundColor: themeColor, boxShadow: `0 0 8px ${themeColor}` }} />
            {isAnomaly ? "CRITICAL ALERT" : "SYSTEM ONLINE"}
          </div>
        </div>
      </header>

      {/* TOP 3-COLUMN CONTROL DASHBOARD */}
      <div className="dashboard">
        {/* COLUMN 1: UNITS DIRECTORY */}
        <div className="panel">
          <h2>UNITS DIRECTORY</h2>
          <div className="machine-list">
            {machines.map((machine) => {
              const active = selectedMachine?.machine_id === machine.machine_id;
              const mAnomaly = machine.status === "ANOMALY";
              const mColor = mAnomaly ? "var(--neon-red)" : "var(--neon-cyan)";

              return (
                <button
                  key={machine.machine_id}
                  onClick={() => setSelectedMachine(machine)}
                  className={`machine ${active ? "selected" : ""} ${mAnomaly ? "anomaly-active" : ""}`}
                  style={{
                    borderColor: active ? mColor : "var(--panel-border)",
                    boxShadow: active ? `0 0 12px ${mColor}44` : "none",
                  }}
                >
                  <div className="machine-info">
                    <span className="dot" style={{ background: mColor, boxShadow: `0 0 6px ${mColor}` }} />
                    <strong>UNIT-{machine.machine_id}</strong>
                  </div>
                  <span className={mAnomaly ? "anomaly" : "normal"}>{machine.status}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* COLUMN 2: 3D TEP PLANT VIEWPORT */}
        <div className="panel viewport-panel">
          <h2>TEP 3D PLANT LAYOUT</h2>
          <TEPPlant3D
            sensorData={selectedMachine?.sensor_data}
            isAnomaly={isAnomaly}
          />
          <p className="simulation">CLICK & DRAG TO ROTATE 3D FACILITY MODEL</p>
        </div>

        {/* COLUMN 3: ANOMALY TELEMETRY */}
        <div className="panel details">
          <h2>ANOMALY TELEMETRY</h2>

          {selectedMachine && (
            <div className="telemetry-content">
              {/* ARC GAUGE */}
              <div className="gauge-container">
                <svg width="150" height="95" viewBox="0 0 100 60">
                  <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="#1c2436" strokeWidth="8" strokeLinecap="round" />
                  <path
                    d="M 10 50 A 40 40 0 0 1 90 50"
                    fill="none"
                    stroke={themeColor}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray="126"
                    strokeDashoffset={Math.max(0, 126 - (selectedMachine.anomaly_score / (selectedMachine.threshold * 2)) * 126)}
                    style={{ transition: "stroke-dashoffset 0.5s ease, stroke 0.3s" }}
                  />
                </svg>
                <div className="score" style={{ color: themeColor }}>
                  {selectedMachine.anomaly_score.toFixed(4)}
                </div>
              </div>

              <div className="threshold-row">
                <span>THRESHOLD:</span>
                <strong>{selectedMachine.threshold.toFixed(4)}</strong>
              </div>

              <div className="alert-box" style={{ borderColor: themeColor, background: `${themeColor}12` }}>
                <span className="alert-dot" style={{ background: themeColor, boxShadow: `0 0 8px ${themeColor}` }} />
                <span style={{ color: "#fff", fontWeight: "bold" }}>
                  {isAnomaly ? "ANOMALY DETECTED" : "NOMINAL OPERATION"}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 41 SENSOR MATRIX */}
      {selectedMachine && selectedMachine.sensor_data && (
        <div className="sensor-matrix-container">
          <div className="sensor-matrix-header">
            <div>
              <h3>TELEMETRY MATRIX (41 SENSORS)</h3>
              <span className="sample-info">
                SIMULATION RUN #{selectedMachine.simulationRun} · SAMPLE #{selectedMachine.sample}
              </span>
            </div>
            <div className="live-feed-tag">LIVE FEED</div>
          </div>

          <div className="sensor-grid">
            {Object.entries(selectedMachine.sensor_data).map(([name, value]) => {
              const numVal = Number(value);
              // Calculate visual bar percentage for process sensor baseline
              const barWidth = Math.min(Math.max((Math.abs(numVal) / 100) * 100, 8), 100);

              return (
                <div key={name} className="sensor-cell">
                  <div className="sensor-meta">
                    <span className="sensor-name">{name}</span>
                    <span className="sensor-value">{numVal.toFixed(2)}</span>
                  </div>
                  <div className="sensor-track">
                    <div
                      className="sensor-fill"
                      style={{
                        width: `${barWidth}%`,
                        backgroundColor: themeColor,
                        boxShadow: `0 0 6px ${themeColor}`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* BOTTOM METRICS */}
      <div className="stats">
        <div className="stat">
          <span>DATASET</span>
          <strong>TEP FaultFree</strong>
        </div>
        <div className="stat">
          <span>ALGORITHM</span>
          <strong>PCA Baseline / AE</strong>
        </div>
        <div className="stat">
          <span>CHANNELS</span>
          <strong>41 Process Sensors</strong>
        </div>
        <div className="stat">
          <span>STATUS</span>
          <strong style={{ color: themeColor }}>
            {isAnomaly ? "FAULT DETECTED" : "HEALTHY"}
          </strong>
        </div>
      </div>
    </div>
  );
}