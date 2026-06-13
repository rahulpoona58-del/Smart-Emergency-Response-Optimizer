"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/Sidebar";
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  BarChart, Bar
} from "recharts";
import { Cpu, Database, Network, Play, ShieldAlert, Sparkles, CheckCircle2 } from "lucide-react";

export default function ResearchLabPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  
  // Navigation Tabs: 'ml', 'rl', 'fl'
  const [activeTab, setActiveTab] = useState<"ml" | "rl" | "fl">("ml");
  
  // ML States
  const [registry, setRegistry] = useState<any[]>([]);
  const [targetPred, setTargetPred] = useState("hotspot");
  const [modelType, setModelType] = useState("random_forest");
  const [estimators, setEstimators] = useState(50);
  const [depth, setDepth] = useState(5);
  const [training, setTraining] = useState(false);

  // RL States
  const [rlAlg, setRlAlg] = useState("DQN");
  const [episodes, setEpisodes] = useState(100);
  const [wTime, setWTime] = useState(0.5);
  const [wLoad, setWLoad] = useState(0.3);
  const [wCoverage, setWCoverage] = useState(0.2);
  const [rlHistory, setRlHistory] = useState<any[]>([]);
  const [rlTraining, setRlTraining] = useState(false);
  const [benchmarks, setBenchmarks] = useState<any[]>([]);

  // FL States
  const [flData, setFlData] = useState<any>(null);
  const [flRounds, setFlRounds] = useState(8);
  const [flRunning, setFlRunning] = useState(false);

  useEffect(() => {
    const activeToken = localStorage.getItem("sero_token");
    if (!activeToken) {
      router.push("/login");
      return;
    }
    setToken(activeToken);
  }, [router]);

  // Load ML Registry
  const loadRegistry = async () => {
    if (!token) return;
    try {
      const response = await fetch("http://localhost:8000/api/predict/registry", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      const data = await response.json();
      setRegistry(data);
    } catch (e) {
      console.warn("Failed to load registry:", e);
    }
  };

  useEffect(() => {
    if (token && activeTab === "ml") {
      loadRegistry();
    }
  }, [token, activeTab]);

  // Train custom ML Model
  const handleTrainML = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setTraining(true);
    try {
      const response = await fetch("http://localhost:8000/api/predict/train", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model_type: modelType,
          target_prediction: targetPred,
          hyperparameters: { n_estimators: estimators, max_depth: depth }
        })
      });
      const data = await response.json();
      if (data.success) {
        alert(`Model trained successfully. Registered as version ${data.version}.`);
        loadRegistry();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setTraining(false);
    }
  };

  // Deploy / Activate ML Model
  const handleDeployModel = async (id: number) => {
    if (!token) return;
    try {
      const response = await fetch(`http://localhost:8000/api/predict/activate?model_id=${id}`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        loadRegistry();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Run RL Experiment training
  const handleTrainRL = async () => {
    if (!token) return;
    setRlTraining(true);
    try {
      const response = await fetch("http://localhost:8000/api/predict/rl/train", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          algorithm: rlAlg,
          episodes,
          w_time: wTime,
          w_load: wLoad,
          w_coverage: wCoverage
        })
      });
      const data = await response.json();
      
      // Map rewards array to chart format: { episode: idx, reward: val }
      const chartData = data.convergence_history.map((val: number, idx: number) => ({
        episode: idx + 1,
        reward: val
      }));
      setRlHistory(chartData);

      // Load benchmark comparisons
      const benchRes = await fetch("http://localhost:8000/api/predict/rl/benchmark", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      const benchData = await benchRes.json();
      setBenchmarks(benchData.heuristics);

    } catch (e) {
      console.error(e);
    } finally {
      setRlTraining(false);
    }
  };

  // Run Federated Learning Simulation
  const handleRunFL = async () => {
    if (!token) return;
    setFlRunning(true);
    try {
      const response = await fetch(`http://localhost:8000/api/predict/fl/status?rounds=${flRounds}`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      const data = await response.json();
      setFlData(data);
    } catch (e) {
      console.error(e);
    } finally {
      setFlRunning(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070a13] flex pl-64 text-slate-100">
      <Sidebar />

      <main className="flex-1 p-6 flex flex-col gap-6 max-h-screen overflow-y-auto w-full">
        <header className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-100 tracking-tight">AI & ML Research Lab</h2>
            <p className="text-xs text-slate-400">Hyperparameter tuning, Reinforcement Learning agents, and Federated aggregates</p>
          </div>
        </header>

        {/* Tab Selection */}
        <div className="flex border-b border-slate-900 gap-4">
          <button
            onClick={() => setActiveTab("ml")}
            className={`pb-2.5 text-sm font-bold border-b-2 transition-all ${
              activeTab === "ml" ? "border-cyan-400 text-cyan-400" : "border-transparent text-slate-500 hover:text-slate-350"
            }`}
          >
            Model Registry (ML)
          </button>
          <button
            onClick={() => setActiveTab("rl")}
            className={`pb-2.5 text-sm font-bold border-b-2 transition-all ${
              activeTab === "rl" ? "border-cyan-400 text-cyan-400" : "border-transparent text-slate-500 hover:text-slate-350"
            }`}
          >
            Reinforcement Learning
          </button>
          <button
            onClick={() => setActiveTab("fl")}
            className={`pb-2.5 text-sm font-bold border-b-2 transition-all ${
              activeTab === "fl" ? "border-cyan-400 text-cyan-400" : "border-transparent text-slate-500 hover:text-slate-350"
            }`}
          >
            Federated Learning Framework
          </button>
        </div>

        {/* ==========================================
            ML Tab Contents
            ========================================== */}
        {activeTab === "ml" && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            
            {/* Form Tuning */}
            <div className="lg:col-span-1 glass-panel p-5 rounded-xl border border-slate-850">
              <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-2">
                <Database className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-slate-200 text-sm">Hyperparameter Tuning</h3>
              </div>
              <form onSubmit={handleTrainML} className="space-y-4 text-xs">
                <div>
                  <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Target Task</label>
                  <select
                    value={targetPred}
                    onChange={(e) => setTargetPred(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-slate-100 font-semibold focus:outline-none"
                  >
                    <option value="hotspot">Incident Hotspots Classification</option>
                    <option value="demand">Ambulance Demand Forecast</option>
                    <option value="hospital_load">Hospital Overcrowd sigmoids</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Algorithm</label>
                  <select
                    value={modelType}
                    onChange={(e) => setModelType(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-slate-100 font-semibold focus:outline-none"
                  >
                    <option value="random_forest">Random Forest Classifier</option>
                    <option value="gradient_boosting">Gradient Boosting Regressor</option>
                    <option value="logistic_regression">Logistic Regression</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Estimators: {estimators}</label>
                  <input
                    type="range"
                    min={10}
                    max={200}
                    value={estimators}
                    onChange={(e) => setEstimators(parseInt(e.target.value))}
                    className="w-full accent-cyan-500 bg-slate-900 rounded-lg appearance-none h-1.5 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Max Depth: {depth}</label>
                  <input
                    type="range"
                    min={2}
                    max={15}
                    value={depth}
                    onChange={(e) => setDepth(parseInt(e.target.value))}
                    className="w-full accent-cyan-500 bg-slate-900 rounded-lg appearance-none h-1.5 cursor-pointer"
                  />
                </div>
                <button
                  type="submit"
                  disabled={training}
                  className="w-full py-2.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-lg transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {training ? "Fitting decision tree estimators..." : "Fit Model Weights"}
                </button>
              </form>
            </div>

            {/* Model Registry List */}
            <div className="lg:col-span-2 glass-panel p-5 rounded-xl border border-slate-850 overflow-x-auto">
              <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-slate-200 text-sm">Model Registry</h3>
              </div>
              <table className="w-full text-xs text-left border-collapse min-w-[500px]">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2">Version</th>
                    <th>Algorithm</th>
                    <th>Target</th>
                    <th>Accuracy / F1</th>
                    <th>Status</th>
                    <th>Deploy</th>
                  </tr>
                </thead>
                <tbody>
                  {registry.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-10 text-slate-500">No custom models trained yet. Using system defaults.</td>
                    </tr>
                  ) : (
                    registry.map((m) => (
                      <tr key={m.id} className="border-b border-slate-900 text-slate-300">
                        <td className="py-2.5 font-mono text-cyan-400">v_ml_{m.id}</td>
                        <td className="capitalize">{m.model_type.replace("_", " ")}</td>
                        <td className="capitalize">{m.target.replace("_", " ")}</td>
                        <td>
                          Acc: {m.metrics.accuracy || "N/A"} &bull; F1: {m.metrics.f1_score || "N/A"}
                        </td>
                        <td>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                            m.is_active ? 'bg-emerald-950 text-emerald-400 border border-emerald-900' : 'bg-slate-900 text-slate-500 border border-slate-800'
                          }`}>
                            {m.is_active ? "active" : "standby"}
                          </span>
                        </td>
                        <td>
                          {!m.is_active && (
                            <button
                              onClick={() => handleDeployModel(m.id)}
                              className="px-2.5 py-1 bg-slate-900 hover:bg-slate-850 text-[10px] font-bold border border-slate-800 text-slate-300 rounded transition-all"
                            >
                              Activate
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ==========================================
            RL Tab Contents
            ========================================== */}
        {activeTab === "rl" && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            
            {/* RL Environment Parameters */}
            <div className="lg:col-span-1 glass-panel p-5 rounded-xl border border-slate-850 space-y-4">
              <div className="flex items-center gap-2 mb-2 border-b border-slate-800 pb-2">
                <Cpu className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-slate-200 text-sm">Reward Customizer</h3>
              </div>
              <div className="text-xs space-y-4">
                <div>
                  <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">RL Agent Algorithm</label>
                  <select
                    value={rlAlg}
                    onChange={(e) => setRlAlg(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-slate-100 font-semibold focus:outline-none"
                  >
                    <option value="DQN">Deep Q Network (MLP DQN)</option>
                    <option value="Q-Learning">Tabular Q-Learning</option>
                    <option value="PPO">Proximal Policy Optimization (PPO)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Episodes: {episodes}</label>
                  <input
                    type="range"
                    min={50}
                    max={300}
                    step={50}
                    value={episodes}
                    onChange={(e) => setEpisodes(parseInt(e.target.value))}
                    className="w-full accent-cyan-500 bg-slate-900 rounded-lg appearance-none h-1.5 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Response Time Weight (W_time): {wTime}</label>
                  <input
                    type="range"
                    min={0.0}
                    max={1.0}
                    step={0.1}
                    value={wTime}
                    onChange={(e) => setWTime(parseFloat(e.target.value))}
                    className="w-full accent-cyan-500 bg-slate-900 rounded-lg appearance-none h-1.5 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Hospital Occupancy Weight (W_load): {wLoad}</label>
                  <input
                    type="range"
                    min={0.0}
                    max={1.0}
                    step={0.1}
                    value={wLoad}
                    onChange={(e) => setWLoad(parseFloat(e.target.value))}
                    className="w-full accent-cyan-500 bg-slate-900 rounded-lg appearance-none h-1.5 cursor-pointer"
                  />
                </div>
                <button
                  onClick={handleTrainRL}
                  disabled={rlTraining}
                  className="w-full py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Play className="w-4 h-4 fill-slate-950" />
                  <span>{rlTraining ? "Calculating episode trajectories..." : "Train RL Agent"}</span>
                </button>
              </div>
            </div>

            {/* Convergence Chart & Benchmark Comparisons */}
            <div className="lg:col-span-2 space-y-6">
              {/* Convergence history chart */}
              <div className="glass-panel p-5 rounded-xl border border-slate-850">
                <h3 className="font-bold text-slate-200 text-sm mb-4 border-b border-slate-800 pb-2">Training Convergence Curve</h3>
                {rlHistory.length === 0 ? (
                  <div className="h-48 flex items-center justify-center text-xs text-slate-500 font-medium">Click "Train RL Agent" to generate convergence reward chart.</div>
                ) : (
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={rlHistory}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                        <XAxis dataKey="episode" stroke="#475569" fontSize={10} />
                        <YAxis stroke="#475569" fontSize={10} />
                        <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b' }} />
                        <Line type="monotone" dataKey="reward" stroke="#06b6d4" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Benchmarking Comparison table */}
              {benchmarks.length > 0 && (
                <div className="glass-panel p-5 rounded-xl border border-slate-850">
                  <h3 className="font-bold text-slate-200 text-sm mb-4 border-b border-slate-800 pb-2">Heuristic Benchmark Comparison</h3>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={benchmarks}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                        <XAxis dataKey="name" stroke="#475569" fontSize={10} />
                        <YAxis stroke="#475569" fontSize={10} />
                        <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b' }} />
                        <Legend wrapperStyle={{ fontSize: 10 }} />
                        <Bar dataKey="avg_response_time" fill="#3b82f6" name="Avg Response Time (min)" />
                        <Bar dataKey="efficiency_score" fill="#10b981" name="Overall Efficiency (%)" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>

          </section>
        )}

        {/* ==========================================
            Federated Learning Tab Contents
            ========================================== */}
        {activeTab === "fl" && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            
            {/* Federated Controls */}
            <div className="lg:col-span-1 glass-panel p-5 rounded-xl border border-slate-850 space-y-4 text-xs">
              <div className="flex items-center gap-2 mb-2 border-b border-slate-800 pb-2">
                <Network className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-slate-200 text-sm">Federation Controller</h3>
              </div>
              <p className="text-slate-400 leading-relaxed">
                Aggregates model weights across New York, London, and Paris hubs using privacy-preserving gradients sharing.
              </p>
              <div>
                <label className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Communication Rounds: {flRounds}</label>
                <input
                  type="range"
                  min={5}
                  max={20}
                  step={1}
                  value={flRounds}
                  onChange={(e) => setFlRounds(parseInt(e.target.value))}
                  className="w-full accent-cyan-500 bg-slate-900 rounded-lg appearance-none h-1.5 cursor-pointer"
                />
              </div>
              <button
                onClick={handleRunFL}
                disabled={flRunning}
                className="w-full py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <span>{flRunning ? "Executing FedAvg loops..." : "Execute Federated Sync"}</span>
              </button>

              {flData && (
                <div className="space-y-3 pt-4 border-t border-slate-850">
                  <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Privacy Checklist</div>
                  {flData.privacy_benefits.map((b: string, idx: number) => (
                    <div key={idx} className="flex gap-2 text-[10px] text-slate-300">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{b}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Convergence Chart Comparison */}
            <div className="lg:col-span-2 glass-panel p-5 rounded-xl border border-slate-850">
              <h3 className="font-bold text-slate-200 text-sm mb-4 border-b border-slate-800 pb-2">Global Accuracy Convergence</h3>
              {!flData ? (
                <div className="h-56 flex items-center justify-center text-xs text-slate-500 font-medium">Click "Execute Federated Sync" to display accuracy comparison chart.</div>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={flData.convergence.rounds.map((r: number, idx: number) => ({
                      round: r,
                      federated: flData.convergence.federated_accuracy[idx] * 100,
                      centralized: flData.convergence.centralized_accuracy[idx] * 100
                    }))}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="round" stroke="#475569" fontSize={10} name="Round" />
                      <YAxis stroke="#475569" fontSize={10} />
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b' }} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Line type="monotone" dataKey="federated" stroke="#8b5cf6" name="Federated Accuracy (%)" strokeWidth={2} />
                      <Line type="monotone" dataKey="centralized" stroke="#06b6d4" name="Centralized Accuracy (%)" strokeWidth={2} strokeDasharray="4 4" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

          </section>
        )}

      </main>
    </div>
  );
}
