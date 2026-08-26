from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import time
from model_service import (
    get_machine_data,
    get_top_anomalies,
    apply_physics_step,
    compute_anomaly_from_sensor_dict,
    get_sensor_contributions,
    inject_fault,
    THRESHOLD
)


app = FastAPI(
    title="Digital Twin Industrial API"
)

# Sample counter for dynamic values
current_sample = 1
anomaly_detected = False  # Track if anomaly has been detected


# ==================================================
# CORS
# ==================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==================================================
# HOME
# ==================================================

@app.get("/")
def home():

    return {
        "message":
        "Digital Twin Industrial Backend Running"
    }


# ==================================================
# MACHINES
# ==================================================

@app.get("/machines")
def get_machines():
    """
    Return a live-updating set of 5 machines. Instead of jumping through dataset samples,
    maintain an internal state per machine and apply a small physics/drift step on each call.
    """
    global machine_states, sample_counters

    machines = []

    # Initialize machine_states on first call
    if 'machine_states' not in globals():
        machine_states = {}
        sample_counters = {i: 1 for i in range(1, 6)}
        for machine_id in range(1, 6):
            base = get_machine_data(simulation_run=machine_id, sample=1)
            if base is not None:
                machine_states[machine_id] = {
                    'sensor_data': base['sensor_data'].copy(),
                    'simulationRun': base['simulationRun'],
                }

    # Update each machine state and compute anomaly score
    for machine_id in range(1, 6):
        state = machine_states.get(machine_id)
        if state is None:
            continue

        # apply physics/drift step — but NOT while a fault is being held
        # for a demo. A frozen machine keeps its injected sensor values so
        # the anomaly score stays put instead of drifting/reverting away,
        # and (per the mean-reverting fix) doing this to one machine has
        # no effect on the other four.
        if not state.get('fault_active'):
            state['sensor_data'] = apply_physics_step(state['sensor_data'], machine_id)

        # compute anomaly using autoencoder
        error, status = compute_anomaly_from_sensor_dict(state['sensor_data'])

        # respect acknowledgement flag (suppress critical for a short window)
        ack_ts = state.get('ack_ts')
        ACK_DURATION = 300.0  # seconds to treat a machine as acknowledged (5 minutes)
        if ack_ts and (time.time() - ack_ts) < ACK_DURATION:
            status = 'ACKED'
            # reduce visible anomaly score so UI shows normal/acked state
            error = 0.0

        # increment sample counter (for historical indexing)
        sample_counters[machine_id] += 1
        sample_idx = sample_counters[machine_id]

        machines.append({
            'machine_id': machine_id,
            'simulationRun': state.get('simulationRun', machine_id),
            'sample': sample_idx,
            'status': status,
            'anomaly_score': error,
            'threshold': THRESHOLD,
            'fault_active': bool(state.get('fault_active', False)),
            'fault_column': state.get('fault_column'),
            'sensor_data': state['sensor_data']
        })

    return machines


# ==================================================
# CONTROL / ACKNOWLEDGE / RESOLVE
# ==================================================

@app.post('/control')
def control(payload: dict):
    """Simple control/ack endpoint. Expects JSON: { machine_id: int, action: 'ack'|'clear'|'resolve' }

    - 'ack'     sets an acknowledgement timestamp which suppresses the critical state for a short duration
    - 'clear'   removes acknowledgement
    - 'resolve' clears an injected fault (if any) and resets that machine's sensor
                data back to its clean nominal seed, so it resumes normal live
                drift from the same starting point as on server boot
    """
    machine_id = int(payload.get('machine_id', 0))
    action = payload.get('action')

    if 'machine_states' not in globals() or machine_id not in machine_states:
        return { 'error': 'unknown machine_id' }

    if action == 'ack':
        machine_states[machine_id]['ack_ts'] = time.time()
        return { 'message': 'acknowledged', 'machine_id': machine_id }

    if action == 'clear':
        machine_states[machine_id].pop('ack_ts', None)
        return { 'message': 'ack cleared', 'machine_id': machine_id }

    if action == 'resolve':
        machine_states[machine_id].pop('fault_active', None)
        machine_states[machine_id].pop('fault_column', None)
        machine_states[machine_id].pop('ack_ts', None)

        fresh = get_machine_data(simulation_run=machine_id, sample=1)
        if fresh is not None:
            machine_states[machine_id]['sensor_data'] = fresh['sensor_data'].copy()

        return { 'message': 'resolved', 'machine_id': machine_id }

    return { 'error': 'unknown action' }


