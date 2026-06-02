import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supplyTrackerApi } from '@/api';
import { GlobalTrackerSkeleton } from '@/components';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import InputAdornment from '@mui/material/InputAdornment';
import LinearProgress from '@mui/material/LinearProgress';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import SearchIcon from '@mui/icons-material/Search';

// ─── Types ────────────────────────────────────────────────────────────────────

type TransportMode = 'air' | 'rail' | 'road' | 'ocean';
type FlowType = 'inbound' | 'outbound';
type NodeRole = 'supplier' | 'factory' | 'warehouse' | 'retail';

interface FlowNode {
  name: string;
  lat: number;
  lng: number;
  role: NodeRole;
}

interface FlowConnection {
  id: string;
  type: FlowType;
  mode: TransportMode;
  src: FlowNode;
  tgt: FlowNode;
  weight: number;
  label: string;
  info?: string;
}

// ─── Static data ──────────────────────────────────────────────────────────────

const INBOUND_COLOR = '#f59e0b';
const OUTBOUND_COLOR = '#06b6d4';
const MUTED_COLOR = '#374151';

const NODE_META: Record<NodeRole, { border: string; bg: string; text: string; sym: string }> = {
  supplier: { border: '#f59e0b', bg: '#1a1000', text: '#fbbf24', sym: '⚙' },
  factory: { border: '#8b5cf6', bg: '#12091a', text: '#a78bfa', sym: '⚒' },
  warehouse: { border: '#06b6d4', bg: '#031519', text: '#22d3ee', sym: '▣' },
  retail: { border: '#10b981', bg: '#031410', text: '#34d399', sym: '◉' },
};

const DASH: Record<TransportMode, string> = {
  air: '4, 6', rail: '8, 8', road: '8, 8', ocean: '12, 12',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isValidFlow(c: FlowConnection) {
  return !!(c?.src && c?.tgt && !isNaN(c.src.lat) && !isNaN(c.src.lng) && !isNaN(c.tgt.lat) && !isNaN(c.tgt.lng));
}

function buildNodeIcon(name: string, role: NodeRole, focused: boolean): L.DivIcon {
  const { border, bg, text, sym } = NODE_META[role] ?? NODE_META.factory;
  const ring = focused ? `outline:2px solid #fff;outline-offset:2px;` : '';
  return L.divIcon({
    className: '',
    html: `<div style="display:flex;align-items:center;gap:5px;cursor:pointer;transform:translate(-11px,-11px)">
      <div style="width:22px;height:22px;border-radius:50%;border:2px solid ${border};background:${bg};color:${text};
        display:flex;align-items:center;justify-content:center;font-size:9px;flex-shrink:0;${ring}">${sym}</div>
      <span style="padding:2px 7px;border-radius:4px;font-size:10px;font-weight:700;background:#0f172a;color:#f1f5f9;
        border:1px solid #334155;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.6)">${name}</span>
    </div>`,
    iconSize: [24, 24],
    iconAnchor: [11, 11],
  });
}

// ─── Inner map components (must render inside MapContainer) ───────────────────

function AnimStyleInjector({ speed, enabled }: { speed: number; enabled: boolean }) {
  useEffect(() => {
    let el = document.getElementById('sc-anim') as HTMLStyleElement | null;
    if (!el) { el = document.createElement('style'); el.id = 'sc-anim'; document.head.appendChild(el); }
    el.textContent = `
      @keyframes sc-flow { from { stroke-dashoffset: 40 } to { stroke-dashoffset: 0 } }
      .sc-line { stroke-linecap: round }
      .sc-air   { ${enabled ? `animation: sc-flow ${(0.8 * speed).toFixed(2)}s linear infinite` : ''} }
      .sc-rail  { ${enabled ? `animation: sc-flow ${(2.2 * speed).toFixed(2)}s linear infinite` : ''} }
      .sc-road  { ${enabled ? `animation: sc-flow ${(3.2 * speed).toFixed(2)}s linear infinite` : ''} }
      .sc-ocean { ${enabled ? `animation: sc-flow ${(5.5 * speed).toFixed(2)}s linear infinite` : ''} }
    `;
    return () => el?.remove();
  }, [speed, enabled]);
  return null;
}

function MapClickCapture({ mode, onPick }: { mode: 'source' | 'target' | null; onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => { if (mode) onPick(e.latlng.lat, e.latlng.lng); } });
  return null;
}

