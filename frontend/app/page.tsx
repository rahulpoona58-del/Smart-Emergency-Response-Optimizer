"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { 
  ShieldAlert, Activity, Cpu, Layers, Radio, Sparkles, ArrowRight, ShieldCheck, Zap 
} from "lucide-react";

export default function LandingPage() {
  const features = [
    { name: "Multi-Agent AI Dispatch", desc: "Co-optimizes ambulance and drone dispatch using dynamic cost calculations.", icon: Sparkles },
    { name: "Digital Twin Engine", desc: "2D/3D visual map layering displaying live weather overlays and closures.", icon: Layers },
    { name: "Reinforcement Learning Lab", desc: "Tabular Q-learning and DQN model testing environments.", icon: Cpu },
    { name: "SaaS Multi-Tenancy", desc: "Isolated databases, user permissions, custom white-label styles.", icon: ShieldCheck },
    { name: "Drone AED Delivery", desc: "Linear path airspace routing with range and battery tracking.", icon: Zap },
    { name: "Operations Analytics", desc: "Custom report compilers, PDF exports, and GDPR audit loggers.", icon: Activity }
  ];

  return (
    <div className="min-h-screen bg-[#070a13] text-slate-100 relative overflow-hidden flex flex-col justify-between">
      {/* Decorative background glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-cyan-900/10 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-violet-900/10 rounded-full blur-[120px] pointer-events-none"></div>

      {/* Navigation Header */}
      <header className="w-full max-w-7xl mx-auto px-6 py-5 flex items-center justify-between border-b border-slate-900/80 z-20">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-cyan-500 rounded-lg flex items-center justify-center border border-cyan-400 shadow-lg shadow-cyan-500/20">
            <ShieldAlert className="w-5 h-5 text-slate-900" />
          </div>
          <div>
            <h1 className="font-extrabold text-slate-100 text-lg tracking-tight leading-none">SERO</h1>
            <span className="text-[10px] text-cyan-400 font-bold uppercase tracking-wider">Smart City Operating System</span>
          </div>
        </div>
        <Link 
          href="/login" 
          className="px-5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm shadow-lg shadow-cyan-500/15 flex items-center gap-1.5 transition-all"
        >
          <span>Launch SOC Console</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </header>

      {/* Hero Section */}
      <main className="max-w-7xl mx-auto px-6 py-20 flex flex-col items-center text-center z-10">
        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-4 px-3 py-1 bg-cyan-950/40 rounded-full border border-cyan-500/20 text-cyan-400 text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Next-Generation Command & Control</span>
        </motion.div>
        
        <motion.h2 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-4xl md:text-6xl font-extrabold tracking-tight leading-[1.1] max-w-4xl text-slate-100 mb-6"
        >
          Optimize Emergency Response Times with <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-violet-400">Autonomous AI</span>
        </motion.h2>
        
        <motion.p 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-slate-400 text-base md:text-lg max-w-2xl mb-10 leading-relaxed"
        >
          Simulate, coordinate, and dispatch ambulance fleets and drone swarms through real-time traffic grids, digital twin replays, and Reinforcement Learning benchmarks.
        </motion.p>

        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="flex items-center gap-4 mb-20"
        >
          <Link 
            href="/login" 
            className="px-8 py-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-base shadow-lg shadow-cyan-500/20 transition-all"
          >
            Launch Command OS
          </Link>
          <a 
            href="#architecture" 
            className="px-8 py-3 rounded-lg bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 font-semibold text-base transition-all"
          >
            Review Specs
          </a>
        </motion.div>

        {/* Feature Grid */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full mb-28">
          {features.map((f, idx) => (
            <motion.div
              key={f.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              className="glass-card p-6 rounded-xl text-left border border-slate-800"
            >
              <div className="w-10 h-10 bg-slate-900 border border-slate-800 rounded-lg flex items-center justify-center text-cyan-400 mb-4 shadow-md">
                <f.icon className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-100 text-base mb-2">{f.name}</h3>
              <p className="text-slate-400 text-sm leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </section>

        {/* Architecture Section */}
        <section id="architecture" className="w-full border-t border-slate-900/60 pt-20 mb-20 text-left">
          <div className="max-w-3xl mb-12">
            <h2 className="text-3xl font-extrabold text-slate-100 mb-3">Technical Architecture & Topology</h2>
            <p className="text-slate-400 text-sm leading-relaxed">
              SERO combines microservice layers (FastAPI + Next.js PWA) with hybrid cache fallbacks and scikit-learn training pipelines. 
            </p>
          </div>
          <div className="w-full bg-slate-950 p-6 rounded-xl border border-slate-900 font-mono text-xs text-slate-300 overflow-x-auto">
            <div className="min-w-[600px] space-y-2">
              <div className="text-cyan-400">// Unified Client Request Lifecycle //</div>
              <div>[Client PWA Browser] &rarr; (SSL HTTPS / WSS) &rarr; [FastAPI Routing Gateway]</div>
              <div className="pl-6 border-l-2 border-slate-800 space-y-1">
                <div>&bull; rate_limiting_middleware (checks Redis Token Bucket)</div>
                <div>&bull; auth_service (validates User JWT Session)</div>
              </div>
              <div>[Services Coordination]</div>
              <div className="pl-6 border-l-2 border-slate-800 space-y-1">
                <div>&bull; dispatch_service &larr; computes A* grid paths around Road closures</div>
                <div>&bull; rl_service &larr; evaluates custom reward policies via local Q-table / DQN</div>
                <div>&bull; data_pipeline &larr; runs Isolation Forest schema anomaly filters on Raw CSVs</div>
              </div>
              <div>[Storage Layer]</div>
              <div className="pl-6 border-l-2 border-slate-800 space-y-1">
                <div>&bull; PostgreSQL (relational fleets state) &rarr; FALLBACK: local SQLite (sero.db)</div>
                <div>&bull; MongoDB (unstructured audit logs) &rarr; FALLBACK: local JSON (logs_db.json)</div>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing Tiers Section */}
        <section className="w-full border-t border-slate-900/60 pt-20 text-left mb-10">
          <h2 className="text-3xl font-extrabold text-slate-100 mb-8 text-center">Flexible Organization Licensing</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full">
            {/* Basic Plan */}
            <div className="glass-panel p-8 rounded-xl border border-slate-800 flex flex-col justify-between">
              <div>
                <h3 className="font-extrabold text-xl text-slate-100 mb-1">Basic Responder</h3>
                <p className="text-xs text-slate-400 mb-4">For small town response staging.</p>
                <div className="text-3xl font-extrabold text-slate-100 mb-6">$199<span className="text-xs font-semibold text-slate-400"> / month</span></div>
                <ul className="space-y-2.5 text-slate-300 text-sm mb-8">
                  <li>&bull; Scopes up to **5 Ambulances**</li>
                  <li>&bull; Max **2 AED Drones**</li>
                  <li>&bull; Limit: 500 incidents monthly</li>
                  <li className="text-slate-500 line-through">&bull; White-label CSS themes</li>
                </ul>
              </div>
              <Link href="/login" className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-850 border border-slate-800 text-center font-bold text-sm text-slate-300">Onboard Basic</Link>
            </div>

            {/* Premium Plan */}
            <div className="glass-panel p-8 rounded-xl border-glow-accent flex flex-col justify-between relative">
              <div className="absolute top-0 right-8 transform -translate-y-1/2 bg-cyan-500 text-slate-950 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded">Popular</div>
              <div>
                <h3 className="font-extrabold text-xl text-slate-100 mb-1">Premium Fleet</h3>
                <p className="text-xs text-slate-400 mb-4">For municipal city departments.</p>
                <div className="text-3xl font-extrabold text-slate-100 mb-6">$899<span className="text-xs font-semibold text-slate-400"> / month</span></div>
                <ul className="space-y-2.5 text-slate-300 text-sm mb-8">
                  <li>&bull; Scopes up to **50 Ambulances**</li>
                  <li>&bull; Max **20 AED Drones**</li>
                  <li>&bull; Limit: 5000 incidents monthly</li>
                  <li>&bull; Injects custom branding logo & colors</li>
                </ul>
              </div>
              <Link href="/login" className="w-full py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-center font-bold text-sm text-slate-950">Onboard Premium</Link>
            </div>

            {/* Enterprise Plan */}
            <div className="glass-panel p-8 rounded-xl border border-slate-800 flex flex-col justify-between">
              <div>
                <h3 className="font-extrabold text-xl text-slate-100 mb-1">Enterprise Grid</h3>
                <p className="text-xs text-slate-400 mb-4">For state disaster authorities.</p>
                <div className="text-3xl font-extrabold text-slate-100 mb-6">$2,499<span className="text-xs font-semibold text-slate-400"> / month</span></div>
                <ul className="space-y-2.5 text-slate-300 text-sm mb-8">
                  <li>&bull; Scopes **Unlimited** fleets</li>
                  <li>&bull; Dedicated ML Model Registry</li>
                  <li>&bull; Federated nodes parameters aggregation</li>
                  <li>&bull; 99.9% uptime SLA guarantee</li>
                </ul>
              </div>
              <Link href="/login" className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-850 border border-slate-800 text-center font-bold text-sm text-slate-300">Onboard Enterprise</Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-slate-900/40 py-6 text-center text-xs text-slate-600 z-10 max-w-7xl mx-auto px-6">
        &copy; {new Date().getFullYear()} SERO Command Platform. Developed for smart city operations research portfolios.
      </footer>
    </div>
  );
}
