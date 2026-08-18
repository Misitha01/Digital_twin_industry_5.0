import pandas as pd

DATA_PATH = "../dataset/TEP_FaultFree_Training.csv"

df = pd.read_csv(DATA_PATH)

print("=" * 60)
print("TEP DATASET STRUCTURE")
print("=" * 60)

# Basic information
print("\nTotal rows:", len(df))

# Simulation runs
print("\nNumber of simulation runs:")
print(df["simulationRun"].nunique())

# Samples per simulation run
print("\nSamples per simulation run:")
print(df.groupby("simulationRun")["sample"].count().describe())

# First simulation run
run1 = df[df["simulationRun"] == 1]

print("\nSimulation Run 1:")
print("Rows:", len(run1))

print("\nFirst samples:")
print(run1[["simulationRun", "sample", "xmeas_1", "xmeas_2", "xmeas_3"]].head(10))

print("\nLast samples:")
print(run1[["simulationRun", "sample", "xmeas_1", "xmeas_2", "xmeas_3"]].tail(10))

# Check sample numbering
print("\nSample range for Run 1:")
print("Minimum sample:", run1["sample"].min())
print("Maximum sample:", run1["sample"].max())

# Check fault values
print("\nFault values:")
print(df["faultNumber"].unique())

# Count measurement variables
measurement_columns = [
    col for col in df.columns
    if col.startswith("xmeas_")
]

# Count manipulated variables
control_columns = [
    col for col in df.columns
    if col.startswith("xmv_")
]

print("\nNumber of measurement variables:", len(measurement_columns))
print("Number of manipulated variables:", len(control_columns))

print("\nMeasurement variables:")
print(measurement_columns)

print("\nManipulated variables:")
print(control_columns)