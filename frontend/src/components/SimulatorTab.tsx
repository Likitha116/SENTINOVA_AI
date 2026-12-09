import { Sliders, CheckCircle2, RotateCcw } from 'lucide-react';
import DigitalTwinCanvas from './DigitalTwinCanvas';

interface SimulatorTabProps {
  simSensors: any;
  setSimSensors: (val: any) => void;
  runSimulation: (sensors: any) => void;
  simResult: any;
  statusBadge: (status: string) => string;
}

const PARAMETER_SPECS = [
  {
    key: 'air_temperature',
    name: 'Air Temp',
    sliderLabel: 'Air Temperature (K)',
    unit: 'K',
    min: 295,
    max: 306,
    step: 0.1,
    healthyText: '296–301 K',
    warningText: '301–303 K',
    criticalText: '> 303 K',
    safeTarget: 298.5,
    getZone: (v: number) => (v > 303 ? 'CRITICAL' : v > 301 ? 'WARNING' : 'HEALTHY'),
  },
  {
    key: 'process_temperature',
    name: 'Proc Temp',
    sliderLabel: 'Process Temperature (K)',
    unit: 'K',
    min: 305,
    max: 315,
    step: 0.1,
    healthyText: '306–310.5 K',
    warningText: '310.5–312 K',
    criticalText: '> 312 K',
    safeTarget: 308.5,
    getZone: (v: number) => (v > 312 ? 'CRITICAL' : v > 310.5 ? 'WARNING' : 'HEALTHY'),
  },
  {
    key: 'rotational_speed',
    name: 'Speed',
    sliderLabel: 'Rotational Speed (RPM)',
    unit: 'rpm',
    min: 1150,
    max: 2200,
    step: 10,
    healthyText: '1420–1650',
    warningText: '1375–1420',
    criticalText: '< 1375 rpm',
    safeTarget: 1540,
    getZone: (v: number) => (v < 1375 ? 'CRITICAL' : v < 1420 || v > 1750 ? 'WARNING' : 'HEALTHY'),
  },
  {
    key: 'torque',
    name: 'Torque',
    sliderLabel: 'Torque (Nm)',
    unit: 'Nm',
    min: 15,
    max: 75,
    step: 0.5,
    healthyText: '30–45 Nm',
    warningText: '45–52 Nm',
    criticalText: '> 52 Nm',
    safeTarget: 38.0,
    getZone: (v: number) => (v > 52 ? 'CRITICAL' : v > 45 ? 'WARNING' : 'HEALTHY'),
  },
  {
    key: 'tool_wear',
    name: 'Tool Wear',
    sliderLabel: 'Tool Wear (min)',
    unit: 'min',
    min: 0,
    max: 250,
    step: 2,
    healthyText: '0–135 min',
    warningText: '135–180',
    criticalText: '> 180 min',
    safeTarget: 60,
    getZone: (v: number) => (v > 180 ? 'CRITICAL' : v > 135 ? 'WARNING' : 'HEALTHY'),
  },
];

