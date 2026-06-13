"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

// Dynamically import map component disabling server side rendering
const MapComponentLazy = dynamic(() => import("./MapComponent"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-slate-950 flex items-center justify-center border border-slate-800 rounded-xl">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
        <span className="text-slate-400 text-sm font-semibold tracking-wide">Syncing GIS digital twin coordinates...</span>
      </div>
    </div>
  )
});

interface MapWrapperProps {
  centerLat: float;
  centerLng: float;
  incidents?: any[];
  ambulances?: any[];
  hospitals?: any[];
  drones?: any[];
  activeRoute?: any[];
  droneRoute?: any[];
  disasterPolygons?: any[];
  isSatellite?: boolean;
}

export function MapWrapper(props: MapWrapperProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="w-full h-full bg-slate-950 flex items-center justify-center border border-slate-800 rounded-xl">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-slate-400 text-sm font-semibold tracking-wide">Initializing Map Canvas...</span>
        </div>
      </div>
    );
  }

  return <MapComponentLazy {...props} />;
}
