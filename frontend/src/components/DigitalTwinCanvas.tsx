import { useState } from 'react';
import { Box, Eye, Layers, AlertTriangle, CheckCircle2, Wrench } from 'lucide-react';
import HaasDigitalTwin3D from './HaasDigitalTwin3D';

interface DigitalTwinCanvasProps {
  machine: any;
  allMachines?: any[];
  onSelectMachine?: (id: string) => void;
  statusBadge: (status: string) => string;
  onGoToRepairs?: () => void;
}

export default function DigitalTwinCanvas({
  machine,
  allMachines = [],
  onSelectMachine,
  statusBadge,
  onGoToRepairs,
}: DigitalTwinCanvasProps) {
  // Default to the interactive 3D Digital Twin view while keeping 2D CAD views accessible
  const [viewMode, setViewMode] = useState<'3d' | 'assembly' | 'enclosure'>('3d');
  const [selectedPart, setSelectedPart] = useState<'spindle' | 'chuck' | 'thermal' | 'bed'>('spindle');

  const { sensors, analysis } = machine;
  const spinDuration = Math.max(0.45, 3000 / Math.max(sensors.rotational_speed, 300));
  const tempDelta = sensors.process_temperature - sensors.air_temperature;

  // Clear, color-coded health states for each physical machine part
  const isSpindleFault = sensors.torque > 52 || sensors.rotational_speed < 1375;
  const isSpindleWarn = !isSpindleFault && (sensors.torque > 45 || sensors.rotational_speed < 1420);

  const isToolFault = sensors.tool_wear > 180;
  const isToolWarn = !isToolFault && sensors.tool_wear > 135;

  const isThermalFault = sensors.process_temperature > 311.5 || tempDelta < 8.6;
  const isThermalWarn = !isThermalFault && sensors.process_temperature > 310.2;

  const isBedFault = analysis.is_anomaly && !isSpindleFault && !isToolFault && !isThermalFault;

  const partColor = (fault: boolean, warn: boolean, defaultHex: string) => {
    if (fault) return '#dc2626'; // Critical Red
    if (warn) return '#f59e0b';  // Warning Amber
    return defaultHex;           // Healthy CAD Part Color
  };

  const spindleFill = partColor(isSpindleFault, isSpindleWarn, '#22c55e'); // Green Spindle Housing
  const chuckFill = partColor(isToolFault, isToolWarn, '#eab308');         // Gold/Amber 3-Jaw Chuck & Tool
  const thermalFill = partColor(isThermalFault, isThermalWarn, '#3b82f6'); // Blue Coolant / Tailstock Motor
  const bedFill = partColor(isBedFault, false, '#f59e0b');                 // Amber Linear Slide Bed

  const partsInfo = [
    {
      id: 'spindle' as const,
      name: '1. Main Spindle & Drive Gearbox',
      plainRole: 'Spins the cutting shaft & handles heavy cutting load',
      fault: isSpindleFault,
      warn: isSpindleWarn,
      reading: `${sensors.torque} Nm Torque • ${sensors.rotational_speed} RPM`,
      action: isSpindleFault
        ? 'ANOMALY: High torque overstrain detected. Reduce feed rate & inspect spindle bearings.'
        : 'Operating smoothly within safe torque & speed limits.',
    },
    {
      id: 'chuck' as const,
      name: '2. 3-Jaw Chuck & Cutting Insert',
      plainRole: 'Holds the workpiece & cuts metal',
      fault: isToolFault,
      warn: isToolWarn,
      reading: `${sensors.tool_wear} min cumulative wear`,
      action: isToolFault
        ? 'ANOMALY: Cutting tool worn past 180 min threshold. Replace carbide insert now.'
        : 'Cutting edge sharpness is healthy.',
    },
    {
      id: 'thermal' as const,
      name: '3. Coolant Jacket & Tailstock Drive',
      plainRole: 'Keeps machining chamber cool during continuous runs',
      fault: isThermalFault,
      warn: isThermalWarn,
      reading: `${sensors.process_temperature} K (ΔT ${tempDelta.toFixed(1)} K)`,
      action: isThermalFault
        ? 'ANOMALY: Poor heat dissipation. Check coolant flow valves and chiller pump.'
        : 'Chamber cooling differential is normal.',
    },
    {
      id: 'bed' as const,
      name: '4. Linear Guide Rails & Slide Bed',
      plainRole: 'Supports precision axis movement along the machine base',
      fault: isBedFault,
      warn: false,
      reading: `Vibration Index: ${(1.2 + sensors.torque / 28).toFixed(2)} mm/s`,
      action: isBedFault
        ? 'ANOMALY: Unusual multi-sensor vibration drift detected. Check guide rail lubrication.'
        : 'Axis alignment and rail lubrication are normal.',
    },
  ];

  const activePartObj = partsInfo.find((p) => p.id === selectedPart) || partsInfo[0];
  const anyAnomaly = analysis.is_anomaly || analysis.status !== 'Healthy';

  return (
    <div className="space-y-5">
      {/* Top Bar: Machine Selector + View Switcher */}
      <div className="bg-white border border-stone-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {allMachines.length > 0 && onSelectMachine && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                Inspecting Machine Asset
              </label>
              <select
                value={machine.id}
                onChange={(e) => onSelectMachine(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-stone-50 border border-stone-300 text-sm font-bold text-zinc-900"
              >
                {allMachines.map((m: any) => (
                  <option key={m.id} value={m.id}>
                    {m.id} — {m.name} ({m.analysis.status})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="pl-2">
            <div className="text-xs text-stone-500">{machine.bay}</div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusBadge(analysis.status)}`}>
                {anyAnomaly ? `⚠ ANOMALY DETECTED (${analysis.status.toUpperCase()})` : '✓ ALL PARTS NORMAL'}
              </span>
              <span className="text-xs font-semibold text-stone-600 tabular-nums">
                Health Score: {analysis.health_score}/100
              </span>
            </div>
          </div>
        </div>

        {/* Toggle between 3D Digital Twin, Internal Parts Assembly, and Exterior CNC Enclosure */}
        <div className="flex flex-wrap items-center gap-2 bg-stone-100 p-1 rounded-lg border border-stone-200 text-xs">
          <button
            onClick={() => setViewMode('3d')}
            className={`px-3 py-1.5 rounded-md font-semibold flex items-center gap-1.5 transition ${
              viewMode === '3d' ? 'bg-zinc-900 text-white shadow-2xs' : 'text-stone-600 hover:text-zinc-900'
            }`}
          >
            <Box className="w-3.5 h-3.5" /> 3D Digital Twin
          </button>
          <button
            onClick={() => setViewMode('assembly')}
            className={`px-3 py-1.5 rounded-md font-semibold flex items-center gap-1.5 transition ${
              viewMode === 'assembly' ? 'bg-zinc-900 text-white shadow-2xs' : 'text-stone-600 hover:text-zinc-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" /> Internal Parts Assembly
          </button>
          <button
            onClick={() => setViewMode('enclosure')}
            className={`px-3 py-1.5 rounded-md font-semibold flex items-center gap-1.5 transition ${
              viewMode === 'enclosure' ? 'bg-zinc-900 text-white shadow-2xs' : 'text-stone-600 hover:text-zinc-900'
            }`}
          >
            <Eye className="w-3.5 h-3.5" /> Outer CNC Enclosure
          </button>
        </div>
      </div>

      {/* Main Split Stage: SolidWorks-Style Isometric CAD Viewer + Plain-English Part Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Clean Light CAD Studio Viewport (Matches SolidWorks Studio Background) */}
        <div className="lg:col-span-7 bg-gradient-to-b from-slate-100 via-stone-50 to-slate-200/80 border border-stone-300 rounded-xl p-4 flex flex-col justify-between relative min-h-[420px]">
          <div className="flex justify-between items-center text-xs">
            <span className="font-bold text-zinc-800 bg-white/90 px-2.5 py-1 rounded border border-stone-300">
              {viewMode === '3d'
                ? '3D Twin: HAAS CNC Machining Center (/models/HAAS.glb)'
                : viewMode === 'assembly'
                ? 'CAD View: Internal Spindle, Chuck & Slide Bed'
                : 'CAD View: Full CNC Machine Enclosure & Stack Light'}
            </span>
            <span className="text-[11px] font-semibold text-stone-600 bg-white/90 px-2.5 py-1 rounded border border-stone-300 tabular-nums">
              Spindle Speed: {sensors.rotational_speed} RPM
            </span>
          </div>

          {/* VIEW 0: INTERACTIVE 3D DIGITAL TWIN (HAAS.glb) */}
          {viewMode === '3d' ? (
            <div className="relative w-full h-full">
              <div className="mb-2 px-3 py-2 rounded-lg bg-sky-50 border border-sky-200 text-xs text-sky-900 flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>Digital Twin Purpose:</strong> Live 3D virtual mirror of <strong>{machine.name}</strong> synchronizing physical spindle, thermal, and tool-wear telemetry with XGBoost &amp; Isolation Forest diagnostics.
                </span>
                <span className="font-mono font-bold text-sky-800">
                  Health: {analysis.health_score}/100 • Risk: {analysis.failure_probability}%
                </span>
              </div>
              <HaasDigitalTwin3D
                machineId={machine.id}
                machineName={machine.name}
                status={analysis.status}
              />
              <div className="mt-2 grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                <div className="bg-white/95 border border-stone-200 rounded-lg px-2.5 py-1.5">
                  <div className="text-[10px] text-stone-500 font-medium">Air Temp</div>
                  <div className="text-xs font-bold text-slate-900 tabular-nums">{sensors.air_temperature} K</div>
                </div>
                <div className="bg-white/95 border border-stone-200 rounded-lg px-2.5 py-1.5">
                  <div className="text-[10px] text-stone-500 font-medium">Process Temp</div>
                  <div className="text-xs font-bold text-slate-900 tabular-nums">{sensors.process_temperature} K</div>
                </div>
                <div className="bg-white/95 border border-stone-200 rounded-lg px-2.5 py-1.5">
                  <div className="text-[10px] text-stone-500 font-medium">Spindle Speed</div>
                  <div className="text-xs font-bold text-slate-900 tabular-nums">{sensors.rotational_speed} rpm</div>
                </div>
                <div className="bg-white/95 border border-stone-200 rounded-lg px-2.5 py-1.5">
                  <div className="text-[10px] text-stone-500 font-medium">Torque</div>
                  <div className="text-xs font-bold text-slate-900 tabular-nums">{sensors.torque} Nm</div>
                </div>
                <div className="bg-white/95 border border-stone-200 rounded-lg px-2.5 py-1.5">
                  <div className="text-[10px] text-stone-500 font-medium">Tool Wear</div>
                  <div className="text-xs font-bold text-slate-900 tabular-nums">{sensors.tool_wear} min</div>
                </div>
              </div>
            </div>
          ) : viewMode === 'assembly' ? (
            <svg viewBox="0 0 680 380" className="w-full h-auto my-auto select-none">
              <defs>
                <filter id="dropShadow" x="-10%" y="-10%" width="130%" height="130%">
                  <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#0f172a" floodOpacity="0.18" />
                </filter>
              </defs>

              {/* Heavy Gray Machine Base Pedestal (Isometric Box like SolidWorks image) */}
              <g onClick={() => setSelectedPart('bed')} className="cursor-pointer" filter="url(#dropShadow)">
                {/* Front Face */}
                <polygon points="75,215 470,295 470,355 75,270" fill="#a8a29e" stroke="#44403c" strokeWidth="1.5" />
                {/* Right Side Face */}
                <polygon points="470,295 615,220 615,278 470,355" fill="#78716c" stroke="#44403c" strokeWidth="1.5" />
                {/* Top Deck */}
                <polygon points="75,215 225,148 615,220 470,295" fill="#e7e5e4" stroke="#44403c" strokeWidth="1.5" />
                {/* Base Cutout Access Ports */}
                <polygon points="115,245 148,252 148,282 115,275" fill="#44403c" />
                <polygon points="415,305 448,312 448,342 415,335" fill="#44403c" />

                {/* Linear Guide Rails */}
                <line x1="165" y1="205" x2="525" y2="272" stroke="#334155" strokeWidth="5" />
                <line x1="215" y1="182" x2="575" y2="246" stroke="#334155" strokeWidth="5" />

                {/* Left & Right Amber/Red Slide Carriages */}
                <polygon
                  points="115,195 245,142 325,158 195,212"
                  fill={bedFill}
                  stroke="#1c1917"
                  strokeWidth="1.4"
                />
                <polygon
                  points="355,235 475,180 575,200 455,258"
                  fill={bedFill}
                  stroke="#1c1917"
                  strokeWidth="1.4"
                />
              </g>

              {/* PART 1: MAIN SPINDLE MOTOR & GREEN/RED DRIVE HOUSING (Left Assembly) */}
              <g onClick={() => setSelectedPart('spindle')} className="cursor-pointer">
                {/* Rear Servo Motor Cylinder (Silver) */}
                <ellipse cx="82" cy="112" rx="22" ry="38" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.5" />
                <rect x="82" y="74" width="58" height="76" fill="#cbd5e1" stroke="#1e293b" strokeWidth="1.5" />
                <ellipse cx="140" cy="112" rx="22" ry="38" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.5" />

                {/* Main Spindle Gearbox Housing (Green when healthy, Red when anomaly!) */}
                <rect
                  x="135"
                  y="78"
                  width="115"
                  height="96"
                  rx="10"
                  fill={spindleFill}
                  stroke={selectedPart === 'spindle' ? '#18181b' : '#14532d'}
                  strokeWidth={selectedPart === 'spindle' ? '3' : '1.6'}
                />
                {/* Pulsing Halo if Spindle Anomaly */}
                {(isSpindleFault || isSpindleWarn) && (
                  <rect
                    x="130"
                    y="73"
                    width="125"
                    height="106"
                    rx="13"
                    fill="none"
                    stroke={spindleFill}
                    strokeWidth="3"
                    className="animate-ping opacity-60"
                  />
                )}
                <text x="150" y="130" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">
                  SPINDLE DRIVE
                </text>
              </g>

              {/* PART 2: 3-JAW CHUCK & CUTTING INSERT (Rotating) */}
              <g onClick={() => setSelectedPart('chuck')} className="cursor-pointer">
                {/* Copper Collar */}
                <rect x="250" y="92" width="28" height="68" fill="#b45309" stroke="#1c1917" strokeWidth="1.4" />
                {/* Chuck Body */}
                <ellipse cx="295" cy="126" rx="18" ry="38" fill="#e2e8f0" stroke="#1e293b" strokeWidth="1.6" />
                {/* 3 Jaws + Tool Tip (Color-coded by Tool Wear) */}
                <g style={{ transformOrigin: '295px 126px', animation: `spin ${spinDuration}s linear infinite` }}>
                  <rect x="292" y="92" width="16" height="12" fill={chuckFill} stroke="#1c1917" strokeWidth="1.2" />
                  <rect x="292" y="148" width="16" height="12" fill={chuckFill} stroke="#1c1917" strokeWidth="1.2" />
                  <polygon points="310,120 336,126 310,132" fill={chuckFill} stroke="#1c1917" strokeWidth="1.2" />
                </g>
              </g>

              {/* PART 3: RIGHT TAILSTOCK & BLUE COOLANT/THERMAL MOTOR */}
              <g onClick={() => setSelectedPart('thermal')} className="cursor-pointer">
                {/* Support Pedestal */}
                <rect x="425" y="155" width="75" height="45" fill="#93c5fd" stroke="#1e3a8a" strokeWidth="1.4" />
                <rect x="415" y="132" width="70" height="26" fill="#d97706" stroke="#1c1917" strokeWidth="1.4" />
                {/* Tailstock Quill */}
                <rect x="372" y="138" width="43" height="16" fill="#cbd5e1" stroke="#1e293b" strokeWidth="1.4" />
                {/* Cylindrical Coolant/Thermal Unit (Blue when healthy, Red when overheating) */}
                <rect
                  x="485"
                  y="125"
                  width="82"
                  height="48"
                  rx="8"
                  fill={thermalFill}
                  stroke={selectedPart === 'thermal' ? '#18181b' : '#1e3a8a'}
                  strokeWidth={selectedPart === 'thermal' ? '3' : '1.6'}
                />
                <ellipse cx="567" cy="149" rx="12" ry="24" fill="#60a5fa" stroke="#1e3a8a" strokeWidth="1.5" />
                <text x="494" y="153" fill="#ffffff" fontSize="10" fontWeight="bold" fontFamily="sans-serif">
                  COOLANT UNIT
                </text>
              </g>

              {/* Plain-English Callout Badges */}
              <g onClick={() => setSelectedPart('spindle')} className="cursor-pointer">
                <rect x="115" y="25" width="145" height="24" rx="6" fill="#18181b" />
                <text x="125" y="41" fill="#ffffff" fontSize="10" fontWeight="bold">
                  [1] Spindle: {isSpindleFault ? 'FAULT!' : 'OK'}
                </text>
              </g>

              <g onClick={() => setSelectedPart('chuck')} className="cursor-pointer">
                <rect x="285" y="52" width="138" height="24" rx="6" fill="#18181b" />
                <text x="295" y="68" fill="#ffffff" fontSize="10" fontWeight="bold">
                  [2] Tool Wear: {isToolFault ? 'WORN!' : 'OK'}
                </text>
              </g>

              <g onClick={() => setSelectedPart('thermal')} className="cursor-pointer">
                <rect x="465" y="85" width="145" height="24" rx="6" fill="#18181b" />
                <text x="475" y="101" fill="#ffffff" fontSize="10" fontWeight="bold">
                  [3] Cooling: {isThermalFault ? 'HOT!' : 'OK'}
                </text>
              </g>
            </svg>
          ) : (
            /* VIEW 2: OUTER CNC ENCLOSURE (Inspired by image_479ec2.jpg) */
            <svg viewBox="0 0 680 380" className="w-full h-auto my-auto select-none">
              {/* Dark Base Skid */}
              <polygon points="150,295 360,345 520,285 520,312 360,372 150,322" fill="#3f3f46" stroke="#18181b" strokeWidth="1.5" />

              {/* Main White/Light-Gray CNC Cabinet */}
              <polygon points="165,115 360,152 360,342 165,295" fill="#f8fafc" stroke="#334155" strokeWidth="1.6" />
              <polygon points="360,152 505,105 505,285 360,342" fill="#e2e8f0" stroke="#334155" strokeWidth="1.6" />
              {/* Roof */}
              <polygon points="165,115 315,75 505,105 360,152" fill="#cbd5e1" stroke="#334155" strokeWidth="1.6" />

              {/* Top Spindle Head Hood */}
              <rect x="275" y="45" width="65" height="55" fill="#94a3b8" stroke="#334155" strokeWidth="1.5" />

              {/* Left Side Viewing Window */}
              <polygon points="195,155 265,172 265,275 195,255" fill="#bae6fd" stroke="#475569" strokeWidth="2" />

              {/* Front Double Sliding Glass Doors with Orange Safety Pillars (Like +GF+ Reference!) */}
              <polygon points="365,158 378,154 378,332 365,337" fill="#f59e0b" />
              <polygon points="488,116 500,112 500,282 488,287" fill="#f59e0b" />
              <polygon points="380,156 486,120 486,282 380,326" fill="#bae6fd" stroke="#334155" strokeWidth="1.8" />
              <line x1="433" y1="138" x2="433" y2="304" stroke="#334155" strokeWidth="3" />

              {/* Machine Branding Label */}
              <text x="275" y="185" fill="#0284c7" fontSize="13" fontWeight="bold" fontFamily="sans-serif">
                SENTINOVA
              </text>
              <text x="275" y="198" fill="#334155" fontSize="9" fontWeight="bold">
                {machine.id} • {machine.type}-Series
              </text>

              {/* Roof Status Tower Stack Light (Red / Amber / Green) */}
              <g>
                <rect x="488" y="62" width="12" height="12" fill={analysis.status === 'Critical' ? '#ef4444' : '#7f1d1d'} stroke="#18181b" />
                <rect x="488" y="74" width="12" height="12" fill={analysis.status === 'Warning' ? '#f59e0b' : '#78350f'} stroke="#18181b" />
                <rect x="488" y="86" width="12" height="12" fill={analysis.status === 'Healthy' ? '#22c55e' : '#14532d'} stroke="#18181b" />
                <rect x="492" y="98" width="4" height="12" fill="#18181b" />
              </g>

              {/* Right Side Operator Control Pendant Arm */}
              <polyline points="502,245 555,245 555,195" fill="none" stroke="#52525b" strokeWidth="6" />
              <rect x="530" y="140" width="52" height="42" rx="4" fill="#1e293b" stroke="#f59e0b" strokeWidth="2" />
              <rect x="536" y="146" width="40" height="26" fill="#38bdf8" />
            </svg>
          )}

          {/* Simple Color Key at Bottom */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-300 text-xs font-medium text-stone-700">
            <span>
              {viewMode === '3d'
                ? 'Orbit, pan, and zoom the 3D HAAS CNC model or inspect subsystems on the right'
                : 'Click any machine section to see plain-English diagnostics'}
            </span>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-green-500" /> Healthy</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Early Drift</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-600" /> Anomaly</span>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Employee-Friendly Part-by-Part Anomaly Breakdown */}
        <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
          {/* Highlighted Selected Part Action Card */}
          <div
            className={`rounded-xl p-4 border-2 ${
              activePartObj.fault
                ? 'bg-red-50 border-red-300'
                : activePartObj.warn
                ? 'bg-amber-50 border-amber-300'
                : 'bg-green-50 border-green-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-600">
                Selected Component Check
              </span>
              {activePartObj.fault || activePartObj.warn ? (
                <AlertTriangle className="w-5 h-5 text-red-600" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-green-600" />
              )}
            </div>
            <h4 className="text-base font-bold text-zinc-900 mt-1">{activePartObj.name}</h4>
            <p className="text-xs text-stone-600 mt-0.5">{activePartObj.plainRole}</p>
            <div className="mt-2 inline-block px-2.5 py-1 rounded bg-white border border-stone-200 text-xs font-mono font-bold text-zinc-900">
              {activePartObj.reading}
            </div>
            <p className="text-xs font-semibold text-zinc-900 mt-3 leading-relaxed">
              {activePartObj.action}
            </p>
          </div>

          {/* Clickable 4-Part Checklist */}
          <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-stone-500">
              All Machine Subsystems (Click to Inspect)
            </div>
            {partsInfo.map((part) => (
              <button
                key={part.id}
                onClick={() => setSelectedPart(part.id)}
                className={`w-full text-left p-3 rounded-lg border transition flex items-center justify-between ${
                  selectedPart === part.id
                    ? 'bg-stone-100 border-zinc-900'
                    : 'bg-stone-50/70 border-stone-200 hover:bg-stone-100/60'
                }`}
              >
                <div>
                  <div className="text-xs font-bold text-zinc-900">{part.name}</div>
                  <div className="text-[11px] text-stone-500">{part.reading}</div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    part.fault
                      ? 'bg-red-100 text-red-700 border-red-300'
                      : part.warn
                      ? 'bg-amber-100 text-amber-800 border-amber-300'
                      : 'bg-green-100 text-green-700 border-green-300'
                  }`}
                >
                  {part.fault ? 'Anomaly' : part.warn ? 'Drift' : 'Normal'}
                </span>
              </button>
            ))}
          </div>

          {/* Direct Action Button to Dispatch Technician */}
          {onGoToRepairs && (
            <button
              onClick={onGoToRepairs}
              className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold flex items-center justify-center gap-2 transition"
            >
              <Wrench className="w-4 h-4" /> Dispatch Technician to Fix {machine.id} →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}