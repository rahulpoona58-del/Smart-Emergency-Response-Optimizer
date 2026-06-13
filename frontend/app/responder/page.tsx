"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, MapPin, Check, QrCode, WifiOff, Wifi } from "lucide-react";
import { MapWrapper } from "@/components/MapWrapper";

export default function ResponderPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  
  // Responder assignment states
  const [assignment, setAssignment] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [statusStep, setStatusStep] = useState(0); // 0: acknowledged, 1: on-scene, 2: treatment, 3: handoff
  const [qrHash, setQrHash] = useState("");
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const activeToken = localStorage.getItem("sero_token");
    if (!activeToken) {
      router.push("/login");
      return;
    }
    setToken(activeToken);
    
    // Check network connectivity status
    setIsOnline(navigator.onLine);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [router]);

  // Load latest active assignment for this responder
  const loadActiveAssignment = useCallback(async () => {
    if (!token) return;
    try {
      const response = await fetch("http://localhost:8000/api/incidents", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      const data = await response.json();
      // Find latest dispatched incident
      const dispatched = data.find((i: any) => i.status === "responder_dispatched" || i.status === "on_scene");
      if (dispatched) {
        // Fetch assignment path
        const ambRes = await fetch("http://localhost:8000/api/dispatch/ambulances", {
          headers: { "Authorization": `Bearer ${token}` }
        });
        const ambData = await ambRes.json();
        
        // Match responder's ambulance (simple mock allocation matching first vehicle)
        setAssignment({
          id: 1, // Simulated assignment ID
          incident: dispatched,
          ambulance: ambData[0],
          path: [[dispatched.latitude, dispatched.longitude]]
        });
        
        // Sync step
        if (dispatched.status === "on_scene") {
          setStatusStep(1);
        }
      } else {
        setAssignment(null);
      }
    } catch (e) {
      console.warn("Offline or failed to retrieve assignment logs:", e);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadActiveAssignment();
  }, [loadActiveAssignment]);

  const handleUpdateStatus = async (step: number, nextStatus: string) => {
    setStatusStep(step);
    if (!assignment || !token) return;

    if (!isOnline) {
      // Offline mode: queue status locally in localStorage
      localStorage.setItem(`offline_sync_incident_${assignment.incident.id}`, nextStatus);
      alert("Offline cached status queued. Will sync automatically when connection restores.");
      return;
    }

    try {
      await fetch(`http://localhost:8000/api/incidents/${assignment.incident.id}`, {
        method: "PUT",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ status: nextStatus })
      });
      
      if (nextStatus === "patient_transferred") {
        setAssignment(null);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleInitiateHandoff = () => {
    if (!assignment) return;
    setStatusStep(3);
    // Standard verification string: incident_<id>_verified
    setQrHash(`incident_${assignment.incident.id}_verified`);
  };

  const handleSignOut = () => {
    localStorage.removeItem("sero_token");
    router.push("/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070a13] flex flex-col justify-between p-4 max-w-md mx-auto relative overflow-hidden">
      {/* Background glow */}
      <div className="absolute top-[-20%] left-[-20%] w-[80%] h-[40%] bg-cyan-950/10 rounded-full blur-[100px] pointer-events-none"></div>

      {/* Mobile Header */}
      <header className="flex items-center justify-between border-b border-slate-900 pb-3 mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-cyan-500 rounded-lg flex items-center justify-center border border-cyan-400">
            <ShieldAlert className="w-4.5 h-4.5 text-slate-950" />
          </div>
          <div>
            <h1 className="font-extrabold text-slate-100 text-sm leading-none">SERO PWA</h1>
            <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Field Responder HUD</span>
          </div>
        </div>

        {/* Network indicator */}
        <div className="flex items-center gap-1">
          {isOnline ? (
            <div className="flex items-center gap-1 text-[10px] text-emerald-400 font-semibold uppercase">
              <Wifi className="w-3.5 h-3.5" />
              <span>Online</span>
            </div>
          ) : (
            <div className="flex items-center gap-1 text-[10px] text-amber-500 font-semibold uppercase animate-pulse">
              <WifiOff className="w-3.5 h-3.5" />
              <span>Offline</span>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col justify-between">
        {!assignment ? (
          <div className="glass-panel p-6 rounded-2xl border border-slate-850 text-center py-24 my-auto">
            <MapPin className="w-10 h-10 text-slate-600 mx-auto mb-4 animate-bounce" />
            <h3 className="font-bold text-slate-200 text-sm">Awaiting Dispatch Orders</h3>
            <p className="text-xs text-slate-500 max-w-xs mx-auto mt-2 leading-relaxed">
              Standby. New GPS coordinate assignments will push to this HUD automatically.
            </p>
            <button
              onClick={loadActiveAssignment}
              className="mt-6 px-4 py-2 bg-slate-900 border border-slate-800 hover:border-slate-750 text-slate-300 font-bold text-xs rounded-lg transition-all"
            >
              Refresh Dispatch Feed
            </button>
          </div>
        ) : (
          <div className="space-y-4 flex-1 flex flex-col justify-between">
            {/* Assignment Info Card */}
            <div className="glass-panel p-4 rounded-xl border border-slate-850 space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Assigned Incident</span>
                  <h3 className="font-bold text-slate-100 text-sm leading-tight">{assignment.incident.category}</h3>
                </div>
                <span className="text-[10px] font-extrabold uppercase bg-red-950 text-red-400 border border-red-900 px-2 py-0.5 rounded">
                  Level {assignment.incident.severity}
                </span>
              </div>
              <div className="text-xs text-slate-400">
                Location: <span className="text-slate-200 font-semibold">{assignment.incident.address}</span>
              </div>
            </div>

            {/* Embedded navigation Map HUD */}
            <div className="w-full h-44 rounded-xl border border-slate-850 overflow-hidden relative">
              <MapWrapper
                centerLat={assignment.incident.latitude}
                centerLng={assignment.incident.longitude}
                incidents={[assignment.incident]}
                ambulances={[assignment.ambulance]}
                isSatellite={false}
              />
            </div>

            {/* Status Flow Buttons */}
            <div className="space-y-2">
              {statusStep === 0 && (
                <button
                  onClick={() => handleUpdateStatus(1, "on_scene")}
                  className="w-full py-2.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-lg transition-all flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Acknowledge On-Scene Arrival</span>
                </button>
              )}

              {statusStep === 1 && (
                <button
                  onClick={() => handleUpdateStatus(2, "resolved")}
                  className="w-full py-2.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-200 font-bold text-xs rounded-lg transition-all flex items-center justify-center gap-1.5"
                >
                  <span>Begin Treatment Protocol</span>
                </button>
              )}

              {statusStep === 2 && (
                <button
                  onClick={handleInitiateHandoff}
                  className="w-full py-2.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-lg transition-all flex items-center justify-center gap-1.5"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Initiate Hospital Handoff</span>
                </button>
              )}

              {/* QR Verification display */}
              {statusStep === 3 && qrHash && (
                <div className="p-4 bg-slate-900/60 border border-slate-850 rounded-xl flex flex-col items-center gap-4 text-center">
                  <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Handoff Verification QR Code</div>
                  
                  {/* Visual QR Code simulator box */}
                  <div className="w-36 h-36 bg-white rounded-lg p-2.5 flex items-center justify-center border border-white/20 shadow-lg relative">
                    <div className="w-full h-full border-4 border-slate-950 flex flex-col justify-between p-1 font-mono text-[9px] text-slate-950 leading-tight select-none">
                      <div>QR CODE MOCK</div>
                      <div className="text-center font-bold text-[8px] break-all">{qrHash}</div>
                      <div>SCAN VALUE</div>
                    </div>
                  </div>
                  
                  <p className="text-[10px] text-slate-400 leading-relaxed max-w-xs">
                    Show this QR code to the Hospital Administrator to scan on arrival. This completes the patient handoff cycle.
                  </p>
                  
                  <button
                    onClick={() => handleUpdateStatus(0, "patient_transferred")}
                    className="py-1 px-4 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-400 text-[10px] font-bold rounded-lg transition-all"
                  >
                    Force Clear Handoff
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <footer className="mt-8 border-t border-slate-900/60 pt-3 flex justify-between text-[10px] text-slate-600">
        <span>&copy; SERO Dispatch HUD</span>
        <button onClick={handleSignOut} className="text-red-500 hover:text-red-400 font-semibold uppercase">Sign Out</button>
      </footer>
    </div>
  );
}
