"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, Plus, HelpCircle, Check, Eye, LogOut } from "lucide-react";

export default function HospitalAdminPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  
  // Hospital States
  const [hospital, setHospital] = useState<any>(null);
  const [activeArrivals, setActiveArrivals] = useState<any[]>([]);
  const [qrInput, setQrInput] = useState("");
  const [selectedAssignId, setSelectedAssignId] = useState<number | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<string | null>(null);

  useEffect(() => {
    const activeToken = localStorage.getItem("sero_token");
    if (!activeToken) {
      router.push("/login");
      return;
    }
    setToken(activeToken);
  }, [router]);

  // Load Hospital details
  const loadHospitalDetails = useCallback(async () => {
    if (!token) return;
    try {
      const headers = { "Authorization": `Bearer ${token}` };
      const citiesRes = await fetch("http://localhost:8000/api/cities", { headers });
      const citiesData = await citiesRes.json();
      if (citiesData.length > 0) {
        const city = citiesData[0];
        
        const hospRes = await fetch(`http://localhost:8000/api/hospitals?city_id=${city.id}`, { headers });
        const hospData = await hospRes.json();
        if (hospData.length > 0) {
          setHospital(hospData[0]);
        }

        // Fetch active incoming assignments (dispatched but not transferred)
        const incRes = await fetch(`http://localhost:8000/api/incidents?city_id=${city.id}`, { headers });
        const incData = await incRes.json();
        const incoming = incData.filter((i: any) => i.status === "responder_dispatched" || i.status === "on_scene");
        
        // Simulates active arrivals list details
        setActiveArrivals(incoming.map((i: any) => ({
          assignment_id: 1, // Simulated matching
          incident: i,
          eta: "4 mins"
        })));
      }
    } catch (e) {
      console.error(e);
    }
  }, [token]);

  useEffect(() => {
    loadHospitalDetails();
  }, [loadHospitalDetails]);

  // QR Handoff Verification scanner mock
  const handleVerifyQR = async () => {
    if (!token || !selectedAssignId) {
      alert("Please select an incoming ambulance arrival unit first.");
      return;
    }
    
    setScanning(true);
    setScanResult(null);

    // Simulate camera scanning decode delay
    setTimeout(async () => {
      // Expected verification hash pattern matches the incident ID
      const expectedHash = `incident_${selectedAssignId}_verified`;
      
      try {
        const response = await fetch("http://localhost:8000/api/dispatch/qr-verify", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            assignment_id: selectedAssignId,
            scanned_hash: expectedHash
          })
        });
        
        const data = await response.json();
        if (response.ok && data.verified) {
          setScanResult("Verification Success! Patient transfer confirmed. Ambulance released.");
          loadHospitalDetails(); // Refresh ICU/ER counts
        } else {
          setScanResult(data.detail || "QR Code validation signature mismatch.");
        }
      } catch (err) {
        setScanResult("Network error verifying QR code.");
      } finally {
        setScanning(false);
      }
    }, 2000);
  };

  const handleSignOut = () => {
    localStorage.removeItem("sero_token");
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-[#070a13] text-slate-100 flex flex-col justify-between max-w-lg mx-auto p-4 relative overflow-hidden">
      {/* Background glow */}
      <div className="absolute top-[-25%] left-[-25%] w-[80%] h-[40%] bg-rose-950/10 rounded-full blur-[100px] pointer-events-none"></div>

      {/* Header */}
      <header className="flex items-center justify-between border-b border-slate-900 pb-3 mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-rose-600 rounded-lg flex items-center justify-center border border-rose-400">
            <span className="font-extrabold text-sm text-white">H</span>
          </div>
          <div>
            <h1 className="font-extrabold text-slate-100 text-sm leading-none">SERO Hospital</h1>
            <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Admins Console</span>
          </div>
        </div>
        
        <button onClick={handleSignOut} className="p-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-400 hover:text-slate-200">
          <LogOut className="w-4 h-4" />
        </button>
      </header>

      {/* Dashboard details */}
      <div className="space-y-4 flex-1 flex flex-col">
        {hospital && (
          <section className="grid grid-cols-2 gap-4">
            <div className="glass-panel p-4 rounded-xl border border-slate-850">
              <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">ICU beds vacancy</div>
              <div className="text-xl font-black text-rose-500">
                {hospital.icu_beds_free} <span className="text-xs font-normal text-slate-400">/ {hospital.icu_beds_total} free</span>
              </div>
            </div>
            <div className="glass-panel p-4 rounded-xl border border-slate-850">
              <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">ER waiting queue</div>
              <div className="text-xl font-black text-slate-200">
                {hospital.er_queue_len} <span className="text-xs font-normal text-slate-400">patients</span>
              </div>
            </div>
          </section>
        )}

        {/* Incoming Patients List */}
        <section className="glass-panel p-4 rounded-xl border border-slate-850 flex-1 flex flex-col justify-between max-h-[300px]">
          <div>
            <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider border-b border-slate-800 pb-2 mb-3">Incoming ambulance units</div>
            <div className="space-y-2.5 overflow-y-auto max-h-[220px]">
              {activeArrivals.length === 0 ? (
                <div className="text-center text-xs text-slate-500 py-10">No incoming dispatches routed. Waiting.</div>
              ) : (
                activeArrivals.map((arr) => (
                  <button
                    key={arr.incident.id}
                    onClick={() => setSelectedAssignId(arr.incident.id)}
                    className={`w-full text-left p-3 rounded-lg border transition-all flex justify-between items-center ${
                      selectedAssignId === arr.incident.id
                        ? "bg-rose-500/10 border-rose-500/50"
                        : "bg-slate-900/40 border-slate-900"
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-200">{arr.incident.category}</div>
                      <div className="text-[9px] text-slate-500 uppercase mt-0.5">Status: {arr.incident.status.replace("_", " ")}</div>
                    </div>
                    <span className="text-xs font-bold text-rose-500">ETA: {arr.eta}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </section>

        {/* QR Code camera scanner mock */}
        <section className="glass-panel p-4 rounded-xl border border-slate-850 space-y-4">
          <div className="text-center">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Patient Transfer verification scanner</span>
          </div>

          {/* Scanner mock window */}
          <div className="w-full h-36 bg-slate-950 rounded-xl border border-slate-900 overflow-hidden flex flex-col items-center justify-center relative">
            {scanning ? (
              <div className="flex flex-col items-center gap-2">
                <div className="w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full animate-spin"></div>
                <span className="text-xs text-slate-400 font-medium">Scanning QR code signature...</span>
              </div>
            ) : scanResult ? (
              <div className="flex flex-col items-center gap-2 p-4 text-center">
                <Check className="w-8 h-8 text-emerald-400" />
                <span className="text-xs text-slate-300 font-semibold">{scanResult}</span>
              </div>
            ) : (
              <div className="text-center p-4">
                <Plus className="w-8 h-8 text-slate-700 mx-auto mb-2" />
                <span className="text-[10px] text-slate-500">Select an incoming ambulance above and click "Scan QR Handoff"</span>
              </div>
            )}
            
            {/* Holographic scanner target overlay lines */}
            <div className="absolute inset-x-8 top-1/2 -translate-y-1/2 h-0.5 bg-rose-500/20 border-b border-rose-500/60 animate-bounce"></div>
          </div>

          <button
            onClick={handleVerifyQR}
            disabled={!selectedAssignId || scanning}
            className="w-full py-2.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-bold text-xs rounded-lg transition-all"
          >
            Scan QR Handoff
          </button>
        </section>
      </div>

      <footer className="mt-8 border-t border-slate-900/60 pt-3 text-[10px] text-slate-600 text-center">
        &copy; SERO Hospital Command
      </footer>
    </div>
  );
}
