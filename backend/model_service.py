import os
import pandas as pd
import numpy as np
import joblib

from tensorflow.keras.models import load_model


# ==================================================
# PATHS
# ==================================================

BASE_DIR = os.path.dirname(
    os.path.dirname(
        os.path.abspath(__file__)
    )
)

MODEL_PATH = os.path.join(
    BASE_DIR,
    "models",
    "tep_autoencoder.keras"
)

SCALER_PATH = os.path.join(
    BASE_DIR,
    "models",
    "scaler.pkl"
)

DATASET_PATH = os.path.join(
    BASE_DIR,
    "dataset",
    "TEP_FaultFree_Training.csv"
)

ANOMALY_PATH = os.path.join(
    BASE_DIR,
    "dataset",
    "anomaly_results.csv"
)


# ==================================================
# LOAD MODEL
# ==================================================

print("Loading Autoencoder...")

model = load_model(MODEL_PATH)

print("Loading scaler...")

scaler = joblib.load(SCALER_PATH)

print("Loading TEP dataset...")

df = pd.read_csv(DATASET_PATH)

print("Dataset loaded:", df.shape)


# ==================================================
# LOAD ANOMALY RESULTS
# ==================================================

print("Loading anomaly results...")

anomaly_df = pd.read_csv(ANOMALY_PATH)

print(
    "Anomaly results loaded:",
    anomaly_df.shape
)


# ==================================================
# SENSOR VARIABLES
# ==================================================

measurement_columns = [
    f"xmeas_{i}"
    for i in range(1, 42)
]


# ==================================================
# THRESHOLD
# ==================================================

THRESHOLD = 0.8507147161751144


# ==================================================
# NOMINAL OPERATING POINT (for drift reversion / clamping)
# ==================================================
# scaler.mean_ / scaler.scale_ are the per-column mean and std the
# StandardScaler learned from normal training data — i.e. exactly
# "what does healthy operation look like" for every xmeas column, in
# the same column order as measurement_columns. We reuse them as the
# center the simulated drift should orbit, instead of letting the
# random walk wander unboundedly.
NOMINAL = dict(zip(measurement_columns, scaler.mean_))
STD = dict(zip(measurement_columns, scaler.scale_))


# ==================================================
# GET MACHINE DATA
# ==================================================

def get_machine_data(
    simulation_run=1,
    sample=1
):

    # ----------------------------------------------
    # Find sensor row
    # ----------------------------------------------

    row = df[
        (df["simulationRun"] == simulation_run)
        &
        (df["sample"] == sample)
    ]

    if row.empty:
        return None


    # ----------------------------------------------
    # Get sensor values
    # ----------------------------------------------

    values = row[
        measurement_columns
    ]


    # ----------------------------------------------
    # Scale values
    # ----------------------------------------------

    scaled_values = scaler.transform(values)


    # ----------------------------------------------
    # Autoencoder reconstruction
    # ----------------------------------------------

    reconstructed = model.predict(
        scaled_values,
        verbose=0
    )


    # ----------------------------------------------
    # Reconstruction error
    # ----------------------------------------------

    error = np.mean(
        np.square(
            scaled_values - reconstructed
        ),
        axis=1
    )[0]


    # ----------------------------------------------
    # Determine status
    # ----------------------------------------------

    status = (
        "ANOMALY"
        if error > THRESHOLD
        else "NORMAL"
    )


    # ----------------------------------------------
    # Sensor data
    # ----------------------------------------------

    sensor_data = {}

    for column in measurement_columns:

        sensor_data[column] = float(
            row[column].iloc[0]
        )


    # ----------------------------------------------
    # Return result
    # ----------------------------------------------

    return {

        "simulationRun": simulation_run,

        "sample": sample,

        "sensor_data": sensor_data,

        "anomaly_score": float(error),

        "threshold": THRESHOLD,

        "status": status
    }


# ==================================================
# GET TOP ANOMALY DATA
# ==================================================

def get_top_anomalies(limit=10):

    results = anomaly_df.sort_values(
        "reconstruction_error",
        ascending=False
    ).head(limit)

    machines = []

    for _, anomaly in results.iterrows():

        simulation_run = int(
            anomaly["simulationRun"]
        )

        sample = int(
            anomaly["sample"]
        )

        data = get_machine_data(
            simulation_run,
            sample
        )

        if data is not None:

            machines.append(data)

    return machines


