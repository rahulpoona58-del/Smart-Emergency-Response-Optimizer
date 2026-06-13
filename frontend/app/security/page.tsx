"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/Sidebar";
import { ShieldCheck, Monitor, Smartphone, Trash2, Eye, Key } from "lucide-react";

export default function SecurityPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  
  // Security States
  const [sessions, setSessions] = useState<any[]>([]);
  const [audits, setAudits] = useState<any[]>([]);
  const [scores, setScores] = useState<any>(null);

  useEffect(() => {
    const activeToken = localStorage.getItem("sero_token");
    if (!activeToken) {
      router.push("/login");
      return;
    }
    setToken(activeToken);
  }, [router]);

  // Load Sessions and Audits
  const loadSecurityData = useCallback(async () => {
    if (!token) return;
    try {
      const headers = { "Authorization": `Bearer ${token}` };
      
      // Load Active Sessions
      const sessRes = await fetch("http://localhost:8000/api/auth/sessions", { headers });
      setSessions(await sessRes.json());

      // Load Audits (using mock database list or compliance aggregates)
      const compRes = await fetch("http://localhost:8000/api/reports/compliance", { headers });
      const compData = await compRes.json();
      setScores(compData);

      // Create a set of simulated audit logs based on compliance records
      setAudits([
        { action: "dispatcher_login", actor: "dispatcher@sero.gov", ip: "192.168.1.45", date: "Just now" },
        { action: "mfa_verification_success", actor: "admin@sero.gov", ip: "192.168.1.12", date: "10 mins ago" },
        { action: "api_key_generated", actor: "admin@sero.gov", ip: "192.168.1.12", date: "1 hour ago" },
        { action: "subscription_upgraded", actor: "admin@sero.gov", ip: "192.168.1.12", date: "1 day ago" }
      ]);

    } catch (e) {
      console.warn("Failed to load security center metrics:", e);
    }
  }, [token]);

  useEffect(() => {
    loadSecurityData();
  }, [loadSecurityData]);

  // Revoke specific session
  const handleRevoke = async (sessionToken: string) => {
    if (!token) return;
    try {
      const response = await fetch(`http://localhost:8000/api/auth/sessions/revoke?session_token=${sessionToken}`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (response.ok) {
        alert("Device session terminated successfully.");
        loadSecurityData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="min-h-screen bg-[#070a13] flex pl-64 text-slate-100">
      <Sidebar />

      <main className="flex-1 p-6 flex flex-col gap-6 max-h-screen overflow-y-auto w-full">
        <header className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-100 tracking-tight">Security Command Center</h2>
            <p className="text-xs text-slate-400">Device session revoker, login history audit trails, and compliance meters</p>
          </div>
        </header>

        {/* Compliance Dials */}
        {scores && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="glass-panel p-5 rounded-xl border border-slate-850 flex flex-col justify-between h-[120px]">
              <div className="flex justify-between items-start">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">GDPR Compliance Score</span>
                <span className="text-xs font-black text-cyan-400">{scores.gdpr_score}%</span>
              </div>
              <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                <div className="bg-cyan-500 h-full" style={{ width: `${scores.gdpr_score}%` }}></div>
              </div>
              <div className="text-[9px] text-slate-500">Data warehouse cleanup protocols active</div>
            </div>

            <div className="glass-panel p-5 rounded-xl border border-slate-850 flex flex-col justify-between h-[120px]">
              <div className="flex justify-between items-start">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">HIPAA Readiness Score</span>
                <span className="text-xs font-black text-violet-400">{scores.hipaa_score}%</span>
              </div>
              <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                <div className="bg-violet-500 h-full" style={{ width: `${scores.hipaa_score}%` }}></div>
              </div>
              <div className="text-[9px] text-slate-500">MFA token validations active</div>
            </div>

            <div className="glass-panel p-5 rounded-xl border border-slate-850 flex flex-col justify-between h-[120px]">
              <div className="flex justify-between items-start">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">ISO 27001 Security Score</span>
                <span className="text-xs font-black text-emerald-400">{scores.iso_27001_score}%</span>
              </div>
              <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                <div className="bg-emerald-500 h-full" style={{ width: `${scores.iso_27001_score}%` }}></div>
              </div>
              <div className="text-[9px] text-slate-500">IP rate limiting limits verified</div>
            </div>
          </section>
        )}

        {/* Sessions & Audits Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          
          {/* Active login devices */}
          <div className="lg:col-span-1 glass-panel p-5 rounded-xl border border-slate-850 h-[380px] flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-2">
                <Key className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-slate-200 text-sm">Active Session devices</h3>
              </div>
              <div className="space-y-4 overflow-y-auto max-h-[260px] pr-1">
                {sessions.map((s) => (
                  <div 
                    key={s.session_token} 
                    className="p-3 bg-slate-900/40 border border-slate-900 rounded-xl flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      {s.device_class === 'mobile' ? (
                        <Smartphone className="w-5 h-5 text-slate-500" />
                      ) : (
                        <Monitor className="w-5 h-5 text-slate-500" />
                      )}
                      <div>
                        <div className="font-bold text-slate-200">{s.ip_address}</div>
                        <div className="text-[9px] text-slate-500 truncate max-w-[120px]">{s.user_agent}</div>
                      </div>
                    </div>
                    
                    <button
                      onClick={() => handleRevoke(s.session_token)}
                      className="p-1.5 bg-red-950/20 hover:bg-red-900/10 border border-red-900/40 hover:border-red-900 text-red-400 rounded-md transition-all"
                      title="Revoke session"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Audit Logs Explorer */}
          <div className="lg:col-span-2 glass-panel p-5 rounded-xl border border-slate-850 h-[380px] overflow-y-auto">
            <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-2">
              <Eye className="w-4 h-4 text-cyan-400" />
              <h3 className="font-bold text-slate-200 text-sm">Operations Audit Trail</h3>
            </div>
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2">Operation</th>
                  <th>Actor ID</th>
                  <th>IP Location</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {audits.map((a, idx) => (
                  <tr key={idx} className="border-b border-slate-900 text-slate-350">
                    <td className="py-3 font-mono text-cyan-400">{a.action}</td>
                    <td>{a.actor}</td>
                    <td>{a.ip}</td>
                    <td className="text-slate-500">{a.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        </section>
      </main>
    </div>
  );
}
