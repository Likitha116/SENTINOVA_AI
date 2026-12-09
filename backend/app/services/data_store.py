import os
from typing import Dict, List
from dotenv import load_dotenv
from app.services.ml_service import analyze_sensor_reading
from app.services.gemini_service import generate_expertise_guide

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

# 20-Machine Precision Automotive & Aerospace CNC Machining Facility (Peenya Plant)
_RAW_FLEET = [
    # --- BAY 1: 5-AXIS CNC MILLING CELL (M-101 to M-105) ---
    ("M-101", "DMG Mori 5-Axis CNC #1", "Bay 1 - 5-Axis Milling", "H", 6, 21.5, 48500, 16.4, "2026-12-10", "2026-11-02",
     {"air_temperature": 304.2, "process_temperature": 312.5, "rotational_speed": 1340.0, "torque": 62.4, "tool_wear": 218.0}),
    ("M-102", "DMG Mori 5-Axis CNC #2", "Bay 1 - 5-Axis Milling", "H", 2, 6.0, 14200, 13.8, "2026-12-22", "2026-11-18",
     {"air_temperature": 299.4, "process_temperature": 309.6, "rotational_speed": 1520.0, "torque": 39.2, "tool_wear": 78.0}),
    ("M-103", "Haas VF-4 Vertical Mill #1", "Bay 1 - 5-Axis Milling", "M", 4, 13.5, 29400, 15.9, "2026-12-12", "2026-11-08",
     {"air_temperature": 302.6, "process_temperature": 310.7, "rotational_speed": 1360.0, "torque": 54.1, "tool_wear": 168.0}),
    ("M-104", "Haas VF-4 Vertical Mill #2", "Bay 1 - 5-Axis Milling", "M", 1, 3.0, 7800, 12.1, "2027-01-04", "2026-11-25",
     {"air_temperature": 298.9, "process_temperature": 309.2, "rotational_speed": 1545.0, "torque": 37.5, "tool_wear": 54.0}),
    ("M-105", "Makino High-Speed Mill #1", "Bay 1 - 5-Axis Milling", "H", 3, 8.5, 19600, 14.5, "2026-12-19", "2026-11-14",
     {"air_temperature": 300.1, "process_temperature": 310.0, "rotational_speed": 1495.0, "torque": 41.2, "tool_wear": 96.0}),

    # --- BAY 2: CNC TURNING & LATHE CENTERS (M-106 to M-110) ---
    ("M-106", "Mazak Integrex Turning #1", "Bay 2 - CNC Turning", "H", 5, 17.0, 39200, 17.2, "2026-12-09", "2026-10-29",
     {"air_temperature": 303.8, "process_temperature": 312.1, "rotational_speed": 1315.0, "torque": 64.0, "tool_wear": 205.0}),
    ("M-107", "Mazak Integrex Turning #2", "Bay 2 - CNC Turning", "M", 2, 5.5, 12500, 13.4, "2026-12-26", "2026-11-20",
     {"air_temperature": 299.5, "process_temperature": 309.7, "rotational_speed": 1510.0, "torque": 40.0, "tool_wear": 82.0}),
    ("M-108", "Okuma Twin-Spindle Lathe #1", "Bay 2 - CNC Turning", "M", 3, 10.0, 22800, 14.9, "2026-12-14", "2026-11-11",
     {"air_temperature": 301.9, "process_temperature": 310.3, "rotational_speed": 1380.0, "torque": 51.8, "tool_wear": 156.0}),
    ("M-109", "Okuma Twin-Spindle Lathe #2", "Bay 2 - CNC Turning", "L", 1, 2.0, 6400, 11.2, "2027-01-08", "2026-11-29",
     {"air_temperature": 298.7, "process_temperature": 309.0, "rotational_speed": 1560.0, "torque": 36.4, "tool_wear": 45.0}),
    ("M-110", "Doosan Puma Heavy Lathe #1", "Bay 2 - CNC Turning", "H", 2, 6.5, 15900, 16.8, "2026-12-21", "2026-11-16",
     {"air_temperature": 300.3, "process_temperature": 310.2, "rotational_speed": 1485.0, "torque": 42.5, "tool_wear": 104.0}),

    # --- BAY 3: HORIZONTAL BORING & DRILLING (M-111 to M-115) ---
    ("M-111", "Toshiba Horizontal Borer #1", "Bay 3 - Heavy Boring", "H", 5, 19.0, 44100, 18.5, "2026-12-11", "2026-11-04",
     {"air_temperature": 304.0, "process_temperature": 312.3, "rotational_speed": 1325.0, "torque": 61.5, "tool_wear": 212.0}),
    ("M-112", "Toshiba Horizontal Borer #2", "Bay 3 - Heavy Boring", "M", 1, 3.5, 9200, 15.2, "2026-12-29", "2026-11-23",
     {"air_temperature": 299.2, "process_temperature": 309.5, "rotational_speed": 1530.0, "torque": 38.8, "tool_wear": 69.0}),
    ("M-113", "Brother Speedio Drill Tap #1", "Bay 3 - Heavy Boring", "L", 3, 9.0, 18400, 10.8, "2026-12-15", "2026-11-12",
     {"air_temperature": 302.1, "process_temperature": 310.5, "rotational_speed": 1370.0, "torque": 52.6, "tool_wear": 161.0}),
    ("M-114", "Brother Speedio Drill Tap #2", "Bay 3 - Heavy Boring", "L", 0, 1.0, 3200, 9.6, "2027-01-12", "2026-12-01",
     {"air_temperature": 298.5, "process_temperature": 308.9, "rotational_speed": 1580.0, "torque": 35.0, "tool_wear": 32.0}),
    ("M-115", "Giddings Deep-Hole Borer #1", "Bay 3 - Heavy Boring", "H", 2, 7.0, 17500, 17.6, "2026-12-24", "2026-11-19",
     {"air_temperature": 300.0, "process_temperature": 309.9, "rotational_speed": 1500.0, "torque": 41.0, "tool_wear": 91.0}),

    # --- BAY 4: SURFACE GRINDING & FINISHING (M-116 to M-120) ---
    ("M-116", "Studer Cylindrical Grinder #1", "Bay 4 - Precision Finishing", "H", 3, 11.0, 26700, 13.9, "2026-12-13", "2026-11-09",
     {"air_temperature": 302.3, "process_temperature": 310.6, "rotational_speed": 1365.0, "torque": 53.2, "tool_wear": 170.0}),
    ("M-117", "Studer Cylindrical Grinder #2", "Bay 4 - Precision Finishing", "H", 1, 2.5, 8100, 12.4, "2027-01-02", "2026-11-26",
     {"air_temperature": 299.0, "process_temperature": 309.3, "rotational_speed": 1540.0, "torque": 37.9, "tool_wear": 58.0}),
    ("M-118", "Okamoto Surface Grinder #1", "Bay 4 - Precision Finishing", "M", 2, 4.5, 11300, 11.7, "2026-12-27", "2026-11-21",
     {"air_temperature": 299.7, "process_temperature": 309.8, "rotational_speed": 1505.0, "torque": 39.8, "tool_wear": 84.0}),
    ("M-119", "Gleason Gear Hobber #1", "Bay 4 - Precision Finishing", "H", 4, 14.5, 34600, 16.9, "2026-12-17", "2026-11-13",
     {"air_temperature": 300.4, "process_temperature": 310.2, "rotational_speed": 1475.0, "torque": 43.4, "tool_wear": 112.0}),
    ("M-120", "Klingelnberg Gear Finisher #1", "Bay 4 - Precision Finishing", "M", 1, 2.0, 6900, 11.5, "2027-01-06", "2026-11-27",
     {"air_temperature": 298.8, "process_temperature": 309.1, "rotational_speed": 1555.0, "torque": 36.8, "tool_wear": 49.0}),
]

