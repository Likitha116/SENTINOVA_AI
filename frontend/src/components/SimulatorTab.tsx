import React from 'react';
import { Sliders } from 'lucide-react';
import DigitalTwinCanvas from './DigitalTwinCanvas';

interface SimulatorTabProps {
  simSensors: any;
  setSimSensors: (val: any) => void;
  runSimulation: (sensors: any) => void;
  simResult: any;
  statusBadge: (status: string) => string;
}

export default function SimulatorTab({
  simSensors,
  setSimSensors,
  runSimulation,
  simResult,
  statusBadge,
}: SimulatorTabProps) {
  const sliders = [
    { key: 'air_temperature', label: 'Air Temperature (K)', min: 295, max: 306, step: 0.1 },
    { key: 'process_temperature', label: 'Process Temperature (K)', min: 305, max: 315, step: 0.1 },
    { key: 'rotational_speed', label: 'Rotational Speed (RPM)', min: 1150, max: 2200, step: 10 },
    { key: 'torque', label: 'Torque (Nm)', min: 15, max: 75, step: 0.5 },
    { key: 'tool_wear', label: 'Tool Wear (min)', min: 0, max: 250, step: 2 },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Column: Interactive Operating Sliders */}
      <div className="lg:col-span-4 bg-white border border-stone-200 rounded-xl p-6 space-y-4 h-fit">
        <div className="flex items-center gap-2">
          <Sliders className="w-5 h-5 text-zinc-900" />
          <h2 className="text-base font-bold text-zinc-900">"What If?" Parameter Simulator</h2>
        </div>
        <p className="text-xs text-stone-500">
          Adjust physical sensor sliders below to test how the Digital Twin, XGBoost, and Isolation Forest respond in real time.
        </p>

        {sliders.map((s) => (
          <div key={s.key} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-stone-700">{s.label}</span>
              <span className="font-bold text-zinc-900 tabular-nums">{simSensors[s.key]}</span>
            </div>
            <input
              type="range"
              min={s.min}
              max={s.max}
              step={s.step}
              value={simSensors[s.key]}
              onChange={(e) => {
                const updated = { ...simSensors, [s.key]: parseFloat(e.target.value) };
                setSimSensors(updated);
                runSimulation(updated);
              }}
              className="w-full accent-zinc-900"
            />
          </div>
        ))}
      </div>

      {/* Right Column: Reactive Digital Twin + Prediction Metrics */}
      {simResult && (
        <div className="lg:col-span-8 space-y-6">
          <DigitalTwinCanvas
            machine={{
              id: 'SIM-01',
              name: 'What-If Digital Twin',
              bay: 'Virtual Test Cell',
              sensors: simSensors,
              analysis: simResult.analysis,
              expertise_guide: simResult.expertise_guide,
            }}
            statusBadge={statusBadge}
          />

          <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold text-zinc-900">Simulated Model Telemetry</h3>
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${statusBadge(simResult.analysis.status)}`}>
                {simResult.analysis.status} ({simResult.analysis.health_score}/100)
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-center tabular-nums">
              <div className="p-3 bg-stone-50 rounded-lg border border-stone-200">
                <div className="text-xs text-stone-500">XGBoost Failure Risk</div>
                <div className="text-xl font-bold text-red-600">{simResult.analysis.failure_probability}%</div>
              </div>
              <div className="p-3 bg-stone-50 rounded-lg border border-stone-200">
                <div className="text-xs text-stone-500">Isolation Forest Anomaly</div>
                <div className="text-xl font-bold text-yellow-600">
                  {simResult.analysis.is_anomaly ? 'Flagged' : 'Normal'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}