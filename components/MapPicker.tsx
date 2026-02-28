"use client";

import { MapContainer, TileLayer, CircleMarker, useMapEvents } from "react-leaflet";
import { useMemo } from "react";

function ClickHandler({ onChange }: { onChange: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(event) {
      onChange(event.latlng.lat, event.latlng.lng);
    }
  });
  return null;
}

export function MapPicker({
  value,
  onChange
}: {
  value: { lat: number; lng: number };
  onChange: (coords: { lat: number; lng: number }) => void;
}) {
  const center = useMemo(() => [value.lat, value.lng] as [number, number], [value.lat, value.lng]);

  return (
    <div className="map-frame">
      <MapContainer center={center} zoom={14} className="h-full w-full">
        <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <CircleMarker center={center} radius={8} pathOptions={{ color: "#bb4d00", fillOpacity: 0.7 }} />
        <ClickHandler onChange={(lat, lng) => onChange({ lat, lng })} />
      </MapContainer>
    </div>
  );
}