# ==================================================
# ANOMALY SCORING FROM A LIVE SENSOR DICT
# ==================================================

def compute_anomaly_from_sensor_dict(sensor_dict):
    """
    Compute the autoencoder reconstruction error and status from a plain sensor dict.
    Returns (error, status)
    """
    # Build 1xN array in the same column order
    values = np.array([sensor_dict[col] for col in measurement_columns]).reshape(1, -1)
    # scale
    scaled = scaler.transform(values)
    # reconstruct
    reconstructed = model.predict(scaled, verbose=0)
    error = float(np.mean(np.square(scaled - reconstructed), axis=1)[0])
    status = "ANOMALY" if error > THRESHOLD else "NORMAL"
    return error, status


# ==================================================
# PER-SENSOR ROOT-CAUSE CONTRIBUTIONS
# ==================================================

def get_sensor_contributions(sensor_dict, top_n=5):
    """
    Break the autoencoder's total reconstruction error down per sensor
    column and return the biggest offenders, sorted descending.

    This answers "which sensor is actually the problem" for a machine
    that's currently flagged ANOMALY/CRITICAL: the columns the
    autoencoder reconstructs worst are the ones most responsible for
    the elevated anomaly score, i.e. the most likely root cause.
    """
    values = np.array([sensor_dict[col] for col in measurement_columns]).reshape(1, -1)
    scaled = scaler.transform(values)
    reconstructed = model.predict(scaled, verbose=0)
    per_sensor_error = np.square(scaled - reconstructed)[0]

    contributions = sorted(
        zip(measurement_columns, per_sensor_error.tolist()),
        key=lambda x: x[1],
        reverse=True
    )

    total = float(np.sum(per_sensor_error)) or 1.0

    return [
        {
            "sensor": col,
            "contribution": err,
            "pct_of_total_error": round((err / total) * 100, 2),
        }
        for col, err in contributions[:top_n]
    ]


# ==================================================
# SIMPLE PHYSICS / DRIFT SIMULATION  (fixed: mean-reverting, bounded)
# ==================================================

# How strongly each step pulls a value back toward its nominal (trained-normal)
# value. 0 = pure random walk (the old, buggy behaviour). Higher = snaps back
# faster and stays closer to normal. 0.03-0.08 gives a realistic "hovers near
# normal, occasionally drifts" feel without ever running away permanently.
REVERSION_STRENGTH = 0.05

# Hard clamp: never let a value stray further than this many std-devs from
# its nominal value, no matter what noise/coupling terms do. This is the
# safety net that guarantees "critical forever" can't happen from drift alone.
MAX_STD_DEVIATION = 4.0


def _reverting_step(col, current_value, noise_scale=0.003):
    """
    One mean-reverting random-walk step for a single column:
    pulls toward NOMINAL[col], adds proportionate noise, then hard-clamps
    to +/- MAX_STD_DEVIATION standard deviations so a run of unlucky noise
    (or a coupled term from another sensor) can never push it into
    permanently-critical territory.
    """
    nominal = NOMINAL[col]
    std = STD[col] if STD[col] > 1e-6 else 1.0

    # pull back toward nominal
    reverted = current_value + REVERSION_STRENGTH * (nominal - current_value)

    # add noise, scaled relative to the column's own natural spread
    # (rather than its raw magnitude, which is what caused runaway drift
    # on large-magnitude columns like pressures/flows in the old version)
    reverted += float(np.random.normal(scale=noise_scale * std))

    # hard clamp so this column can never wander more than N std-devs
    # from what the model was actually trained on
    lower = nominal - MAX_STD_DEVIATION * std
    upper = nominal + MAX_STD_DEVIATION * std
    return float(np.clip(reverted, lower, upper))


