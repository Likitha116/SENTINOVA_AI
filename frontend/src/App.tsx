import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Cpu,
  RefreshCw,
  Sliders,
  Wrench,
  XCircle,
} from 'lucide-react';
import OverviewTab from './components/OverviewTab';
import DigitalTwinCanvas from './components/DigitalTwinCanvas';
import SimulatorTab from './components/SimulatorTab';
import MaintenanceTab from './components/MaintenanceTab';
import ReportsAnalyticsTab from './components/ReportsAnalyticsTab';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

export default function App() {
  const [data, setData] = useState<any>(null);
  const [selectedMachineId, setSelectedMachineId] = useState<string>('M-101');
  const [activeTab, setActiveTab] = useState<'overview' | 'twin' | 'simulator' | 'analytics' | 'maintenance'>('overview');
  const [loading, setLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string>('');
  const [liveSim, setLiveSim] = useState<boolean>(false);

  const [simSensors, setSimSensors] = useState({
    air_temperature: 304.2,
    process_temperature: 312.5,
    rotational_speed: 1340,
    torque: 62.4,
    tool_wear: 218,
  });
  const [simResult, setSimResult] = useState<any>(null);

  const [notepad, setNotepad] = useState<string>(
    () => localStorage.getItem('sentinova_notes') || 'Shift Note: Monitor M-101 spindle torque during high-load batch.'
  );
  const [toast, setToast] = useState<string>('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const fetchDashboard = async () => {
    setFetchError('');
    try {
      const res = await fetch(`${API_BASE}/api/dashboard`);
      if (!res.ok) throw new Error(`Backend returned ${res.status}`);
      const json = await res.json();
      setData(json);
      setLoading(false);
    } catch (err: any) {
      console.error('Failed to fetch dashboard:', err);
      setFetchError(err?.message || 'Unable to reach SentiNova AI backend.');
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  useEffect(() => {
    if (!liveSim || !data) return;
    const interval = setInterval(async () => {
      const m = data.machines.find((item: any) => item.id === selectedMachineId) || data.machines[0];
      if (!m) return;
      const s = m.sensors;
      const jitter = (val: number, span: number, min: number, max: number) =>
        Number(Math.min(max, Math.max(min, val + (Math.random() - 0.5) * span)).toFixed(1));
      try {
        await fetch(`${API_BASE}/api/machines/${m.id}/telemetry`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            air_temperature: jitter(s.air_temperature, 0.8, 295, 306),
            process_temperature: jitter(s.process_temperature, 0.8, 305, 315),
            rotational_speed: Math.round(jitter(s.rotational_speed, 40, 1200, 1800)),
            torque: jitter(s.torque, 3.0, 25, 72),
            tool_wear: jitter(s.tool_wear + 0.5, 1.0, 0, 250),
            machine_name: m.name,
          }),
        });
        await fetchDashboard();
      } catch {
        // Ignore transient polling errors
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [liveSim, selectedMachineId, data]);

  useEffect(() => {
    localStorage.setItem('sentinova_notes', notepad);
  }, [notepad]);

  const runSimulation = async (sensorsToTest = simSensors) => {
    const res = await fetch(`${API_BASE}/api/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...sensorsToTest, machine_name: 'What-If Digital Twin' }),
    });
    const json = await res.json();
    setSimResult(json);
  };

  useEffect(() => {
    if (activeTab === 'simulator' && !simResult) {
      runSimulation();
    }
  }, [activeTab]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900">
        <RefreshCw className="w-6 h-6 animate-spin mr-3 text-slate-700" />
        <span className="text-base font-medium">Loading SentiNova AI Telemetry...</span>
      </div>
    );
  }

  if (fetchError || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white border border-red-200 rounded-xl p-6 text-center shadow-xs space-y-3">
          <XCircle className="w-8 h-8 text-red-600 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Backend Connection Error</h2>
          <p className="text-xs text-slate-600">{fetchError || 'Could not load facility telemetry.'}</p>
          <button
            onClick={fetchDashboard}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const selectedMachine = data.machines.find((m: any) => m.id === selectedMachineId) || data.machines[0];
  const anomalyCount = data.machines.filter((m: any) => m.analysis.is_anomaly || m.analysis.status !== 'Healthy').length;

  const statusBadge = (status: string) => {
    if (status === 'Healthy') return 'bg-green-50 text-green-700 border-green-200';
    if (status === 'Warning') return 'bg-yellow-50 text-yellow-800 border-yellow-200';
    return 'bg-red-50 text-red-700 border-red-200';
  };

  const handleOpenDigitalTwin = (machineId: string) => {
    setSelectedMachineId(machineId);
    setActiveTab('twin');
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 pb-12">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-zinc-900 text-white px-4 py-3 rounded-lg shadow-lg border border-zinc-700 text-sm font-medium">
          {toast}
        </div>
      )}

      <header className="border-b border-stone-200 bg-white sticky top-0 z-30">
        <div className="max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-zinc-900 text-white">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-zinc-900">SentiNova AI</h1>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-stone-100 text-stone-600 border border-stone-200">
                  Apex Precision CNC
                </span>
              </div>
              <p className="text-xs text-stone-500">20-Asset IIoT Plant Monitoring & Visual Digital Twin</p>
            </div>
          </div>

          <nav className="flex flex-wrap gap-1 bg-stone-100 p-1 rounded-lg border border-stone-200">
            <button
              onClick={() => setActiveTab('overview')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition ${
                activeTab === 'overview' ? 'bg-zinc-900 text-white shadow-2xs' : 'text-stone-600 hover:text-zinc-900'
              }`}
            >
              Live Monitor
            </button>
            <button
              onClick={() => setActiveTab('twin')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'twin' ? 'bg-zinc-900 text-white shadow-2xs' : 'text-stone-600 hover:text-zinc-900'
              }`}
            >
              Digital Twin
              {anomalyCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-red-600 text-white">
                  {anomalyCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('simulator')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'simulator' ? 'bg-zinc-900 text-white shadow-2xs' : 'text-stone-600 hover:text-zinc-900'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              "What If?" Simulator
            </button>
            <button
              onClick={() => setActiveTab('analytics')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'analytics' ? 'bg-zinc-900 text-white shadow-2xs' : 'text-stone-600 hover:text-zinc-900'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Reports &amp; Analytics
            </button>
            <button
              onClick={() => setActiveTab('maintenance')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'maintenance' ? 'bg-zinc-900 text-white shadow-2xs' : 'text-stone-600 hover:text-zinc-900'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              Repairs &amp; Logs
            </button>
            <button
              onClick={() => setLiveSim((v) => !v)}
              title="Simulates dataset-derived sensor drift every 2 seconds for the selected machine"
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                liveSim ? 'bg-emerald-600 text-white shadow-2xs' : 'text-stone-600 hover:text-zinc-900'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${liveSim ? 'bg-white animate-pulse' : 'bg-stone-400'}`} />
              {liveSim ? '2s Sim: ON' : '2s Sim: OFF'}
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white border border-stone-200 rounded-xl p-4">
            <div className="flex justify-between items-center text-stone-500 text-xs font-medium">
              <span>Total Assets Monitored</span>
              <Activity className="w-4 h-4 text-zinc-800" />
            </div>
            <div className="text-2xl font-bold text-zinc-900 mt-2 tabular-nums">{data.kpis.total_machines}</div>
            <div className="text-xs text-stone-500 mt-1">CNC & Precision Cells</div>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-4">
            <div className="flex justify-between items-center text-stone-500 text-xs font-medium">
              <span>Healthy Machines</span>
              <CheckCircle2 className="w-4 h-4 text-green-600" />
            </div>
            <div className="text-2xl font-bold text-green-600 mt-2 tabular-nums">{data.kpis.healthy}</div>
            <div className="text-xs text-stone-500 mt-1">Operating in nominal band</div>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-4">
            <div className="flex justify-between items-center text-stone-500 text-xs font-medium">
              <span>Warning State</span>
              <AlertTriangle className="w-4 h-4 text-yellow-600" />
            </div>
            <div className="text-2xl font-bold text-yellow-600 mt-2 tabular-nums">{data.kpis.warning}</div>
            <div className="text-xs text-stone-500 mt-1">Early drift / anomaly flagged</div>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-4">
            <div className="flex justify-between items-center text-stone-500 text-xs font-medium">
              <span>Critical Priority</span>
              <XCircle className="w-4 h-4 text-red-600" />
            </div>
            <div className="text-2xl font-bold text-red-600 mt-2 tabular-nums">{data.kpis.critical}</div>
            <div className="text-xs text-stone-500 mt-1">Immediate inspection required</div>
          </div>
        </div>

        {activeTab === 'overview' && (
          <OverviewTab
            data={data}
            selectedMachine={selectedMachine}
            setSelectedMachineId={setSelectedMachineId}
            statusBadge={statusBadge}
            onOpenDigitalTwin={handleOpenDigitalTwin}
            API_BASE={API_BASE}
            showToast={showToast}
          />
        )}

        {activeTab === 'twin' && (
          <DigitalTwinCanvas
            machine={selectedMachine}
            allMachines={data.machines}
            onSelectMachine={setSelectedMachineId}
            statusBadge={statusBadge}
            onGoToRepairs={() => setActiveTab('maintenance')}
          />
        )}

        {activeTab === 'simulator' && (
          <SimulatorTab
            simSensors={simSensors}
            setSimSensors={setSimSensors}
            runSimulation={runSimulation}
            simResult={simResult}
            statusBadge={statusBadge}
          />
        )}

        {activeTab === 'analytics' && (
          <ReportsAnalyticsTab
            API_BASE={API_BASE}
            machines={data.machines}
            repairLogs={data.repair_logs}
            showToast={showToast}
          />
        )}

        {activeTab === 'maintenance' && (
          <MaintenanceTab
            data={data}
            selectedMachine={selectedMachine}
            API_BASE={API_BASE}
            showToast={showToast}
            fetchDashboard={fetchDashboard}
            notepad={notepad}
            setNotepad={setNotepad}
          />
        )}
      </main>
    </div>
  );
}