export default function SimulatorTab({
  simSensors,
  setSimSensors,
  runSimulation,
  simResult,
  statusBadge,
}: SimulatorTabProps) {
  const evaluatedParams = PARAMETER_SPECS.map((spec) => {
    const val = Number(simSensors[spec.key]);
    const zone = spec.getZone(val);
    return { ...spec, val, zone };
  });

  const outOfRangeCount = evaluatedParams.filter((p) => p.zone !== 'HEALTHY').length;

  const normalizeSingle = (key: string, safeTarget: number) => {
    const updated = { ...simSensors, [key]: safeTarget };
    setSimSensors(updated);
    runSimulation(updated);
  };

  const normalizeAll = () => {
    const updated = { ...simSensors };
    PARAMETER_SPECS.forEach((p) => {
      updated[p.key] = p.safeTarget;
    });
    setSimSensors(updated);
    runSimulation(updated);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Column: Sliders + Interactive Parameter Ranges Helper */}
      <div className="lg:col-span-4 bg-white border border-stone-200 rounded-xl p-6 space-y-5 h-fit">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-zinc-900" />
            <h2 className="text-base font-bold text-zinc-900">"What If?" Parameter Simulator</h2>
          </div>
          <p className="text-xs text-stone-500">
            Adjust physical sensor sliders below to test how the Digital Twin, XGBoost, and Isolation Forest respond in real time.
          </p>
        </div>

        {/* Sliders */}
        <div className="space-y-3.5">
          {evaluatedParams.map((s) => (
            <div key={s.key} className="space-y-1">
              <div className="flex justify-between items-center text-xs">
                <span className="font-medium text-stone-700">{s.sliderLabel}</span>
                <div className="flex items-center gap-2 tabular-nums">
                  {s.zone !== 'HEALTHY' && (
                    <button
                      type="button"
                      onClick={() => normalizeSingle(s.key, s.safeTarget)}
                      title={`Click to set ${s.name} to ${s.safeTarget} ${s.unit}`}
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition cursor-pointer"
                    >
                      Set {s.safeTarget}
                    </button>
                  )}
                  <span
                    className={`font-bold ${
                      s.zone === 'CRITICAL'
                        ? 'text-red-600'
                        : s.zone === 'WARNING'
                        ? 'text-amber-600'
                        : 'text-zinc-900'
                    }`}
                  >
                    {simSensors[s.key]}
                  </span>
                </div>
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
                className="w-full accent-zinc-900 cursor-pointer"
              />
            </div>
          ))}
        </div>

        {/* Interactive Parameter Ranges Helper Card */}
        <div className="pt-4 border-t border-stone-200 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-zinc-900">Parameter Ranges Guide</h3>
              <p className="text-[11px] text-stone-400">
                {outOfRangeCount > 0
                  ? `${outOfRangeCount} parameter${outOfRangeCount > 1 ? 's' : ''} out of Healthy band — click a row to fix`
                  : 'All parameters inside Healthy operating band'}
              </p>
            </div>
            {outOfRangeCount > 0 ? (
              <button
                type="button"
                onClick={normalizeAll}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-semibold transition cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Healthy
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                <CheckCircle2 className="w-3 h-3" /> Normal
              </span>
            )}
          </div>

          <div className="overflow-hidden rounded-xl border border-stone-200 bg-stone-50/40">
            <table className="w-full text-left border-collapse text-xs tabular-nums">
              <thead>
                <tr className="bg-stone-100/80 border-b border-stone-200 text-[11px] font-semibold">
                  <th className="py-2 px-3 text-stone-600">Parameter</th>
                  <th className="py-2 px-2 text-emerald-700">Healthy</th>
                  <th className="py-2 px-2 text-amber-700">Warning</th>
                  <th className="py-2 px-3 text-red-600">Critical</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/70 bg-white">
                {evaluatedParams.map((row) => {
                  const isOut = row.zone !== 'HEALTHY';
                  return (
                    <tr
                      key={row.key}
                      onClick={() => isOut && normalizeSingle(row.key, row.safeTarget)}
                      title={isOut ? `Click to reset ${row.name} to ${row.safeTarget} ${row.unit}` : 'Within healthy range'}
                      className={`transition-colors ${
                        row.zone === 'CRITICAL'
                          ? 'bg-red-50/50 hover:bg-red-50 cursor-pointer'
                          : row.zone === 'WARNING'
                          ? 'bg-amber-50/50 hover:bg-amber-50 cursor-pointer'
                          : ''
                      }`}
                    >
                      <td className="py-2.5 px-3 font-semibold text-zinc-900 whitespace-nowrap flex items-center gap-1.5">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            row.zone === 'CRITICAL'
                              ? 'bg-red-600'
                              : row.zone === 'WARNING'
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                          }`}
                        />
                        {row.name}
                      </td>
                      <td
                        className={`py-2.5 px-2 whitespace-nowrap ${
                          row.zone === 'HEALTHY'
                            ? 'text-emerald-700 font-bold'
                            : 'text-emerald-700/75 font-medium'
                        }`}
                      >
                        {row.healthyText}
                      </td>
                      <td
                        className={`py-2.5 px-2 whitespace-nowrap ${
                          row.zone === 'WARNING'
                            ? 'text-amber-700 font-bold bg-amber-100/60'
                            : 'text-amber-700/75 font-medium'
                        }`}
                      >
                        {row.warningText}
                      </td>
                      <td
                        className={`py-2.5 px-3 whitespace-nowrap ${
                          row.zone === 'CRITICAL'
                            ? 'text-red-700 font-bold bg-red-100/60'
                            : 'text-red-600/75 font-medium'
                        }`}
                      >
                        {row.criticalText}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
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