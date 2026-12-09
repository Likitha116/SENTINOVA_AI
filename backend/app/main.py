import os
import shutil
from datetime import datetime
from typing import Optional
from fastapi import FastAPI, HTTPException, Query, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from app.services.ml_service import analyze_sensor_reading
from app.services.gemini_service import generate_expertise_guide
from app.services.report_service import (
    compute_analytics,
    generate_csv_report,
    generate_excel_report,
    generate_pdf_report,
)
from app.services.data_store import (
    MACHINES,
    REPAIR_LOGS,
    TECHNICIANS,
    DUE_TASKS,
    ENGINEER_FEEDBACK,
    get_dashboard_summary,
    mongo_db,
)

app = FastAPI(
    title="SentiNova AI — Explainable Predictive Maintenance API",
    version="1.0.0",
)

# Enable CORS so React frontend (localhost:5173 or Vercel) can communicate with FastAPI
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Directory for uploaded repair receipts, invoices, and inspection photos
UPLOAD_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "uploads"))
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")


# --- Request Schemas ---
class SensorInput(BaseModel):
    air_temperature: float
    process_temperature: float
    rotational_speed: float
    torque: float
    tool_wear: float
    machine_name: Optional[str] = "Simulated Asset"


class RepairConfirmationInput(BaseModel):
    status: str  # "Pending" | "In Progress" | "Completed"
    confirmed_by: Optional[str] = None
    parts_replaced: Optional[str] = None
    notes: Optional[str] = None
    proof_image_url: Optional[str] = None


class DispatchInput(BaseModel):
    machine_id: str
    tech_id: str
    issue_summary: str


class FeedbackInput(BaseModel):
    machine_id: str
    engineer_name: str
    helpful: bool
    comment: str


# --- API Endpoints ---

@app.get("/")
def root():
    return {"status": "online", "service": "SentiNova AI Backend"}


@app.get("/api/dashboard")
def read_dashboard():
    """Returns all KPIs, prioritized machines, Digital Twin telemetry, trends, repairs, tasks & technicians."""
    return get_dashboard_summary()


@app.post("/api/simulate")
def simulate_what_if(payload: SensorInput):
    """Feature #7 ('What If?' Simulator): Evaluates custom sensor sliders via XGBoost + Isolation Forest + SHAP + Counterfactuals."""
    sensors = {
        "air_temperature": payload.air_temperature,
        "process_temperature": payload.process_temperature,
        "rotational_speed": payload.rotational_speed,
        "torque": payload.torque,
        "tool_wear": payload.tool_wear,
    }
    analysis = analyze_sensor_reading(sensors)
    guide = generate_expertise_guide(payload.machine_name, analysis)
    return {"analysis": analysis, "expertise_guide": guide}


@app.post("/api/machines/{machine_id}/telemetry")
def update_machine_telemetry(machine_id: str, payload: SensorInput):
    """Ingests live sensor updates for a machine and recalculates its Digital Twin & Health Score."""
    for m in MACHINES:
        if m["id"] == machine_id:
            m["sensors"] = {
                "air_temperature": payload.air_temperature,
                "process_temperature": payload.process_temperature,
                "rotational_speed": payload.rotational_speed,
                "torque": payload.torque,
                "tool_wear": payload.tool_wear,
            }
            m["trend_history"].append({
                "time": datetime.now().strftime("%H:%M:%S"),
                "air_temp": payload.air_temperature,
                "process_temp": payload.process_temperature,
                "rpm": int(round(payload.rotational_speed)),
                "torque": payload.torque,
                "power": round((payload.torque * payload.rotational_speed) / 9549.0, 2),
                "vibration": round(1.2 + (payload.torque / 25.0), 2),
            })
            if len(m["trend_history"]) > 10:
                m["trend_history"].pop(0)
            return {"message": f"Telemetry updated for {machine_id}"}
    raise HTTPException(status_code=404, detail="Machine not found")


@app.patch("/api/repairs/{repair_id}")
def update_repair_status_and_proof(repair_id: str, payload: RepairConfirmationInput):
    """Features #13 & #14: Updates repair completion status and logs technician confirmation proof (JSON)."""
    for rep in REPAIR_LOGS:
        if rep["repair_id"] == repair_id:
            rep["status"] = payload.status
            if payload.status == "Completed":
                rep["proof"] = {
                    "confirmed_by": payload.confirmed_by or rep["technician"],
                    "parts_replaced": payload.parts_replaced or "Standard Service Kit",
                    "notes": payload.notes or "Verified operational parameters within nominal bounds.",
                    "proof_image_url": payload.proof_image_url or "https://placehold.co/400x220/0f172a/22c55e?text=Repair+Verified",
                    "proof_file_name": None,
                    "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M"),
                }
            if mongo_db is not None:
                mongo_db["repairs"].update_one({"repair_id": repair_id}, {"$set": rep}, upsert=True)
            return {"message": "Repair updated", "repair": rep}
    raise HTTPException(status_code=404, detail="Repair record not found")


