from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from model_service import (
    get_machine_data,
    get_top_anomalies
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

    global current_sample, anomaly_detected
    
    machines = []

    # Use different samples so dashboard
    # represents different machine states

    for machine_id in range(1, 6):

        data = get_machine_data(
            simulation_run=machine_id,
            sample=current_sample
        )

        if data is not None:

            machines.append({

                "machine_id":
                    machine_id,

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

            # Check if anomaly detected
            if data["status"] == "ANOMALY":
                anomaly_detected = True

    # Only increment if NO anomaly has been detected
    if not anomaly_detected:
        current_sample += 1
    
    return machines


# ==================================================
# RESET SYSTEM
# ==================================================

@app.post("/reset")
def reset_system():
    """Reset anomaly state and restart data stream"""
    
    global current_sample, anomaly_detected
    
    current_sample = 1
    anomaly_detected = False
    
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