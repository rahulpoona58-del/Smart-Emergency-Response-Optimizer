"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { 
  ShieldAlert, Activity, Cpu, Layers, Radio, Database, 
  BarChart3, ShieldCheck, LogOut, Navigation, CreditCard, Award
} from "lucide-react";

interface SidebarProps {
  tenantName?: string;
  primaryColor?: string;
}

export function Sidebar({ tenantName = "Global Resiliency", primaryColor }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    // Read JWT claims from localStorage
    const token = localStorage.getItem("sero_token");
    if (token) {
      try {
        const parts = token.split(".");
        if (parts.length === 3) {
          const payload = JSON.parse(atob(parts[1]));
          setRole(payload.role || "analyst");
        }
      } catch (e) {
        console.warn("Failed to parse token payload in sidebar:", e);
      }
    }
  }, [pathname]);

  const navItems = [
    { name: "Command SOC", href: "/dashboard", icon: Activity, roles: ["superadmin", "orgadmin", "dispatcher", "hospital_manager", "analyst"] },
    { name: "Digital Twin", href: "/digital-twin", icon: Layers, roles: ["superadmin", "orgadmin", "dispatcher"] },
    { name: "AI Coordinator", href: "/copilot", icon: Radio, roles: ["superadmin", "orgadmin", "dispatcher", "analyst"] },
    { name: "Research Lab", href: "/research-lab", icon: Cpu, roles: ["superadmin", "orgadmin", "analyst"] },
    { name: "Drone Squad", href: "/drones", icon: Navigation, roles: ["superadmin", "orgadmin", "dispatcher"] },
    { name: "Data Warehouse", href: "/data-lab", icon: Database, roles: ["superadmin", "orgadmin", "analyst"] },
    { name: "BI Analytics", href: "/bi-analytics", icon: BarChart3, roles: ["superadmin", "orgadmin", "analyst", "hospital_manager"] },
    { name: "Security Center", href: "/security", icon: ShieldCheck, roles: ["superadmin", "orgadmin"] },
    { name: "Billing & Plans", href: "/billing", icon: CreditCard, roles: ["orgadmin"] },
  ];

  const handleLogout = () => {
    localStorage.removeItem("sero_token");
    router.push("/login");
  };

  return (
    <aside className="w-64 h-screen fixed left-0 top-0 glass-panel flex flex-col justify-between p-4 border-r border-slate-800 z-50">
      <div>
        {/* App Logo */}
        <div className="flex items-center gap-3 mb-8 px-2">
          <div className="w-9 h-9 bg-cyan-500 rounded-lg flex items-center justify-center border border-cyan-400 shadow-lg shadow-cyan-500/20">
            <ShieldAlert className="w-5 h-5 text-slate-900" />
          </div>
          <div>
            <h1 className="font-bold text-slate-100 text-lg tracking-tight leading-none">SERO</h1>
            <span className="text-[10px] text-cyan-400 font-semibold uppercase tracking-wider">{tenantName}</span>
          </div>
        </div>

        {/* User Role Tag */}
        {role && (
          <div className="mb-6 px-3 py-2 bg-slate-900/60 rounded-md border border-slate-800 flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-medium">Active Operator:</span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 bg-cyan-950/40 px-1.5 py-0.5 rounded border border-cyan-900">
              {role}
            </span>
          </div>
        )}

        {/* Navigation links */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            // Filter nav items by role
            if (role && !item.roles.includes(role)) return null;

            const isActive = pathname === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive 
                    ? "bg-cyan-500/10 text-cyan-400 border-l-2 border-cyan-400" 
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-850"
                }`}
              >
                <item.icon className={`w-4 h-4 ${isActive ? "text-cyan-400" : "text-slate-400"}`} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div>
        {/* Onboarding Presentation Quick Link */}
        <Link 
          href="/" 
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-850 mb-2"
        >
          <Award className="w-4 h-4 text-amber-500" />
          <span>Pitch Showcase</span>
        </Link>
        
        {/* Logout */}
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all"
        >
          <LogOut className="w-4 h-4" />
          <span>Exit command</span>
        </button>
      </div>
    </aside>
  );
}
