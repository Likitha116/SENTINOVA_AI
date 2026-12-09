# SentiNova AI — Intelligent Facility Monitoring & Explainable Anomaly Detection

SentiNova AI is an industrial predictive maintenance and explainable anomaly detection platform built on the **AI4I 2020 Predictive Maintenance Dataset** using **Isolation Forest** (anomaly detection), **XGBoost** (failure prediction), **SHAP** (feature attributions & plain-English explanations), **FastAPI**, and **React + TypeScript + Tailwind CSS**.

> **Note:** Machine telemetry is simulated / dataset-derived from the AI4I 2020 dataset.

## Features
- **Live Monitor**: 20-asset CNC & precision cell monitoring with health scores, anomaly flags, and sensor trends.
- **Digital Twin**: Interactive 3D & telemetry inspection for individual machines.
- **"What If?" Simulator**: Adjust air temperature, process temperature, RPM, torque, and tool wear to see live XGBoost + Isolation Forest + SHAP + Counterfactuals.
- **Reports & Analytics**:
  - Interactive charts: Health Distribution, Anomaly & Failure Trends, Sensor-Wise Out-of-Band Readings, Machine-Wise Health Comparison.
  - Multi-dimensional filtering (machine, severity, failure status, sensor, date range, incident).
  - Real-time downloadable **PDF**, **Excel (.xlsx)**, and **CSV** reports.
- **Repairs & Logs**: Technician dispatch, repair confirmation, due tasks, and engineer feedback.

## Setup & Running Locally

### 1. Backend (FastAPI)
```powershell
cd backend
..\.venv\Scripts\pip.exe install -r requirements.txt
..\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.
