"use client";

import { useEffect, useState } from "react";
import { 
  MapContainer, TileLayer, Marker, Popup, Polyline, Polygon, Circle, useMap 
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix Leaflet missing icon marker issues using custom glowing SVGs
const createGlowingIcon = (color: string, isPulse: boolean = false) => {
  const pulseClass = isPulse ? "radar-glow" : "";
  return L.divIcon({
    className: `custom-div-icon ${pulseClass}`,
    html: `
      <div class="w-6 h-6 rounded-full flex items-center justify-center border border-white/20 shadow-lg" style="background-color: ${color}; box-shadow: 0 0 10px ${color}">
        <div class="w-2.5 h-2.5 bg-white rounded-full"></div>
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  });
};

const ambulanceIcon = (status: string) => {
  const color = status === "available" ? "#10b981" : "#06b6d4"; // Green if idle, Blue if busy
  return L.divIcon({
    className: "custom-div-icon",
    html: `
      <div class="w-7 h-7 rounded-lg flex items-center justify-center border border-white/30 text-white font-bold" style="background-color: ${color}; box-shadow: 0 0 8px ${color}">
        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <rect x="1" y="3" width="15" height="13"></rect>
          <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon>
          <circle cx="5.5" cy="18.5" r="2.5"></circle>
          <circle cx="18.5" cy="18.5" r="2.5"></circle>
        </svg>
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14]
  });
};

const droneIcon = () => {
  return L.divIcon({
    className: "custom-div-icon",
    html: `
      <div class="w-7 h-7 rounded-full bg-violet-600 flex items-center justify-center border border-violet-400 text-white" style="box-shadow: 0 0 8px #8b5cf6">
        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M2 22h20"></path>
          <path d="M12 2v20"></path>
          <path d="M12 2a4 4 0 0 1 4 4v2a4 4 0 0 1-4 4"></path>
          <circle cx="12" cy="6" r="2"></circle>
        </svg>
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14]
  });
};

const hospitalIcon = () => {
  return L.divIcon({
    className: "custom-div-icon",
    html: `
      <div class="w-8 h-8 rounded-lg bg-rose-600 flex items-center justify-center border border-rose-400 text-white font-bold" style="box-shadow: 0 0 10px #f43f5e">
        <span>H</span>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16]
  });
};

// Map center updates helper
function RecenterMap({ lat, lng }: { lat: float; lng: float }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom());
  }, [lat, lng, map]);
  return null;
}

