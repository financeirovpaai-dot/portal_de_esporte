import { useEffect } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const marker = L.divIcon({
  className: '',
  html: '<div style="width:20px;height:20px;border:3px solid white;border-radius:50% 50% 50% 0;background:#d32f2f;box-shadow:0 1px 5px #333;transform:rotate(-45deg)"></div>',
  iconSize: [24, 24],
  iconAnchor: [12, 24],
});

interface FieldLocationPickerProps {
  position: [number, number] | null;
  onChange: (latitude: number, longitude: number) => void;
}

function MapClickHandler({ onChange }: Pick<FieldLocationPickerProps, 'onChange'>) {
  useMapEvents({
    click(event) {
      onChange(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

function MapPosition({ position }: Pick<FieldLocationPickerProps, 'position'>) {
  const map = useMap();

  useEffect(() => {
    if (position) map.setView(position, Math.max(map.getZoom(), 14));
  }, [map, position]);

  return null;
}

export default function FieldLocationPicker({ position, onChange }: FieldLocationPickerProps) {
  const initialCenter: [number, number] = position ?? [-14.235, -51.9253];

  return (
    <MapContainer
      center={initialCenter}
      zoom={position ? 14 : 4}
      scrollWheelZoom
      style={{ height: 320, width: '100%', borderRadius: 8 }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> colaboradores'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapClickHandler onChange={onChange} />
      <MapPosition position={position} />
      {position && <Marker position={position} icon={marker} />}
    </MapContainer>
  );
}