@app.post("/api/repairs/{repair_id}/complete")
async def complete_repair_with_file_proof(
    repair_id: str,
    confirmed_by: str = Form(...),
    parts_replaced: str = Form("Standard Service Kit"),
    notes: str = Form(""),
    proof_file: Optional[UploadFile] = File(None),
):
    """Completes a repair ticket and saves an uploaded receipt, invoice, or photo proof (PDF/PNG/JPG)."""
    for rep in REPAIR_LOGS:
        if rep["repair_id"] == repair_id:
            file_url = None
            file_name = None

            if proof_file and proof_file.filename:
                timestamp_prefix = datetime.now().strftime("%Y%m%d_%H%M%S")
                clean_filename = os.path.basename(proof_file.filename).replace(" ", "_")
                saved_name = f"{repair_id}_{timestamp_prefix}_{clean_filename}"
                dest_path = os.path.join(UPLOAD_DIR, saved_name)
                with open(dest_path, "wb") as buffer:
                    shutil.copyfileobj(proof_file.file, buffer)
                file_url = f"/uploads/{saved_name}"
                file_name = proof_file.filename

            rep["status"] = "Completed"
            rep["technician"] = confirmed_by or rep["technician"]
            rep["proof"] = {
                "confirmed_by": confirmed_by or rep["technician"],
                "parts_replaced": parts_replaced or "Standard Service Kit",
                "notes": notes or "Verified operational parameters within nominal bounds.",
                "proof_image_url": file_url,
                "proof_file_name": file_name,
                "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M"),
            }

            if mongo_db is not None:
                mongo_db["repairs"].update_one({"repair_id": repair_id}, {"$set": rep}, upsert=True)

            return {"message": "Repair completed with proof", "repair": rep}

    raise HTTPException(status_code=404, detail="Repair record not found")


@app.post("/api/dispatch")
def dispatch_nearest_technician(payload: DispatchInput):
    """Feature #9: Assigns nearest/earliest available technician to a critical machine."""
    tech = next((t for t in TECHNICIANS if t["tech_id"] == payload.tech_id), None)
    machine = next((m for m in MACHINES if m["id"] == payload.machine_id), None)
    if not tech or not machine:
        raise HTTPException(status_code=404, detail="Technician or Machine not found")

    new_ticket = {
        "repair_id": f"REP-{200 + len(REPAIR_LOGS) + 1}",
        "machine_id": machine["id"],
        "machine_name": machine["name"],
        "issue": payload.issue_summary,
        "date": datetime.now().strftime("%Y-%m-%d"),
        "cost": 0,
        "status": "In Progress",
        "technician": tech["name"],
        "proof": None,
    }
    REPAIR_LOGS.insert(0, new_ticket)
    return {"message": f"Dispatched {tech['name']} (ETA {tech['eta_minutes']} mins) to {machine['name']}", "ticket": new_ticket}


@app.patch("/api/tasks/{task_id}/toggle")
def toggle_due_task(task_id: str):
    """Feature #11: Marks Today's Due Tasks complete/incomplete."""
    for task in DUE_TASKS:
        if task["task_id"] == task_id:
            task["done"] = not task["done"]
            return {"task": task}
    raise HTTPException(status_code=404, detail="Task not found")


@app.post("/api/feedback")
def submit_engineer_feedback(payload: FeedbackInput):
    """Feature #8: Logs maintenance engineer feedback on AI predictions."""
    entry = {
        "feedback_id": f"FB-{100 + len(ENGINEER_FEEDBACK) + 1}",
        "machine_id": payload.machine_id,
        "engineer_name": payload.engineer_name,
        "helpful": payload.helpful,
        "comment": payload.comment,
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M"),
    }
    ENGINEER_FEEDBACK.insert(0, entry)
    if mongo_db is not None:
        mongo_db["feedback"].insert_one(dict(entry))
    return {"message": "Feedback recorded", "feedback": entry}


@app.get("/api/analytics")
def get_analytics(
    machine_id: Optional[str] = Query("ALL"),
    severity: Optional[str] = Query("ALL"),
    failure_status: Optional[str] = Query("ALL"),
    sensor: Optional[str] = Query("ALL"),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    incident_id: Optional[str] = Query("ALL"),
):
    """Returns aggregated analytics, trends, sensor distributions, and incidents."""
    return compute_analytics(
        machine_id=machine_id,
        severity=severity,
        failure_status=failure_status,
        sensor=sensor,
        date_from=date_from,
        date_to=date_to,
        incident_id=incident_id,
    )


@app.get("/api/reports/export")
def export_report(
    format: str = Query("pdf", pattern="^(pdf|xlsx|csv)$"),
    machine_id: Optional[str] = Query("ALL"),
    severity: Optional[str] = Query("ALL"),
    failure_status: Optional[str] = Query("ALL"),
    sensor: Optional[str] = Query("ALL"),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    incident_id: Optional[str] = Query("ALL"),
):
    """Generates and downloads a filtered PDF, Excel (.xlsx), or CSV report."""
    analytics = compute_analytics(
        machine_id=machine_id,
        severity=severity,
        failure_status=failure_status,
        sensor=sensor,
        date_from=date_from,
        date_to=date_to,
        incident_id=incident_id,
    )
    timestamp = datetime.now().strftime("%Y%m%d_%H%M")
    if format == "csv":
        content = generate_csv_report(analytics)
        return Response(
            content=content,
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="sentinova_report_{timestamp}.csv"'},
        )
    if format == "xlsx":
        content = generate_excel_report(analytics)
        return Response(
            content=content,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="sentinova_report_{timestamp}.xlsx"'},
        )
    content = generate_pdf_report(analytics)
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="sentinova_report_{timestamp}.pdf"'},
    )