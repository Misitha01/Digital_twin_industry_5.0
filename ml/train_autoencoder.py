import pandas as pd
import numpy as np

from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
import joblib
from tensorflow.keras.models import Model
from tensorflow.keras.layers import Input, Dense
from tensorflow.keras.callbacks import EarlyStopping

print("Loading dataset...")

# --------------------------------------------------
# 1. Load dataset
# --------------------------------------------------

df = pd.read_csv("../dataset/TEP_FaultFree_Training.csv")

print("Dataset shape:", df.shape)

# --------------------------------------------------
# 2. Select process measurements
# --------------------------------------------------

measurement_columns = [
    f"xmeas_{i}"
    for i in range(1, 42)
]

X = df[measurement_columns]

print("Input shape:", X.shape)

# --------------------------------------------------
# 3. Scale data
# --------------------------------------------------

scaler = StandardScaler()



joblib.dump(scaler, "../models/scaler.pkl")
print("Scaler saved successfully!")
X_scaled = scaler.fit_transform(X)

print("Scaled shape:", X_scaled.shape)

# --------------------------------------------------
# 4. Train / validation split
# --------------------------------------------------

X_train, X_test = train_test_split(
    X_scaled,
    test_size=0.2,
    random_state=42
)

print("Training samples:", X_train.shape)
print("Testing samples:", X_test.shape)

# --------------------------------------------------
# 5. Build Autoencoder
# --------------------------------------------------

input_dim = X_train.shape[1]

input_layer = Input(shape=(input_dim,))

# Encoder

encoded = Dense(
    32,
    activation="relu"
)(input_layer)

encoded = Dense(
    16,
    activation="relu"
)(encoded)

encoded = Dense(
    8,
    activation="relu"
)(encoded)

# Decoder

decoded = Dense(
    16,
    activation="relu"
)(encoded)

decoded = Dense(
    32,
    activation="relu"
)(decoded)

decoded = Dense(
    input_dim,
    activation="linear"
)(decoded)

# Complete model

autoencoder = Model(
    input_layer,
    decoded
)

# --------------------------------------------------
# 6. Compile
# --------------------------------------------------

autoencoder.compile(
    optimizer="adam",
    loss="mse"
)

autoencoder.summary()

# --------------------------------------------------
# 7. Train
# --------------------------------------------------

early_stopping = EarlyStopping(
    monitor="val_loss",
    patience=5,
    restore_best_weights=True
)

history = autoencoder.fit(
    X_train,
    X_train,
    validation_data=(X_test, X_test),
    epochs=50,
    batch_size=256,
    callbacks=[early_stopping],
    verbose=1
)

# --------------------------------------------------
# 8. Calculate reconstruction error
# --------------------------------------------------

X_pred = autoencoder.predict(
    X_test,
    verbose=0
)

reconstruction_error = np.mean(
    np.square(X_test - X_pred),
    axis=1
)

print("\nReconstruction Error")
print("--------------------")

print(
    "Mean:",
    reconstruction_error.mean()
)

print(
    "Maximum:",
    reconstruction_error.max()
)

print(
    "95th percentile:",
    np.percentile(
        reconstruction_error,
        95
    )
)

# --------------------------------------------------
# 9. Save model
# --------------------------------------------------

autoencoder.save(
    "../models/tep_autoencoder.keras"
)

print("\nModel saved successfully!")