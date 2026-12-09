import os
from dotenv import load_dotenv

load_dotenv()

def generate_expertise_guide(machine_name: str, analysis: dict) -> dict:
    """Generates plain-English 'What Should I Do?' steps using Gemini with deterministic fallback."""
    top_driver = analysis["shap_attributions"][0] if analysis["shap_attributions"] else None
    driver_name = top_driver["feature"] if top_driver else "sensor drift"
    driver_val = top_driver["value"] if top_driver else 0
    status = analysis["status"]

    # Deterministic engineering fallback (guaranteed to work offline / in demos)
    fallback_actions = {
        "torque": [
            "Inspect spindle load and reduce feed rate by 15–20% to relieve mechanical overstrain.",
            "Check gearbox lubrication pressure and bearing alignment for friction spikes.",
        ],
        "tool_wear": [
            "Schedule immediate cutting-insert replacement before tool wear crosses the 200-min failure threshold.",
            "Verify coolant flow rate at the cutting interface to slow abrasive wear.",
        ],
        "rotational_speed": [
            "Stabilize spindle RPM within nominal 1,400–1,600 rpm band and check VFD drive frequency.",
            "Inspect rotor balance and shaft couplings for harmonic vibration.",
        ],
        "process_temperature": [
            "Check heat exchanger and coolant chiller circulation to restore >8.6 K thermal differential.",
            "Clear clogged cooling vents around the spindle housing.",
        ],
        "air_temperature": [
            "Increase enclosure ventilation and verify ambient HVAC cooling around the cell.",
            "Monitor process-to-air temperature delta to prevent Heat Dissipation Failure (HDF).",
        ],
    }

    steps = fallback_actions.get(
        driver_name,
        ["Perform multi-sensor inspection and verify calibration of primary transducers."],
    )

    api_key = os.getenv("GEMINI_API_KEY")
    if api_key:
        try:
            from google import genai
            client = genai.Client(api_key=api_key)
            prompt = (
                f"You are a senior industrial reliability engineer. Machine '{machine_name}' is in '{status}' state "
                f"(Health Score: {analysis['health_score']}/100, Failure Probability: {analysis['failure_probability']}%). "
                f"Top SHAP risk driver: {driver_name} = {driver_val}. "
                f"Give 3 concise, actionable bullet points answering 'What should I do right now?'."
            )
            response = client.models.generate_content(model="gemini-2.5-flash", contents=prompt)
            if response and response.text:
                ai_lines = [line.strip("-*• ").strip() for line in response.text.splitlines() if line.strip()]
                if ai_lines:
                    steps = ai_lines[:4]
        except Exception:
            pass  # Gracefully fall back to deterministic engineering guide

    return {
        "summary": f"{machine_name} is currently {status} (Health: {analysis['health_score']}/100), primarily driven by {driver_name} ({driver_val}).",
        "recommended_actions": steps,
    }