function FlyController({ target }: { target: L.LatLngBounds | null }) {
  const map = useMap();
  useEffect(() => {
    if (!target?.isValid()) return;
    try { map.flyToBounds(target, { padding: [60, 60], duration: 1.2 }); } catch (_) { /* ignore */ }
  }, [map, target]);
  return null;
}

// ─── Sidebar styles (dark) ────────────────────────────────────────────────────

const SX = {
  lbl: { fontSize: 10, fontWeight: 700, color: '#9ca3af', letterSpacing: 1, textTransform: 'uppercase' as const },
  card: { bgcolor: '#030712', border: '1px solid #1f2937', borderRadius: 1.5, p: 1.5 },
  sel: {
    bgcolor: '#030712', color: '#f9fafb', fontSize: 12,
    '& .MuiOutlinedInput-notchedOutline': { borderColor: '#374151' },
    '& .MuiSvgIcon-root': { color: '#9ca3af' },
    '& .MuiSelect-select': { py: '6px' },
  },
  tf: {
    '& .MuiOutlinedInput-root': {
      bgcolor: '#0d1117', color: '#f9fafb', fontSize: 12,
      '& fieldset': { borderColor: '#374151' },
      '&:hover fieldset': { borderColor: '#f59e0b' },
    },
    '& .MuiInputLabel-root': { color: '#6b7280', fontSize: 11 },
  },
};

// ─── Main page ────────────────────────────────────────────────────────────────