interface MapComponentProps {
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

export default function MapComponent({
  centerLat,
  centerLng,
  incidents = [],
  ambulances = [],
  hospitals = [],
  drones = [],
  activeRoute = [],
  droneRoute = [],
  disasterPolygons = [],
  isSatellite = false
}: MapComponentProps) {
  
  // Custom dark stylesheet layer or satellite layer
  const tileUrl = isSatellite 
    ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
    : "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png";

  return (
    <MapContainer 
      center={[centerLat, centerLng]} 
      zoom={13} 
      style={{ height: "100%", width: "100%" }}
      className="z-0"
    >
      <RecenterMap lat={centerLat} lng={centerLng} />
      <TileLayer url={tileUrl} attribution="&copy; SERO Smart City Command" />

      {/* Render Incidents */}
      {incidents.map((inc) => {
        const color = inc.severity >= 8 ? "#ef4444" : inc.severity >= 5 ? "#f97316" : "#eab308";
        return (
          <Marker 
            key={`inc-${inc.id}`} 
            position={[inc.latitude, inc.longitude]} 
            icon={createGlowingIcon(color, inc.status === "reported")}
          >
            <Popup className="dark-theme-popup">
              <div className="text-slate-800 font-semibold p-1">
                <div className="font-bold text-sm text-red-600 uppercase mb-0.5">{inc.category}</div>
                <div>Severity score: {inc.severity}/10</div>
                <div>Status: <span className="capitalize font-medium text-slate-600">{inc.status.replace("_", " ")}</span></div>
                {inc.description && <div className="text-xs text-slate-500 mt-1 font-normal italic">"{inc.description}"</div>}
              </div>
            </Popup>
          </Marker>
        );
      })}

      {/* Render Ambulances */}
      {ambulances.map((amb) => (
        <Marker 
          key={`amb-${amb.id}`} 
          position={[amb.latitude, amb.longitude]} 
          icon={ambulanceIcon(amb.status)}
        >
          <Popup>
            <div className="text-slate-800 p-1">
              <div className="font-bold text-sm text-slate-900">Fleet: {amb.plate_number}</div>
              <div>Type: <span className="font-medium text-slate-600">{amb.vehicle_type}</span></div>
              <div>Status: <span className="capitalize font-medium text-slate-600">{amb.status.replace("_", " ")}</span></div>
              {amb.telemetry && (
                <div className="text-xs border-t mt-1.5 pt-1 text-slate-500">
                  <div>Fuel levels: {amb.telemetry.fuel}%</div>
                  <div>Oxygen PSI: {amb.telemetry.oxygen_pressure}</div>
                  <div>Speed: {amb.telemetry.speed} km/h</div>
                </div>
              )}
            </div>
          </Popup>
        </Marker>
      ))}

      {/* Render Drones */}
      {drones.map((dr) => (
        <Marker 
          key={`dr-${dr.id}`} 
          position={[dr.latitude, dr.longitude]} 
          icon={droneIcon()}
        >
          <Popup>
            <div className="text-slate-800 p-1">
              <div className="font-bold text-sm text-slate-900">Drone: {dr.drone_code}</div>
              <div>Payload: {dr.payload_type}</div>
              <div>Battery: <span className="font-semibold text-violet-700">{dr.battery_pct}%</span></div>
              <div className="capitalize text-xs text-slate-500 mt-0.5">State: {dr.status}</div>
            </div>
          </Popup>
        </Marker>
      ))}

      {/* Render Hospitals */}
      {hospitals.map((hosp) => (
        <div key={`hosp-${hosp.id}`}>
          <Marker 
            position={[hosp.latitude, hosp.longitude]} 
            icon={hospitalIcon()}
          >
            <Popup>
              <div className="text-slate-800 p-1">
                <div className="font-bold text-sm text-slate-900">{hosp.name}</div>
                <div>ICU vacancy: {hosp.icu_beds_free} / {hosp.icu_beds_total} free</div>
                <div>ER Queue line: {hosp.er_queue_len} patients</div>
                <div className="text-xs text-slate-500 mt-1">Specialties: {hosp.specialties}</div>
              </div>
            </Popup>
          </Marker>
          {/* Capacity ring radius indicating overload threshold */}
          <Circle 
            center={[hosp.latitude, hosp.longitude]} 
            radius={250} 
            pathOptions={{ 
              color: hosp.icu_beds_free <= 3 ? '#f43f5e' : '#10b981', 
              fillOpacity: 0.05 
            }} 
          />
        </div>
      ))}

      {/* Active Ambulance Path Polyline */}
      {activeRoute.length > 0 && (
        <Polyline 
          positions={activeRoute} 
          pathOptions={{ color: '#06b6d4', weight: 4, opacity: 0.8 }} 
        />
      )}

      {/* Active Drone Direct Flight Path Polyline (Dotted) */}
      {droneRoute.length > 0 && (
        <Polyline 
          positions={droneRoute} 
          pathOptions={{ color: '#8b5cf6', weight: 3, dashArray: '5, 8', opacity: 0.8 }} 
        />
      )}

      {/* Disaster Zone Polygons */}
      {disasterPolygons.map((poly, idx) => (
        <Polygon 
          key={`poly-${idx}`} 
          positions={poly.coordinates} 
          pathOptions={{ 
            color: poly.type === 'flood' ? '#3b82f6' : poly.type === 'fire' ? '#ef4444' : '#10b981', 
            fillColor: poly.type === 'flood' ? '#3b82f6' : poly.type === 'fire' ? '#ef4444' : '#10b981',
            fillOpacity: 0.2
          }} 
        />
      ))}
    </MapContainer>
  );
}
