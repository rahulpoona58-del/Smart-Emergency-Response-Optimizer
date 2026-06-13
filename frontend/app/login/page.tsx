"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, LogIn, AlertCircle } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  
  // Form States
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [showMfa, setShowMfa] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e?: React.FormEvent, customCreds?: { email: string; pass: string }) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError(null);

    const loginEmail = customCreds ? customCreds.email : email;
    const loginPass = customCreds ? customCreds.pass : password;

    try {
      const response = await fetch("http://localhost:8000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginEmail,
          password: loginPass,
          mfa_code: mfaCode || null
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Authentication failed.");
      }

      if (data.requires_mfa) {
        setShowMfa(true);
        setLoading(false);
        return;
      }

      // Save token to localStorage
      localStorage.setItem("sero_token", data.access_token);
      
      // Redirect based on role
      if (data.role === "responder") {
        router.push("/responder");
      } else if (data.role === "hospital_manager") {
        router.push("/hospital-admin");
      } else {
        router.push("/dashboard");
      }
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
      setLoading(false);
    }
  };

  const handleDemoSelect = (roleEmail: string) => {
    setEmail(roleEmail);
    setPassword("AdminPass123!");
    setShowMfa(false);
    handleLogin(undefined, { email: roleEmail, pass: "AdminPass123!" });
  };

  const demoAccounts = [
    { label: "Super Admin", email: "admin@sero.gov", desc: "ML Models & Logs Explorer" },
    { label: "Dispatcher", email: "dispatcher@sero.gov", desc: "Live MAP Routing & Alerts" },
    { label: "Hospital Admin", email: "hospital@sero.gov", desc: "ICU Bed Sensors & QR Scanner" },
    { label: "Field Responder", email: "responder@sero.gov", desc: "PWA Mobile Status HUD" }
  ];

  return (
    <div className="min-h-screen bg-[#070a13] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background radial glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-cyan-900/5 rounded-full blur-[150px] pointer-events-none"></div>

      <div className="w-full max-w-md glass-panel p-8 rounded-2xl border border-slate-800 shadow-2xl relative z-10">
        
        {/* Header Logo */}
        <div className="flex flex-col items-center gap-2 mb-8 text-center">
          <div className="w-12 h-12 bg-cyan-500 rounded-xl flex items-center justify-center border border-cyan-400 shadow-lg shadow-cyan-500/20">
            <ShieldAlert className="w-6 h-6 text-slate-900" />
          </div>
          <div>
            <h1 className="font-extrabold text-slate-100 text-xl tracking-tight leading-none mt-2">SERO OS</h1>
            <span className="text-[10px] text-cyan-400 font-bold uppercase tracking-wider">Command Operations Console</span>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-5 p-3.5 bg-red-950/40 border border-red-500/30 rounded-lg flex items-start gap-2.5 text-red-300 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Auth Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          {!showMfa ? (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">Operator Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@sero.gov"
                  required
                  className="w-full px-4 py-2.5 bg-slate-900/80 border border-slate-800 rounded-lg text-slate-100 placeholder-slate-650 focus:outline-none focus:border-cyan-500/60 focus:ring-1 focus:ring-cyan-500/30 text-sm transition-all"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">Console Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                  className="w-full px-4 py-2.5 bg-slate-900/80 border border-slate-800 rounded-lg text-slate-100 placeholder-slate-650 focus:outline-none focus:border-cyan-500/60 focus:ring-1 focus:ring-cyan-500/30 text-sm transition-all"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">TOTP Multi-factor Verification Code</label>
              <input
                type="text"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder="123456"
                required
                maxLength={6}
                className="w-full px-4 py-2.5 bg-slate-900/80 border border-slate-800 rounded-lg text-center tracking-[8px] font-bold text-lg text-cyan-400 focus:outline-none focus:border-cyan-500/65 text-sm transition-all"
              />
              <span className="block text-[10px] text-slate-500 text-center mt-1.5">Enter the 6-digit code from your authenticator app (Default code bypass: 123456)</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm rounded-lg shadow-lg shadow-cyan-500/15 flex items-center justify-center gap-1.5 transition-all disabled:opacity-50"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>Verify Credentials</span>
              </>
            )}
          </button>
        </form>

        {/* Demo Quick-Selectors */}
        <div className="mt-8 border-t border-slate-900/80 pt-6">
          <div className="text-center mb-4">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Demo Account Quick-Selectors</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {demoAccounts.map((account) => (
              <button
                key={account.label}
                onClick={() => handleDemoSelect(account.email)}
                className="p-2.5 bg-slate-900/40 hover:bg-slate-900/90 border border-slate-850 hover:border-slate-800 rounded-lg text-left transition-all"
              >
                <div className="text-[11px] font-bold text-slate-200">{account.label}</div>
                <div className="text-[9px] text-slate-500 truncate">{account.desc}</div>
              </button>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
