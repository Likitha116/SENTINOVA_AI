import os
import joblib
import numpy as np
import pandas as pd
import shap
from sklearn.metrics.pairwise import euclidean_distances

# Locate artifacts relative to project root
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../"))
ARTIFACTS_DIR = os.path.join(BASE_DIR, "ml", "artifacts")
DATA_PATH = os.path.join(BASE_DIR, "ml", "data", "ai4i2020.csv")

xgb_model = joblib.load(os.path.join(ARTIFACTS_DIR, "xgb_model.joblib"))
iso_model = joblib.load(os.path.join(ARTIFACTS_DIR, "iso_model.joblib"))
scaler = joblib.load(os.path.join(ARTIFACTS_DIR, "scaler.joblib"))
FEATURE_NAMES = joblib.load(os.path.join(ARTIFACTS_DIR, "feature_names.joblib"))

# Initialize SHAP TreeExplainer once on startup for fast inference
explainer = shap.TreeExplainer(xgb_model)

# Load historical failures for the "Similar Problems Finder" (Feature #15)
_df = pd.read_csv(DATA_PATH).drop_duplicates()
_feature_map = {
    "Air temperature [K]": "air_temperature",
    "Process temperature [K]": "process_temperature",
    "Rotational speed [rpm]": "rotational_speed",
    "Torque [Nm]": "torque",
    "Tool wear [min]": "tool_wear",
}
_failures_df = _df[_df["Machine failure"] == 1].copy()
_failures_X = _failures_df[list(_feature_map.keys())].rename(columns=_feature_map)
_failures_scaled = scaler.transform(_failures_X)

SAFE_BASELINES = {
    "air_temperature": 300.0,
    "process_temperature": 310.0,
    "rotational_speed": 1500.0,
    "torque": 40.0,
    "tool_wear": 80.0,
}

def _detect_failure_mode(row: pd.Series) -> str:
    for mode in ["TWF", "HDF", "PWF", "OSF", "RNF"]:
        if row.get(mode, 0) == 1:
            return mode
    return "General Mechanical Fault"

def analyze_sensor_reading(reading: dict) -> dict:
    """Runs XGBoost, Isolation Forest, SHAP, Counterfactuals, and Similar Case Search."""
    input_df = pd.DataFrame([[reading[col] for col in FEATURE_NAMES]], columns=FEATURE_NAMES)
    scaled_input = scaler.transform(input_df)

    # 1. XGBoost failure probability & Isolation Forest anomaly flag
    failure_prob = float(xgb_model.predict_proba(input_df)[0][1])
    iso_pred = int(iso_model.predict(scaled_input)[0])  # -1 = anomaly, 1 = normal
    iso_score = float(-iso_model.score_samples(scaled_input)[0])  # Higher = more anomalous
    is_anomaly = iso_pred == -1

    # 2. Unified Machine Health Score (0 to 100) & Status
    anomaly_penalty = 15.0 if is_anomaly else 0.0
    health_score = round(max(0.0, min(100.0, (1.0 - failure_prob) * 100.0 - anomaly_penalty)), 1)

    if health_score >= 75:
        status = "Healthy"
    elif health_score >= 45:
        status = "Warning"
    else:
        status = "Critical"

    # 3. SHAP Feature Attributions
    shap_vals = explainer.shap_values(input_df)
    if isinstance(shap_vals, list):
        shap_vals = shap_vals[1]
    raw_shap = shap_vals[0]

    attributions = []
    for idx, feat in enumerate(FEATURE_NAMES):
        attributions.append({
            "feature": feat,
            "value": round(float(reading[feat]), 2),
            "shap_value": round(float(raw_shap[idx]), 4),
            "impact": "Increases Risk" if raw_shap[idx] > 0 else "Reduces Risk",
        })
    attributions.sort(key=lambda x: abs(x["shap_value"]), reverse=True)

    # 4. Counterfactual Explanation ("What If?" remediation search)
    counterfactuals = []
    if failure_prob >= 0.35 or is_anomaly:
        test_reading = reading.copy()
        for attr in attributions:
            feat = attr["feature"]
            if attr["shap_value"] > 0:
                original_val = test_reading[feat]
                safe_val = SAFE_BASELINES[feat]
                # Step 60% toward safe baseline
                adjusted_val = round(original_val + 0.6 * (safe_val - original_val), 2)
                test_reading[feat] = adjusted_val

                new_df = pd.DataFrame([[test_reading[col] for col in FEATURE_NAMES]], columns=FEATURE_NAMES)
                new_prob = float(xgb_model.predict_proba(new_df)[0][1])

                counterfactuals.append({
                    "parameter": feat,
                    "current_value": original_val,
                    "suggested_value": adjusted_val,
                    "new_failure_probability": round(new_prob * 100, 1),
                    "risk_reduction": round((failure_prob - new_prob) * 100, 1),
                })
                if new_prob < 0.25:
                    break

    # 5. Similar Problems Finder (Nearest historical failures in scaled space)
    distances = euclidean_distances(scaled_input, _failures_scaled)[0]
    nearest_indices = np.argsort(distances)[:3]
    similar_cases = []
    for idx in nearest_indices:
        row = _failures_df.iloc[idx]
        similar_cases.append({
            "udi": int(row["UDI"]),
            "product_id": str(row["Product ID"]),
            "failure_mode": _detect_failure_mode(row),
            "similarity_score": round(max(0.0, 100.0 - float(distances[idx]) * 12.0), 1),
            "sensors": {
                "air_temperature": float(row["Air temperature [K]"]),
                "process_temperature": float(row["Process temperature [K]"]),
                "rotational_speed": float(row["Rotational speed [rpm]"]),
                "torque": float(row["Torque [Nm]"]),
                "tool_wear": float(row["Tool wear [min]"]),
            },
        })

    return {
        "health_score": health_score,
        "status": status,
        "failure_probability": round(failure_prob * 100, 2),
        "is_anomaly": is_anomaly,
        "anomaly_score": round(iso_score, 3),
        "shap_attributions": attributions,
        "counterfactuals": counterfactuals,
        "similar_problems": similar_cases,
        "explainable_summary": _build_explainable_summary(
            reading, status, failure_prob, is_anomaly, iso_score, attributions
        ),
    }


