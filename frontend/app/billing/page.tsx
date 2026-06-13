"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Sidebar } from "@/components/Sidebar";
import { CreditCard, Check, ShieldCheck, AlertCircle, FileText } from "lucide-react";

function BillingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [token, setToken] = useState<string | null>(null);

  // Billing States
  const [tier, setTier] = useState("basic");
  const [invoices, setInvoices] = useState<any[]>([]);
  const [quota, setQuota] = useState({ active: 2, max: 5 }); // default Basic
  const [upgrading, setUpgrading] = useState<string | null>(null);

  useEffect(() => {
    const activeToken = localStorage.getItem("sero_token");
    if (!activeToken) {
      router.push("/login");
      return;
    }
    setToken(activeToken);
  }, [router]);

  // Handle Checkout success callback verifying session
  const verifySession = useCallback(async (sessionId: string) => {
    if (!token) return;
    try {
      const response = await fetch(`http://localhost:8000/api/billing/confirm?session_id=${sessionId}`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}` }
      });
      const data = await response.json();
      if (response.ok && data.success) {
        alert("Payment Confirmed. Subscription upgraded.");
        setTier(data.subscription_tier);
        loadBillingDetails();
      }
    } catch (e) {
      console.error(e);
    }
  }, [token]);

  useEffect(() => {
    const sessionId = searchParams.get("session_id");
    const status = searchParams.get("status");
    if (token && sessionId && status === "success") {
      verifySession(sessionId);
      // Clean url parameters
      router.replace("/billing");
    }
  }, [token, searchParams, verifySession, router]);

  // Load Billing details
  const loadBillingDetails = useCallback(async () => {
    if (!token) return;
    try {
      const headers = { "Authorization": `Bearer ${token}` };
      
      // Load Invoices
      const invRes = await fetch("http://localhost:8000/api/billing/invoices", { headers });
      setInvoices(await invRes.json());

      // Fetch quota details by running a mock recommend dispatch call
      const recRes = await fetch("http://localhost:8000/api/dispatch/recommend?incident_id=1", { 
        method: "POST",
        headers 
      });
      const recData = await recRes.json();
      if (recData.quota_status) {
        setQuota(recData.quota_status);
      }
    } catch (e) {
      console.warn("Failed to retrieve invoice/quota detail logs:", e);
    }
  }, [token]);

  useEffect(() => {
    loadBillingDetails();
  }, [loadBillingDetails]);

  // Trigger Stripe checkout mock
  const handleUpgrade = async (targetTier: string) => {
    if (!token) return;
    setUpgrading(targetTier);
    try {
      const response = await fetch(`http://localhost:8000/api/billing/upgrade?tier=${targetTier}`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}` }
      });
      const data = await response.json();
      if (response.ok && data.checkout_url) {
        // Redirect to mock checkout url
        router.push(data.checkout_url);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setUpgrading(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#070a13] flex pl-64 text-slate-100">
      <Sidebar />

      <main className="flex-1 p-6 flex flex-col gap-6 max-h-screen overflow-y-auto w-full">
        <header className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-100 tracking-tight">Billing & Subscriptions</h2>
            <p className="text-xs text-slate-400">Manage payment profiles, license plans limits, and stripe logs</p>
          </div>
        </header>

        {/* Quota Indicators */}
        <section className="glass-panel p-5 rounded-xl border border-slate-850">
          <h3 className="font-bold text-slate-200 text-sm mb-4 border-b border-slate-800 pb-2">Active Fleet Limits</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div>
              <p className="text-xs text-slate-400 leading-relaxed mb-4">
                Your current subscription scopes up to **{quota.max} ambulances** staged in the city pools. 
                Upgrade to Premium to scale capacity limit size.
              </p>
              <div className="flex justify-between items-center text-xs mb-1.5">
                <span className="text-slate-400 font-semibold">Ambulances Staged Quota:</span>
                <span className="font-bold text-slate-200">{quota.active} / {quota.max} units used</span>
              </div>
              <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-850">
                <div className="bg-cyan-500 h-full" style={{ width: `${(quota.active / quota.max) * 100}%` }}></div>
              </div>
            </div>

            <div className="p-4 bg-slate-900/40 rounded-lg border border-slate-900 flex items-start gap-2.5 text-xs text-slate-400 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
              <span>When the staged fleet limit is reached, dispatcher allocation recommendations are restricted to regional backup pools.</span>
            </div>
          </div>
        </section>

        {/* Upgrades Plan Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          
          {/* Premium Plan Upgrade box */}
          <div className="glass-panel p-5 rounded-xl border border-slate-850 flex flex-col justify-between h-[300px]">
            <div>
              <h4 className="font-extrabold text-slate-200 text-base mb-1">Upgrade to Premium</h4>
              <div className="text-2xl font-black text-cyan-400 mb-4">$899.00 <span className="text-xs font-semibold text-slate-500">/ month</span></div>
              <ul className="space-y-2 text-xs text-slate-350">
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-emerald-400" /> Unlock up to 50 ambulances</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-emerald-400" /> Dynamic CSS branding themes</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-emerald-400" /> Swarm intelligence simulation toggle</li>
              </ul>
            </div>
            <button
              onClick={() => handleUpgrade("premium")}
              disabled={upgrading !== null || tier === "premium" || tier === "enterprise"}
              className="w-full py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-lg transition-all disabled:opacity-50"
            >
              {upgrading === "premium" ? "Loading payment session..." : tier === "premium" ? "Active License" : "Upgrade Plan"}
            </button>
          </div>

          {/* Invoice logs list */}
          <div className="glass-panel p-5 rounded-xl border border-slate-850 h-[300px] flex flex-col justify-between">
            <div>
              <h4 className="font-bold text-slate-200 text-sm mb-4 border-b border-slate-800 pb-2">Billing Receipts History</h4>
              <div className="space-y-3 overflow-y-auto max-h-[190px] pr-1">
                {invoices.length === 0 ? (
                  <div className="text-center text-xs text-slate-500 py-10">No invoices generated yet.</div>
                ) : (
                  invoices.map((inv) => (
                    <div 
                      key={inv.invoice_no} 
                      className="p-3 bg-slate-900/40 border border-slate-900 rounded-xl flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-slate-500" />
                        <div>
                          <div className="font-bold text-slate-200">{inv.invoice_no}</div>
                          <div className="text-[10px] text-slate-500">{inv.date}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-slate-300">{inv.amount}</span>
                        <span className="text-[9px] font-extrabold uppercase bg-emerald-950 text-emerald-400 border border-emerald-900 px-1.5 py-0.5 rounded">
                          {inv.status}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

        </section>
      </main>
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    }>
      <BillingContent />
    </Suspense>
  );
}
