import pandas as pd
import joblib
from sklearn.preprocessing import StandardScaler

# Load dataset
df = pd.read_csv("../dataset/TEP_FaultFree_Training.csv")

# Select process measurements
measurement_columns = [
    f"xmeas_{i}" for i in range(1, 42)
]

X = df[measurement_columns]

print("Original data shape:", X.shape)

# Create scaler
scaler = StandardScaler()

# Fit and transform
X_scaled = scaler.fit_transform(X)

print("Scaled data shape:", X_scaled.shape)

# Save scaler
joblib.dump(scaler, "../models/scaler.pkl")

print("Scaler saved successfully!")