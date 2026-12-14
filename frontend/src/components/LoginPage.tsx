import { useState } from 'react';
import {
  ArrowRight,
  Cpu,
  HardHat,
  KeyRound,
  Lock,
  ShieldCheck,
  User,
  UserCog,
} from 'lucide-react';

export type UserRole = 'employee' | 'manager';

export interface AuthSession {
  role: UserRole;
  name: string;
  userId: string;
  shiftOrDept: string;
}

interface LoginPageProps {
  onLogin: (session: AuthSession) => void;
}

const DEMO_ACCOUNTS: Record<
  UserRole,
  { id: string; pass: string; name: string; shiftOrDept: string; hint: string }
> = {
  employee: {
    id: 'EMP-104',
    pass: 'cnc2026',
    name: 'Rohan Kulkarni',
    shiftOrDept: 'Shift A · CNC Bay 01',
    hint: 'ID: EMP-104  |  Pass: cnc2026',
  },
  manager: {
    id: 'MGR-01',
    pass: 'admin2026',
    name: 'Likitha A',
    shiftOrDept: 'Plant Operations Lead',
    hint: 'ID: MGR-01  |  Pass: admin2026',
  },
};

export default function LoginPage({ onLogin }: LoginPageProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('employee');
  const [userId, setUserId] = useState<string>(DEMO_ACCOUNTS.employee.id);
  const [password, setPassword] = useState<string>(DEMO_ACCOUNTS.employee.pass);
  const [error, setError] = useState<string>('');

  const handleRoleSwitch = (role: UserRole) => {
    setSelectedRole(role);
    setError('');
    setUserId(DEMO_ACCOUNTS[role].id);
    setPassword(DEMO_ACCOUNTS[role].pass);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedId = userId.trim().toUpperCase();
    const expected = DEMO_ACCOUNTS[selectedRole];

    if (!trimmedId || !password) {
      setError('Please enter both ID and password.');
      return;
    }

    if (trimmedId === expected.id && password === expected.pass) {
      setError('');
      onLogin({
        role: selectedRole,
        name: expected.name,
        userId: expected.id,
        shiftOrDept: expected.shiftOrDept,
      });
    } else {
      setError(
        selectedRole === 'employee'
          ? 'Invalid Operator credentials. Use demo EMP-104 / cnc2026.'
          : 'Invalid Manager credentials. Use demo MGR-01 / admin2026.'
      );
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1b3944] via-[#2b525f] to-[#446c77] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white rounded-3xl shadow-[0_24px_60px_-12px_rgba(9,24,30,0.55)] overflow-hidden border border-white/80">
        {/* Left Branding & Role Overview Panel */}
        <div className="lg:col-span-5 bg-gradient-to-b from-[#16333d] to-[#244a57] text-white p-7 sm:p-8 flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white text-[#16333d] flex items-center justify-center shadow-sm">
                <Cpu className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight leading-none">SentiNova AI</h1>
                <span className="text-[10px] uppercase tracking-widest text-teal-200/80 font-medium">
                  Industrial CNC OS
                </span>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-medium text-teal-100">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Bosch 2 kHz Telemetry Gateway
              </span>
              <h2 className="text-xl sm:text-2xl font-bold leading-snug">
                Predictive Maintenance &amp; Digital Twin Portal
              </h2>
              <p className="text-xs text-teal-100/80 leading-relaxed">
                Sign in with your assigned shop-floor or supervisory credentials to monitor CNC health, inspect live vibration anomalies, and coordinate maintenance.
              </p>
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-white/15 space-y-3 text-xs">
            <div className="flex items-start gap-2.5">
              <HardHat className="w-4 h-4 text-teal-300 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Employee Portal</p>
                <p className="text-[11px] text-teal-100/75">
                  Live machine monitoring, Digital Twin inspection &amp; What-If Simulator.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Manager Portal</p>
                <p className="text-[11px] text-teal-100/75">
                  Full fleet analytics, repair dispatch, staff allocation &amp; stress simulation.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Dual-Portal Login Form */}
        <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-center bg-white text-[#0f2930]">
          {/* Role Switcher Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#eef4f6] border border-slate-200/80 mb-6">
            <button
              type="button"
              onClick={() => handleRoleSwitch('employee')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                selectedRole === 'employee'
                  ? 'bg-[#244a57] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0f2930]'
              }`}
            >
              <HardHat className="w-4 h-4" />
              Employee Login
            </button>
            <button
              type="button"
              onClick={() => handleRoleSwitch('manager')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                selectedRole === 'manager'
                  ? 'bg-[#244a57] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0f2930]'
              }`}
            >
              <UserCog className="w-4 h-4" />
              Manager Login
            </button>
          </div>

          <div className="mb-5">
            <h3 className="text-lg font-bold text-[#0f2930]">
              {selectedRole === 'employee' ? 'Shop-Floor Operator Sign In' : 'Plant Manager Sign In'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {selectedRole === 'employee'
                ? 'Access real-time CNC cell telemetry and Digital Twin diagnostics.'
                : 'Access executive analytics, repair logs, staff dispatch, and full controls.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {selectedRole === 'employee' ? 'Employee / Operator ID' : 'Manager ID'}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder={selectedRole === 'employee' ? 'e.g. EMP-104' : 'e.g. MGR-01'}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#f4f8f9] border border-slate-200 text-sm font-medium text-[#0f2930] focus:outline-none focus:ring-2 focus:ring-[#244a57]/30 focus:border-[#244a57]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Passcode
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#f4f8f9] border border-slate-200 text-sm font-medium text-[#0f2930] focus:outline-none focus:ring-2 focus:ring-[#244a57]/30 focus:border-[#244a57]"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl bg-[#244a57] hover:bg-[#193742] text-white text-sm font-bold shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>
                {selectedRole === 'employee' ? 'Enter Operator Console' : 'Enter Manager Dashboard'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Demo Credentials Pill */}
          <div className="mt-5 p-3 rounded-xl bg-[#f4f8f9] border border-slate-200/80 flex items-center justify-between gap-2 text-[11px] text-slate-600">
            <div className="flex items-center gap-1.5 font-medium">
              <KeyRound className="w-3.5 h-3.5 text-[#244a57]" />
              <span>Demo {selectedRole === 'employee' ? 'Employee' : 'Manager'}:</span>
            </div>
            <code className="font-mono font-semibold text-[#15313b]">
              {DEMO_ACCOUNTS[selectedRole].hint}
            </code>
          </div>
        </div>
      </div>
    </div>
  );
}