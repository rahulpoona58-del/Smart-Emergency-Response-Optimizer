"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/Sidebar";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";
import { FileText, Download, BarChart3, Shield, Star, HelpCircle } from "lucide-react";

export default function BIAnalyticsPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  
  // Custom Report Builder selections
  const [dimension, setDimension] = useState("category");
  const [metric, setMetric] = useState("avg_response_time");
  const [reportData, setReportData] = useState<any[]>([]);
  const [compScores, setCompScores] = useState<any>(null);

  useEffect(() => {
    const activeToken = localStorage.getItem("sero_token");
    if (!activeToken) {
      router.push("/login");
      return;
    }
    setToken(activeToken);
  }, [router]);

  // Load custom report and compliance index scores
  const generateReport = async () => {
    if (!token) return;
    try {
      const response = await fetch("http://localhost:8000/api/reports/custom", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          dimensions: [dimension],
          metrics: [metric]
        })
      });
      const data = await response.json();
      setReportData(data.data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (token) {
      generateReport();
      
      // Load compliance scores
      fetch("http://localhost:8000/api/reports/compliance", {
        headers: { "Authorization": `Bearer ${token}` }
      })
      .then(res => res.json())
      .then(data => setCompScores(data));
    }
  }, [token, dimension, metric]);

  const handleDownload = (type: "pdf" | "excel" | "csv") => {
    if (!token) return;
    const url = `http://localhost:8000/api/reports/${type}`;
    // Fetch with authorization header and download blob
    fetch(url, {
      headers: { "Authorization": `Bearer ${token}` }
    })
    .then(res => {
      if (!res.ok) throw new Error("Download failed");
      return res.blob();
    })
    .then(blob => {
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = `sero_operations_log.${type === 'excel' ? 'xlsx' : type}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    })
    .catch(err => {
      alert("Error generating report file.");
    });
  };

  return (
    <div className="min-h-screen bg-[#070a13] flex pl-64 text-slate-100">
      <Sidebar />

      <main className="flex-1 p-6 flex flex-col gap-6 max-h-screen overflow-y-auto w-full">
        <header className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-100 tracking-tight">Business Intelligence Command</h2>
            <p className="text-xs text-slate-400">Custom reports compilers, city health metrics, and document exporters</p>
          </div>
        </header>

        {/* Index Metrics Grid */}
        {compScores && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="glass-panel p-5 rounded-xl border border-slate-850 flex flex-col justify-between h-[120px]">
              <div className="flex justify-between items-start">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">City Health Score</span>
                <span className="text-xs font-black text-emerald-400 bg-emerald-950/40 border border-emerald-900 px-1.5 py-0.5 rounded">Optimal</span>
              </div>
              <div className="text-2xl font-black text-slate-200">89.4 <span className="text-xs font-normal text-slate-400">/ 100</span></div>
              <div className="text-[10px] text-slate-500 leading-none">Response delay, ER congestion, AQI index composite</div>
            </div>

            <div className="glass-panel p-5 rounded-xl border border-slate-850 flex flex-col justify-between h-[120px]">
              <div className="flex justify-between items-start">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Emergency Readiness Index</span>
                <span className="text-xs font-black text-cyan-450 bg-cyan-950/40 border border-cyan-900 px-1.5 py-0.5 rounded">94.2%</span>
              </div>
              <div className="text-2xl font-black text-slate-200">Active ready</div>
              <div className="text-[10px] text-slate-500 leading-none">Ambulances available: {compScores.total_users - compScores.active_mfa_users} idle</div>
            </div>

            <div className="glass-panel p-5 rounded-xl border border-slate-850 flex flex-col justify-between h-[120px]">
              <div className="flex justify-between items-start">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Export PDF/Excel summary</span>
                <Shield className="w-4 h-4 text-slate-600" />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleDownload("pdf")}
                  className="flex-1 py-1.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-[10px] font-bold text-slate-350 rounded flex items-center justify-center gap-1"
                >
                  <FileText className="w-3.5 h-3.5 text-red-500" />
                  <span>PDF Brief</span>
                </button>
                <button
                  onClick={() => handleDownload("excel")}
                  className="flex-1 py-1.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-[10px] font-bold text-slate-350 rounded flex items-center justify-center gap-1"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Excel Sheet</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Custom Report Builder Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-stretch">
          
          {/* Query parameters panel */}
          <div className="lg:col-span-1 glass-panel p-5 rounded-xl border border-slate-850 flex flex-col justify-between h-[360px]">
            <div>
              <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-2">
                <BarChart3 className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-slate-200 text-sm">Report compiler</h3>
              </div>
              <div className="text-xs space-y-4">
                <div>
                  <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">X-Axis dimension</label>
                  <select
                    value={dimension}
                    onChange={(e) => setDimension(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-slate-100 font-semibold focus:outline-none"
                  >
                    <option value="category">Incident Category</option>
                    <option value="city">Assigned staging city</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Y-Axis metric</label>
                  <select
                    value={metric}
                    onChange={(e) => setMetric(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-slate-100 font-semibold focus:outline-none"
                  >
                    <option value="avg_response_time">Average response SLA (min)</option>
                    <option value="incident_count">Aggregate incidents count</option>
                  </select>
                </div>
              </div>
            </div>

            <button
              onClick={generateReport}
              className="w-full py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold rounded-lg transition-all"
            >
              Compile Aggregates
            </button>
          </div>

          {/* Compiled Chart block */}
          <div className="lg:col-span-3 glass-panel p-5 rounded-xl border border-slate-850 h-[360px]">
            <h3 className="font-bold text-slate-200 text-sm mb-4 border-b border-slate-800 pb-2">Analytics Visualization</h3>
            {reportData.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-xs text-slate-500">No dimensions aggregated. Select options to build custom chart.</div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reportData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey={dimension} stroke="#475569" fontSize={9} />
                    <YAxis stroke="#475569" fontSize={9} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b' }} />
                    <Legend wrapperStyle={{ fontSize: 9 }} />
                    <Bar 
                      dataKey={metric} 
                      fill={metric === 'avg_response_time' ? '#06b6d4' : '#8b5cf6'} 
                      name={metric === 'avg_response_time' ? 'Response time (min)' : 'Emergency count'}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

        </section>

      </main>
    </div>
  );
}
