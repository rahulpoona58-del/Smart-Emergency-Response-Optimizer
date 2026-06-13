"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/Sidebar";
import { MapWrapper } from "@/components/MapWrapper";
import { useWebSockets, WebSocketMessage } from "@/hooks/useWebSockets";
import { 
  Users, Activity, Truck, AlertTriangle, Play, Check, X, ShieldAlert 
} from "lucide-react";

export default function DashboardPage() {
  const router = useRouter();
  
  // App States
  const [token, setToken] = useState<string | null>(null);
  const [cities, setCities] = useState<any[]>([]);
  const [selectedCity, setSelectedCity] = useState<any>(null);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [ambulances, setAmbulances] = useState<any[]>([]);
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [drones, setDrones] = useState<any[]>([]);
  
  // UI Control states
  const [selectedIncident, setSelectedIncident] = useState<any>(null);
  const [recommendation, setRecommendation] = useState<any>(null);
  const [recommending, setRecommending] = useState(false);
  const [activeRoute, setActiveRoute] = useState<any[]>([]);
  const [activeDroneRoute, setActiveDroneRoute] = useState<any[]>([]);
  const [isSatellite, setIsSatellite] = useState(false);
  
  // KPIs
  const [kpis, setKpis] = useState({
    avgResponse: "4.2 min",
    activeIncidents: 0,
    availableAmbulances: 0,
    hospitalsAtCapacity: 0
  });

  // Verify JWT Auth
  useEffect(() => {
    const activeToken = localStorage.getItem("sero_token");
    if (!activeToken) {
      router.push("/login");
      return;
    }
    setToken(activeToken);
  }, [router]);

  // Load Initial City Data
  const loadCityData = useCallback(async (cityId: number) => {
    if (!token) return;
    try {
      const headers = { "Authorization": `Bearer ${token}` };
      
      // Load Incidents
      const incRes = await fetch(`http://localhost:8000/api/incidents?city_id=${cityId}`, { headers });
      const incData = await incRes.json();
      setIncidents(incData);

      // Load Ambulances
      const ambRes = await fetch(`http://localhost:8000/api/dispatch/ambulances?city_id=${cityId}`, { headers });
      const ambData = await ambRes.json();
      setAmbulances(ambData);

      // Load Hospitals
      const hospRes = await fetch(`http://localhost:8000/api/hospitals?city_id=${cityId}`, { headers });
      const hospData = await hospRes.json();
      setHospitals(hospData);

      // Load Drones
      const drRes = await fetch(`http://localhost:8000/api/drones?city_id=${cityId}`, { headers });
      const drData = await drRes.json();
      setDrones(drData);

    } catch (e) {
      console.error("Failed to load city datasets:", e);
    }
  }, [token]);

  // Load Cities List
  useEffect(() => {
    if (!token) return;
    
    async function loadCities() {
      try {
        const response = await fetch("http://localhost:8000/api/cities", {
          headers: { "Authorization": `Bearer ${token}` }
        });
        const data = await response.json();
        setCities(data);
        if (data.length > 0) {
          setSelectedCity(data[0]);
          loadCityData(data[0].id);
        }
      } catch (e) {
        console.error("Failed to load cities list:", e);
      }
    }
    loadCities();
  }, [token, loadCityData]);

  // Load KPIs
  const loadKPIs = useCallback(async () => {
    if (!token) return;
    try {
      const response = await fetch("http://localhost:8000/api/reports/compliance", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      // Compliance report aggregates
      const data = await response.json();
      
      // Set active counts directly
      setKpis(prev => ({
        ...prev,
        activeIncidents: incidents.filter(i => i.status !== "resolved").length,
        availableAmbulances: ambulances.filter(a => a.status === "available").length,
        hospitalsAtCapacity: hospitals.filter(h => h.icu_beds_free <= 2).length
      }));
    } catch (e) {
      console.warn("Failed to fetch KPIs summary:", e);
    }
  }, [token, incidents, ambulances, hospitals]);

  useEffect(() => {
    loadKPIs();
  }, [loadKPIs]);

  // WebSocket Message Receiver Handler
  const handleWebSocketMessage = useCallback((msg: WebSocketMessage) => {
    console.log("WebSocket event received on dashboard:", msg);
    
    if (selectedCity) {
      // Reload states for updates
      if (
        msg.type === "new_incident" || 
        msg.type === "incident_updated" || 
        msg.type === "vehicle_dispatched" || 
        msg.type === "patient_transferred" ||
        msg.type === "telemetry_tick_updated" ||
        msg.type === "simulation_tick_updated"
      ) {
        loadCityData(selectedCity.id);
      }
    }
  }, [selectedCity, loadCityData]);

  // Connect sockets
  useWebSockets(token, handleWebSocketMessage);

  // Trigger AI Dispatch Recommendation
  const fetchAIDispatch = async (alg: string = "A*") => {
    if (!selectedIncident || !token) return;
    setRecommending(true);
    setRecommendation(null);
    try {
      const response = await fetch(
        `http://localhost:8000/api/dispatch/recommend?incident_id=${selectedIncident.id}&algorithm=${alg}`,
        {
          method: "POST",
          headers: { "Authorization": `Bearer ${token}` }
        }
      );
      const data = await response.json();
      setRecommendation(data);

      if (data.recommendation_found) {
        // Render routing path polylines on map
        setActiveRoute(data.path);
        if (data.hybrid_drone_dispatched) {
          setActiveDroneRoute(data.drone_path);
        } else {
          setActiveDroneRoute([]);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setRecommending(false);
    }
  };

  // Accept Dispatch Recommendation
  const handleAcceptRecommendation = async () => {
    if (!recommendation || !token || !selectedIncident) return;
    try {
      const response = await fetch("http://localhost:8000/api/dispatch/assign", {
        method: "POST",
        headers: { 
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          incident_id: selectedIncident.id,
          ambulance_id: recommendation.ambulance_id,
          drone_id: recommendation.drone_id || null,
          travel_path: recommendation.path,
          eta_minutes: recommendation.eta_minutes,
          reason: recommendation.explanation
        })
      });
      const data = await response.json();
      if (data.success) {
        // Track feedback accept
        await logAIFeedback(true);
        
        // Reset selections
        setSelectedIncident(null);
        setRecommendation(null);
        setActiveRoute([]);
        setActiveDroneRoute([]);
        
        if (selectedCity) loadCityData(selectedCity.id);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Reject Dispatch Recommendation
  const handleRejectRecommendation = async () => {
    if (!recommendation || !token) return;
    // Log reject feedback penalty
    await logAIFeedback(false, "Operator manual override. Alternative fleet selected.");
    setRecommendation(null);
    setActiveRoute([]);
    setActiveDroneRoute([]);
  };

  const logAIFeedback = async (accepted: boolean, reason: string = "") => {
    if (!recommendation || !token) return;
    try {
      await fetch("http://localhost:8000/api/copilot/feedback", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          recommendation_type: "dispatch",
          recommendation_details: JSON.stringify({
            ambulance_id: recommendation.ambulance_id,
            incident_id: recommendation.incident_id
          }),
          decision_accepted: accepted,
          rejection_reason: reason || null
        })
      });
    } catch (e) {
      console.warn("Feedback logger fail:", e);
    }
  };

  return (
    <div className="min-h-screen bg-[#070a13] flex pl-64 text-slate-100">
      <Sidebar tenantName={selectedCity ? selectedCity.name : "Command Center"} />

      {/* Main Contents Panel */}
      <main className="flex-1 p-6 flex flex-col gap-6 max-h-screen overflow-y-auto w-full">
        {/* Dashboard Header Banner */}
        <header className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-100 tracking-tight">SOC operations dashboard</h2>
            <p className="text-xs text-slate-400">Real-time emergency telemetry & predictive dispatch routing</p>
          </div>
          
          {/* City Selection dropdown */}
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Scoped Node:</span>
            <select
              value={selectedCity?.id || ""}
              onChange={(e) => {
                const city = cities.find(c => c.id === parseInt(e.target.value));
                if (city) {
                  setSelectedCity(city);
                  loadCityData(city.id);
                  setSelectedIncident(null);
                  setRecommendation(null);
                }
              }}
              className="bg-slate-900 border border-slate-800 rounded-lg px-4 py-2 text-slate-100 font-semibold focus:outline-none focus:border-cyan-500 text-sm"
            >
              {cities.map((city) => (
                <option key={city.id} value={city.id}>{city.name} ({city.country})</option>
              ))}
            </select>
          </div>
        </header>

        {/* Dynamic weather indicators if city loaded */}
        {selectedCity && (
          <div className="px-4 py-2.5 bg-slate-900/40 border border-slate-900 rounded-xl flex items-center justify-between text-xs text-slate-400">
            <div>Weather: <span className="text-slate-200 font-semibold">{selectedCity.weather_status}</span></div>
            <div>Air quality index: <span className="text-slate-200 font-semibold">{selectedCity.aqi} AQI</span></div>
            <div>Traffic congestion: <span className="text-cyan-400 font-semibold">{selectedCity.traffic_congestion_factor}x delay</span></div>
          </div>
        )}

        {/* KPI Scorecard Grid */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <div className="glass-panel p-5 rounded-xl border border-slate-850 flex items-center gap-4">
            <div className="w-10 h-10 bg-cyan-950/40 text-cyan-400 rounded-lg flex items-center justify-center border border-cyan-900/60 shadow">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Avg Response Time</div>
              <div className="text-lg font-black text-slate-200">{kpis.avgResponse}</div>
            </div>
          </div>
          <div className="glass-panel p-5 rounded-xl border border-slate-850 flex items-center gap-4">
            <div className="w-10 h-10 bg-red-950/40 text-red-400 rounded-lg flex items-center justify-center border border-red-900/60 shadow">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Active Emergencies</div>
              <div className="text-lg font-black text-slate-200">{kpis.activeIncidents}</div>
            </div>
          </div>
          <div className="glass-panel p-5 rounded-xl border border-slate-850 flex items-center gap-4">
            <div className="w-10 h-10 bg-emerald-950/40 text-emerald-400 rounded-lg flex items-center justify-center border border-emerald-900/60 shadow">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Ambulances Available</div>
              <div className="text-lg font-black text-slate-200">{kpis.availableAmbulances}</div>
            </div>
          </div>
          <div className="glass-panel p-5 rounded-xl border border-slate-850 flex items-center gap-4">
            <div className="w-10 h-10 bg-amber-950/40 text-amber-400 rounded-lg flex items-center justify-center border border-amber-900/60 shadow">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Hospitals Overloaded</div>
              <div className="text-lg font-black text-slate-200">{kpis.hospitalsAtCapacity}</div>
            </div>
          </div>
        </section>

        {/* Central Operations Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-stretch flex-1 min-h-[500px]">
          
          {/* Active Incidents Feed List */}
          <div className="lg:col-span-1 glass-panel rounded-xl border border-slate-850 p-4 flex flex-col max-h-[500px]">
            <h3 className="font-bold text-slate-200 text-sm mb-4 border-b border-slate-800 pb-2">Active Emergency Feed</h3>
            <div className="space-y-3 overflow-y-auto flex-1 pr-1">
              {incidents.filter(i => i.status !== "resolved").length === 0 ? (
                <div className="text-center text-xs text-slate-500 py-10 font-medium">All clear. No active alerts.</div>
              ) : (
                incidents.filter(i => i.status !== "resolved").map((inc) => (
                  <button
                    key={inc.id}
                    onClick={() => {
                      setSelectedIncident(inc);
                      setRecommendation(null);
                      setActiveRoute([]);
                      setActiveDroneRoute([]);
                    }}
                    className={`w-full text-left p-3 rounded-lg border transition-all ${
                      selectedIncident?.id === inc.id 
                        ? "bg-cyan-500/10 border-cyan-500/50 shadow shadow-cyan-500/5"
                        : "bg-slate-900/50 border-slate-850 hover:bg-slate-900"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-slate-200">{inc.category}</span>
                      <span className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded ${
                        inc.severity >= 8 ? 'bg-red-950/60 text-red-400 border border-red-900' : 'bg-orange-950/60 text-orange-400 border border-orange-900'
                      }`}>
                        Level {inc.severity}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 font-medium truncate">{inc.address || "No address log"}</div>
                    <div className="text-[9px] text-slate-500 capitalize mt-1.5 flex items-center gap-1.5">
                      <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping"></div>
                      <span>{inc.status.replace("_", " ")}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Interactive Digital Twin Map */}
          <div className="lg:col-span-2 glass-panel rounded-xl border border-slate-850 relative p-1 overflow-hidden min-h-[400px]">
            {/* Map Overlay Layer Toggles */}
            <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
              <button
                onClick={() => setIsSatellite(!isSatellite)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-all shadow-lg ${
                  isSatellite 
                    ? "bg-cyan-500 text-slate-950 border-cyan-400" 
                    : "bg-slate-900/90 text-slate-300 border-slate-800 hover:bg-slate-850"
                }`}
              >
                Satellite Layer
              </button>
            </div>
            
            {selectedCity ? (
              <MapWrapper
                centerLat={selectedCity.latitude}
                centerLng={selectedCity.longitude}
                incidents={incidents}
                ambulances={ambulances}
                hospitals={hospitals}
                drones={drones}
                activeRoute={activeRoute}
                droneRoute={activeDroneRoute}
                isSatellite={isSatellite}
              />
            ) : (
              <div className="w-full h-full bg-slate-950 flex items-center justify-center">
                <span className="text-slate-500 text-xs font-medium">Select city to mount maps...</span>
              </div>
            )}
          </div>

          {/* Dispatch controls and AI Recommendation engine */}
          <div className="lg:col-span-1 glass-panel rounded-xl border border-slate-850 p-4 flex flex-col justify-between max-h-[500px] overflow-y-auto">
            <div>
              <h3 className="font-bold text-slate-200 text-sm mb-4 border-b border-slate-800 pb-2">AI Dispatch Engine</h3>
              
              {!selectedIncident ? (
                <div className="text-center text-xs text-slate-500 py-16 font-medium">Select an incident from the feed to run the dispatch engine.</div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <div className="text-[10px] text-slate-400 font-semibold mb-1">Target Emergency:</div>
                    <div className="text-xs font-bold text-slate-100">{selectedIncident.category} (Sev: {selectedIncident.severity})</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{selectedIncident.address}</div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => fetchAIDispatch("A*")}
                      disabled={recommending}
                      className="flex-1 py-1.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded-lg text-xs font-bold text-slate-200 transition-all flex items-center justify-center gap-1"
                    >
                      <Play className="w-3 h-3 text-cyan-400" />
                      <span>Run A* solver</span>
                    </button>
                    <button
                      onClick={() => fetchAIDispatch("Dijkstra")}
                      disabled={recommending}
                      className="flex-1 py-1.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded-lg text-xs font-bold text-slate-200 transition-all flex items-center justify-center gap-1"
                    >
                      <Play className="w-3 h-3 text-violet-400" />
                      <span>Dijkstra</span>
                    </button>
                  </div>

                  {recommending && (
                    <div className="flex items-center justify-center gap-2 py-8">
                      <div className="w-4 h-4 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
                      <span className="text-xs text-slate-400 font-medium">Computing optimal route paths...</span>
                    </div>
                  )}

                  {recommendation && recommendation.recommendation_found && (
                    <div className="space-y-3 p-3 bg-slate-900/60 border border-slate-850 rounded-lg">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-200">Recommended Unit:</span>
                        <span className="text-xs font-black text-cyan-400">{recommendation.plate_number}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">Estimated Arrival time (ETA):</span>
                        <span className="font-bold text-slate-200">{recommendation.eta_minutes} min</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">Matching confidence:</span>
                        <span className="font-bold text-emerald-400">{recommendation.confidence_score * 100}%</span>
                      </div>
                      
                      {recommendation.hybrid_drone_dispatched && (
                        <div className="border-t border-slate-800 pt-2 text-[10px] text-violet-400 font-semibold">
                          Drone {recommendation.drone_code} AED dispatch active (ETA: {recommendation.drone_eta_minutes} min).
                        </div>
                      )}
                      
                      <div className="text-[10px] text-slate-500 leading-relaxed italic border-t border-slate-850 pt-2 mt-2">
                        "{recommendation.explanation}"
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Accept / Reject actions */}
            {recommendation && recommendation.recommendation_found && (
              <div className="flex gap-2 border-t border-slate-800 pt-4 mt-4">
                <button
                  onClick={handleRejectRecommendation}
                  className="flex-1 py-2 bg-red-950/40 hover:bg-red-900/20 border border-red-900 text-red-400 text-xs font-bold rounded-lg flex items-center justify-center gap-1 transition-all"
                >
                  <X className="w-4 h-4" />
                  <span>Reject</span>
                </button>
                <button
                  onClick={handleAcceptRecommendation}
                  className="flex-1 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold rounded-lg flex items-center justify-center gap-1 transition-all"
                >
                  <Check className="w-4 h-4" />
                  <span>Accept Dispatch</span>
                </button>
              </div>
            )}
          </div>

        </section>
      </main>
    </div>
  );
}
