"use client";

import { MapContainer, TileLayer, CircleMarker } from "react-leaflet";

export function WardHeatmap({ points }: { points: { lat: number; lng: number; value?: number }[] }) {
  const center = points[0] ? [points[0].lat, points[0].lng] : [9.9252, 78.1198];
  return (
    <div className="map-frame">
      <MapContainer center={center as [number, number]} zoom={12} className="h-full w-full">
        <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {points.map((point, index) => (
          <CircleMarker
            key={index}
            center={[point.lat, point.lng] as [number, number]}
            radius={Math.max(5, Math.min(14, (point.value ?? 1) * 1.8))}
            pathOptions={{ color: "#0e7d68", fillOpacity: 0.45 }}
          />
        ))}
      </MapContainer>
    </div>
  );
}
