import os
import joblib
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import IsolationForest
from xgboost import XGBClassifier

# 1. Load & clean data (matching your notebook)
df = pd.read_csv("ml/data/ai4i2020.csv").drop_duplicates()

features = [
    "Air temperature [K]",
    "Process temperature [K]",
    "Rotational speed [rpm]",
    "Torque [Nm]",
    "Tool wear [min]"
]

X = df[features].copy()
X.columns = [
    "air_temperature",
    "process_temperature",
    "rotational_speed",
    "torque",
    "tool_wear"
]
y = df["Machine failure"]

# 2. Stratified split & training-only scaling
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

scaler = StandardScaler()
X_train_scaled = scaler.fit_transform(X_train)

# 3. Train XGBoost (on unscaled features, matching your 78.33% F1 notebook setup)
xgb_model = XGBClassifier(
    n_estimators=100,
    max_depth=4,
    learning_rate=0.1,
    random_state=42,
    eval_metric="logloss"
)
xgb_model.fit(X_train, y_train)

# 4. Train Isolation Forest (on scaled features so RPM doesn't dominate Torque)
iso_model = IsolationForest(
    n_estimators=100,
    contamination=0.0339,  # Matches actual 3.39% dataset failure rate
    random_state=42
)
iso_model.fit(X_train_scaled)

# 5. Save artifacts to ml/artifacts/
os.makedirs("ml/artifacts", exist_ok=True)
joblib.dump(xgb_model, "ml/artifacts/xgb_model.joblib")
joblib.dump(iso_model, "ml/artifacts/iso_model.joblib")
joblib.dump(scaler, "ml/artifacts/scaler.joblib")
joblib.dump(list(X.columns), "ml/artifacts/feature_names.joblib")

print("Saved all 4 model artifacts to ml/artifacts/ successfully!")