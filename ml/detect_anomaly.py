import pandas as pd
import numpy as np
import joblib
from tensorflow.keras.models import load_model

# ==============================
# LOAD MODEL
# ==============================

print("Loading model...")

model = load_model("../models/tep_autoencoder.keras")
scaler = joblib.load("../models/scaler.pkl")

print("Model loaded successfully!")


# ==============================
# LOAD DATA
# ==============================

df = pd.read_csv("../dataset/TEP_FaultFree_Training.csv")

# Select 41 process measurements
X = df[[f"xmeas_{i}" for i in range(1, 42)]]

# Scale data
X_scaled = scaler.transform(X)


# ==============================
# RECONSTRUCTION
# ==============================

reconstructed = model.predict(
    X_scaled,
    verbose=0
)


# ==============================
# RECONSTRUCTION ERROR
# ==============================

errors = np.mean(
    np.square(X_scaled - reconstructed),
    axis=1
)


# ==============================
# THRESHOLD
# ==============================

threshold = np.percentile(errors, 95)


print("\n==============================")
print("ANOMALY DETECTION RESULTS")
print("==============================")

print("Mean Error:", errors.mean())
print("Maximum Error:", errors.max())
print("95% Threshold:", threshold)


# ==============================
# TEST FIRST SAMPLE
# ==============================

error = errors[0]

print("\nFirst Sample")
print("------------")
print("Reconstruction Error:", error)

if error > threshold:
    print("Status: ANOMALY")
else:
    print("Status: NORMAL")