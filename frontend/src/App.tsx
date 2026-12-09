import React, { useEffect, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, XCircle, Cpu, RefreshCw } from 'lucide-react';
import OverviewTab from './components/OverviewTab';
import DigitalTwinCanvas from './components/DigitalTwinCanvas';
import SimulatorTab from './components/SimulatorTab';
import MaintenanceTab from './components/MaintenanceTab';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

export default function App() {
  const [data, setData] = useState<any>(null);
  const [selectedMachineId, setSelectedMachineId] = useState<string>('M-101');
  const [activeTab, setActiveTab] = useState<'overview' | 'twin' | 'simulator' | 'maintenance'>('overview');
  const [loading, setLoading] = useState<boolean>(true);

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
    try {
      const res = await fetch(`${API_BASE}/api/dashboard`);
      const json = await res.json();
      setData(json);
      setLoading(false);
    } catch (err) {
      console.error('Failed to fetch dashboard:', err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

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

  if (loading || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 text-zinc-900">
        <RefreshCw className="w-6 h-6 animate-spin mr-3" />
        <span className="text-base font-medium">Loading SentiNova AI Telemetry...</span>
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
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
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition ${
                activeTab === 'simulator' ? 'bg-zinc-900 text-white shadow-2xs' : 'text-stone-600 hover:text-zinc-900'
              }`}
            >
              "What If?" Simulator
            </button>
            <button
              onClick={() => setActiveTab('maintenance')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition ${
                activeTab === 'maintenance' ? 'bg-zinc-900 text-white shadow-2xs' : 'text-stone-600 hover:text-zinc-900'
              }`}
            >
              Repairs & Logs
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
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