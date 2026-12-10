import React, { useState } from 'react';
import {
  Clock, DollarSign, Wrench, PhoneCall, Mail, FileCheck,
  ClipboardList, MessageSquare, StickyNote, Upload, Paperclip, ExternalLink, X
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';

interface MaintenanceTabProps {
  data: any;
  selectedMachine: any;
  API_BASE: string;
  showToast: (msg: string) => void;
  fetchDashboard: () => void;
  notepad: string;
  setNotepad: (val: string) => void;
}

export default function MaintenanceTab({
  data,
  selectedMachine,
  API_BASE,
  showToast,
  fetchDashboard,
  notepad,
  setNotepad,
}: MaintenanceTabProps) {
  const [proofModalRepair, setProofModalRepair] = useState<any>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [proofForm, setProofForm] = useState({
    confirmed_by: '',
    parts_replaced: '',
    notes: '',
  });
  const [feedbackForm, setFeedbackForm] = useState({
    engineer_name: 'Ramesh Kumar',
    helpful: true,
    comment: '',
  });

  const handleDispatch = async (techId: string) => {
    const res = await fetch(`${API_BASE}/api/dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        machine_id: selectedMachine.id,
        tech_id: techId,
        issue_summary: selectedMachine.expertise_guide.summary,
      }),
    });
    const json = await res.json();
    showToast(json.message);
    fetchDashboard();
  };

  const openProofModal = (repair: any) => {
    setProofModalRepair(repair);
    setReceiptFile(null);
    setProofForm({
      confirmed_by: repair.proof?.confirmed_by || repair.technician || '',
      parts_replaced: repair.proof?.parts_replaced || '',
      notes: repair.proof?.notes || '',
    });
  };

  const handleCompleteRepair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proofModalRepair) return;
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('confirmed_by', proofForm.confirmed_by);
      formData.append('parts_replaced', proofForm.parts_replaced || 'Standard Service Kit');
      formData.append('notes', proofForm.notes);
      if (receiptFile) {
        formData.append('proof_file', receiptFile);
      }

      const res = await fetch(`${API_BASE}/api/repairs/${proofModalRepair.repair_id}/complete`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        throw new Error(`Upload failed (${res.status})`);
      }

      setProofModalRepair(null);
      setReceiptFile(null);
      showToast(
        receiptFile
          ? `Repair ${proofModalRepair.repair_id} verified with receipt (${receiptFile.name}).`
          : `Repair ${proofModalRepair.repair_id} marked Completed with verification proof.`
      );
      fetchDashboard();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save proof & receipt.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleToggleTask = async (taskId: string) => {
    await fetch(`${API_BASE}/api/tasks/${taskId}/toggle`, { method: 'PATCH' });
    fetchDashboard();
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackForm.comment.trim()) return;
    await fetch(`${API_BASE}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ machine_id: selectedMachine.id, ...feedbackForm }),
    });
    setFeedbackForm({ ...feedbackForm, comment: '' });
    showToast('Engineer feedback logged.');
    fetchDashboard();
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-stone-200 rounded-xl p-4 h-[360px] flex flex-col">
          <div className="flex justify-between items-center mb-2">
            <h3 className="text-sm font-semibold text-zinc-900 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-yellow-600" /> Downtime Trend
            </h3>
            <span className="text-xs font-bold text-yellow-700 tabular-nums">
              Total: {data.kpis.total_downtime_hours} hrs
            </span>
          </div>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.downtime_trend}>
                <XAxis dataKey="month" stroke="#78716c" fontSize={11} />
                <YAxis stroke="#78716c" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#d6d3d1',
                    borderRadius: '8px',
                    color: '#1c1917',
                    fontSize: '12px',
                  }}
                />
                <Area type="monotone" dataKey="hours" stroke="#ca8a04" fill="#fef9c3" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-4 h-[360px] flex flex-col space-y-3">
          <h3 className="text-sm font-semibold text-zinc-900 flex items-center gap-1.5 shrink-0">
            <DollarSign className="w-4 h-4 text-green-600" /> Frequent Failures &amp; Repair Spend
          </h3>
          <div className="space-y-2 flex-1 overflow-y-auto pr-1">
            {data.machines.map((m: any) => (
              <div key={m.id} className="flex justify-between items-center text-xs p-2.5 rounded-lg bg-stone-50 border border-stone-200">
                <div>
                  <div className="font-semibold text-zinc-900">{m.name}</div>
                  <div className="text-[11px] text-stone-500">
                    {m.failure_count} failures • Next service: {m.next_service_date}
                  </div>
                </div>
                <div className="text-right font-bold text-green-700 tabular-nums">
                  ₹{m.repair_cost.toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-4 h-[360px] flex flex-col space-y-3">
          <h3 className="text-sm font-semibold text-zinc-900 flex items-center gap-1.5 shrink-0">
            <Wrench className="w-4 h-4 text-zinc-800" /> Available Repairers
          </h3>
          <div className="space-y-2.5 flex-1 overflow-y-auto pr-1">
            {data.technicians.map((t: any) => (
              <div key={t.tech_id} className="p-2.5 rounded-lg bg-stone-50 border border-stone-200 text-xs space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-zinc-900">{t.name}</span>
                  <span
                    className={`px-2 py-0.5 rounded font-medium text-[10px] border ${
                      t.available
                        ? 'bg-green-50 text-green-700 border-green-200'
                        : 'bg-stone-100 text-stone-500 border-stone-200'
                    }`}
                  >
                    {t.available ? 'Available' : 'Busy'}
                  </span>
                </div>
                <div className="text-stone-500">
                  {t.specialty} • {t.bay_location?.replace(/\s*\([^)]*away\)/i, '')}
                </div>
                <div className="flex items-center justify-between pt-1">
                  <div className="flex gap-3 text-stone-600 font-medium">
                    <button
                      type="button"
                      onClick={() => {
                        if (t.phone) {
                          navigator.clipboard?.writeText(t.phone).catch(() => {});
                          window.open(`tel:${t.phone}`, '_self');
                          showToast(`Calling ${t.name} (${t.phone}) — number copied`);
                        } else {
                          showToast(`No phone number listed for ${t.name}`);
                        }
                      }}
                      title={t.phone ? `Call ${t.phone}` : 'Call technician'}
                      className="inline-flex items-center gap-1 hover:text-zinc-900 cursor-pointer"
                    >
                      <PhoneCall className="w-3 h-3" /> Call
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (t.email) {
                          navigator.clipboard?.writeText(t.email).catch(() => {});
                          window.open(
                            `mailto:${t.email}?subject=${encodeURIComponent(`Maintenance Request: ${selectedMachine.id}`)}`,
                            '_self'
                          );
                          showToast(`Messaging ${t.name} (${t.email}) — email copied`);
                        } else {
                          showToast(`No email listed for ${t.name}`);
                        }
                      }}
                      title={t.email ? `Email ${t.email}` : 'Message technician'}
                      className="inline-flex items-center gap-1 hover:text-zinc-900 cursor-pointer"
                    >
                      <Mail className="w-3 h-3" /> Msg
                    </button>
                  </div>
                  <button
                    onClick={() => handleDispatch(t.tech_id)}
                    className="px-2.5 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-[11px] cursor-pointer"
                  >
                    Dispatch to {selectedMachine.id}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-zinc-900 flex items-center gap-1.5">
          <FileCheck className="w-4 h-4 text-zinc-800" /> Recent Service &amp; Repair Logs (Status &amp; Confirmation Proof)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-stone-500 border-b border-stone-200 bg-stone-50">
              <tr>
                <th className="py-2.5 px-3">Ticket</th>
                <th className="px-3">Machine</th>
                <th className="px-3">Issue</th>
                <th className="px-3">Technician</th>
                <th className="px-3">Status</th>
                <th className="px-3">Confirmation Proof &amp; Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {data.repair_logs.map((r: any) => {
                const fileUrl = r.proof?.proof_image_url;
                const fileName = r.proof?.proof_file_name;

                return (
                  <tr key={r.repair_id} className="hover:bg-stone-50/80">
                    <td className="py-2.5 px-3 font-mono font-semibold text-zinc-900">{r.repair_id}</td>
                    <td className="px-3 font-semibold text-zinc-900">{r.machine_name}</td>
                    <td className="px-3 text-stone-600">{r.issue}</td>
                    <td className="px-3 text-stone-700">{r.technician}</td>
                    <td className="px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          r.status === 'Completed'
                            ? 'bg-green-50 text-green-700 border-green-200'
                            : r.status === 'In Progress'
                            ? 'bg-yellow-50 text-yellow-800 border-yellow-200'
                            : 'bg-stone-100 text-stone-600 border-stone-200'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-3">
                      {r.proof ? (
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="font-medium text-green-700">
                            ✓ Verified by {r.proof.confirmed_by} ({r.proof.parts_replaced})
                          </span>
                          {fileUrl ? (
                            <a
                              href={fileUrl.startsWith('http') ? fileUrl : `${API_BASE}${fileUrl}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-100 hover:bg-stone-200 text-zinc-800 border border-stone-300 font-semibold transition"
                            >
                              <Paperclip className="w-3 h-3" />
                              {fileName || 'View Receipt'}
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openProofModal(r)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-100 hover:bg-stone-200 text-zinc-800 border border-stone-300 font-semibold transition cursor-pointer"
                            >
                              <Paperclip className="w-3 h-3" /> + Add Receipt
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openProofModal(r)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-green-600 hover:bg-green-700 text-white font-semibold text-[11px] cursor-pointer"
                          >
                            <Upload className="w-3 h-3" /> Complete &amp; Upload Proof
                          </button>
                          <button
                            type="button"
                            onClick={() => openProofModal(r)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-stone-100 hover:bg-stone-200 text-zinc-800 border border-stone-300 font-semibold text-[11px] cursor-pointer"
                          >
                            <Paperclip className="w-3 h-3" /> Add Receipt
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-semibold text-zinc-900 flex items-center gap-1.5">
            <ClipboardList className="w-4 h-4 text-zinc-800" /> Today&apos;s Due Tasks
          </h3>
          <div className="space-y-2">
            {data.due_tasks.map((task: any) => (
              <label
                key={task.task_id}
                className="flex items-start gap-2.5 p-2.5 rounded-lg bg-stone-50 border border-stone-200 cursor-pointer text-xs"
              >
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() => handleToggleTask(task.task_id)}
                  className="mt-0.5 accent-zinc-900"
                />
                <div className={task.done ? 'line-through text-stone-400' : 'text-stone-800 font-medium'}>
                  <div>{task.title}</div>
                  <div className="text-[10px] text-stone-500 mt-0.5">
                    Asset: {task.machine_id} • {task.priority}
                  </div>
                </div>
              </label>
            ))}
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-semibold text-zinc-900 flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4 text-green-600" /> Engineer AI Feedback
          </h3>
          <form onSubmit={handleFeedbackSubmit} className="space-y-2 text-xs">
            <input
              type="text"
              placeholder="Engineer Name"
              value={feedbackForm.engineer_name}
              onChange={(e) => setFeedbackForm({ ...feedbackForm, engineer_name: e.target.value })}
              className="w-full px-3 py-1.5 rounded-lg bg-stone-50 border border-stone-300 text-zinc-900"
            />
            <textarea
              rows={2}
              placeholder={`Feedback on ${selectedMachine.name} SHAP diagnosis...`}
              value={feedbackForm.comment}
              onChange={(e) => setFeedbackForm({ ...feedbackForm, comment: e.target.value })}
              className="w-full px-3 py-1.5 rounded-lg bg-stone-50 border border-stone-300 text-zinc-900"
            />
            <button type="submit" className="w-full py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white font-semibold cursor-pointer">
              Submit Feedback
            </button>
          </form>
          <div className="space-y-1.5 pt-2 border-t border-stone-100 max-h-24 overflow-y-auto">
            {data.engineer_feedback.map((fb: any) => (
              <div key={fb.feedback_id} className="text-[11px] text-stone-600">
                <strong className="text-zinc-900">{fb.engineer_name}:</strong> {fb.comment}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-semibold text-zinc-900 flex items-center gap-1.5">
            <StickyNote className="w-4 h-4 text-yellow-600" /> Operator Shift Notepad
          </h3>
          <textarea
            rows={6}
            value={notepad}
            onChange={(e) => setNotepad(e.target.value)}
            placeholder="Jot down shift observations..."
            className="w-full p-3 rounded-lg bg-stone-50 border border-stone-300 text-xs text-stone-800"
          />
          <div className="text-[11px] text-stone-400">Auto-saved locally in browser storage</div>
        </div>
      </div>

      {/* Modal: Verify & Complete Repair + Receipt Upload */}
      {proofModalRepair && (
        <div className="fixed inset-0 z-50 bg-zinc-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-900">
                Verify &amp; Complete Repair ({proofModalRepair.repair_id})
              </h3>
              <button
                type="button"
                onClick={() => setProofModalRepair(null)}
                className="text-stone-400 hover:text-zinc-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCompleteRepair} className="space-y-3 text-xs">
              <div>
                <label className="text-stone-600 font-medium block mb-1">Confirmed By (Technician)</label>
                <input
                  required
                  type="text"
                  value={proofForm.confirmed_by}
                  onChange={(e) => setProofForm({ ...proofForm, confirmed_by: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-stone-50 border border-stone-300 text-zinc-900"
                />
              </div>
              <div>
                <label className="text-stone-600 font-medium block mb-1">Parts Replaced</label>
                <input
                  required
                  type="text"
                  placeholder="e.g., Carbide Insert & Bearing Seal"
                  value={proofForm.parts_replaced}
                  onChange={(e) => setProofForm({ ...proofForm, parts_replaced: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-stone-50 border border-stone-300 text-zinc-900"
                />
              </div>
              <div>
                <label className="text-stone-600 font-medium block mb-1">Resolution Notes</label>
                <textarea
                  required
                  rows={2}
                  placeholder="Describe repair verification..."
                  value={proofForm.notes}
                  onChange={(e) => setProofForm({ ...proofForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-stone-50 border border-stone-300 text-zinc-900"
                />
              </div>
              <div>
                <label className="text-stone-600 font-medium block mb-1">
                  Attach Parts Receipt / Service Invoice (PDF, PNG, JPG)
                </label>
                <label className="flex flex-col items-center justify-center gap-1 border-2 border-dashed border-stone-300 hover:border-zinc-900 rounded-lg p-3.5 cursor-pointer bg-stone-50 transition">
                  <Upload className="w-4 h-4 text-green-600" />
                  <span className="font-semibold text-zinc-900 text-center">
                    {receiptFile ? receiptFile.name : 'Click to upload receipt or photo proof'}
                  </span>
                  <span className="text-[10px] text-stone-400">
                    {receiptFile ? `${(receiptFile.size / 1024).toFixed(1)} KB` : 'PDF, JPG, PNG supported'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProofModalRepair(null)}
                  className="px-4 py-2 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploading}
                  className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white font-semibold cursor-pointer disabled:opacity-60"
                >
                  {isUploading ? 'Saving...' : 'Confirm & Save Proof'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}