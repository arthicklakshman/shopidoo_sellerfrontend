// components/QuickGate/QuickMap.jsx — OpenStreetMap (Leaflet loaded from CDN, no API key, no npm install)
import { useEffect, useRef, useState } from 'react';
import { Box, Typography } from '@mui/material';

const LEAFLET_JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
const LEAFLET_CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';

let leafletPromise = null;
const loadLeaflet = () => {
  if (window.L) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;
  leafletPromise = new Promise((resolve, reject) => {
    if (!document.querySelector(`link[href="${LEAFLET_CSS}"]`)) {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = LEAFLET_CSS;
      document.head.appendChild(l);
    }
    const s = document.createElement('script');
    s.src = LEAFLET_JS;
    s.onload = () => resolve(window.L);
    s.onerror = () => { leafletPromise = null; reject(new Error('map failed to load')); };
    document.body.appendChild(s);
  });
  return leafletPromise;
};

// lat/lng = shop position, radii = [km, ...] drawn as circles around the shop
const QuickMap = ({ lat, lng, radii = [], color = '#0D9488', height = 240 }) => {
  const ref = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadLeaflet().then((L) => {
      if (cancelled || !ref.current) return;
      if (!mapRef.current) {
        mapRef.current = L.map(ref.current, { scrollWheelZoom: false }).setView([lat, lng], 12);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(mapRef.current);
        layerRef.current = L.layerGroup().addTo(mapRef.current);
        setTimeout(() => mapRef.current && mapRef.current.invalidateSize(), 250);
      }
      layerRef.current.clearLayers();
      L.marker([lat, lng]).addTo(layerRef.current).bindPopup('Your shop');
      const valid = radii.map(Number).filter((r) => r > 0).sort((a, b) => a - b);
      valid.forEach((km) => {
        L.circle([lat, lng], { radius: km * 1000, color, weight: 2, fillColor: color, fillOpacity: 0.06 })
          .addTo(layerRef.current).bindTooltip(`${km} km`, { permanent: false });
      });
      if (valid.length) {
        // bounds of the biggest circle (square of side 2 x radius around the shop)
        mapRef.current.fitBounds(L.latLng(lat, lng).toBounds(valid[valid.length - 1] * 2000), { padding: [10, 10] });
      } else {
        mapRef.current.setView([lat, lng], 13);
      }
    }).catch(() => setFailed(true));
    return () => { cancelled = true; };
  }, [lat, lng, JSON.stringify(radii)]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; } }, []);

  if (failed) return <Typography sx={{ fontSize: 12, color: 'error.main' }}>Map could not load. Check your internet connection.</Typography>;
  return <Box ref={ref} sx={{ height, width: '100%', borderRadius: 2, overflow: 'hidden', border: 1, borderColor: 'divider', zIndex: 0 }} />;
};

export default QuickMap;
