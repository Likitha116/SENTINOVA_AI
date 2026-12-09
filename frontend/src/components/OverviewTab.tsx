import { useState, useMemo } from 'react';
import { Zap, Search, AlertTriangle, Box, FileText } from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip,
  CartesianGrid, BarChart, Bar, Cell, PieChart, Pie, ReferenceLine
} from 'recharts';

interface OverviewTabProps {
  data: any;
  selectedMachine: any;
  setSelectedMachineId: (id: string) => void;
  statusBadge: (status: string) => string;
  onOpenDigitalTwin: (machineId: string) => void;
  API_BASE: string;
  showToast: (msg: string) => void;
}

const CRITICAL_RISK_THRESHOLD = 70;
const WARNING_RISK_THRESHOLD = 35;

export default function OverviewTab({
  data,
  selectedMachine,
  setSelectedMachineId,
  statusBadge,
  onOpenDigitalTwin,
  API_BASE,
  showToast,
}: OverviewTabProps) {
  const [anomalyOnly, setAnomalyOnly] = useState<boolean>(false);
  const [trendMetric, setTrendMetric] = useState<'torque' | 'power' | 'vibration' | 'air_temp' | 'process_temp'>('torque');

  const metricConfig = {
    torque: {
      label: 'Torque (Nm)',
      shortLabel: 'Torque',
      healthyBadge: '30–45 Nm',
      rangesSummary: 'Healthy: 30–45 Nm • Warning: 45–52 Nm • Critical: >52 Nm',
      color: '#0f172a',
      limit: 50,
      unit: 'Nm',
    },
    power: {
      label: 'Power (kW)',
      shortLabel: 'Power',
      healthyBadge: '4.5–8.5 kW',
      rangesSummary: 'Healthy: 4.5–8.5 kW • Warning: 8.5–15 kW • Critical: >15 kW',
      color: '#d97706',
      limit: 15,
      unit: 'kW',
    },
    vibration: {
      label: 'Vibration (mm/s)',
      shortLabel: 'Vibration',
      healthyBadge: '0.4–1.8 mm/s',
      rangesSummary: 'Healthy: 0.4–1.8 mm/s • Warning: 1.8–3.0 mm/s • Critical: >3.0 mm/s',
      color: '#dc2626',
      limit: 3.0,
      unit: 'mm/s',
    },
    air_temp: {
      label: 'Air Temp (K)',
      shortLabel: 'Air Temp',
      healthyBadge: '296–301 K',
      rangesSummary: 'Healthy: 296–301 K • Warning: 301–303 K • Critical: >303 K',
      color: '#0284c7',
      limit: 302,
      unit: 'K',
    },
    process_temp: {
      label: 'Process Temp (K)',
      shortLabel: 'Proc Temp',
      healthyBadge: '306–310.5 K',
      rangesSummary: 'Healthy: 306–310.5 K • Warning: 310.5–312 K • Critical: >312 K',
      color: '#7c3aed',
      limit: 311.5,
      unit: 'K',
    },
  }[trendMetric];

  const getRiskScore = (m: any): number => {
    return Number(m?.analysis?.failure_probability ?? m?.analysis?.anomaly_risk_score ?? 0);
  };

  const getPriorityTier = (m: any): 'Critical' | 'Warning' | 'Healthy' => {
    const risk = getRiskScore(m);
    if (risk >= CRITICAL_RISK_THRESHOLD || m?.analysis?.status === 'Critical' || m?.analysis?.status === 'CRITICAL') {
      return 'Critical';
    }
    if (
      risk >= WARNING_RISK_THRESHOLD ||
      m?.analysis?.is_anomaly ||
      m?.analysis?.status === 'Warning' ||
      m?.analysis?.status === 'WARNING'
    ) {
      return 'Warning';
    }
    return 'Healthy';
  };

  // Sort machines by Anomaly Risk Score (highest priority first)
  const rankedMachines = useMemo(() => {
    return [...(data?.machines || [])].sort((a: any, b: any) => getRiskScore(b) - getRiskScore(a));
  }, [data?.machines]);

  const filteredMachines = anomalyOnly
    ? rankedMachines.filter((m: any) => getPriorityTier(m) !== 'Healthy')
    : rankedMachines;

  const criticalCount = rankedMachines.filter((m: any) => getPriorityTier(m) === 'Critical').length;
  const warningCount = rankedMachines.filter((m: any) => getPriorityTier(m) === 'Warning').length;
  const healthyCount = rankedMachines.filter((m: any) => getPriorityTier(m) === 'Healthy').length;

  const donutData = [
    { name: 'Healthy', value: healthyCount, color: '#16a34a' },
    { name: 'Warning', value: warningCount, color: '#ca8a04' },
    { name: 'Critical', value: criticalCount, color: '#dc2626' },
  ];

  const tooltipStyle = {
    backgroundColor: '#ffffff',
    borderColor: '#d6d3d1',
    borderRadius: '8px',
    color: '#1c1917',
    fontSize: '12px',
  };

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col justify-between">
          <h2 className="text-sm font-semibold text-zinc-900">Machine Health Overview</h2>
          <div className="h-52 relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={donutData} innerRadius={58} outerRadius={80} dataKey="value" paddingAngle={3}>
                  {donutData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute text-center">
              <div className="text-2xl font-bold text-zinc-900 tabular-nums">{data.kpis.healthy_percentage}%</div>
              <div className="text-[11px] font-medium text-stone-500">Healthy Fleet</div>
            </div>
          </div>
          <div className="flex justify-around text-xs font-medium pt-3 border-t border-stone-100">
            <span className="text-green-600">● Healthy ({healthyCount})</span>
            <span className="text-yellow-600">● Warning ({warningCount})</span>
            <span className="text-red-600">● Critical ({criticalCount})</span>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white border border-stone-200 rounded-xl p-5">
          <div className="flex flex-wrap justify-between items-start gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Sensor Trends — {selectedMachine.name} ({selectedMachine.id})
              </h2>
              <p className="text-[11px] text-stone-500 mt-0.5 tabular-nums">
                Showing <strong>{metricConfig.label}</strong> • {metricConfig.rangesSummary}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap bg-stone-100 p-1 rounded-xl border border-stone-200 gap-1">
                {([
                  ['torque', 'Torque', '30–45 Nm'],
                  ['power', 'Power', '4.5–8.5 kW'],
                  ['vibration', 'Vibration', '0.4–1.8 mm/s'],
                  ['air_temp', 'Air Temp', '296–301 K'],
                  ['process_temp', 'Proc Temp', '306–310.5 K'],
                ] as const).map(([key, lbl, rangeVal]) => {
                  const active = trendMetric === key;
                  return (
                    <button
                      key={key}
                      onClick={() => setTrendMetric(key)}
                      className={`px-2.5 py-1 rounded-lg text-left transition cursor-pointer flex flex-col ${
                        active ? 'bg-zinc-900 text-white' : 'text-stone-600 hover:text-zinc-900 hover:bg-white/70'
                      }`}
                    >
                      <span className="text-[11px] font-semibold leading-tight">{lbl}</span>
                      <span
                        className={`text-[9.5px] tabular-nums leading-tight mt-0.5 ${
                          active ? 'text-emerald-300 font-medium' : 'text-stone-400'
                        }`}
                      >
                        {rangeVal}
                      </span>
                    </button>
                  );
                })}
              </div>
              <select
                value={selectedMachine.id}
                onChange={(e) => setSelectedMachineId(e.target.value)}
                className="rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-zinc-800"
              >
                {rankedMachines.map((m: any) => (
                  <option key={m.id} value={m.id}>
                    {m.id} — {m.name} ({getRiskScore(m).toFixed(0)}% risk)
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={selectedMachine.trend_history}>
                <defs>
                  <linearGradient id="metricGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={metricConfig.color} stopOpacity={0.25} />
                    <stop offset="95%" stopColor={metricConfig.color} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                <XAxis dataKey="time" stroke="#78716c" fontSize={11} />
                <YAxis
                  stroke="#78716c"
                  fontSize={11}
                  domain={['auto', 'auto']}
                  tickFormatter={(v) => `${v}`}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <ReferenceLine
                  y={metricConfig.limit}
                  stroke="#ef4444"
                  strokeDasharray="4 4"
                  label={{ value: `Safe Limit (${metricConfig.limit})`, position: 'insideTopRight', fill: '#ef4444', fontSize: 10 }}
                />
                <Area
                  type="monotone"
                  dataKey={trendMetric}
                  name={metricConfig.label}
                  stroke={metricConfig.color}
                  strokeWidth={2.5}
                  fill="url(#metricGrad)"
                  dot={{ r: 3.5, fill: metricConfig.color }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Queue Ranked by Anomaly Risk Score */}
        <div className="lg:col-span-4 bg-white border border-stone-200 rounded-xl p-4 space-y-3 h-fit">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Machine Queue ({filteredMachines.length})
              </h2>
              <p className="text-[10px] text-stone-400">Sorted by Anomaly Risk Score</p>
            </div>

            <button
              onClick={() => setAnomalyOnly(!anomalyOnly)}
              className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border transition cursor-pointer ${
                anomalyOnly
                  ? 'bg-red-600 text-white border-red-600'
                  : 'bg-stone-100 text-stone-700 border-stone-300 hover:bg-stone-200'
              }`}
            >
              <AlertTriangle className="w-3 h-3" />
              {anomalyOnly ? 'Showing Anomalies Only' : 'Filter: Anomalies Only'}
            </button>
          </div>

          <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
            {filteredMachines.map((m: any, idx: number) => {
              const riskScore = getRiskScore(m);
              const priorityTier = getPriorityTier(m);
              const isCriticalPriority = priorityTier === 'Critical';
              const hasAnomaly = priorityTier !== 'Healthy';

              return (
                <div
                  key={m.id}
                  onClick={() => setSelectedMachineId(m.id)}
                  className={`cursor-pointer w-full text-left p-3 rounded-lg border transition ${
                    selectedMachine.id === m.id
                      ? 'bg-stone-100/90 border-zinc-900 ring-1 ring-zinc-900/15'
                      : isCriticalPriority
                      ? 'bg-red-50/30 border-red-200/80 hover:border-red-300'
                      : 'bg-stone-50/60 border-stone-200 hover:bg-stone-50 hover:border-stone-300'
                  }`}
                >
                  <div className="flex justify-between items-center gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isCriticalPriority && (
                        <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-600 text-white tabular-nums">
                          P{idx + 1}
                        </span>
                      )}
                      <span className="font-semibold text-sm text-zinc-900 truncate">{m.name}</span>
                    </div>
                    <span className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${statusBadge(priorityTier)}`}>
                      {isCriticalPriority ? 'Critical Priority' : priorityTier}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-xs text-stone-600 mt-2 tabular-nums">
                    <span>Health: <strong className="text-zinc-900">{m.analysis.health_score}/100</strong></span>
                    <span>
                      Anomaly Risk:{' '}
                      <strong
                        className={
                          isCriticalPriority
                            ? 'text-red-600'
                            : priorityTier === 'Warning'
                            ? 'text-yellow-700'
                            : 'text-green-700'
                        }
                      >
                        {riskScore}%
                      </strong>
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                    {m.high_resource_flag ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-yellow-800 bg-yellow-50 border border-yellow-200 px-2 py-0.5 rounded">
                        <Zap className="w-3 h-3" /> {m.power_kw} kW
                      </span>
                    ) : (
                      <span className="text-[10px] text-stone-400">{m.bay}</span>
                    )}

                    {hasAnomaly && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenDigitalTwin(m.id);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-white bg-zinc-900 hover:bg-zinc-700 px-2.5 py-1 rounded transition cursor-pointer"
                      >
                        <Box className="w-3 h-3" /> Inspect in Twin →
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right 8 Cols: Live Sensor Telemetry + Expertise Guide + SHAP */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-stone-200 rounded-xl p-5">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] uppercase tracking-wider text-stone-500 font-bold">Live IIoT Telemetry</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border tabular-nums ${statusBadge(getPriorityTier(selectedMachine))}`}>
                    Risk Score: {getRiskScore(selectedMachine)}%
                  </span>
                </div>
                <h3 className="text-lg font-bold text-zinc-900">{selectedMachine.name} — {selectedMachine.bay}</h3>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  onClick={async () => {
                    try {
                      const res = await fetch(`${API_BASE}/api/reports/export?format=pdf&machine_id=${selectedMachine.id}`);
                      if (!res.ok) throw new Error(`Export failed (${res.status})`);
                      const blob = await res.blob();
                      const url = window.URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `sentinova_${selectedMachine.id}_report.pdf`;
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      window.URL.revokeObjectURL(url);
                      showToast(`Downloaded PDF report for ${selectedMachine.id}.`);
                    } catch (err: any) {
                      showToast(`Download failed: ${err?.message || 'Unknown error'}`);
                    }
                  }}
                  className="px-3.5 py-2 rounded-lg bg-white border border-stone-300 hover:bg-stone-100 text-zinc-800 text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
                >
                  <FileText className="w-4 h-4" /> Download Machine PDF
                </button>
                <button
                  onClick={() => onOpenDigitalTwin(selectedMachine.id)}
                  className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
                >
                  <Box className="w-4 h-4" /> Open Digital Twin Inspector →
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-stone-50 p-3.5 rounded-xl border border-stone-200 tabular-nums">
              <div className="p-3 rounded-lg bg-white border border-stone-200 text-center">
                <div className="text-[11px] font-medium text-stone-500">Air Temp</div>
                <div className="text-base font-bold text-zinc-900 mt-1">{selectedMachine.sensors.air_temperature} K</div>
                <div className="text-[10px] text-emerald-700 mt-0.5">296–301 K</div>
              </div>
              <div className="p-3 rounded-lg bg-white border border-stone-200 text-center">
                <div className="text-[11px] font-medium text-stone-500">Process Temp</div>
                <div className="text-base font-bold text-yellow-700 mt-1">{selectedMachine.sensors.process_temperature} K</div>
                <div className="text-[10px] text-emerald-700 mt-0.5">306–310.5 K</div>
              </div>
              <div className="p-3 rounded-lg bg-white border border-stone-200 text-center">
                <div className="text-[11px] font-medium text-stone-500">Spindle RPM</div>
                <div className="text-base font-bold text-zinc-900 mt-1">{selectedMachine.sensors.rotational_speed}</div>
                <div className="text-[10px] text-emerald-700 mt-0.5">1420–1650 rpm</div>
              </div>
              <div className="p-3 rounded-lg bg-white border border-stone-200 text-center">
                <div className="text-[11px] font-medium text-stone-500">Torque Load</div>
                <div className="text-base font-bold text-red-600 mt-1">{selectedMachine.sensors.torque} Nm</div>
                <div className="text-[10px] text-emerald-700 mt-0.5">30–45 Nm</div>
              </div>
              <div className="p-3 rounded-lg bg-white border border-stone-200 text-center">
                <div className="text-[11px] font-medium text-stone-500">Tool Wear</div>
                <div className="text-base font-bold text-stone-800 mt-1">{selectedMachine.sensors.tool_wear} min</div>
                <div className="text-[10px] text-emerald-700 mt-0.5">0–135 min</div>
              </div>
            </div>

            <div className="mt-4 p-4 rounded-xl bg-stone-100/80 border border-stone-200">
              <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-900 mb-1">
                "What Should I Do?" — AI Expertise Guide
              </h4>
              <p className="text-xs font-medium text-stone-700 mb-2">{selectedMachine.expertise_guide.summary}</p>
              <ul className="space-y-1 text-xs text-stone-700 list-disc list-inside">
                {selectedMachine.expertise_guide.recommended_actions.map((act: string, i: number) => (
                  <li key={i}>{act}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-stone-200 rounded-xl p-4">
              <h4 className="text-sm font-semibold text-zinc-900 mb-2">SHAP Root-Cause Attribution</h4>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={selectedMachine.analysis.shap_attributions} layout="vertical">
                    <XAxis type="number" stroke="#78716c" fontSize={11} />
                    <YAxis type="category" dataKey="feature" width={115} stroke="#44403c" fontSize={11} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="shap_value" name="SHAP Impact" radius={[0, 4, 4, 0]}>
                      {selectedMachine.analysis.shap_attributions.map((entry: any, idx: number) => (
                        <Cell key={idx} fill={entry.shap_value > 0 ? '#dc2626' : '#16a34a'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-3">
              <h4 className="text-sm font-semibold text-zinc-900">Counterfactual Remediation & Similar Cases</h4>
              {selectedMachine.analysis.counterfactuals.length > 0 ? (
                <div className="space-y-2">
                  {selectedMachine.analysis.counterfactuals.map((cf: any, idx: number) => (
                    <div key={idx} className="p-2.5 rounded-lg bg-green-50 border border-green-200 text-xs text-stone-800 tabular-nums">
                      Adjust <strong className="text-zinc-900">{cf.parameter}</strong> from{' '}
                      <span className="text-red-600 font-semibold">{cf.current_value}</span> →{' '}
                      <span className="text-green-700 font-bold">{cf.suggested_value}</span>{' '}
                      (drops risk by <strong>{cf.risk_reduction}%</strong>)
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs font-medium text-green-700 bg-green-50 border border-green-200 p-2.5 rounded-lg">
                  Machine is healthy; no parameter intervention needed.
                </p>
              )}

              <div className="pt-2 border-t border-stone-100">
                <div className="text-xs font-semibold text-stone-700 mb-1.5 flex items-center gap-1">
                  <Search className="w-3.5 h-3.5 text-zinc-800" /> Similar Historical Problems (AI4I)
                </div>
                {selectedMachine.analysis.similar_problems.map((sp: any, idx: number) => (
                  <div key={idx} className="flex justify-between text-xs text-stone-600 py-1 tabular-nums">
                    <span>Case #{sp.udi} ({sp.failure_mode})</span>
                    <span className="text-zinc-900 font-semibold">{sp.similarity_score}% match</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}