# ==================================================
# DEBUG / DEMO: INJECT A FAULT ON DEMAND
# ==================================================

@app.post('/debug/inject')
def debug_inject(payload: dict):
    """
    Force one sensor on one machine out of its normal range, so you can
    demo the anomaly detector actually catching something instead of
    waiting for random drift.

    Expects JSON: { machine_id: int, column: 'xmeas_9', std_multiplier?: 6.0 }

    Effects:
    - Only the targeted machine's sensor dict is touched.
    - That machine is marked fault_active=True, which makes /machines skip
      its normal drift step so the injected value (and anomaly score) holds
      steady instead of reverting back to normal on its own.
    - Because normal drift is mean-reverting and clamped, the other four
      machines are completely unaffected — this was the whole point of the
      earlier fix, so this endpoint is a clean way to prove it live.
    """
    if 'machine_states' not in globals():
        return { 'error': 'system not initialized yet, call GET /machines first' }

    machine_id = int(payload.get('machine_id', 0))
    column = payload.get('column')
    std_multiplier = float(payload.get('std_multiplier', 6.0))

    if machine_id not in machine_states:
        return { 'error': 'unknown machine_id' }

    if not column:
        return { 'error': 'column is required, e.g. "xmeas_9"' }

    state = machine_states[machine_id]
    state['sensor_data'] = inject_fault(state['sensor_data'], column, std_multiplier)
    state['fault_active'] = True
    state['fault_column'] = column
    state.pop('ack_ts', None)  # a fresh fault should not be pre-suppressed by an old ack

    error, status = compute_anomaly_from_sensor_dict(state['sensor_data'])

    return {
        'message': 'fault injected',
        'machine_id': machine_id,
        'column': column,
        'std_multiplier': std_multiplier,
        'anomaly_score': error,
        'status': status,
    }


# ==================================================
# ROOT CAUSE: WHICH SENSOR(S) ARE DRIVING THE ERROR
# ==================================================

@app.get('/machine/{machine_id}/root-cause')
def root_cause(machine_id: int, top_n: int = 5):
    """
    Break the current anomaly score down by sensor column so you can show
    "here is the specific sensor/part responsible" instead of just a single
    aggregate number.
    """
    if 'machine_states' not in globals() or machine_id not in machine_states:
        return { 'error': 'unknown machine_id' }

    state = machine_states[machine_id]
    error, status = compute_anomaly_from_sensor_dict(state['sensor_data'])

    return {
        'machine_id': machine_id,
        'status': status,
        'anomaly_score': error,
        'threshold': THRESHOLD,
        'fault_active': bool(state.get('fault_active', False)),
        'injected_column': state.get('fault_column'),
        'top_contributors': get_sensor_contributions(state['sensor_data'], top_n=top_n),
    }


# ==================================================
# RESET SYSTEM
# ==================================================

@app.post("/reset")
def reset_system():
    """Reset anomaly state and restart data stream"""

    global current_sample, anomaly_detected, machine_states, sample_counters

    current_sample = 1
    anomaly_detected = False

    # also drop any live per-machine state so /machines re-seeds from
    # the dataset from scratch on the next call
    if 'machine_states' in globals():
        del machine_states
    if 'sample_counters' in globals():
        del sample_counters

    return {
        "message": "System reset successfully",
        "current_sample": current_sample,
        "anomaly_detected": anomaly_detected
    }


# ==================================================
# TOP ANOMALIES
# ==================================================

@app.get("/anomalies")
def anomalies():

    results = get_top_anomalies(10)

    response = []

    for index, data in enumerate(results):

        response.append({

            "machine_id":
                index + 1,

            "simulationRun":
                data["simulationRun"],

            "sample":
                data["sample"],

            "status":
                data["status"],

            "anomaly_score":
                data["anomaly_score"],

            "threshold":
                data["threshold"],

            "sensor_data":
                data["sensor_data"]
        })

    return response


# ==================================================
# SINGLE MACHINE
# ==================================================

@app.get(
    "/machine/{simulation_run}/{sample}"
)
def machine(
    simulation_run: int,
    sample: int
):

    result = get_machine_data(
        simulation_run,
        sample
    )

    if result is None:

        return {
            "error":
            "Machine data not found"
        }

    return result