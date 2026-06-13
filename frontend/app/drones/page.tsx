"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/Sidebar";
import { Navigation, Battery, Activity, ShieldCheck, Zap } from "lucide-react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from "recharts";

export default function DronesPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  
  // Drone fleets state
  const [city, setCity] = useState<any>(null);
  const [drones, setDrones] = useState<any[]>([]);

  useEffect(() => {
    const activeToken = localStorage.getItem("sero_token");
    if (!activeToken) {
      router.push("/login");
      return;
    }
    setToken(activeToken);
  }, [router]);

  // Load drones list
  const loadDrones = useCallback(async () => {
    if (!token) return;
    try {
      const headers = { "Authorization": `Bearer ${token}` };
      const citiesRes = await fetch("http://localhost:8000/api/cities", { headers });
      const citiesData = await citiesRes.json();
      if (citiesData.length > 0) {
        const defaultCity = citiesData[0];
        setCity(defaultCity);

        const drRes = await fetch(`http://localhost:8000/api/drones?city_id=${defaultCity.id}`, { headers });
        setDrones(await drRes.json());
      }
    } catch (e) {
      console.error(e);
    }
  }, [token]);

  useEffect(() => {
    loadDrones();
  }, [loadDrones]);

  // Simulation tick loop updates
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (token && city) {
      interval = setInterval(async () => {
        const response = await fetch(`http://localhost:8000/api/drones?city_id=${city.id}`, {
          headers: { "Authorization": `Bearer ${token}` }
        });
        const data = await response.json();
        setDrones(data);
      }, 5000); // Poll every 5s for telemetry sync
    }
    return () => clearInterval(interval);
  }, [token, city]);

  const handleMaintenance = async (id: number) => {
    alert(`Drone #${id} scheduled for maintenance inspection.`);
  };

  // Compile payload statistics
  const aedCount = drones.filter(d => d.payload_type === "AED").length;
  const aidCount = drones.filter(d => d.payload_type === "First-Aid Kit").length;
  const pieData = [
    { name: "Cardiac AED Drones", value: aedCount, color: "#06b6d4" },
    { name: "First-Aid Kit Drones", value: aidCount, color: "#8b5cf6" }
  ];

  return (
    <div className="min-h-screen bg-[#070a13] flex pl-64 text-slate-100">
      <Sidebar />

      <main className="flex-1 p-6 flex flex-col gap-6 max-h-screen overflow-y-auto w-full">
        <header className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-100 tracking-tight">Drone Fleet Operations</h2>
            <p className="text-xs text-slate-400">AED delivery drones telemetry, range, and battery status metrics</p>
          </div>
        </header>

        {/* Dashboard Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          
          {/* Drone listings */}
          <div className="lg:col-span-2 glass-panel p-5 rounded-xl border border-slate-850">
            <h3 className="font-bold text-slate-200 text-sm mb-4 border-b border-slate-800 pb-2">Active Drone Swarm</h3>
            <div className="space-y-4">
              {drones.map((d) => (
                <div 
                  key={d.id} 
                  className="p-4 bg-slate-900/40 border border-slate-850 hover:border-slate-800 rounded-xl flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-violet-950/40 border border-violet-900/60 rounded-lg flex items-center justify-center text-violet-400">
                      <Navigation className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-bold text-slate-200">{d.drone_code}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">Payload: {d.payload_type}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    {/* Battery Indicator */}
                    <div className="flex items-center gap-1.5">
                      <Battery className={`w-4 h-4 ${d.battery_pct > 50 ? 'text-emerald-400' : d.battery_pct > 20 ? 'text-amber-400' : 'text-red-400 animate-pulse'}`} />
                      <span className="font-semibold text-slate-300">{d.battery_pct}%</span>
                    </div>

                    {/* Status */}
                    <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                      d.status === 'idle' ? 'bg-slate-900 text-slate-400 border border-slate-800' : 
                      d.status === 'charging' ? 'bg-emerald-950 text-emerald-400 border border-emerald-900' : 'bg-violet-950 text-violet-400 border border-violet-900'
                    }`}>
                      {d.status}
                    </span>

                    <button
                      onClick={() => handleMaintenance(d.id)}
                      className="px-3 py-1 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-[10px] text-slate-400 hover:text-slate-200 rounded-md transition-all font-semibold"
                    >
                      Cycle Check
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Chart metrics panel */}
          <div className="lg:col-span-1 glass-panel p-5 rounded-xl border border-slate-850 flex flex-col justify-between h-[380px]">
            <div>
              <h3 className="font-bold text-slate-200 text-sm mb-4 border-b border-slate-800 pb-2">Payload Ratios</h3>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={70}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b' }} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="border-t border-slate-850 pt-4 text-xs space-y-2">
              <div className="flex items-center gap-2 text-slate-400">
                <Zap className="w-4 h-4 text-cyan-400" />
                <span>Base Charge Bay count: <b>3 bays active</b></span>
              </div>
              <div className="flex items-center gap-2 text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>SLA Drone Range: <b>2.5 km (99.8% reach)</b></span>
              </div>
            </div>
          </div>

        </section>
      </main>
    </div>
  );
}