def apply_physics_step(sensor_dict, machine_id):
    """
    Apply a small, mean-reverting physics-inspired update to sensor values so
    they hover around realistic operating conditions instead of drifting away
    unboundedly. Returns a new sensor dict (does not mutate input).
    """
    new = sensor_dict.copy()

    def noise(scale=1.0):
        return float(np.random.normal(scale=scale))

    # Generic mean-reverting random walk on all sensors
    for col in measurement_columns:
        base = float(sensor_dict.get(col, NOMINAL[col]))
        new[col] = _reverting_step(col, base)

    # ---- per-machine causal couplings, layered on top of the reverted values ----
    # These still nudge related sensors together, but because every column
    # above was already pulled back toward nominal and clamped, these
    # couplings can no longer compound into unbounded drift.

    # Reactor (1): temp xmeas_9, pressure xmeas_7, cooling outlet xmeas_21
    if machine_id == 1:
        t = new.get("xmeas_9", NOMINAL["xmeas_9"])
        p = new.get("xmeas_7", NOMINAL["xmeas_7"])
        cw = new.get("xmeas_21", NOMINAL["xmeas_21"])
        t_delta = t - NOMINAL["xmeas_9"]
        p += t_delta * 0.01
        cw += t_delta * 0.02
        new["xmeas_7"] = float(np.clip(p, NOMINAL["xmeas_7"] - MAX_STD_DEVIATION * STD["xmeas_7"],
                                        NOMINAL["xmeas_7"] + MAX_STD_DEVIATION * STD["xmeas_7"]))
        new["xmeas_21"] = float(np.clip(cw, NOMINAL["xmeas_21"] - MAX_STD_DEVIATION * STD["xmeas_21"],
                                         NOMINAL["xmeas_21"] + MAX_STD_DEVIATION * STD["xmeas_21"]))

    # Condenser (2): xmeas_22 follows reactor temp but lower, still reverting
    if machine_id == 2:
        reactor_temp = sensor_dict.get("xmeas_9", NOMINAL["xmeas_9"])
        cond = new.get("xmeas_22", NOMINAL["xmeas_22"])
        cond += (reactor_temp - NOMINAL["xmeas_9"]) * 0.02
        new["xmeas_22"] = float(np.clip(cond, NOMINAL["xmeas_22"] - MAX_STD_DEVIATION * STD["xmeas_22"],
                                         NOMINAL["xmeas_22"] + MAX_STD_DEVIATION * STD["xmeas_22"]))

    # Separator (3): coupling between level and underflow only, both already reverted above
    if machine_id == 3:
        level = new.get("xmeas_12", NOMINAL["xmeas_12"])
        under = new.get("xmeas_14", NOMINAL["xmeas_14"])
        under += (level - NOMINAL["xmeas_12"]) * 0.02
        new["xmeas_14"] = float(np.clip(under, NOMINAL["xmeas_14"] - MAX_STD_DEVIATION * STD["xmeas_14"],
                                         NOMINAL["xmeas_14"] + MAX_STD_DEVIATION * STD["xmeas_14"]))

    # Compressor (4): work follows recycle flow, both already reverted above
    if machine_id == 4:
        flow = new.get("xmeas_5", NOMINAL["xmeas_5"])
        work = new.get("xmeas_20", NOMINAL["xmeas_20"])
        work += (flow - NOMINAL["xmeas_5"]) * 0.8
        new["xmeas_20"] = float(np.clip(work, NOMINAL["xmeas_20"] - MAX_STD_DEVIATION * STD["xmeas_20"],
                                         NOMINAL["xmeas_20"] + MAX_STD_DEVIATION * STD["xmeas_20"]))

    # Stripper (5): temp follows steam flow, both already reverted above
    if machine_id == 5:
        steam = new.get("xmeas_19", NOMINAL["xmeas_19"])
        temp = new.get("xmeas_18", NOMINAL["xmeas_18"])
        temp += (steam - NOMINAL["xmeas_19"]) * 0.01
        new["xmeas_18"] = float(np.clip(temp, NOMINAL["xmeas_18"] - MAX_STD_DEVIATION * STD["xmeas_18"],
                                         NOMINAL["xmeas_18"] + MAX_STD_DEVIATION * STD["xmeas_18"]))

    return new


# ==================================================
# OPTIONAL: force a real anomaly on demand for demos
# ==================================================

def inject_fault(sensor_dict, column, std_multiplier=6.0):
    """
    Push a single column std_multiplier standard deviations away from nominal,
    deliberately outside the normal clamp range, so you can demonstrate the
    anomaly detector actually catching something on demand instead of it
    being permanently critical. Call this from a /debug/inject route.
    """
    new = sensor_dict.copy()
    nominal = NOMINAL[column]
    std = STD[column] if STD[column] > 1e-6 else 1.0
    new[column] = float(nominal + std_multiplier * std)
    return new