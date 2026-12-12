import os
import glob
import time
import threading
from datetime import datetime
from typing import Dict, List
import h5py
import numpy as np

BOSCH_DATA_DIR = os.getenv(
    "BOSCH_DATA_DIR",
    r"C:\Users\LIKITHA ASHOK\CNC_Machining-main\data"
)

MACHINE_META = {
    "M01": {
        "name": "Bosch Brownfield CNC Mill #1 (M01)",
        "bay": "Cell 1 - Heavy Milling",
        "type": "H",
        "failure_count": 4,
        "downtime_hours": 14.5,
        "repair_cost": 36500,
        "next_service_date": "2026-12-18",
        "last_service_date": "2026-11-10",
    },
    "M02": {
        "name": "Bosch Brownfield CNC Mill #2 (M02)",
        "bay": "Cell 2 - Precision Contouring",
        "type": "H",
        "failure_count": 2,
        "downtime_hours": 6.5,
        "repair_cost": 18200,
        "next_service_date": "2026-12-24",
        "last_service_date": "2026-11-19",
    },
    "M03": {
        "name": "Bosch Brownfield CNC Mill #3 (M03)",
        "bay": "Cell 3 - Multi-Axis Finishing",
        "type": "M",
        "failure_count": 5,
        "downtime_hours": 19.0,
        "repair_cost": 42800,
        "next_service_date": "2026-12-14",
        "last_service_date": "2026-11-04",
    },
}


