import os
from typing import Dict, List
from dotenv import load_dotenv
from app.services.ml_service import analyze_sensor_reading
from app.services.gemini_service import generate_expertise_guide
from app.services.bosch_streamer import bosch_streamer

load_dotenv()

MONGO_URI = os.getenv("MONGO_URI", "").strip()
mongo_db = None
if MONGO_URI:
    try:
        from pymongo import MongoClient
        _client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=2000)
        _client.server_info()
        mongo_db = _client["sentinova_ai"]
        print("Connected to MongoDB successfully.")
    except Exception as e:
        print(f"MongoDB not reachable ({e}); running with in-memory store.")
        mongo_db = None

# Load real Bosch CNC Milling Machines (M01, M02, M03) & start live .h5 window streaming
MACHINES: List[Dict] = bosch_streamer.build_initial_machines()
bosch_streamer.start_background_stream(MACHINES, interval_sec=3.0)

DOWNTIME_TREND: List[Dict] = [
    {"month": "Jul", "hours": 42.5},
    {"month": "Aug", "hours": 38.0},
    {"month": "Sep", "hours": 46.2},
    {"month": "Oct", "hours": 34.8},
    {"month": "Nov", "hours": 28.5},
    {"month": "Dec", "hours": 24.0},
]

REPAIR_LOGS: List[Dict] = [
    {
        "repair_id": "REP-201",
        "machine_id": "M01",
        "machine_name": "Bosch Brownfield CNC Mill #1 (M01)",
        "issue": "Spindle Vibration Spike & Tool Wear (OP03 Anomalous Run)",
        "date": "2026-12-08",
        "cost": 14500,
        "status": "In Progress",
        "technician": "Ramesh Kumar",
        "proof": None,
    },
    {
        "repair_id": "REP-202",
        "machine_id": "M03",
        "machine_name": "Bosch Brownfield CNC Mill #3 (M03)",
        "issue": "Multi-Axis Finishing Chatter & Torque Overload",
        "date": "2026-12-07",
        "cost": 11200,
        "status": "Pending",
        "technician": "Unassigned",
        "proof": None,
    },
    {
        "repair_id": "REP-203",
        "machine_id": "M02",
        "machine_name": "Bosch Brownfield CNC Mill #2 (M02)",
        "issue": "Coolant Thermal Drift During Contouring",
        "date": "2026-12-05",
        "cost": 9800,
        "status": "Completed",
        "technician": "Ananya Rao",
        "proof": {
            "confirmed_by": "Ananya Rao",
            "parts_replaced": "Heat Exchanger Solenoid & Spindle Bearing",
            "notes": "Vibration RMS restored below 1.4g nominal threshold.",
            "proof_image_url": "https://placehold.co/400x220/f5f5f4/16a34a?text=Verified+Maintenance+Proof",
            "timestamp": "2026-12-05 16:30",
        },
    },
]

TECHNICIANS: List[Dict] = [
    {
        "tech_id": "TECH-01",
        "name": "Ramesh Kumar",
        "specialty": "5-Axis CNC & Spindle Drives",
        "bay_location": "Cell 1 (20m away)",
        "eta_minutes": 4,
        "available": True,
        "phone": "+919876543210",
        "email": "ramesh.kumar@apex-cnc.example",
    },
    {
        "tech_id": "TECH-02",
        "name": "Ananya Rao",
        "specialty": "Thermal Chillers & Hydraulics",
        "bay_location": "Cell 2 (35m away)",
        "eta_minutes": 8,
        "available": True,
        "phone": "+919876543211",
        "email": "ananya.rao@apex-cnc.example",
    },
    {
        "tech_id": "TECH-03",
        "name": "Karthik Nair",
        "specialty": "Heavy Boring & VFD Drives",
        "bay_location": "Cell 3 (60m away)",
        "eta_minutes": 15,
        "available": True,
        "phone": "+919876543212",
        "email": "karthik.nair@apex-cnc.example",
    },
]

DUE_TASKS: List[Dict] = [
    {"task_id": "TSK-1", "machine_id": "M01", "title": "Inspect spindle accelerometer mount & carbide insert (OP03)", "priority": "Critical", "done": False},
    {"task_id": "TSK-2", "machine_id": "M03", "title": "Verify finishing axis lubrication & chuck torque", "priority": "Critical", "done": False},
    {"task_id": "TSK-3", "machine_id": "M02", "title": "Check coolant chiller ΔT differential", "priority": "Warning", "done": False},
]

ENGINEER_FEEDBACK: List[Dict] = [
    {
        "feedback_id": "FB-101",
        "machine_id": "M01",
        "engineer_name": "Ramesh Kumar",
        "helpful": True,
        "comment": "Live 2 kHz vibration RMS from Bosch CISS sensor flagged tool wear early.",
        "timestamp": "2026-12-08 10:15",
    }
]


def get_enriched_machines() -> List[Dict]:
    enriched = []
    for m in MACHINES:
        analysis = analyze_sensor_reading(m["sensors"])
        guide = generate_expertise_guide(m["name"], analysis)
        enriched.append({
            **m,
            "analysis": analysis,
            "expertise_guide": guide,
            "high_resource_flag": m["power_kw"] > 16.0 or m["repair_cost"] > 32000,
        })

    priority_rank = {"Critical": 0, "Warning": 1, "Healthy": 2}
    enriched.sort(key=lambda item: (priority_rank[item["analysis"]["status"]], item["analysis"]["health_score"]))
    return enriched


def get_dashboard_summary() -> Dict:
    machines = get_enriched_machines()
    total = len(machines)
    healthy = sum(1 for m in machines if m["analysis"]["status"] == "Healthy")
    warning = sum(1 for m in machines if m["analysis"]["status"] == "Warning")
    critical = sum(1 for m in machines if m["analysis"]["status"] == "Critical")

    total_downtime = round(sum(m["downtime_hours"] for m in machines), 1)
    total_repair_cost = sum(m["repair_cost"] for m in machines)
    most_failing = sorted(machines, key=lambda x: x["failure_count"], reverse=True)[:3]
    high_resource = [m for m in machines if m["high_resource_flag"]]

    return {
        "kpis": {
            "total_machines": total,
            "healthy": healthy,
            "warning": warning,
            "critical": critical,
            "healthy_percentage": round((healthy / total) * 100, 1) if total else 0,
            "total_downtime_hours": total_downtime,
            "total_repair_cost": total_repair_cost,
        },
        "machines": machines,
        "downtime_trend": DOWNTIME_TREND,
        "most_frequently_failing": [
            {"id": m["id"], "name": m["name"], "failure_count": m["failure_count"], "downtime_hours": m["downtime_hours"]}
            for m in most_failing
        ],
        "high_resource_machines": [
            {"id": m["id"], "name": m["name"], "power_kw": m["power_kw"], "repair_cost": m["repair_cost"]}
            for m in high_resource
        ],
        "repair_logs": REPAIR_LOGS,
        "technicians": TECHNICIANS,
        "due_tasks": DUE_TASKS,
        "engineer_feedback": ENGINEER_FEEDBACK,
    }