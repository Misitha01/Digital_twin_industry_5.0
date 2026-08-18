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