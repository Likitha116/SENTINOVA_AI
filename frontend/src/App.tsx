import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Cpu,
  HardHat,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Volume2,
  VolumeX,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { playAnomalyAlarm, stopAnomalyAlarm } from './utils/alarmSound';
import LoginPage from './components/LoginPage';
import type { AuthSession } from './components/LoginPage';
import OverviewTab from './components/OverviewTab';
import DigitalTwinCanvas from './components/DigitalTwinCanvas';
import SimulatorTab from './components/SimulatorTab';
import MaintenanceTab from './components/MaintenanceTab';
import ReportsAnalyticsTab from './components/ReportsAnalyticsTab';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

export default function App() {
  const [auth, setAuth] = useState<AuthSession | null>(() => {
    try {
      const saved = localStorage.getItem('sentinova_auth');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [data, setData] = useState<any>(null);
  const [selectedMachineId, setSelectedMachineId] = useState<string>('M01');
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
    () => localStorage.getItem('sentinova_notes') || 'Shift Note: Monitor M01 spindle vibration & torque during milling batch.'
  );
  const [toast, setToast] = useState<string>('');
  const [alarmMuted, setAlarmMuted] = useState<boolean>(false);
  const [alertDismissed, setAlertDismissed] = useState<boolean>(false);
  const [showInspectList, setShowInspectList] = useState<boolean>(false);
  const prevAnomaliesRef = useRef<Set<string>>(new Set());
  const prevSimAnomalyRef = useRef<boolean>(false);

  const handleLogin = (session: AuthSession) => {
    localStorage.setItem('sentinova_auth', JSON.stringify(session));
    setAuth(session);
    setActiveTab('overview');
  };

  const handleLogout = () => {
    stopAnomalyAlarm();
    setLiveSim(false);
    localStorage.removeItem('sentinova_auth');
    setAuth(null);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const fetchDashboard = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/dashboard`);
      if (!res.ok) throw new Error(`Backend returned ${res.status}`);
      const json = await res.json();
      setData(json);
      setFetchError('');
      setLoading(false);
    } catch (err: any) {
      console.error('Failed to fetch dashboard:', err);
      setFetchError(err?.message || 'Unable to reach SentiNova AI backend.');
      setLoading(false);
    }
  };

  useEffect(() => {
    localStorage.setItem('sentinova_notes', notepad);
  }, [notepad]);

  useEffect(() => {
    if (!auth) return;
    fetchDashboard();
    const pollInterval = setInterval(() => {
      fetchDashboard();
    }, 3000);
    return () => clearInterval(pollInterval);
  }, [auth]);

  useEffect(() => {
    if (!auth || !liveSim || !data) return;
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
  }, [auth, liveSim, selectedMachineId, data]);

  useEffect(() => {
    if (!auth || !data?.machines) return;
    const currentAnomalies = data.machines.filter(
      (m: any) => m.analysis?.is_anomaly || m.analysis?.status !== 'Healthy'
    );
    const currentIds = new Set<string>(currentAnomalies.map((m: any) => m.id));
    const newlyDetected = currentAnomalies.filter((m: any) => !prevAnomaliesRef.current.has(m.id));

    if (newlyDetected.length > 0) {
      setAlertDismissed(false);
      if (!alarmMuted) {
        playAnomalyAlarm();
      }
    } else if (currentAnomalies.length === 0) {
      stopAnomalyAlarm();
    }

    prevAnomaliesRef.current = currentIds;
  }, [auth, data, alarmMuted]);

  useEffect(() => {
    if (!auth) return;
    const simIsAnomaly = Boolean(
      simResult && (simResult.is_anomaly || (simResult.status && simResult.status !== 'Healthy'))
    );
    if (simIsAnomaly && !prevSimAnomalyRef.current) {
      setAlertDismissed(false);
      if (!alarmMuted) {
        playAnomalyAlarm();
      }
    }
    prevSimAnomalyRef.current = simIsAnomaly;
  }, [auth, simResult, alarmMuted]);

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
    if (auth && activeTab === 'simulator' && !simResult) {
      runSimulation();
    }
  }, [auth, activeTab]);

  if (!auth) {
    return <LoginPage onLogin={handleLogin} />;
  }

  const isManager = auth.role === 'manager';

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-r from-[#244a57] via-[#355e6b] to-[#4b747f] text-white">
        <RefreshCw className="w-6 h-6 animate-spin mr-3 text-teal-200" />
        <span className="text-base font-medium">Loading SentiNova AI Telemetry...</span>
      </div>
    );
  }

  if (fetchError || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-r from-[#244a57] via-[#355e6b] to-[#4b747f] p-6">
        <div className="max-w-md w-full bg-white border border-rose-200 rounded-2xl p-6 text-center shadow-lg space-y-3 text-slate-900">
          <XCircle className="w-8 h-8 text-rose-600 mx-auto" />
          <h2 className="text-base font-bold">Backend Connection Error</h2>
          <p className="text-xs text-slate-600">{fetchError || 'Could not load facility telemetry.'}</p>
          <div className="flex items-center justify-center gap-2">
            <button
              onClick={fetchDashboard}
              className="px-4 py-2 rounded-full bg-[#244a57] text-white text-xs font-semibold hover:bg-[#355e6b] cursor-pointer"
            >
              Retry Connection
            </button>
            <button
              onClick={handleLogout}
              className="px-4 py-2 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 cursor-pointer"
            >
              Switch Role
            </button>
          </div>
        </div>
      </div>
    );
  }

  const selectedMachine = data.machines.find((m: any) => m.id === selectedMachineId) || data.machines[0];
  const anomalyCount = data.machines.filter((m: any) => m.analysis.is_anomaly || m.analysis.status !== 'Healthy').length;

  const statusBadge = (status: string) => {
    if (status === 'Healthy') return 'bg-[#e6f5f2] text-[#15594d] border-[#bfe3dc]';
    if (status === 'Warning') return 'bg-[#fdf3e3] text-[#8a5314] border-[#f4dcb5]';
    return 'bg-[#fdecec] text-[#9f232b] border-[#f6c4c7]';
  };

  const handleOpenDigitalTwin = (machineId: string) => {
    setSelectedMachineId(machineId);
    setActiveTab('twin');
  };

  return (
    <div className="min-h-screen bg-gradient-to-r from-[#244a57] via-[#355e6b] to-[#4b747f] pb-12">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#142e38] text-white px-4 py-3 rounded-xl shadow-lg border border-white/20 text-sm font-medium">
          {toast}
        </div>
      )}

      {/* Distinct Sticky Top Navigation Bar */}
      <div className="sticky top-0 z-40 bg-[#15313b]/88 backdrop-blur-md border-b border-white/15 shadow-[0_6px_24px_-4px_rgba(9,24,30,0.45)] text-white">
        <div className="max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-white text-[#15313b] flex items-center justify-center shadow-xs">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base font-bold tracking-tight leading-none text-white">SentiNova AI</h1>
                <span className="text-[10px] uppercase tracking-widest text-teal-200/80 font-medium">
                  {isManager ? 'Manager Console' : 'Operator Console'}
                </span>
              </div>
            </div>

            {/* Translucent Pill Nav (Role-Aware) */}
            <nav className="flex flex-wrap items-center gap-1 bg-white/10 p-1 rounded-full border border-white/15">
              <button
                onClick={() => setActiveTab('overview')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'overview'
                    ? 'bg-white text-[#15313b] shadow-xs'
                    : 'text-white/85 hover:text-white hover:bg-white/10'
                }`}
              >
                Overview
              </button>
              <button
                onClick={() => setActiveTab('twin')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'twin'
                    ? 'bg-white text-[#15313b] shadow-xs'
                    : 'text-white/85 hover:text-white hover:bg-white/10'
                }`}
              >
                Digital Twin
                {anomalyCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-rose-500 text-white">
                    {anomalyCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('simulator')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'simulator'
                    ? 'bg-white text-[#15313b] shadow-xs'
                    : 'text-white/85 hover:text-white hover:bg-white/10'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                Simulator
              </button>

              {isManager && (
                <>
                  <button
                    onClick={() => setActiveTab('analytics')}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                      activeTab === 'analytics'
                        ? 'bg-white text-[#15313b] shadow-xs'
                        : 'text-white/85 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    Analytics
                  </button>
                  <button
                    onClick={() => setActiveTab('maintenance')}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                      activeTab === 'maintenance'
                        ? 'bg-white text-[#15313b] shadow-xs'
                        : 'text-white/85 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Repairs &amp; Staff
                  </button>
                </>
              )}
            </nav>

            {/* Right Action Controls + Active Role Badge */}
            <div className="flex items-center gap-2">
              {isManager && (
                <button
                  onClick={() => {
                    setLiveSim((v) => {
                      const next = !v;
                      if (next) {
                        setAlertDismissed(false);
                        if (anomalyCount > 0 && !alarmMuted) {
                          playAnomalyAlarm();
                        }
                      }
                      return next;
                    });
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 border cursor-pointer ${
                    liveSim
                      ? 'bg-emerald-400 text-[#0f2930] border-emerald-300 shadow-xs'
                      : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${liveSim ? 'bg-[#0f2930] animate-ping' : 'bg-emerald-300 animate-pulse'}`} />
                  {liveSim ? 'Stress Sim: ON' : 'Stream: Live'}
                </button>
              )}

              <button
                onClick={() => {
                  setAlarmMuted((prev) => {
                    const next = !prev;
                    if (next) {
                      stopAnomalyAlarm();
                    } else if (anomalyCount > 0) {
                      playAnomalyAlarm();
                    }
                    return next;
                  });
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                  alarmMuted
                    ? 'bg-white/10 text-white/75 border border-white/20 hover:bg-white/20'
                    : anomalyCount > 0
                      ? 'bg-white text-[#15313b] shadow-xs'
                      : 'bg-white/15 text-white border border-white/20'
                }`}
              >
                {alarmMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                {alarmMuted ? 'Muted' : 'Alarm ON'}
              </button>

              {/* Active Session Pill & Logout */}
              <div className="flex items-center gap-2 pl-2.5 pr-1.5 py-1 rounded-full bg-white/10 border border-white/15">
                {isManager ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                ) : (
                  <HardHat className="w-3.5 h-3.5 text-teal-200" />
                )}
                <div className="hidden sm:block text-left leading-tight">
                  <p className="text-[11px] font-bold text-white">{auth.name}</p>
                  <p className="text-[9px] text-teal-200/80 uppercase tracking-wider">
                    {auth.role} · {auth.userId}
                  </p>
                </div>
                <button
                  onClick={handleLogout}
                  title="Sign out"
                  className="p-1.5 rounded-full bg-white/15 hover:bg-rose-500 text-white transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </header>
        </div>
      </div>

      {/* Main Content Area (Separated Below the Sticky Navbar) */}
      <main className="max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 space-y-5">
        {/* Live Dataset Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/20 border border-white/15 text-[11px] font-medium text-teal-50">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
            Live • Bosch 2 kHz CNC Dataset ({selectedMachine?.bosch_meta?.source_file || 'M01–M03'})
          </div>
          <span className="text-[11px] text-teal-100/85 font-medium">
            {auth.shiftOrDept} · {isManager ? 'Full Supervisory Access' : 'Operator View'}
          </span>
        </div>

        {/* 4 Compact White KPI Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Card 1: Total CNC Assets */}
          <div className="velora-white-kpi px-3.5 py-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-slate-600 text-[11px] font-semibold">
                <span className="p-1 rounded-md bg-[#e6f2f4] text-[#1e5461]">
                  <Activity className="w-3 h-3" />
                </span>
                Total CNC Assets
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#e6f2f4] text-[9px] font-bold text-[#1e5461]">
                Active Cells
              </span>
            </div>
            <div className="flex items-baseline justify-between mt-1.5">
              <div>
                <span className="text-xl sm:text-2xl font-bold text-[#0f2930] tabular-nums">
                  {data.kpis.total_machines}
                </span>
                <span className="text-[11px] text-slate-500 font-medium ml-1">machines</span>
              </div>
              <div className="flex items-end gap-0.5 h-4">
                {[45, 70, 55, 85, 65, 95, 80].map((h, idx) => (
                  <span key={idx} style={{ height: `${h}%` }} className="w-1 rounded-full bg-[#2c6672]/75" />
                ))}
              </div>
            </div>
          </div>

          {/* Card 2: Fleet Health Rate */}
          <div className="velora-white-kpi px-3.5 py-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-slate-600 text-[11px] font-semibold">
                <span className="p-1 rounded-md bg-[#e6f5f2] text-[#176b5b]">
                  <CheckCircle2 className="w-3 h-3" />
                </span>
                Fleet Health Rate
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#e6f5f2] text-[9px] font-bold text-[#176b5b]">
                {data.kpis.healthy} nominal
              </span>
            </div>
            <div className="flex items-baseline justify-between mt-1.5">
              <div>
                <span className="text-xl sm:text-2xl font-bold text-[#0f2930] tabular-nums">
                  {data.kpis.healthy_percentage}%
                </span>
                <span className="text-[11px] text-slate-500 font-medium ml-1">healthy</span>
              </div>
              <div className="flex items-end gap-0.5 h-4">
                {[60, 75, 80, 70, 90, 85, 100].map((h, idx) => (
                  <span key={idx} style={{ height: `${h}%` }} className="w-1 rounded-full bg-emerald-500/75" />
                ))}
              </div>
            </div>
          </div>

          {/* Card 3: Early Drift Warnings */}
          <div className="velora-white-kpi px-3.5 py-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-slate-600 text-[11px] font-semibold">
                <span className="p-1 rounded-md bg-[#fdf3e3] text-[#a36114]">
                  <AlertTriangle className="w-3 h-3" />
                </span>
                Early Drift Warnings
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#fdf3e3] text-[9px] font-bold text-[#a36114]">
                Monitor
              </span>
            </div>
            <div className="flex items-baseline justify-between mt-1.5">
              <div>
                <span className="text-xl sm:text-2xl font-bold text-[#0f2930] tabular-nums">
                  {String(data.kpis.warning).padStart(2, '0')}
                </span>
                <span className="text-[11px] text-slate-500 font-medium ml-1">flagged</span>
              </div>
              <div className="flex items-end gap-0.5 h-4">
                {[30, 50, 40, 65, 55, 70, 45].map((h, idx) => (
                  <span key={idx} style={{ height: `${h}%` }} className="w-1 rounded-full bg-amber-400/85" />
                ))}
              </div>
            </div>
          </div>

          {/* Card 4: Critical Alerts */}
          <div className="velora-white-kpi px-3.5 py-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-slate-600 text-[11px] font-semibold">
                <span className="p-1 rounded-md bg-[#fdecec] text-[#b4232c]">
                  <XCircle className="w-3 h-3" />
                </span>
                Critical Alerts
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#fdecec] text-[9px] font-bold text-[#b4232c]">
                {data.kpis.critical > 0 ? `${data.kpis.critical} urgent` : '0 urgent'}
              </span>
            </div>
            <div className="flex items-baseline justify-between mt-1.5">
              <div>
                <span className="text-xl sm:text-2xl font-bold text-[#0f2930] tabular-nums">
                  {String(data.kpis.critical).padStart(2, '0')}
                </span>
                <span className="text-[11px] text-slate-500 font-medium ml-1">open</span>
              </div>
              <div className="flex items-end gap-0.5 h-4">
                {[20, 40, 85, 60, 95, 75, 90].map((h, idx) => (
                  <span key={idx} style={{ height: `${h}%` }} className="w-1 rounded-full bg-rose-500/80" />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Distinct Rose-Coral Live Anomaly Alert Banner */}
        {(() => {
          const anomalousMachines = data.machines.filter(
            (m: any) => m.analysis?.is_anomaly || m.analysis?.status !== 'Healthy'
          );
          const simIsAnomaly = Boolean(
            simResult && (simResult.is_anomaly || (simResult.status && simResult.status !== 'Healthy'))
          );
          if (alertDismissed || (anomalousMachines.length === 0 && !simIsAnomaly)) return null;

          return (
            <div className="bg-gradient-to-r from-[#fff1f2] via-[#ffe4e6] to-[#fecdd3] text-rose-950 rounded-2xl px-5 py-3.5 shadow-md border-2 border-rose-300 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="p-2.5 rounded-xl bg-rose-600 text-white shadow-xs animate-pulse">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="inline-block w-2 h-2 rounded-full bg-rose-600 animate-ping" />
                    <p className="text-xs font-extrabold tracking-wider uppercase text-rose-800">
                      Live Anomaly Alert
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    {anomalousMachines.map((m: any) => (
                      <button
                        key={m.id}
                        onClick={() => {
                          setShowInspectList(false);
                          handleOpenDigitalTwin(m.id);
                        }}
                        className="px-2.5 py-0.5 rounded-full bg-white hover:bg-rose-50 border border-rose-300 text-xs font-semibold text-rose-900 shadow-2xs transition cursor-pointer"
                      >
                        {m.id} · {m.analysis?.status || 'Anomaly'}
                      </button>
                    ))}
                    {simIsAnomaly && (
                      <button
                        onClick={() => setActiveTab('simulator')}
                        className="px-2.5 py-0.5 rounded-full bg-amber-100 hover:bg-amber-200/80 border border-amber-300 text-xs font-semibold text-amber-900 transition cursor-pointer"
                      >
                        Simulator · {simResult.status || 'Anomaly'}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 relative">
                {anomalousMachines.length === 1 && (
                  <button
                    onClick={() => handleOpenDigitalTwin(anomalousMachines[0].id)}
                    className="px-4 py-1.5 rounded-full bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 shadow-xs transition cursor-pointer"
                  >
                    Inspect {anomalousMachines[0].id} →
                  </button>
                )}
                {anomalousMachines.length > 1 && (
                  <div className="relative">
                    <button
                      onClick={() => setShowInspectList((v) => !v)}
                      className="px-4 py-1.5 rounded-full bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 shadow-xs transition cursor-pointer"
                    >
                      Inspect ({anomalousMachines.length})
                    </button>
                    {showInspectList && (
                      <div className="absolute right-0 mt-2 w-64 bg-white text-slate-900 rounded-2xl shadow-xl border border-rose-200 py-1.5 z-50">
                        <div className="px-3 py-1.5 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-rose-700">
                          Anomalous Machines
                        </div>
                        <div className="max-h-60 overflow-y-auto">
                          {anomalousMachines.map((m: any) => (
                            <button
                              key={m.id}
                              onClick={() => {
                                setShowInspectList(false);
                                handleOpenDigitalTwin(m.id);
                              }}
                              className="w-full text-left px-3 py-2 hover:bg-rose-50 flex items-center justify-between gap-2 text-xs transition cursor-pointer"
                            >
                              <div>
                                <span className="font-bold text-slate-900">{m.id}</span>
                                <span className="text-slate-500 ml-1.5">{m.name}</span>
                              </div>
                              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-semibold text-[10px]">
                                {m.analysis?.status || 'Anomaly'}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
                <button
                  onClick={() => {
                    stopAnomalyAlarm();
                    setShowInspectList(false);
                    setAlertDismissed(true);
                  }}
                  title="Dismiss alert"
                  className="p-1.5 rounded-full hover:bg-rose-200/70 text-rose-800 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })()}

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
            onGoToRepairs={() => {
              if (isManager) {
                setActiveTab('maintenance');
              } else {
                showToast('Repair dispatch requires Manager privileges.');
              }
            }}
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

        {activeTab === 'analytics' && isManager && (
          <ReportsAnalyticsTab
            API_BASE={API_BASE}
            machines={data.machines}
            repairLogs={data.repair_logs}
            showToast={showToast}
          />
        )}

        {activeTab === 'maintenance' && isManager && (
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