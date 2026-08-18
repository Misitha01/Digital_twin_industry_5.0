import pandas as pd

DATA_PATH = "../dataset/TEP_FaultFree_Training.csv"

print("Loading TEP dataset...")

df = pd.read_csv(DATA_PATH)

print("\n========== DATASET INFORMATION ==========")

print("Shape:", df.shape)

print("\nColumns:")
print(df.columns.tolist())

print("\nFirst 5 rows:")
print(df.head())

print("\nData types:")
print(df.dtypes)

print("\nMissing values:")
print(df.isnull().sum())

print("\nBasic statistics:")
print(df.describe())

print("\nDataset loaded successfully!")