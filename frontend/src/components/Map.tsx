"use client";

import { MapContainer, TileLayer, Marker, CircleMarker, Popup, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// Fix Leaflet's default icon path issues
const icon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

function LocationMarker({ position, setPosition }: any) {
  useMapEvents({
    click(e) {
      if (setPosition) {
        setPosition(e.latlng);
      }
    },
  });

  return position === null ? null : (
    <Marker position={position} icon={icon}></Marker>
  );
}

const getSeverityColor = (severity: string) => {
  switch (severity?.toLowerCase()) {
    case 'high': return '#f97316'; // orange-500 (was red but UI uses orange for high)
    case 'medium': return '#3b82f6'; // blue-500
    case 'low': return '#14b8a6'; // teal-500
    default: return '#64748b'; // slate-500
  }
};

export default function Map({ position, setPosition, issues }: any) {
  return (
    <div className="h-[300px] w-full rounded-xl overflow-hidden border">
      <MapContainer 
        center={[28.6139, 77.209]} // Default to New Delhi as per PRD scenario
        zoom={13} 
        scrollWheelZoom={true} 
        className="h-full w-full z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <LocationMarker position={position} setPosition={setPosition} />

        {issues && issues.map((issue: any) => (
          <CircleMarker 
            key={issue.id}
            center={[issue.lat, issue.lng]}
            radius={issue.upvote_count > 0 ? 12 + (issue.upvote_count * 2) : 10}
            pathOptions={{ 
              color: getSeverityColor(issue.severity), 
              fillColor: getSeverityColor(issue.severity), 
              fillOpacity: 0.6,
              weight: 2
            }}
          >
            <Popup className="rounded-lg shadow-lg">
              <div className="font-sans min-w-[120px]">
                <p className="font-bold uppercase text-[10px] text-slate-500 mb-1 tracking-wider">Ref: {issue.reference_id}</p>
                <p className="font-bold capitalize text-sm text-slate-800">{issue.category.replace("-", " ")}</p>
                <p className="text-xs text-slate-600 mt-1 capitalize">Severity: {issue.severity}</p>
                <p className="text-[10px] mt-1 bg-slate-100 text-slate-500 inline-block px-2 py-0.5 rounded">{issue.status}</p>
                {issue.is_breached && <p className="text-xs font-bold text-white bg-red-500 px-2 py-1 rounded inline-block mt-2">⚠️ SLA Breached</p>}
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