class BoschRealtimeStreamer:
    def __init__(self, data_dir: str = BOSCH_DATA_DIR):
        self.data_dir = data_dir
        self.machine_files: Dict[str, List[Dict]] = {"M01": [], "M02": [], "M03": []}
        self.cursors: Dict[str, Dict] = {
            m: {"file_idx": 0, "sample_idx": 0, "tool_wear": 45.0}
            for m in ["M01", "M02", "M03"]
        }
        self._cached_arrays: Dict[str, np.ndarray] = {}
        self._running = False
        self._index_h5_files()

    def _index_h5_files(self):
        """Auto-detects extracted CNC_Machining-main/data or CNC_Machining/data and indexes all .h5 files."""
        candidates = [
            self.data_dir,
            r"C:\Users\LIKITHA ASHOK\CNC_Machining-main\data",
            r"C:\Users\LIKITHA ASHOK\CNC_Machining\data",
            r"C:\Users\LIKITHA ASHOK\Downloads\CNC_Machining-main\data",
        ]
        resolved_dir = next((d for d in candidates if os.path.isdir(d)), self.data_dir)
        self.data_dir = resolved_dir
        print(f"[BoschStreamer] Using dataset directory: {self.data_dir}")

        for m_id in ["M01", "M02", "M03"]:
            machine_dir = os.path.join(self.data_dir, m_id)
            if os.path.isdir(machine_dir):
                pattern = os.path.join(machine_dir, "**", "*.h5")
            else:
                pattern = os.path.join(self.data_dir, "**", f"*{m_id}*.h5")

            paths = sorted(glob.glob(pattern, recursive=True))
            entries = []
            for p in paths:
                parts = [part.lower() for part in os.path.normpath(p).split(os.sep)]
                label = "bad" if "bad" in parts else "good"
                op_code = next((part.upper() for part in parts if part.startswith("op")), "OP00")
                entries.append({
                    "path": p,
                    "filename": os.path.basename(p),
                    "op_code": op_code,
                    "label": label,
                })
            self.machine_files[m_id] = entries
            print(f"[BoschStreamer] Indexed {len(entries)} real .h5 recordings for {m_id}")

    def _load_h5_array(self, path: str) -> np.ndarray:
        if path not in self._cached_arrays:
            with h5py.File(path, "r") as f:
                # Bosch dataset stores 3-axis acceleration under 'vibration_data'
                key = "vibration_data" if "vibration_data" in f else list(f.keys())[0]
                arr = np.array(f[key], dtype=np.float32)
            # Keep memory light by caching up to 24 files
            if len(self._cached_arrays) > 24:
                self._cached_arrays.pop(next(iter(self._cached_arrays)))
            self._cached_arrays[path] = arr
        return self._cached_arrays[path]

    def next_reading(self, m_id: str) -> Dict:
        """Reads the next 250-sample (0.125s @ 2kHz) window from real .h5 data and derives telemetry."""
        files = self.machine_files.get(m_id, [])
        if not files:
            raise FileNotFoundError(
                f"No .h5 files found under {self.data_dir}\\{m_id}. "
                "Please ensure CNC_Machining-main.zip is extracted to C:\\Users\\LIKITHA ASHOK\\CNC_Machining-main"
            )

        state = self.cursors[m_id]
        file_meta = files[state["file_idx"] % len(files)]
        arr = self._load_h5_array(file_meta["path"])

        window_size = 250  # 250 samples at 2 kHz = 125 ms slice
        start = state["sample_idx"]
        end = start + window_size
        if end >= len(arr):
            # Advance to next .h5 recording file
            state["file_idx"] = (state["file_idx"] + 1) % len(files)
            state["sample_idx"] = 0
            if file_meta["label"] == "bad":
                # Reset tool wear after anomalous run cycle completes
                state["tool_wear"] = 35.0
            file_meta = files[state["file_idx"]]
            arr = self._load_h5_array(file_meta["path"])
            start, end = 0, min(window_size, len(arr))
        else:
            state["sample_idx"] = end

        window = arr[start:end]  # shape: (N, 3) -> [X, Y, Z]
        rms_xyz = np.sqrt(np.mean(np.square(window), axis=0))
        total_rms = float(np.linalg.norm(rms_xyz))
        peak_g = float(np.max(np.abs(window)))

        # Advance cumulative cutting tool wear dynamically
        is_bad = file_meta["label"] == "bad"
        state["tool_wear"] = min(235.0, round(state["tool_wear"] + (1.8 if is_bad else 0.4), 1))

        # Map real accelerometer energy & process state into SentiNova's 5-sensor physical schema
        op_num = int(file_meta["op_code"].replace("OP", "")) if file_meta["op_code"].startswith("OP") else 0
        vib_factor = min(2.5, total_rms / 1.8)

        air_temp = round(298.8 + (0.6 * vib_factor) + (2.4 if is_bad else 0.0), 2)
        process_temp = round(air_temp + 9.8 + (1.4 * vib_factor) + (1.8 if is_bad else 0.0), 2)
        rpm = round(max(1260.0, 1580.0 - (op_num * 10.0) - (130.0 if is_bad else 15.0 * vib_factor)), 1)
        torque = round(min(72.0, 36.0 + (8.5 * vib_factor) + (16.5 if is_bad else 0.0)), 2)
        tool_wear = round(state["tool_wear"] if not is_bad else max(state["tool_wear"], 188.0), 1)
        power_kw = round((torque * rpm) / 9549.0, 2)

        return {
            "sensors": {
                "air_temperature": air_temp,
                "process_temperature": process_temp,
                "rotational_speed": rpm,
                "torque": torque,
                "tool_wear": tool_wear,
            },
            "vibration": round(total_rms, 3),
            "peak_g": round(peak_g, 3),
            "power_kw": power_kw,
            "source_file": file_meta["filename"],
            "operation": file_meta["op_code"],
            "ground_truth_label": file_meta["label"],  # "good" or "bad"
        }

    def build_initial_machines(self) -> List[Dict]:
        machines = []
        for m_id, meta in MACHINE_META.items():
            # Seed 4 initial live points from the real .h5 stream
            history = []
            latest = None
            for _ in range(4):
                latest = self.next_reading(m_id)
                s = latest["sensors"]
                history.append({
                    "time": datetime.now().strftime("%H:%M:%S"),
                    "air_temp": s["air_temperature"],
                    "process_temp": s["process_temperature"],
                    "rpm": int(s["rotational_speed"]),
                    "torque": s["torque"],
                    "power": latest["power_kw"],
                    "vibration": latest["vibration"],
                })

            machines.append({
                "id": m_id,
                "name": meta["name"],
                "bay": f"{meta['bay']} ({latest['operation']} • {latest['source_file']})",
                "type": meta["type"],
                "failure_count": meta["failure_count"],
                "downtime_hours": meta["downtime_hours"],
                "repair_cost": meta["repair_cost"],
                "power_kw": latest["power_kw"],
                "next_service_date": meta["next_service_date"],
                "last_service_date": meta["last_service_date"],
                "sensors": latest["sensors"],
                "bosch_meta": {
                    "source_file": latest["source_file"],
                    "operation": latest["operation"],
                    "ground_truth_label": latest["ground_truth_label"],
                    "vibration_rms": latest["vibration"],
                    "peak_g": latest["peak_g"],
                },
                "trend_history": history,
            })
        return machines

    def start_background_stream(self, machines_ref: List[Dict], interval_sec: float = 3.0):
        """Continuously streams new real .h5 windows every 3 seconds."""
        if self._running:
            return
        self._running = True

        def _loop():
            while self._running:
                time.sleep(interval_sec)
                for m in machines_ref:
                    if m["id"] not in self.machine_files or not self.machine_files[m["id"]]:
                        continue
                    try:
                        reading = self.next_reading(m["id"])
                        s = reading["sensors"]
                        m["sensors"] = s
                        m["power_kw"] = reading["power_kw"]
                        m["bay"] = f"{MACHINE_META[m['id']]['bay']} ({reading['operation']} • {reading['source_file']})"
                        m["bosch_meta"] = {
                            "source_file": reading["source_file"],
                            "operation": reading["operation"],
                            "ground_truth_label": reading["ground_truth_label"],
                            "vibration_rms": reading["vibration"],
                            "peak_g": reading["peak_g"],
                        }
                        m["trend_history"].append({
                            "time": datetime.now().strftime("%H:%M:%S"),
                            "air_temp": s["air_temperature"],
                            "process_temp": s["process_temperature"],
                            "rpm": int(s["rotational_speed"]),
                            "torque": s["torque"],
                            "power": reading["power_kw"],
                            "vibration": reading["vibration"],
                        })
                        if len(m["trend_history"]) > 12:
                            m["trend_history"].pop(0)
                    except Exception as exc:
                        print(f"[BoschStreamer] Stream error for {m['id']}: {exc}")

        t = threading.Thread(target=_loop, daemon=True)
        t.start()
        print(f"[BoschStreamer] Real-time .h5 streaming started (every {interval_sec}s)")


bosch_streamer = BoschRealtimeStreamer()