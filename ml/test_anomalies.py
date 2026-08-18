import pandas as pd
import numpy as np
import joblib
from tensorflow.keras.models import load_model

print("Loading model...")

model = load_model("../models/tep_autoencoder.keras")
scaler = joblib.load("../models/scaler.pkl")

print("Model loaded successfully!")

# Load dataset
df = pd.read_csv("../dataset/TEP_FaultFree_Training.csv")

# 41 process measurements
columns = [f"xmeas_{i}" for i in range(1, 42)]

X = df[columns]

# Scale
X_scaled = scaler.transform(X)

# Reconstruction
reconstructed = model.predict(
    X_scaled,
    verbose=0
)

# Reconstruction error
errors = np.mean(
    np.square(X_scaled - reconstructed),
    axis=1
)

# Threshold
threshold = np.percentile(errors, 95)

# Add results
df["reconstruction_error"] = errors

df["status"] = np.where(
    errors > threshold,
    "ANOMALY",
    "NORMAL"
)

# Save results
df.to_csv(
    "../dataset/anomaly_results.csv",
    index=False
)

print("\n==============================")
print("ANOMALY TEST RESULTS")
print("==============================")

print("Total samples:", len(df))
print("Threshold:", threshold)

print(
    "Normal samples:",
    (df["status"] == "NORMAL").sum()
)

print(
    "Anomaly samples:",
    (df["status"] == "ANOMALY").sum()
)

print("\nTop 10 highest reconstruction errors:")

print(
    df[
        [
            "simulationRun",
            "sample",
            "reconstruction_error",
            "status"
        ]
    ]
    .sort_values(
        "reconstruction_error",
        ascending=False
    )
    .head(10)
)

print("\nResults saved to:")
print("../dataset/anomaly_results.csv")