FEATURE_LABELS = {
    "air_temperature": ("Air Temperature", "K", (296.0, 302.0)),
    "process_temperature": ("Process Temperature", "K", (306.0, 311.5)),
    "rotational_speed": ("Rotational Speed", "rpm", (1350.0, 1650.0)),
    "torque": ("Torque", "Nm", (30.0, 50.0)),
    "tool_wear": ("Tool Wear", "min", (0.0, 150.0)),
}


def _build_explainable_summary(
    reading: dict,
    status: str,
    failure_prob: float,
    is_anomaly: bool,
    iso_score: float,
    attributions: list,
) -> dict:
    """Generates a plain-English, non-technical explanation of anomaly & failure predictions."""
    top_risk = [a for a in attributions if a["shap_value"] > 0]
    primary = top_risk[0] if top_risk else attributions[0]
    p_label, p_unit, _ = FEATURE_LABELS.get(primary["feature"], (primary["feature"], "", (0, 0)))

    deviations = []
    for feat, (label, unit, (low, high)) in FEATURE_LABELS.items():
        val = float(reading.get(feat, 0))
        if val > high:
            deviations.append(f"{label} is elevated at {val:.1f} {unit} (normal <= {high:.0f} {unit})")
        elif val < low:
            deviations.append(f"{label} is below normal at {val:.1f} {unit} (normal >= {low:.0f} {unit})")

    if is_anomaly:
        anomaly_reason = (
            f"Isolation Forest flagged an unusual operating pattern (anomaly score {iso_score:.3f}). "
            + ("; ".join(deviations[:2]) + "." if deviations else f"Primary driver is {p_label} at {primary['value']} {p_unit}.")
        )
    else:
        anomaly_reason = "Sensor readings fall within the normal operating envelope learned from the AI4I 2020 dataset."

    prob_pct = round(failure_prob * 100, 1)
    if status == "Critical":
        headline = f"High failure risk ({prob_pct}%) driven primarily by {p_label} ({primary['value']} {p_unit})."
        plain_english = (
            f"This machine is at immediate risk of unplanned downtime. {p_label} is the strongest contributor "
            f"to the predicted failure. Schedule inspection and tool/load adjustment before the next batch."
        )
    elif status == "Warning":
        headline = f"Moderate wear/drift ({prob_pct}% failure risk) — {p_label} is trending outside optimal range."
        plain_english = (
            f"Early degradation detected. While not yet critical, {p_label} ({primary['value']} {p_unit}) "
            f"is pushing risk upward. Plan preventive maintenance during the next scheduled window."
        )
    else:
        headline = f"Healthy operation ({prob_pct}% failure risk) — all key sensors are balanced."
        plain_english = (
            f"No immediate failure risk detected. {p_label} ({primary['value']} {p_unit}) is within safe limits."
        )

    return {
        "headline": headline,
        "plain_english": plain_english,
        "anomaly_reason": anomaly_reason,
        "top_contributor": {
            "feature": primary["feature"],
            "label": p_label,
            "value": primary["value"],
            "unit": p_unit,
            "shap_value": primary["shap_value"],
        },
        "deviations": deviations,
    }