MACHINES: List[Dict] = []
for m_id, name, bay, m_type, fails, dt_hrs, cost, kw, next_srv, last_srv, s in _RAW_FLEET:
    MACHINES.append({
        "id": m_id,
        "name": name,
        "bay": bay,
        "type": m_type,
        "failure_count": fails,
        "downtime_hours": dt_hrs,
        "repair_cost": cost,
        "power_kw": kw,
        "next_service_date": next_srv,
        "last_service_date": last_srv,
        "sensors": s,
        "trend_history": [
            {"time": "08:00", "air_temp": round(s["air_temperature"] - 1.8, 1), "process_temp": round(s["process_temperature"] - 1.2, 1), "rpm": int(s["rotational_speed"] + 90), "torque": round(s["torque"] - 8.5, 1), "power": round(kw - 2.1, 1), "vibration": round(1.2 + (s["torque"] - 8.5) / 28.0, 2)},
            {"time": "09:00", "air_temp": round(s["air_temperature"] - 1.1, 1), "process_temp": round(s["process_temperature"] - 0.8, 1), "rpm": int(s["rotational_speed"] + 55), "torque": round(s["torque"] - 5.2, 1), "power": round(kw - 1.3, 1), "vibration": round(1.2 + (s["torque"] - 5.2) / 28.0, 2)},
            {"time": "10:00", "air_temp": round(s["air_temperature"] - 0.5, 1), "process_temp": round(s["process_temperature"] - 0.3, 1), "rpm": int(s["rotational_speed"] + 25), "torque": round(s["torque"] - 2.4, 1), "power": round(kw - 0.6, 1), "vibration": round(1.2 + (s["torque"] - 2.4) / 28.0, 2)},
            {"time": "11:00", "air_temp": s["air_temperature"], "process_temp": s["process_temperature"], "rpm": int(s["rotational_speed"]), "torque": s["torque"], "power": kw, "vibration": round(1.2 + s["torque"] / 28.0, 2)},
        ],
    })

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
        "machine_id": "M-101",
        "machine_name": "DMG Mori 5-Axis CNC #1",
        "issue": "Spindle Overstrain & High Tool Wear (OSF/TWF)",
        "date": "2026-12-08",
        "cost": 14500,
        "status": "In Progress",
        "technician": "Ramesh Kumar",
        "proof": None,
    },
    {
        "repair_id": "REP-202",
        "machine_id": "M-106",
        "machine_name": "Mazak Integrex Turning #1",
        "issue": "Turret Chuck Torque Spike & Insert Wear",
        "date": "2026-12-07",
        "cost": 11200,
        "status": "Pending",
        "technician": "Unassigned",
        "proof": None,
    },
    {
        "repair_id": "REP-203",
        "machine_id": "M-111",
        "machine_name": "Toshiba Horizontal Borer #1",
        "issue": "Coolant Chiller Thermal Drift (HDF)",
        "date": "2026-12-05",
        "cost": 9800,
        "status": "Completed",
        "technician": "Ananya Rao",
        "proof": {
            "confirmed_by": "Ananya Rao",
            "parts_replaced": "Heat Exchanger Solenoid & Coolant Filter",
            "notes": "Thermal delta restored to 10.2 K under full boring load.",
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
        "bay_location": "Bay 1 (20m away)",
        "eta_minutes": 4,
        "available": True,
        "phone": "+91-98450-11201",
        "email": "ramesh.k@apexprecision.in",
    },
    {
        "tech_id": "TECH-02",
        "name": "Ananya Rao",
        "specialty": "Thermal Chillers & Hydraulics",
        "bay_location": "Bay 2 (35m away)",
        "eta_minutes": 8,
        "available": True,
        "phone": "+91-98450-11202",
        "email": "ananya.r@apexprecision.in",
    },
    {
        "tech_id": "TECH-03",
        "name": "Karthik Nair",
        "specialty": "Heavy Boring & VFD Drives",
        "bay_location": "Bay 3 (60m away)",
        "eta_minutes": 15,
        "available": True,
        "phone": "+91-98450-11203",
        "email": "karthik.n@apexprecision.in",
    },
    {
        "tech_id": "TECH-04",
        "name": "Divya Menon",
        "specialty": "Precision Grinding & Calibration",
        "bay_location": "Bay 4 (85m away)",
        "eta_minutes": 25,
        "available": False,
        "phone": "+91-98450-11204",
        "email": "divya.m@apexprecision.in",
    },
]

DUE_TASKS: List[Dict] = [
    {"task_id": "TSK-1", "machine_id": "M-101", "title": "Replace worn carbide milling insert (>200 min)", "priority": "Critical", "done": False},
    {"task_id": "TSK-2", "machine_id": "M-106", "title": "Inspect turning chuck torque & gearbox lubrication", "priority": "Critical", "done": False},
    {"task_id": "TSK-3", "machine_id": "M-103", "title": "Verify vertical mill coolant chiller ΔT differential", "priority": "Warning", "done": False},
    {"task_id": "TSK-4", "machine_id": "M-119", "title": "Audit gear hobber peak kW power draw", "priority": "Routine", "done": True},
]

ENGINEER_FEEDBACK: List[Dict] = [
    {
        "feedback_id": "FB-101",
        "machine_id": "M-101",
        "engineer_name": "Ramesh Kumar",
        "helpful": True,
        "comment": "SHAP correctly isolated Torque + Tool Wear spike 40 minutes before spindle stall.",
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