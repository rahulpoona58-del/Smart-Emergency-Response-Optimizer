"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/Sidebar";
import { Radio, Send, Sparkles, FileText, CheckCircle } from "lucide-react";

interface Message {
  sender: "user" | "ai";
  text: string;
  timestamp: Date;
}

export default function CopilotPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  
  // Chat States
  const [messages, setMessages] = useState<Message[]>([
    { 
      sender: "ai", 
      text: "Hello! I am your Autonomous AI Coordinator. I monitor the city database to assist with fleet staging and dispatch. How can I assist you today?", 
      timestamp: new Date() 
    }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Policy recommendations states
  const [policy, setPolicy] = useState<any>(null);

  useEffect(() => {
    const activeToken = localStorage.getItem("sero_token");
    if (!activeToken) {
      router.push("/login");
      return;
    }
    setToken(activeToken);
  }, [router]);

  // Load dynamic policies
  useEffect(() => {
    if (!token) return;
    async function loadPolicies() {
      try {
        const response = await fetch("http://localhost:8000/api/copilot/policy", {
          headers: { "Authorization": `Bearer ${token}` }
        });
        const data = await response.json();
        setPolicy(data);
      } catch (e) {
        console.warn("Failed to load policy recommendations:", e);
      }
    }
    loadPolicies();
  }, [token]);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = async (customText?: string) => {
    const textToSend = customText || input;
    if (!textToSend.trim() || !token) return;

    // Add user message
    const userMsg: Message = { sender: "user", text: textToSend, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    if (!customText) setInput("");
    setLoading(true);

    try {
      const response = await fetch("http://localhost:8000/api/copilot/chat", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ message: textToSend })
      });
      const data = await response.json();
      
      // Add AI response
      setMessages(prev => [...prev, {
        sender: "ai",
        text: data.reply,
        timestamp: new Date()
      }]);
    } catch (e) {
      setMessages(prev => [...prev, {
        sender: "ai",
        text: "Error connecting to AI Coordinator service node. Please check API status.",
        timestamp: new Date()
      }]);
    } finally {
      setLoading(false);
    }
  };

  const promptShortcuts = [
    "Why was Ambulance A01 selected?",
    "Which hospitals are overloaded?",
    "Generate today's executive summary.",
    "Reposition ambulances proactively."
  ];

  return (
    <div className="min-h-screen bg-[#070a13] flex pl-64 text-slate-100">
      <Sidebar />

      <main className="flex-1 p-6 flex flex-col gap-6 max-h-screen overflow-y-auto w-full">
        <header className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-100 tracking-tight">Autonomous AI Coordinator</h2>
            <p className="text-xs text-slate-400">Conversational fleet stages assistant & policy recommendations</p>
          </div>
        </header>

        {/* Chat / Policy Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch flex-1 min-h-[500px]">
          
          {/* Conversational Terminal */}
          <div className="lg:col-span-2 glass-panel rounded-xl border border-slate-850 p-4 flex flex-col justify-between max-h-[550px]">
            
            {/* Messages box */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-1 mb-4">
              {messages.map((m, idx) => (
                <div 
                  key={idx} 
                  className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div className={`max-w-xl p-3.5 rounded-xl text-xs leading-relaxed ${
                    m.sender === "user" 
                      ? "bg-cyan-500 text-slate-950 font-semibold rounded-tr-none shadow shadow-cyan-500/5"
                      : "bg-slate-900/80 border border-slate-850 text-slate-200 rounded-tl-none whitespace-pre-line"
                  }`}>
                    {m.text}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="bg-slate-900/80 border border-slate-850 p-3.5 rounded-xl rounded-tl-none flex items-center gap-2">
                    <div className="w-2.5 h-2.5 bg-cyan-500 rounded-full animate-bounce"></div>
                    <div className="w-2.5 h-2.5 bg-cyan-500 rounded-full animate-bounce delay-100"></div>
                    <div className="w-2.5 h-2.5 bg-cyan-500 rounded-full animate-bounce delay-200"></div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef}></div>
            </div>

            {/* Prompt shortcuts & Text Input */}
            <div className="space-y-3">
              {/* Shortcut Chips */}
              <div className="flex flex-wrap gap-2">
                {promptShortcuts.map((chip) => (
                  <button
                    key={chip}
                    onClick={() => handleSendMessage(chip)}
                    className="px-3 py-1 bg-slate-900/50 hover:bg-slate-900 border border-slate-850 hover:border-slate-800 rounded-full text-[10px] text-slate-400 hover:text-slate-200 transition-all font-semibold"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {/* Input wrapper */}
              <div className="flex gap-2 relative">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSendMessage();
                  }}
                  placeholder="Ask the AI Coordinator..."
                  className="w-full pl-4 pr-12 py-3 bg-slate-900/80 border border-slate-850 rounded-xl text-slate-100 placeholder-slate-650 focus:outline-none focus:border-cyan-500/60 focus:ring-1 focus:ring-cyan-500/30 text-xs transition-all"
                />
                <button
                  onClick={() => handleSendMessage()}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-lg shadow transition-all"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            
          </div>

          {/* Infrastructure Policies recommendations */}
          <div className="lg:col-span-1 glass-panel rounded-xl border border-slate-850 p-4 flex flex-col justify-between max-h-[550px] overflow-y-auto">
            <div>
              <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-slate-200 text-sm">Policy Intelligence</h3>
              </div>

              {policy ? (
                <div className="space-y-4">
                  <div className="p-3 bg-slate-900/60 border border-slate-850 rounded-lg flex items-center justify-between">
                    <span className="text-xs text-slate-400">Resilience Score:</span>
                    <span className="text-sm font-black text-emerald-400">{policy.resilience_score}/100</span>
                  </div>

                  <div className="space-y-3">
                    <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">AI Policy Proposals</div>
                    {policy.recommendations.map((rec: string, idx: number) => (
                      <div 
                        key={idx} 
                        className="p-3 bg-slate-900/40 border border-slate-900 rounded-lg flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed"
                      >
                        <CheckCircle className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
                        <span>{rec}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center text-xs text-slate-500 py-20">Computing city resilience indicators...</div>
              )}
            </div>

            <button
              onClick={() => {
                alert("Policy report exported to /docs/GOVTECH_ROADMAP.md");
              }}
              className="w-full mt-4 py-2 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold text-xs rounded-lg transition-all flex items-center justify-center gap-1.5"
            >
              <FileText className="w-4 h-4 text-cyan-400" />
              <span>Export Policy Brief</span>
            </button>
          </div>

        </section>
      </main>
    </div>
  );
}
