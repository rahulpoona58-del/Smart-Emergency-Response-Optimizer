"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/Sidebar";
import { Database, Upload, AlertOctagon, HelpCircle, ChevronRight, Activity } from "lucide-react";

export default function DataLabPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  
  // Data States
  const [file, setFile] = useState<File | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [anomalies, setAnomalies] = useState<any[]>([]);
  const [uploading, setUploading] = useState(false);
  const [lineage, setLineage] = useState<any>(null);

  useEffect(() => {
    const activeToken = localStorage.getItem("sero_token");
    if (!activeToken) {
      router.push("/login");
      return;
    }
    setToken(activeToken);
  }, [router]);

  // Load ETL logs and anomalies
  const loadWarehouseData = async () => {
    if (!token) return;
    try {
      const headers = { "Authorization": `Bearer ${token}` };
      
      // Load ETL History
      const histRes = await fetch("http://localhost:8000/api/data/history", { headers });
      const histData = await histRes.json();
      setHistory(histData);

      // Load Anomalies
      const anomRes = await fetch("http://localhost:8000/api/copilot/anomalies", { headers });
      const anomData = await anomRes.json();
      setAnomalies(anomData);

      // Load Lineage
      const linRes = await fetch("http://localhost:8000/api/data/lineage", { headers });
      const linData = await linRes.json();
      setLineage(linData);

    } catch (e) {
      console.warn("Failed to load warehouse data:", e);
    }
  };

  useEffect(() => {
    if (token) {
      loadWarehouseData();
    }
  }, [token]);

  // Handle CSV file upload
  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !token) return;
    setUploading(true);
    
    const formData = new FormData();
    formData.append("file", file);

    try {
      // 1. Upload Raw
      const response = await fetch("http://localhost:8000/api/data/upload", {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}` },
        body: formData
      });
      const data = await response.json();
      
      if (response.ok && data.raw_dataset_id) {
        // 2. Trigger ETL
        const etlRes = await fetch(`http://localhost:8000/api/data/etl?raw_id=${data.raw_dataset_id}`, {
          method: "POST",
          headers: { "Authorization": `Bearer ${token}` }
        });
        const etlData = await etlRes.json();
        if (etlData.success) {
          alert(`ETL Job completed. Processed ${etlData.records_processed} rows. Anomalies detected: ${etlData.anomalies_detected}.`);
          setFile(null);
          loadWarehouseData();
        }
      } else {
        alert(data.detail || "Upload failed.");
      }
    } catch (err) {
      console.error(err);
      alert("Error executing pipeline.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070a13] flex pl-64 text-slate-100">
      <Sidebar />

      <main className="flex-1 p-6 flex flex-col gap-6 max-h-screen overflow-y-auto w-full">
        <header className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-100 tracking-tight">Data Warehouse & Ingestion</h2>
            <p className="text-xs text-slate-400">Batch ETL pipeline execution, dataset schemas validation, and lineage tracker</p>
          </div>
        </header>

        {/* Data Lineage flow graph - HTML custom flow */}
        {lineage && (
          <section className="glass-panel p-5 rounded-xl border border-slate-850">
            <h3 className="font-bold text-slate-200 text-sm mb-4 border-b border-slate-800 pb-2">Pipeline Data Lineage</h3>
            <div className="flex flex-wrap items-center justify-between gap-4 py-3">
              {lineage.nodes.map((node: any, idx: number) => (
                <div key={node.id} className="flex items-center gap-4">
                  <div className={`px-4 py-2.5 rounded-lg border text-xs font-mono font-bold tracking-wide shadow-md ${
                    node.type === 'anomaly' ? 'bg-red-950/40 text-red-400 border-red-900' :
                    node.type === 'engineered' ? 'bg-cyan-950/40 text-cyan-400 border-cyan-900' :
                    node.type === 'model' ? 'bg-violet-950/40 text-violet-400 border-violet-900' :
                    'bg-slate-900 text-slate-300 border-slate-800'
                  }`}>
                    {node.label}
                  </div>
                  {idx < lineage.nodes.length - 1 && (
                    <ChevronRight className="w-5 h-5 text-slate-700 hidden md:block" />
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Upload & Anomalies panels */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          
          {/* CSV File Ingester */}
          <div className="lg:col-span-1 glass-panel p-5 rounded-xl border border-slate-850 space-y-4">
            <div className="flex items-center gap-2 mb-2 border-b border-slate-800 pb-2">
              <Upload className="w-4 h-4 text-cyan-400" />
              <h3 className="font-bold text-slate-200 text-sm">Batch Ingestion</h3>
            </div>
            <form onSubmit={handleUpload} className="space-y-4">
              <div className="border-2 border-dashed border-slate-800 hover:border-cyan-500/50 rounded-xl p-8 text-center cursor-pointer transition-all">
                <input
                  type="file"
                  accept=".csv,.json"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="hidden"
                  id="csv-file-input"
                />
                <label htmlFor="csv-file-input" className="cursor-pointer space-y-2.5 block">
                  <Database className="w-8 h-8 text-slate-600 mx-auto" />
                  <span className="block text-xs font-semibold text-slate-400">
                    {file ? file.name : "Select CSV / JSON incident dataset"}
                  </span>
                  <span className="block text-[10px] text-slate-500 uppercase tracking-wide">Click to browse local files</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={!file || uploading}
                className="w-full py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold rounded-lg transition-all disabled:opacity-50"
              >
                {uploading ? "Ingesting and running validation checks..." : "Execute ETL Pipeline"}
              </button>
            </form>
          </div>

          {/* Data Anomalies Feed */}
          <div className="lg:col-span-2 glass-panel p-5 rounded-xl border border-slate-850 h-[320px] flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-2">
                <AlertOctagon className="w-4 h-4 text-red-500" />
                <h3 className="font-bold text-slate-200 text-sm">Real-time Anomaly alerts</h3>
              </div>
              <div className="space-y-3 overflow-y-auto max-h-[220px] pr-1">
                {anomalies.length === 0 ? (
                  <div className="text-center text-xs text-slate-500 py-10">No validation anomalies or coordinate outliers detected.</div>
                ) : (
                  anomalies.map((anom, idx) => (
                    <div 
                      key={idx} 
                      className={`p-3 border rounded-xl flex items-start gap-2.5 text-xs leading-relaxed ${
                        anom.severity === 'critical' 
                          ? 'bg-red-950/40 border-red-900/60 text-red-400' 
                          : 'bg-amber-950/40 border-amber-900/60 text-amber-400'
                      }`}
                    >
                      <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold uppercase text-[9px] tracking-wider mb-0.5">{anom.type} ({anom.entity})</div>
                        <div>{anom.description}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

        </section>

        {/* ETL Job Run History logs */}
        <section className="glass-panel p-5 rounded-xl border border-slate-850 overflow-x-auto">
          <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            <h3 className="font-bold text-slate-200 text-sm">ETL pipeline history logs</h3>
          </div>
          <table className="w-full text-xs text-left border-collapse min-w-[500px]">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2">Job ID</th>
                <th>Job Type</th>
                <th>Status</th>
                <th>Records Processed</th>
                <th>Anomalies Detected</th>
                <th>Executed At</th>
              </tr>
            </thead>
            <tbody>
              {history.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-6 text-slate-500">No batch ingestion jobs recorded in this tenant session.</td>
                </tr>
              ) : (
                history.map((h) => (
                  <tr key={h.id} className="border-b border-slate-900 text-slate-350">
                    <td className="py-2 font-mono text-cyan-400">job_00{h.id}</td>
                    <td className="capitalize">{h.job_type.replace("_", " ")}</td>
                    <td>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                        h.status === 'success' ? 'bg-emerald-950 text-emerald-400 border border-emerald-900' : 'bg-red-950 text-red-400 border border-red-900'
                      }`}>
                        {h.status}
                      </span>
                    </td>
                    <td>{h.records_processed}</td>
                    <td>{h.anomalies_detected}</td>
                    <td>{new Date(h.created_at).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>

      </main>
    </div>
  );
}