export default function SupplyTrackerPage() {
  const connectionsQ = useQuery({
    queryKey: ['supply-tracker-connections'],
    queryFn: () => supplyTrackerApi.getConnections({ scenarioId: 'electronicsChain' }),
  });
  const connections = connectionsQ.data?.connections ?? [];

  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [listFilter, setListFilter] = useState<'all' | 'inbound' | 'outbound'>('all');
  const [search, setSearch] = useState('');
  const [speed] = useState(1.0);
  const [animOn] = useState(true);
  const [mapTheme] = useState<'dark' | 'light'>('dark');
  const [flyTarget, setFlyTarget] = useState<L.LatLngBounds | null>(null);
  const [picking, setPicking] = useState<'source' | 'target' | null>(null);

  // Derived
  const nodes = useMemo(() => {
    const m = new Map<string, FlowNode>();
    connections.forEach((c) => {
      if (isValidFlow(c)) { m.set(c.src.name, c.src); m.set(c.tgt.name, c.tgt); }
    });
    return m;
  }, [connections]);

  const filteredConns = useMemo(() => connections.filter((c) => {
    if (!isValidFlow(c)) return false;
    const t = search.toLowerCase();
    if (t && !c.src.name.toLowerCase().includes(t) && !c.tgt.name.toLowerCase().includes(t)) return false;
    if (selectedNode && c.src.name !== selectedNode && c.tgt.name !== selectedNode) return false;
    if (listFilter === 'inbound' && c.type !== 'inbound') return false;
    if (listFilter === 'outbound' && c.type !== 'outbound') return false;
    return true;
  }), [connections, search, selectedNode, listFilter]);

  const inCount = connections.filter((c) => c.type === 'inbound').length;
  const outCount = connections.filter((c) => c.type === 'outbound').length;
  const warehouseSites = useMemo(
    () => Array.from(nodes.values()).filter((n) => n.role === 'factory' || n.role === 'warehouse'),
    [nodes],
  );
  const tileUrl = mapTheme === 'dark'
    ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
    : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

  function flyToNode(name: string) {
    setSelectedNode(name);
    const rel = connections.filter((c) => isValidFlow(c) && (c.src.name === name || c.tgt.name === name));
    if (!rel.length) return;
    const b = L.latLngBounds(rel.flatMap((c) => [[c.src.lat, c.src.lng], [c.tgt.lat, c.tgt.lng]] as [number, number][]));
    setFlyTarget(b);
  }

  function handleMapPick(_lat: number, _lng: number) {
    setPicking(null);
  }

  if (connectionsQ.isLoading) return <GlobalTrackerSkeleton />;

  return (
    <Box sx={{ display: 'flex', height: 'calc(100vh - 64px)', overflow: 'hidden', bgcolor: '#030712' }}>
      {connectionsQ.isFetching && <LinearProgress sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 9999 }} />}
      <AnimStyleInjector speed={speed} enabled={animOn} />

      {/* ── Sidebar ─────────────────────────────────────────────────────────── */}
      <Box sx={{ width: 400, flexShrink: 0, bgcolor: '#111827', borderRight: '1px solid #1f2937', display: 'flex', flexDirection: 'column', overflow: 'hidden', color: '#f9fafb' }}>

        {connectionsQ.isError && (
          <Box sx={{ p: 1, bgcolor: '#451a1a', border: '1px solid #7f1d1d', m: 1, borderRadius: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
            <Typography sx={{ fontSize: 11, color: '#fca5a5' }}>Failed to load map data.</Typography>
            <Button size="small" onClick={() => connectionsQ.refetch()} sx={{ color: '#f87171', fontSize: 11, p: 0, minWidth: 0, '&:hover': { bgcolor: 'transparent' } }}>Retry</Button>
          </Box>
        )}
        {/* Focus node */}
        {selectedNode && (() => {
          const nd = nodes.get(selectedNode);
          const { border, text } = NODE_META[nd?.role ?? 'factory'] ?? NODE_META.factory;
          const ni = connections.filter((c) => c.tgt?.name === selectedNode).length;
          const no = connections.filter((c) => c.src?.name === selectedNode).length;
          return (
            <Box sx={{ p: 1.5, borderBottom: '1px solid #1f2937', bgcolor: '#0a0f1a', flexShrink: 0 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                <Box>
                  <Box sx={{ bgcolor: `${border}22`, border: `1px solid ${border}44`, px: 1, py: 0.25, borderRadius: 0.5, display: 'inline-block', mb: 0.5 }}>
                    <Typography sx={{ fontSize: 9, fontWeight: 800, color: text, fontFamily: 'monospace', letterSpacing: 1 }}>{nd?.role?.toUpperCase()}</Typography>
                  </Box>
                  <Typography sx={{ fontSize: 14, fontWeight: 900, color: '#fff', lineHeight: 1.2 }}>{selectedNode}</Typography>
                  {nd && <Typography sx={{ fontSize: 10, color: '#6b7280', fontFamily: 'monospace' }}>Lat {nd.lat.toFixed(4)}, Lng {nd.lng.toFixed(4)}</Typography>}
                </Box>
                <Button onClick={() => setSelectedNode(null)} size="small" sx={{ fontSize: 10, color: '#9ca3af', bgcolor: '#1f2937', border: '1px solid #374151', px: 1.5, py: 0.5, minWidth: 0, textTransform: 'none' }}>Reset</Button>
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                <Box sx={{ bgcolor: 'rgba(245,158,11,.08)', border: '1px solid rgba(245,158,11,.2)', p: 1.25, borderRadius: 1 }}>
                  <Typography sx={{ ...SX.lbl, fontSize: 9 }}>Inbound</Typography>
                  <Typography sx={{ fontSize: 14, fontWeight: 800, color: INBOUND_COLOR }}>{ni} line{ni !== 1 ? 's' : ''}</Typography>
                </Box>
                <Box sx={{ bgcolor: 'rgba(6,182,212,.08)', border: '1px solid rgba(6,182,212,.2)', p: 1.25, borderRadius: 1 }}>
                  <Typography sx={{ ...SX.lbl, fontSize: 9 }}>Outbound</Typography>
                  <Typography sx={{ fontSize: 14, fontWeight: 800, color: OUTBOUND_COLOR }}>{no} line{no !== 1 ? 's' : ''}</Typography>
                </Box>
              </Box>
            </Box>
          );
        })()}

        {/* Logistics Directory header */}
        <Box sx={{ borderBottom: '1px solid #1f2937', flexShrink: 0, p: 1.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography sx={{ ...SX.lbl, fontSize: 9 }}>Logistics Directory</Typography>

          {/* Site dropdown */}
          <Select
            value={selectedNode ?? ''}
            onChange={(e) => { const v = e.target.value as string; if (v) flyToNode(v); else setSelectedNode(null); }}
            displayEmpty
            size="small"
            fullWidth
            sx={{ ...SX.sel, '& .MuiSelect-select': { py: '6px', fontSize: 11 } }}
          >
            <MenuItem value="" sx={{ fontSize: 12 }}>All Sites</MenuItem>
            {warehouseSites.map((s) => (
              <MenuItem key={s.name} value={s.name} sx={{ fontSize: 12 }}>{s.name}</MenuItem>
            ))}
          </Select>

          {/* Inbound / Outbound toggle buttons */}
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button size="small" fullWidth
              onClick={() => setListFilter((f) => f === 'inbound' ? 'all' : 'inbound')}
              sx={{
                fontSize: 11, fontWeight: 700, py: 0.75, textTransform: 'none',
                bgcolor: listFilter === 'inbound' ? 'rgba(245,158,11,.15)' : 'transparent',
                color: listFilter === 'inbound' ? INBOUND_COLOR : '#6b7280',
                border: `1px solid ${listFilter === 'inbound' ? INBOUND_COLOR : '#374151'}`,
                '&:hover': { bgcolor: 'rgba(245,158,11,.1)', color: INBOUND_COLOR },
              }}
            >↘ Inbound</Button>
            <Button size="small" fullWidth
              onClick={() => setListFilter((f) => f === 'outbound' ? 'all' : 'outbound')}
              sx={{
                fontSize: 11, fontWeight: 700, py: 0.75, textTransform: 'none',
                bgcolor: listFilter === 'outbound' ? 'rgba(6,182,212,.15)' : 'transparent',
                color: listFilter === 'outbound' ? OUTBOUND_COLOR : '#6b7280',
                border: `1px solid ${listFilter === 'outbound' ? OUTBOUND_COLOR : '#374151'}`,
                '&:hover': { bgcolor: 'rgba(6,182,212,.1)', color: OUTBOUND_COLOR },
              }}
            >↗ Outbound</Button>
          </Box>
        </Box>

        {/* Scrollable listing */}
        <Box sx={{ flex: 1, overflow: 'auto' }}>
          <Box sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <TextField size="small" placeholder="Filter facilities…" value={search} onChange={(e) => setSearch(e.target.value)}
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 14, color: '#6b7280' }} /></InputAdornment> } }}
              sx={SX.tf} />
            <Typography sx={{ ...SX.lbl, fontSize: 9 }}>
              ▣ {listFilter === 'inbound' ? 'Supplier Pipelines' : listFilter === 'outbound' ? 'Customer Pipelines' : 'All Pipelines'}
            </Typography>
            {filteredConns.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 4, color: '#4b5563' }}>
                <Typography sx={{ fontSize: 24, mb: 1 }}>📭</Typography>
                <Typography sx={{ fontSize: 12 }}>No matching pipelines.</Typography>
              </Box>
            ) : filteredConns.map((c) => (
              <Box key={c.id} onClick={() => setFlyTarget(L.latLngBounds([[c.src.lat, c.src.lng], [c.tgt.lat, c.tgt.lng]]))}
                sx={{ ...SX.card, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, '&:hover': { borderColor: 'rgba(245,158,11,.4)' } }}>
                <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                  {[{ name: c.src.name, dot: INBOUND_COLOR }, { name: c.tgt.name, dot: OUTBOUND_COLOR }].map((n) => (
                    <Box key={n.name} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: n.dot, flexShrink: 0 }} />
                      <Typography onClick={(e) => { e.stopPropagation(); flyToNode(n.name); }}
                        sx={{ fontSize: 12, fontWeight: 700, color: '#e5e7eb', cursor: 'pointer', '&:hover': { color: n.dot } }}>
                        {n.name}
                      </Typography>
                    </Box>
                  ))}
                </Box>
                <Box sx={{ bgcolor: c.type === 'inbound' ? 'rgba(245,158,11,.12)' : 'rgba(6,182,212,.12)', border: `1px solid ${c.type === 'inbound' ? 'rgba(245,158,11,.3)' : 'rgba(6,182,212,.3)'}`, px: 1, py: 0.25, borderRadius: 0.5, flexShrink: 0 }}>
                  <Typography sx={{ fontSize: 9, fontWeight: 800, color: c.type === 'inbound' ? INBOUND_COLOR : OUTBOUND_COLOR, fontFamily: 'monospace' }}>{c.type.toUpperCase()}</Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>

        {/* Legend */}
        <Box sx={{ p: 1, borderTop: '1px solid #1f2937', bgcolor: '#0d1117', flexShrink: 0 }}>
          <Typography sx={{ ...SX.lbl, fontSize: 9, mb: 0.75 }}>Map Legend</Typography>

          {/* Flow line colours + node icons in one compact row */}
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              {[{ color: INBOUND_COLOR, label: 'Inbound' }, { color: OUTBOUND_COLOR, label: 'Outbound' }].map((l) => (
                <Box key={l.label} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                  <Box sx={{ width: 14, height: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Box sx={{ width: 14, height: 2.5, bgcolor: l.color, borderRadius: 2 }} />
                  </Box>
                  <Typography sx={{ fontSize: 9, fontWeight: 600, color: l.color }}>{l.label}</Typography>
                </Box>
              ))}
            </Box>
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              {([
                { label: 'Warehouse Site', ...NODE_META.factory },
                { label: 'Supplier', ...NODE_META.supplier },
                { label: 'Customer', ...NODE_META.retail },
              ]).map((m) => (
                <Box key={m.label} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                  <Box sx={{ width: 14, height: 14, borderRadius: '50%', border: `1.5px solid ${m.border}`, bgcolor: m.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Typography sx={{ fontSize: 7 }}>{m.sym}</Typography>
                  </Box>
                  <Typography sx={{ fontSize: 9, color: '#9ca3af' }}>{m.label}</Typography>
                </Box>
              ))}
            </Box>
          </Box>
        </Box>
      </Box>

      {/* ── Map area ─────────────────────────────────────────────────────────── */}
      <Box sx={{ flex: 1, position: 'relative' }}>
        <MapContainer center={[28, 15]} zoom={3} style={{ width: '100%', height: '100%' }} zoomControl minZoom={2} maxZoom={18} worldCopyJump>
          <TileLayer url={tileUrl} attribution="© OpenStreetMap © CARTO" subdomains="abcd" maxZoom={20} />
          <MapClickCapture mode={picking} onPick={handleMapPick} />
          <FlyController target={flyTarget} />

          {/* Flow polylines */}
          {connections.filter(isValidFlow).map((c) => {
            const focused = selectedNode === c.src.name || selectedNode === c.tgt.name;
            const typeMatch = listFilter === 'all' || c.type === listFilter;
            const relevant = (!selectedNode || focused) && typeMatch;
            return (
              <Polyline
                key={c.id}
                positions={[[c.src.lat, c.src.lng], [c.tgt.lat, c.tgt.lng]]}
                pathOptions={{
                  color: relevant ? (c.type === 'inbound' ? INBOUND_COLOR : OUTBOUND_COLOR) : MUTED_COLOR,
                  weight: Math.max(2.5, c.weight) + (focused ? 2 : 0),
                  opacity: relevant ? 0.82 : 0.12,
                  dashArray: DASH[c.mode],
                  className: relevant && animOn ? `sc-line sc-${c.mode}` : 'sc-line',
                }}
              />
            );
          })}

          {/* Node markers */}
          {Array.from(nodes.entries()).map(([name, nd]) => (
            <Marker
              key={name}
              position={[nd.lat, nd.lng]}
              icon={buildNodeIcon(name, nd.role, selectedNode === name)}
              eventHandlers={{ click: () => flyToNode(name) }}
            />
          ))}
        </MapContainer>

        {/* Speed & Dynamics — commented out
        <Box sx={{ position: 'absolute', top: 16, right: 16, zIndex: 1000, bgcolor: 'rgba(17,24,39,.93)', backdropFilter: 'blur(8px)', border: '1px solid #1f2937', borderRadius: 2, p: 2, width: 230, display: 'flex', flexDirection: 'column', gap: 2 }}>
          ... speed & controls ...
        </Box>
        */}

        {/* Pick-mode overlay */}
        {picking && (
          <Box sx={{ position: 'absolute', bottom: 16, left: 16, zIndex: 1000, bgcolor: 'rgba(17,24,39,.96)', border: '1px solid #374151', borderRadius: 2, p: 2, maxWidth: 280 }}>
            <Box sx={{ display: 'flex', gap: 1.5 }}>
              <Box sx={{ bgcolor: 'rgba(245,158,11,.1)', border: '1px solid rgba(245,158,11,.2)', p: 1, borderRadius: 1, flexShrink: 0 }}>
                <Typography sx={{ fontSize: 18, lineHeight: 1 }}>📡</Typography>
              </Box>
              <Box>
                <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#fff', mb: 0.5 }}>Select {picking === 'source' ? 'Origin' : 'Destination'} Location</Typography>
                <Typography sx={{ fontSize: 11, color: '#9ca3af', lineHeight: 1.6 }}>Click directly on the map to lock coordinates.</Typography>
                <Button onClick={() => setPicking(null)} size="small" sx={{ mt: 1, fontSize: 10, color: '#f87171', fontWeight: 800, p: 0, textTransform: 'none', minWidth: 0 }}>✕ Cancel</Button>
              </Box>
            </Box>
          </Box>
        )}
      </Box>
    </Box>
  );
}
