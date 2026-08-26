import React, { useEffect, useState, useRef } from "react";
import TEPPlant3D from "./TEPPlant3D";
import "./App.css";

const API_URL = "http://127.0.0.1:8000";
const tabs = ["Overview", "Telemetry", "History"];

const unitProfiles = [
  { id: 1, name: "Reactor Feed", short: "RF-101", area: "Feed prep" },
  { id: 2, name: "Condenser", short: "C-201", area: "Heat exchange" },
  { id: 3, name: "Vapor-Liquid Separator", short: "S-301", area: "Phase split" },
  { id: 4, name: "Recycle Compressor", short: "RC-401", area: "Compression" },
  { id: 5, name: "Stripper", short: "ST-501", area: "Purification" },
];

// instrumentation map (monitored sensors and control valves per unit)
const unitInstruments = {
  1: { monitors: ['xmeas_7','xmeas_8','xmeas_9','xmeas_21'], controls: ['xmv_10','xmv_1','xmv_2','xmv_3','xmv_4'] },
  2: { monitors: ['xmeas_22'], controls: ['xmv_11'] },
  3: { monitors: ['xmeas_11','xmeas_12','xmeas_13','xmeas_14'], controls: ['xmv_7'] },
  4: { monitors: ['xmeas_5','xmeas_20'], controls: ['xmv_5','xmv_6'] },
  5: { monitors: ['xmeas_15','xmeas_16','xmeas_17','xmeas_18','xmeas_19'], controls: ['xmv_8','xmv_9'] },
};

// Full Downs & Vogel variable names for every xmeas / xmv channel, used to
// label hover tooltips wherever a raw sensor code (e.g. "xmeas_9") is shown.
const SENSOR_INFO = {
  xmeas_1: { name: "A Feed (stream 1)", unit: "kscmh" },
  xmeas_2: { name: "D Feed (stream 2)", unit: "kg/hr" },
  xmeas_3: { name: "E Feed (stream 3)", unit: "kg/hr" },
  xmeas_4: { name: "A and C Feed (stream 4)", unit: "kscmh" },
  xmeas_5: { name: "Recycle Flow (stream 8)", unit: "kscmh" },
  xmeas_6: { name: "Reactor Feed Rate (stream 6)", unit: "kscmh" },
  xmeas_7: { name: "Reactor Pressure", unit: "kPa gauge" },
  xmeas_8: { name: "Reactor Level", unit: "%" },
  xmeas_9: { name: "Reactor Temperature", unit: "°C" },
  xmeas_10: { name: "Purge Rate (stream 9)", unit: "kscmh" },
  xmeas_11: { name: "Product Separator Temperature", unit: "°C" },
  xmeas_12: { name: "Product Separator Level", unit: "%" },
  xmeas_13: { name: "Product Separator Pressure", unit: "kPa gauge" },
  xmeas_14: { name: "Product Separator Underflow (stream 10)", unit: "m³/hr" },
  xmeas_15: { name: "Stripper Level", unit: "%" },
  xmeas_16: { name: "Stripper Pressure", unit: "kPa gauge" },
  xmeas_17: { name: "Stripper Underflow (stream 11)", unit: "m³/hr" },
  xmeas_18: { name: "Stripper Temperature", unit: "°C" },
  xmeas_19: { name: "Stripper Steam Flow", unit: "kg/hr" },
  xmeas_20: { name: "Compressor Work", unit: "kW" },
  xmeas_21: { name: "Reactor Cooling Water Outlet Temperature", unit: "°C" },
  xmeas_22: { name: "Separator Cooling Water Outlet Temperature", unit: "°C" },
  xmeas_23: { name: "Component A – Reactor Feed (stream 6)", unit: "mole %" },
  xmeas_24: { name: "Component B – Reactor Feed (stream 6)", unit: "mole %" },
  xmeas_25: { name: "Component C – Reactor Feed (stream 6)", unit: "mole %" },
  xmeas_26: { name: "Component D – Reactor Feed (stream 6)", unit: "mole %" },
  xmeas_27: { name: "Component E – Reactor Feed (stream 6)", unit: "mole %" },
  xmeas_28: { name: "Component F – Reactor Feed (stream 6)", unit: "mole %" },
  xmeas_29: { name: "Component A – Purge Gas (stream 9)", unit: "mole %" },
  xmeas_30: { name: "Component B – Purge Gas (stream 9)", unit: "mole %" },
  xmeas_31: { name: "Component C – Purge Gas (stream 9)", unit: "mole %" },
  xmeas_32: { name: "Component D – Purge Gas (stream 9)", unit: "mole %" },
  xmeas_33: { name: "Component E – Purge Gas (stream 9)", unit: "mole %" },
  xmeas_34: { name: "Component F – Purge Gas (stream 9)", unit: "mole %" },
  xmeas_35: { name: "Component G – Purge Gas (stream 9)", unit: "mole %" },
  xmeas_36: { name: "Component H – Purge Gas (stream 9)", unit: "mole %" },
  xmeas_37: { name: "Component D – Product (stream 11)", unit: "mole %" },
  xmeas_38: { name: "Component E – Product (stream 11)", unit: "mole %" },
  xmeas_39: { name: "Component F – Product (stream 11)", unit: "mole %" },
  xmeas_40: { name: "Component G – Product (stream 11)", unit: "mole %" },
  xmeas_41: { name: "Component H – Product (stream 11)", unit: "mole %" },
  xmv_1: { name: "D Feed Flow Valve (stream 2)" },
  xmv_2: { name: "E Feed Flow Valve (stream 3)" },
  xmv_3: { name: "A Feed Flow Valve (stream 1)" },
  xmv_4: { name: "A and C Feed Flow Valve (stream 4)" },
  xmv_5: { name: "Compressor Recycle Valve" },
  xmv_6: { name: "Purge Valve (stream 9)" },
  xmv_7: { name: "Separator Pot Liquid Flow Valve (stream 10)" },
  xmv_8: { name: "Stripper Liquid Product Flow Valve (stream 11)" },
  xmv_9: { name: "Stripper Steam Valve" },
  xmv_10: { name: "Reactor Cooling Water Flow Valve" },
  xmv_11: { name: "Condenser Cooling Water Flow Valve" },
  xmv_12: { name: "Agitator Speed (fixed/constant)" },
};

