import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  FileText,
  FileSpreadsheet,
  Download,
  Filter,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Activity,
  ShieldAlert,
} from 'lucide-react';

interface ReportsAnalyticsTabProps {
  API_BASE: string;
  machines: any[];
  repairLogs: any[];
  showToast: (msg: string) => void;
}

export default function ReportsAnalyticsTab({
  API_BASE,
  machines,
  repairLogs,
  showToast,
}: ReportsAnalyticsTabProps) {
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [downloading, setDownloading] = useState<string>('');
  const [showIncidentForm, setShowIncidentForm] = useState<boolean>(false);
  const [incidentMachine, setIncidentMachine] = useState<string>(machines[0]?.id || 'M-101');
  const [incidentIssue, setIncidentIssue] = useState<string>('');
  const [submittingIncident, setSubmittingIncident] = useState<boolean>(false);

  const [filters, setFilters] = useState({
    machine_id: 'ALL',
    severity: 'ALL',
    failure_status: 'ALL',
    sensor: 'ALL',
    date_from: '2026-07-01',
    date_to: '2026-12-31',
    incident_id: 'ALL',
  });

  const buildQuery = () => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    return params.toString();
  };

  const fetchAnalytics = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/analytics?${buildQuery()}`);
      if (!res.ok) throw new Error(`Server returned ${res.status}`);
      const json = await res.json();
      setAnalytics(json);
    } catch (err: any) {
      setError(err?.message || 'Failed to load analytics data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [filters]);

  const handleDownload = async (format: 'pdf' | 'xlsx' | 'csv') => {
    setDownloading(format);
    try {
      const res = await fetch(`${API_BASE}/api/reports/export?format=${format}&${buildQuery()}`);
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sentinova_report.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast(`Downloaded ${format.toUpperCase()} report successfully.`);
    } catch (err: any) {
      showToast(`Export failed: ${err?.message || 'Unknown error'}`);
    } finally {
      setDownloading('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Export Actions */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Reports &amp; Fleet Analytics</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Dataset-derived predictive maintenance analytics (AI4I 2020) with filtered PDF, Excel, and CSV exports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setShowIncidentForm((v) => !v)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition cursor-pointer"
          >
            + Log Incident
          </button>
          <button
            onClick={() => handleDownload('pdf')}
            disabled={!!downloading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 transition cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            {downloading === 'pdf' ? 'Generating PDF...' : 'Download PDF'}
          </button>
          <button
            onClick={() => handleDownload('xlsx')}
            disabled={!!downloading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 transition cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {downloading === 'xlsx' ? 'Exporting Excel...' : 'Export Excel'}
          </button>
          <button
            onClick={() => handleDownload('csv')}
            disabled={!!downloading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 disabled:opacity-50 transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {downloading === 'csv' ? 'Exporting CSV...' : 'Download CSV'}
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      {showIncidentForm && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 shadow-2xs space-y-3">
          <div className="text-xs font-bold text-amber-900">Log New Machine Incident</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={incidentMachine}
              onChange={(e) => setIncidentMachine(e.target.value)}
              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              {machines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id} — {m.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Describe the incident or anomaly..."
              value={incidentIssue}
              onChange={(e) => setIncidentIssue(e.target.value)}
              className="sm:col-span-2 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs text-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setShowIncidentForm(false)}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              disabled={submittingIncident || !incidentIssue.trim()}
              onClick={async () => {
                setSubmittingIncident(true);
                try {
                  const res = await fetch(`${API_BASE}/api/dispatch`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      machine_id: incidentMachine,
                      tech_id: 'TECH-01',
                      issue_summary: incidentIssue.trim(),
                    }),
                  });
                  if (!res.ok) throw new Error(`Failed (${res.status})`);
                  setIncidentIssue('');
                  setShowIncidentForm(false);
                  showToast(`Incident logged for ${incidentMachine}.`);
                  fetchAnalytics();
                } catch (err: any) {
                  showToast(`Failed to log incident: ${err?.message || 'Error'}`);
                } finally {
                  setSubmittingIncident(false);
                }
              }}
              className="px-3.5 py-1.5 rounded-lg bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 disabled:opacity-50 cursor-pointer"
            >
              {submittingIncident ? 'Saving...' : 'Submit Incident'}
            </button>
          </div>
        </div>
      )}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 mb-3">
          <Filter className="w-3.5 h-3.5 text-slate-500" />
          Report &amp; Analytics Filters
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Machine</label>
            <select
              value={filters.machine_id}
              onChange={(e) => setFilters({ ...filters, machine_id: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="ALL">All Machines ({machines.length})</option>
              {machines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id} — {m.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Severity</label>
            <select
              value={filters.severity}
              onChange={(e) => setFilters({ ...filters, severity: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="ALL">All Severities</option>
              <option value="Healthy">Healthy</option>
              <option value="Warning">Warning</option>
              <option value="Critical">Critical</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Failure Status</label>
            <select
              value={filters.failure_status}
              onChange={(e) => setFilters({ ...filters, failure_status: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="ALL">All Statuses</option>
              <option value="predicted">Predicted Failure (&ge;35%)</option>
              <option value="normal">Normal (&lt;35%)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Sensor Focus</label>
            <select
              value={filters.sensor}
              onChange={(e) => setFilters({ ...filters, sensor: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="ALL">All Sensors</option>
              <option value="air_temperature">Air Temperature (K)</option>
              <option value="process_temperature">Process Temperature (K)</option>
              <option value="rotational_speed">Rotational Speed (rpm)</option>
              <option value="torque">Torque (Nm)</option>
              <option value="tool_wear">Tool Wear (min)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">From Date</label>
            <input
              type="date"
              value={filters.date_from}
              onChange={(e) => setFilters({ ...filters, date_from: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">To Date</label>
            <input
              type="date"
              value={filters.date_to}
              onChange={(e) => setFilters({ ...filters, date_to: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Incident</label>
            <select
              value={filters.incident_id}
              onChange={(e) => setFilters({ ...filters, incident_id: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="ALL">All Incidents</option>
              {repairLogs.map((r) => (
                <option key={r.repair_id} value={r.repair_id}>
                  {r.repair_id} ({r.machine_id})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between text-red-800 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={fetchAnalytics}
            className="px-3 py-1 rounded bg-red-100 hover:bg-red-200 font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loading && !analytics ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 flex items-center justify-center text-slate-500 text-sm">
          <RefreshCw className="w-5 h-5 animate-spin mr-2" />
          Computing fleet analytics...
        </div>
      ) : analytics ? (
        <>
          {/* Analytics KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Machines in Scope</span>
                <Activity className="w-4 h-4 text-slate-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
                {analytics.kpis.total_machines}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Anomalies Detected</span>
                <ShieldAlert className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-bold text-amber-600 mt-1.5 tabular-nums">
                {analytics.kpis.anomalies_detected}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Predicted Failures</span>
                <AlertCircle className="w-4 h-4 text-rose-600" />
              </div>
              <div className="text-2xl font-bold text-rose-600 mt-1.5 tabular-nums">
                {analytics.kpis.predicted_failures}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Normal Readings</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold text-emerald-600 mt-1.5 tabular-nums">
                {analytics.kpis.normal_readings}
              </div>
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Health Distribution */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-800 mb-3">Machine Health Distribution</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.health_distribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={3}
                    >
                      {analytics.health_distribution.map((entry: any, idx: number) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Anomaly & Failure Trends */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-800 mb-3">Anomaly &amp; Failure Prediction Trends</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.trends}>
                    <defs>
                      <linearGradient id="anomGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="failGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ borderRadius: '8px', borderColor: '#e2e8f0', fontSize: '12px' }} />
                    <Legend />
                    <Area type="monotone" dataKey="anomalies" name="Anomalies" stroke="#f59e0b" strokeWidth={2.5} fill="url(#anomGrad)" />
                    <Area type="monotone" dataKey="predicted_failures" name="Predicted Failures" stroke="#ef4444" strokeWidth={2.5} fill="url(#failGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Sensor-wise Anomaly Distribution */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-800 mb-3">Sensor-Wise Out-of-Band Readings</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.sensor_anomalies}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="anomaly_count" name="Out-of-Band Machines" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Machine-wise Health Comparison */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-800 mb-3">Machine-Wise Health Score Comparison</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.machine_comparison.slice(0, 10)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="id" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="health_score" name="Health Score" fill="#334155" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Recommendations & Recent Incidents */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-800 mb-3">AI Maintenance Recommendations</h3>
              <ul className="space-y-2 text-xs text-slate-700">
                {analytics.recommendations.map((rec: string, idx: number) => (
                  <li key={idx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    {rec}
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
              <h3 className="text-sm font-bold text-slate-800 mb-3">Recent Incidents &amp; Repair Logs</h3>
              {analytics.recent_incidents.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No incidents match the selected filters.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3">ID</th>
                        <th className="py-2 pr-3">Machine</th>
                        <th className="py-2 pr-3">Issue</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.recent_incidents.slice(0, 6).map((inc: any) => (
                        <tr key={inc.repair_id} className="border-b border-slate-100">
                          <td className="py-2 pr-3 font-mono font-semibold text-slate-700">{inc.repair_id}</td>
                          <td className="py-2 pr-3 text-slate-800">{inc.machine_name}</td>
                          <td className="py-2 pr-3 text-slate-600">{inc.issue}</td>
                          <td className="py-2">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">
                              {inc.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
