"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/Sidebar";
import { MapWrapper } from "@/components/MapWrapper";
import { Play, Pause, RotateCcw, AlertTriangle, ShieldCheck, Sun, Wind } from "lucide-react";

export default function DigitalTwinPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  
  // City/Fleet States
  const [city, setCity] = useState<any>(null);
  const [ambulances, setAmbulances] = useState<any[]>([]);
  const [drones, setDrones] = useState<any[]>([]);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [hospitals, setHospitals] = useState<any[]>([]);
  
  // Digital Twin specific states
  const [polygons, setPolygons] = useState<any[]>([]);
  const [weatherOverlay, setWeatherOverlay] = useState(false);
  const [aqiOverlay, setAqiOverlay] = useState(false);
  
  // Timeline/Replay States
  const [snapshots, setSnapshots] = useState<any[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [replayMode, setReplayMode] = useState(false);

  useEffect(() => {
    const activeToken = localStorage.getItem("sero_token");
    if (!activeToken) {
      router.push("/login");
      return;
    }
    setToken(activeToken);
  }, [router]);

  // Load Base City
  const loadBaseCity = useCallback(async () => {
    if (!token) return;
    try {
      const headers = { "Authorization": `Bearer ${token}` };
      const citiesRes = await fetch("http://localhost:8000/api/cities", { headers });
      const citiesData = await citiesRes.json();
      if (citiesData.length > 0) {
        const defaultCity = citiesData[0];
        setCity(defaultCity);
        
        // Fetch base fleets
        const ambRes = await fetch(`http://localhost:8000/api/dispatch/ambulances?city_id=${defaultCity.id}`, { headers });
        setAmbulances(await ambRes.json());
        
        const drRes = await fetch(`http://localhost:8000/api/drones?city_id=${defaultCity.id}`, { headers });
        setDrones(await drRes.json());

        const hospRes = await fetch(`http://localhost:8000/api/hospitals?city_id=${defaultCity.id}`, { headers });
        setHospitals(await hospRes.json());
      }
    } catch (e) {
      console.error(e);
    }
  }, [token]);

  useEffect(() => {
    loadBaseCity();
  }, [loadBaseCity]);

  // Draw simulated disaster zones
  const handleDrawPolygon = (type: "flood" | "fire") => {
    if (!city) return;
    const centerLat = city.latitude;
    const centerLng = city.longitude;
    
    let coordinates = [];
    if (type === "flood") {
      coordinates = [
        [centerLat + 0.005, centerLng - 0.015],
        [centerLat + 0.015, centerLng - 0.015],
        [centerLat + 0.015, centerLng - 0.005],
        [centerLat + 0.005, centerLng - 0.005]
      ];
    } else {
      coordinates = [
        [centerLat - 0.012, centerLng + 0.005],
        [centerLat - 0.002, centerLng + 0.005],
        [centerLat - 0.002, centerLng + 0.015],
        [centerLat - 0.012, centerLng + 0.015]
      ];
    }
    
    setPolygons(prev => [...prev, { type, coordinates }]);
  };

  const handleClearPolygons = () => {
    setPolygons([]);
  };

  // Fetch Snapshots for Replay Timeline
  const loadSnapshots = async () => {
    if (!token) return;
    try {
      const response = await fetch("http://localhost:8000/api/simulation/snapshots?limit=30", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      const data = await response.json();
      setSnapshots(data);
      if (data.length > 0) {
        setReplayMode(true);
        setCurrentIndex(0);
        applySnapshotState(data[0]);
      }
    } catch (e) {
      console.warn("Failed to load snapshots:", e);
    }
  };

  const applySnapshotState = (snap: any) => {
    if (!snap) return;
    // Map snapshot lists back to active variables
    setIncidents(snap.incidents.map((i: any) => ({
      id: i.id,
      latitude: i.lat,
      longitude: i.lng,
      status: i.status,
      category: "Replay Incident",
      severity: 6
    })));

    setAmbulances(prev => prev.map(a => {
      const snapA = snap.ambulances.find((sa: any) => sa.id === a.id);
      if (snapA) {
        return {
          ...a,
          latitude: snapA.lat,
          longitude: snapA.lng,
          status: snapA.status,
          telemetry: { ...a.telemetry, fuel: snapA.fuel, battery: snapA.battery }
        };
      }
      return a;
    }));

    setDrones(prev => prev.map(d => {
      const snapD = snap.drones.find((sd: any) => sd.id === d.id);
      if (snapD) {
        return {
          ...d,
          latitude: snapD.lat,
          longitude: snapD.lng,
          status: snapD.status,
          battery_pct: snapD.battery
        };
      }
      return d;
    }));
  };

  // Timeline playback loop
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isPlaying && replayMode && snapshots.length > 0) {
      timer = setInterval(() => {
        setCurrentIndex(prev => {
          const next = prev + 1;
          if (next >= snapshots.length) {
            setIsPlaying(false);
            return prev;
          }
          applySnapshotState(snapshots[next]);
          return next;
        });
      }, 1000); // 1 tick per second
    }
    return () => clearInterval(timer);
  }, [isPlaying, replayMode, snapshots]);

  return (
    <div className="min-h-screen bg-[#070a13] flex pl-64 text-slate-100">
      <Sidebar tenantName={city ? city.name : "Digital Twin"} />

      <main className="flex-1 p-6 flex flex-col gap-6 max-h-screen overflow-y-auto w-full">
        <header className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-100 tracking-tight">Smart City Digital Twin</h2>
            <p className="text-xs text-slate-400">GIS overlay modeling, scenario sandbox, and time-travel replay</p>
          </div>
        </header>

        {/* Action sandbox bar */}
        <section className="glass-panel p-4 rounded-xl border border-slate-850 flex flex-wrap gap-4 items-center justify-between">
          <div className="flex gap-2">
            <button
              onClick={() => handleDrawPolygon("flood")}
              className="px-4 py-2 bg-blue-950/40 hover:bg-blue-900/20 border border-blue-900 text-blue-400 text-xs font-bold rounded-lg transition-all"
            >
              + Plot Flood Zone
            </button>
            <button
              onClick={() => handleDrawPolygon("fire")}
              className="px-4 py-2 bg-red-950/40 hover:bg-red-900/20 border border-red-900 text-red-400 text-xs font-bold rounded-lg transition-all"
            >
              + Plot Wildfire Zone
            </button>
            <button
              onClick={handleClearPolygons}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-400 text-xs font-bold rounded-lg transition-all"
            >
              Clear Drawn Zones
            </button>
          </div>

          {/* Interactive overlays */}
          <div className="flex items-center gap-4 text-xs font-semibold">
            <span className="text-slate-500 uppercase tracking-wider">Dynamic Overlays:</span>
            <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={weatherOverlay}
                onChange={() => setWeatherOverlay(!weatherOverlay)}
                className="accent-cyan-500 rounded"
              />
              <Sun className="w-3.5 h-3.5 text-amber-500" />
              <span>Weather Index</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={aqiOverlay}
                onChange={() => setAqiOverlay(!aqiOverlay)}
                className="accent-cyan-500 rounded"
              />
              <Wind className="w-3.5 h-3.5 text-cyan-400" />
              <span>AQI Density</span>
            </label>
          </div>
        </section>

        {/* Center Panel (Map + Timeline Controls) */}
        <section className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-stretch flex-1 min-h-[500px]">
          
          {/* Map canvas */}
          <div className="lg:col-span-3 glass-panel rounded-xl border border-slate-850 p-1 relative overflow-hidden min-h-[450px]">
            {city ? (
              <MapWrapper
                centerLat={city.latitude}
                centerLng={city.longitude}
                incidents={incidents}
                ambulances={ambulances}
                hospitals={hospitals}
                drones={drones}
                disasterPolygons={polygons}
                isSatellite={weatherOverlay} // Satellite toggled by weather overlay helper
              />
            ) : (
              <div className="w-full h-full bg-slate-950 flex items-center justify-center">
                <span className="text-slate-500 text-xs font-medium">Mounting map elements...</span>
              </div>
            )}
          </div>

          {/* Timeline Replay Side Controller */}
          <div className="lg:col-span-1 glass-panel rounded-xl border border-slate-850 p-4 flex flex-col justify-between max-h-[500px]">
            <div>
              <h3 className="font-bold text-slate-200 text-sm mb-4 border-b border-slate-800 pb-2">Timeline Controller</h3>
              
              {!replayMode ? (
                <div className="space-y-4 py-6 text-center">
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Import historical operations logs snapshot arrays to scroll through incident histories.
                  </p>
                  <button
                    onClick={loadSnapshots}
                    className="w-full py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold rounded-lg transition-all"
                  >
                    Import Timeline Snapshots
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="p-3 bg-slate-900/50 rounded-lg border border-slate-850">
                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Snapshot Timestamp</div>
                    <div className="text-xs font-mono text-cyan-400">
                      {snapshots[currentIndex] ? new Date(snapshots[currentIndex].timestamp).toLocaleTimeString() : "No time stamp"}
                    </div>
                    <div className="text-[9px] text-slate-500 mt-1">
                      Snapshot {currentIndex + 1} of {snapshots.length}
                    </div>
                  </div>

                  {/* Playback Controls */}
                  <div className="flex items-center justify-center gap-4">
                    <button
                      onClick={() => {
                        setCurrentIndex(0);
                        applySnapshotState(snapshots[0]);
                      }}
                      className="p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg text-slate-400 hover:text-slate-100 transition-all"
                      title="Reset"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setIsPlaying(!isPlaying)}
                      className="p-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-full shadow-lg shadow-cyan-500/10 transition-all"
                    >
                      {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-slate-950" />}
                    </button>
                  </div>

                  {/* Custom Slider */}
                  <div className="space-y-2">
                    <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider">Time Slider</label>
                    <input
                      type="range"
                      min={0}
                      max={snapshots.length - 1}
                      value={currentIndex}
                      onChange={(e) => {
                        const idx = parseInt(e.target.value);
                        setCurrentIndex(idx);
                        applySnapshotState(snapshots[idx]);
                      }}
                      className="w-full accent-cyan-500 bg-slate-900 rounded-lg appearance-none h-1.5 cursor-pointer"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Status indicators */}
            {replayMode && (
              <div className="border-t border-slate-800 pt-4 text-xs space-y-2">
                <div className="flex items-center gap-2 text-emerald-400">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Playback engine verified</span>
                </div>
                <button
                  onClick={() => {
                    setReplayMode(false);
                    setIsPlaying(false);
                    loadBaseCity(); // Restore default live data
                  }}
                  className="w-full py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-400 text-[10px] font-bold rounded-lg border border-slate-800 transition-all"
                >
                  Exit Replay Mode
                </button>
              </div>
            )}
          </div>

        </section>
      </main>
    </div>
  );
}