// Builds the hover tooltip text for a sensor/valve code, e.g.
// "Reactor Temperature (°C)". Falls back to the raw code if unknown.
const sensorTooltip = (code) => {
  const info = SENSOR_INFO[code];
  if (!info) return code;
  return info.unit ? `${info.name} (${info.unit})` : info.name;
};

const toneMeta = {
  normal: { label: "Normal", color: "var(--teal)" },
  watch: { label: "Watch", color: "var(--amber)" },
  critical: { label: "Critical", color: "var(--terracotta)" },
};

const getMachineTone = (machine) => {
  if (!machine) return "normal";
  if (machine.status === "ANOMALY") return "critical";

  const score = Number(machine.anomaly_score || 0);
  const threshold = Number(machine.threshold || 0);

  if (score > threshold * 0.65) return "watch";
  return "normal";
};

export default function App() {
  const [machines, setMachines] = useState([]);
  const [selectedMachine, setSelectedMachine] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("Overview");
  const [time, setTime] = useState(new Date().toLocaleTimeString());

  // sparkline history for recommended sensors
  const sparkKeys = ['xmeas_9','xmeas_12','xmeas_20','xmeas_19'];
  const [sparkHistory, setSparkHistory] = useState(() => {
    const obj = {};
    sparkKeys.forEach(k => obj[k] = []);
    return obj;
  });
  const MAX_HISTORY = 60; // keep last ~3 minutes (if fetch every 3s)

  // ---- fault injection / root-cause demo state ----
  const [injectColumn, setInjectColumn] = useState("xmeas_9");
  const [injectStd, setInjectStd] = useState(6);
  const [injecting, setInjecting] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [rootCause, setRootCause] = useState(null);
  const [rootCauseLoading, setRootCauseLoading] = useState(false);

  // ---- live event log (feeds the History tab) ----
  const [events, setEvents] = useState([]);
  const addEvent = (label, tone = "normal") => {
    setEvents((prev) => [
      { time: new Date().toLocaleTimeString(), label, tone },
      ...prev,
    ].slice(0, 40));
  };

  // `fetchTelemetry` is created once and reused by setInterval below, so it
  // can't rely on the `selectedMachine` state variable directly — that would
  // be a stale closure frozen at its initial value (null), which is exactly
  // what was causing every 3s poll to silently reset the selection back to
  // Run 1. Track the live value in a ref instead, kept in sync below.
  const selectedMachineRef = useRef(null);
  useEffect(() => {
    selectedMachineRef.current = selectedMachine;
  }, [selectedMachine]);

  // Same closure problem applies to "what was each machine's status last
  // poll" — needed to detect NORMAL -> ANOMALY transitions for the event log.
  const prevStatusRef = useRef({});

  const pushSparkValues = (machine) => {
    if (!machine) return;
    setSparkHistory((prev) => {
      const next = { ...prev };
      sparkKeys.forEach((k) => {
        const arr = (next[k] || []).slice();
        arr.push(Number(machine.sensor_data?.[k] ?? 0));
        if (arr.length > MAX_HISTORY) arr.shift();
        next[k] = arr;
      });
      return next;
    });
  };

  // Small inline sparkline renderer
  const Sparkline = ({ data = [], color = '#8cc9be', width=160, height=36 }) => {
    if (!data || data.length === 0) return (
      <div style={{ width, height, background: 'rgba(255,255,255,0.02)', borderRadius: 6 }} />
    );
    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max === min ? 1 : (max - min);
    const step = width / Math.max(1, data.length - 1);
    const points = data.map((v, i) => `${i * step},${height - ((v - min) / range) * (height - 4) - 2}`).join(' ');
    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <polyline fill="none" stroke={color} strokeWidth="2" points={points} strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    );
  };

  useEffect(() => {
    const clockTimer = setInterval(() => {
      setTime(new Date().toLocaleTimeString());
    }, 1000);

    return () => clearInterval(clockTimer);
  }, []);

  const fetchTelemetry = async () => {
    try {
      setError("");
      const response = await fetch(`${API_URL}/machines`);
      if (!response.ok) throw new Error("Failed to connect to backend server");

      const data = await response.json();
      setMachines(data);

      // ---- detect status transitions for the live event log ----
      // (uses machine_id -> status from the previous poll, stored in a ref
      // so it survives across polls without needing selectedMachine)
      const prevStatuses = prevStatusRef.current;
      const nextStatuses = {};
      data.forEach((m) => {
        nextStatuses[m.machine_id] = m.status;
        const prev = prevStatuses[m.machine_id];
        if (prev !== undefined && prev !== m.status) {
          const label = `Run ${m.simulationRun}`;
          if (m.status === "ANOMALY") {
            addEvent(`${label} tripped critical (score ${Number(m.anomaly_score).toFixed(3)})`, "critical");
          } else if (prev === "ANOMALY" && (m.status === "NORMAL" || m.status === "ACKED")) {
            addEvent(`${label} back to ${m.status === "ACKED" ? "acknowledged" : "normal"}`, m.status === "ACKED" ? "watch" : "normal");
          }
        }
      });
      prevStatusRef.current = nextStatuses;

      if (data.length > 0) {
        // Preserve user's current selection — do not auto-switch to the first
        // machine. Read from the ref, not the `selectedMachine` state var,
        // since this function is reused by setInterval and the state var
        // would otherwise be stuck at its initial (null) value forever.
        const currentSelected = selectedMachineRef.current;
        if (!currentSelected) {
          setSelectedMachine(data[0]);
          pushSparkValues(data[0]);
        } else {
          const match = data.find((machine) => machine.machine_id === currentSelected.machine_id);
          if (match) {
            // update the selected machine object so UI shows fresh sensor values, but do not change selection
            setSelectedMachine(match);
            pushSparkValues(match);
          } else {
            // fallback only if selected machine id is no longer present
            setSelectedMachine(data[0]);
            pushSparkValues(data[0]);
          }
        }
      }
    } catch (err) {
      console.error(err);
      setError("Cannot reach FastAPI server. Ensure main.py is running on port 8000.");
    } finally {
      setLoading(false);
    }
  };

  // ---- Demo: inject a fault into the selected machine's sensor ----
  const injectFault = async () => {
    if (!selectedMachine) return;
    setInjecting(true);
    try {
      const res = await fetch(`${API_URL}/debug/inject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          machine_id: selectedMachine.machine_id,
          column: injectColumn,
          std_multiplier: Number(injectStd),
        }),
      });
      const data = await res.json();
      if (data.error) {
        console.error(data.error);
        return;
      }
      addEvent(
        `Injected fault on Run ${selectedMachine.simulationRun}: ${injectColumn} → ${Number(injectStd).toFixed(1)}σ (score ${Number(data.anomaly_score).toFixed(3)})`,
        "critical"
      );
      // pull fresh telemetry (score/status) then the root-cause breakdown
      await fetchTelemetry();
      await fetchRootCause(selectedMachine.machine_id);
    } catch (e) {
      console.error('Failed to inject fault', e);
    } finally {
      setInjecting(false);
    }
  };

  // ---- Root cause: which sensor(s) are actually driving the score ----
  const fetchRootCause = async (machineId) => {
    if (!machineId) return;
    setRootCauseLoading(true);
    try {
      const res = await fetch(`${API_URL}/machine/${machineId}/root-cause`);
      const data = await res.json();
      if (!data.error) setRootCause(data);
    } catch (e) {
      console.error('Failed to fetch root cause', e);
    } finally {
      setRootCauseLoading(false);
    }
  };

  // ---- Resolve: clear the injected fault and reseed this machine to nominal ----
  const resolveMachine = async (machineId) => {
    if (!machineId) return;
    setResolving(true);
    try {
      await fetch(`${API_URL}/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ machine_id: machineId, action: 'resolve' }),
      });
      const m = machines.find((x) => x.machine_id === machineId);
      addEvent(`Run ${m?.simulationRun ?? machineId} marked resolved`, "normal");
      setRootCause(null);
      await fetchTelemetry();
    } catch (e) {
      console.error('Failed to resolve', e);
    } finally {
      setResolving(false);
    }
  };

  useEffect(() => {
    fetchTelemetry();
    const interval = setInterval(fetchTelemetry, 3000);
    return () => clearInterval(interval);
  }, []);

  // Keep the root-cause panel in sync with whichever machine is selected:
  // clear stale data when switching, and auto-pull a fresh breakdown if the
  // newly selected machine already has a fault active (e.g. reselecting one
  // mid-demo).
  useEffect(() => {
    if (!selectedMachine) {
      setRootCause(null);
      return;
    }
    if (selectedMachine.fault_active) {
      fetchRootCause(selectedMachine.machine_id);
    } else {
      setRootCause(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMachine?.machine_id]);

  const selectedTone = getMachineTone(selectedMachine);
  const selectedMeta = toneMeta[selectedTone];
  const themeColor = selectedMeta.color;
  const sensorEntries = selectedMachine && selectedMachine.sensor_data ? Object.entries(selectedMachine.sensor_data) : [];
  const currentUnitProfile = selectedMachine ? unitProfiles.find((unit) => unit.id === selectedMachine.machine_id) || unitProfiles[0] : unitProfiles[0];
  const currentMonitors = unitInstruments[currentUnitProfile.id]?.monitors || [];

  if (loading && machines.length === 0) {
    return (
      <div className="center-screen">
        <div className="loader-container">
          <div className="loader-ring" />
          <p className="loader-text">INITIALIZING TEP DIGITAL TWIN</p>
        </div>
      </div>
    );
  }

  if (error && machines.length === 0) {
    return (
      <div className="center-screen">
        <div className="error-card">
          <div className="error-title">BACKEND DISCONNECTED</div>
          <p className="error-msg">{error}</p>
          <button className="cyber-btn" onClick={fetchTelemetry}>
            RECONNECT
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="unit-rail">
        <div className="rail-header">
          <span className="eyebrow">Plant units</span>
          <h2>TEP Line</h2>
        </div>

        <div className="unit-list">
          {machines.map((machine) => {
            const tone = getMachineTone(machine);
            const active = selectedMachine?.machine_id === machine.machine_id;
            const unitProfile = unitProfiles.find((unit) => unit.id === machine.machine_id) || unitProfiles[0];

            return (
              <button
                key={machine.machine_id}
                type="button"
                className={`unit-item ${active ? "active" : ""} ${tone}`}
                onClick={() => setSelectedMachine(machine)}
                style={{ borderColor: active ? toneMeta[tone].color : "var(--panel-border)" }}
              >
                <div className="unit-main">
                  <span className={`status-dot ${tone}`} />
                  <div>
                    <div className="unit-name">Run {machine.simulationRun ?? machine.machine_id}</div>
                    <div className="unit-tag">{unitProfile.area}{machine.fault_active ? " · FAULT" : ""}</div>
                  </div>
                </div>
                <span className={`pill ${tone}`}>{toneMeta[tone].label}</span>
              </button>
            );
          })}
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-copy">
            <span className="eyebrow">Process monitoring</span>
            <h1>Industry 5.0 Operating Board</h1>
          </div>

          <div className="topbar-meta">
            <span className="clock-display">{time}</span>
            <div className="status-pill" style={{ borderColor: themeColor, color: themeColor }}>
              <span className={`status-dot ${selectedTone}`} />
              {selectedMeta.label}
            </div>
          </div>
        </header>

        <nav className="tab-bar" aria-label="Monitoring tabs">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              className={`tab ${activeTab === tab ? "active" : ""}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
          ))}
        </nav>

        {activeTab === "Overview" && (
          <div className="tab-content">
          <div className="overview-content">
            <section className="panel panel-wide">
              <div className="panel-header">
                <div>
                  <p className="panel-kicker">Process flow</p>
                  <h3>System schematic</h3>
                </div>
                <span className="mini-tag">5 units</span>
              </div>

              <div style={{ width: '100%', height: 260 }}>
                <TEPPlant3D machines={machines} selectedMachine={selectedMachine} onSelect={(mid) => {
                  const m = machines.find(x => x.machine_id === mid);
                  if (m) setSelectedMachine(m);
                }} />
              </div>
            </section>

            <section className="panel panel-compact">
              <div className="panel-header">
                <div>
                  <p className="panel-kicker">Current state</p>
                  <h3>{selectedMachine ? `Run ${selectedMachine.simulationRun ?? selectedMachine.machine_id}` : "-"}</h3>
                </div>
              </div>

              <div className="gauge-panel">
                <div className="gauge-ring">
                  <svg viewBox="0 0 120 120" aria-hidden="true">
                    <circle cx="60" cy="60" r="50" className="gauge-bg" />
                    <circle
                      cx="60"
                      cy="60"
                      r="50"
                      className="gauge-progress"
                      style={{
                        stroke: themeColor,
                        strokeDasharray: 314,
                        strokeDashoffset: Math.max(0, 314 - (Number(selectedMachine?.anomaly_score || 0) / (Number(selectedMachine?.threshold || 1) * 2)) * 314),
                      }}
                    />
                  </svg>
                  <div className="gauge-center">
                    <span className="gauge-label">score</span>
                    <strong className="mono">{selectedMachine ? Number(selectedMachine.anomaly_score).toFixed(3) : "0.000"}</strong>
                  </div>
                </div>

                <div className="metric-row">
                  <span>Threshold</span>
                  <strong className="mono">{selectedMachine ? Number(selectedMachine.threshold).toFixed(4) : "0.0000"}</strong>
                </div>

                <div className="status-banner" style={{ borderColor: themeColor, background: `${themeColor}1e` }}>
                  <span className={`status-dot ${selectedTone}`} />
                  {selectedMeta.label.toUpperCase()} OPERATION
                </div>

              {/* Per-unit instrumentation — monitored sensors only; the old
                  "Controls / SET" column was decorative (no onClick, never
                  actually sent anything) so it's been dropped. */}
              <div style={{ width: '100%', marginTop: 12 }}>
                {selectedMachine && (
                  <div>
                    <div style={{ color: 'var(--muted)', fontSize: 12, marginBottom: 8 }}>
                      Monitored sensors
                    </div>

                    { (unitInstruments[currentUnitProfile.id]?.monitors || []).map((mn) => (
                      <div key={mn} className="sensor-line" title={sensorTooltip(mn)} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px', background: 'rgba(255,255,255,0.02)', borderRadius: 8, marginBottom: 6 }}>
                        <span className="mono" style={{ color: 'var(--muted)', fontSize: 12 }}>{mn}</span>
                        <strong className="mono" style={{ fontSize: 12 }}>{selectedMachine.sensor_data ? Number(selectedMachine.sensor_data[mn]).toFixed(2) : '-'}</strong>
                      </div>
                    )) }
                  </div>
                )}
              </div>

              </div>
            </section>
          </div>

            {/* ---- Fault injection + root cause demo panel ---- */}
            <section className="panel panel-wide">
              <div className="panel-header">
                <div>
                  <p className="panel-kicker">Demo controls</p>
                  <h3>Inject anomaly &amp; find root cause</h3>
                </div>
                {selectedMachine?.fault_active && (
                  <span className="mini-tag" style={{ borderColor: 'var(--terracotta)', color: 'var(--terracotta)' }}>
                    FAULT HELD
                  </span>
                )}
              </div>

              {!selectedMachine ? (
                <p className="loader-text">Select a unit first.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <label style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 1 }}>Sensor</label>
                      <select
                        value={injectColumn}
                        onChange={(e) => setInjectColumn(e.target.value)}
                        style={{ background: 'rgba(11,14,18,0.9)', color: 'var(--text)', border: '1px solid var(--panel-border)', borderRadius: 8, padding: '8px 10px', fontFamily: 'var(--mono-font)', fontSize: 12 }}
                      >
                        {currentMonitors.length > 0 && (
                          <optgroup label={`${currentUnitProfile.name} monitors`}>
                            {currentMonitors.map((mn) => (
                              <option key={mn} value={mn} title={sensorTooltip(mn)}>{mn} — {SENSOR_INFO[mn]?.name || mn}</option>
                            ))}
                          </optgroup>
                        )}
                        <optgroup label="All channels">
                          {Array.from({ length: 41 }, (_, i) => `xmeas_${i + 1}`).map((mn) => (
                            <option key={mn} value={mn} title={sensorTooltip(mn)}>{mn} — {SENSOR_INFO[mn]?.name || mn}</option>
                          ))}
                        </optgroup>
                      </select>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <label style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 1 }}>Std devs off</label>
                      <input
                        type="number"
                        min="3"
                        max="12"
                        step="0.5"
                        value={injectStd}
                        onChange={(e) => setInjectStd(e.target.value)}
                        style={{ width: 90, background: 'rgba(11,14,18,0.9)', color: 'var(--text)', border: '1px solid var(--panel-border)', borderRadius: 8, padding: '8px 10px', fontFamily: 'var(--mono-font)', fontSize: 12 }}
                      />
                    </div>

                    <button
                      className="cyber-btn"
                      onClick={injectFault}
                      disabled={injecting}
                      style={{ borderColor: 'rgba(201,131,111,0.5)', background: 'rgba(201,131,111,0.08)' }}
                    >
                      {injecting ? 'INJECTING…' : 'INJECT FAULT'}
                    </button>

                    <button
                      className="cyber-btn"
                      onClick={() => resolveMachine(selectedMachine.machine_id)}
                      disabled={resolving || !selectedMachine.fault_active}
                      style={{ opacity: selectedMachine.fault_active ? 1 : 0.4 }}
                    >
                      {resolving ? 'RESOLVING…' : 'MARK RESOLVED'}
                    </button>
                  </div>

                  <div>
                    <p className="panel-kicker" style={{ marginBottom: 8 }}>Root cause — top contributing sensors</p>

                    {rootCauseLoading && <p className="loader-text">ANALYZING…</p>}

                    {!rootCauseLoading && !rootCause && (
                      <p style={{ color: 'var(--muted)', fontSize: 13 }}>
                        No fault currently held on this unit. Inject one above to see the breakdown, or it will populate automatically once a unit turns critical.
                      </p>
                    )}

                    {!rootCauseLoading && rootCause && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {rootCause.top_contributors.map((c, idx) => (
                          <div
                            key={c.sensor}
                            title={sensorTooltip(c.sensor)}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 12,
                              padding: '8px 10px',
                              borderRadius: 8,
                              background: idx === 0 ? 'rgba(201,131,111,0.08)' : 'rgba(255,255,255,0.02)',
                              border: idx === 0 ? '1px solid rgba(201,131,111,0.3)' : '1px solid var(--panel-border)',
                            }}
                          >
                            <span className="mono" style={{ minWidth: 90, fontSize: 12, color: idx === 0 ? 'var(--terracotta)' : 'var(--text)' }}>
                              {c.sensor}{idx === 0 ? ' ★' : ''}
                            </span>
                            <div className="sensor-track" style={{ flex: 1 }}>
                              <span
                                className="sensor-fill"
                                style={{ width: `${Math.min(c.pct_of_total_error, 100)}%`, background: idx === 0 ? 'var(--terracotta)' : 'var(--teal)' }}
                              />
                            </div>
                            <span className="mono" style={{ fontSize: 12, minWidth: 54, textAlign: 'right' }}>{c.pct_of_total_error}%</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === "Telemetry" && (
          <div className="tab-content">
            <section className="panel panel-full">
              <div className="panel-header">
                <div>
                  <p className="panel-kicker">Live telemetry</p>
                  <h3>Process sensor matrix</h3>
                </div>
                <span className="mini-tag">41 channels</span>
              </div>

              {/* Recommended sparklines */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginTop: 10 }}>
                {sparkKeys.map((k, idx) => (
                  <div key={k} className="panel" style={{ padding: 10 }} title={sensorTooltip(k)}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{k}</div>
                      <div style={{ fontFamily: 'var(--mono-font)', fontWeight: 700 }}>{selectedMachine ? Number(selectedMachine.sensor_data?.[k] ?? 0).toFixed(2) : '-'}</div>
                    </div>
                    <Sparkline data={sparkHistory[k]} color={idx===0? 'var(--teal)': idx===1? 'var(--amber)': idx===2? 'var(--terracotta)': '#8cc9be'} width={220} height={48} />
                  </div>
                ))}
              </div>

              <div className="sensor-grid">
                {sensorEntries.map(([name, value]) => {
                  const numericValue = Number(value);
                  const normalizedWidth = Math.min(Math.max(Math.abs(numericValue) / 100, 12), 100);

                  return (
                    <div key={name} className="sensor-cell" title={sensorTooltip(name)}>
                      <div className="sensor-meta">
                        <span className="sensor-name mono">{name}</span>
                        <span className="sensor-value mono">{numericValue.toFixed(2)}</span>
                      </div>
                      <div className="sensor-track">
                        <span
                          className="sensor-fill"
                          style={{
                            width: `${normalizedWidth}%`,
                            background: themeColor,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {activeTab === "History" && (
          <div className="tab-content">
            <section className="panel panel-full">
              <div className="panel-header">
                <div>
                  <p className="panel-kicker">Event log</p>
                  <h3>Operational history</h3>
                </div>
              </div>

              <div className="history-list">
                {events.length === 0 && (
                  <p style={{ color: 'var(--muted)', fontSize: 13 }}>
                    No events yet — this fills in live as machines trip critical, get acknowledged, faults get injected, or units are marked resolved.
                  </p>
                )}
                {events.map((event, idx) => (
                  <div key={`${event.time}-${idx}`} className={`history-item ${event.tone}`}>
                    <span className="history-time mono">{event.time}</span>
                    <div className="history-content">
                      <span className={`status-dot ${event.tone}`} />
                      <span>{event.label}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        <footer className="stats-bar">
          <div className="stat-box">
            <span className="stat-label">Dataset</span>
            <strong>TEP FaultFree</strong>
          </div>
          <div className="stat-box">
            <span className="stat-label">Algorithm</span>
            <strong>PCA / AE</strong>
          </div>
          <div className="stat-box">
            <span className="stat-label">Channels</span>
            <strong>41 process sensors</strong>
          </div>
          <div className="stat-box">
            <span className="stat-label">Status</span>
            <strong style={{ color: themeColor }}>{selectedMeta.label.toUpperCase()}</strong>
          </div>
        </footer>
      </main>
    </div>
  );
}
