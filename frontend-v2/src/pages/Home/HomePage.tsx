import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { dashboardApi, type RegionPin } from '@/api';

import ClipboardIcon from '@mui/icons-material/AssignmentOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import FlashOnOutlinedIcon from '@mui/icons-material/FlashOnOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import LeaderboardOutlinedIcon from '@mui/icons-material/LeaderboardOutlined';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import MoveToInboxOutlinedIcon from '@mui/icons-material/MoveToInboxOutlined';
import OutboxOutlinedIcon from '@mui/icons-material/OutboxOutlined';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid2';
import Tab from '@mui/material/Tab';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import LinearProgress from '@mui/material/LinearProgress';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import {
  Area,
  AreaChart,
  Cell,
  Pie,
  PieChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { DateRangeFilter, HomePageSkeleton } from '@/components';

// --- Stat cards ---

interface StatCardProps {
  title: string;
  badge: string;
  badgeColor: string;
  badgeBg: string;
  borderColor: string;
  count: number;
  subtitle: string;
}

function StatCard({
  title,
  badge,
  badgeColor,
  badgeBg,
  borderColor,
  count,
  subtitle,
}: StatCardProps) {
  return (
    <Card
      variant="outlined"
      sx={{
        borderRadius: 3,
        borderLeft: `4px solid ${borderColor}`,
        height: '100%',
        cursor: 'pointer',
        transition: 'box-shadow 0.2s',
        '&:hover': { boxShadow: 4 },
      }}
    >
      <CardContent sx={{ p: 3, '&:last-child': { pb: 3 } }}>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            mb: 2,
          }}
        >
          <Typography
            variant="caption"
            sx={{
              fontWeight: 700,
              fontSize: 11,
              letterSpacing: 1,
              color: 'text.secondary',
              lineHeight: 1.4,
              whiteSpace: 'pre-line',
            }}
          >
            {title}
          </Typography>
          <Chip
            label={badge}
            size="small"
            sx={{
              bgcolor: badgeBg,
              color: badgeColor,
              fontWeight: 700,
              fontSize: 10,
              letterSpacing: 0.5,
              height: 22,
              borderRadius: 1,
              ml: 1,
              flexShrink: 0,
            }}
          />
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
          <Typography sx={{ fontSize: 48, fontWeight: 800, lineHeight: 1, color: 'text.primary' }}>
            {count}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 500 }}>
            {subtitle}
          </Typography>
        </Box>
      </CardContent>
    </Card>
  );
}

const STAT_CARDS: StatCardProps[] = [
  {
    title: 'CRITICAL\nSHORTAGES',
    badge: 'URGENT',
    badgeColor: '#d32f2f',
    badgeBg: '#fdecea',
    borderColor: '#f44336',
    count: 8,
    subtitle: 'of 51 SKUs',
  },
  {
    title: 'INBOUND\nDELAYS',
    badge: 'DELAYED',
    badgeColor: '#e65100',
    badgeBg: '#fff3e0',
    borderColor: '#ffa726',
    count: 5,
    subtitle: 'of 37 inbound',
  },
  {
    title: 'OUTBOUND AT\nRISK',
    badge: 'AT RISK',
    badgeColor: '#0077b6',
    badgeBg: '#e0f7fa',
    borderColor: '#00bcd4',
    count: 3,
    subtitle: 'of 37 orders',
  },
  {
    title: 'OPEN\nACTIONS',
    badge: 'ACTION REQUIRED',
    badgeColor: '#1b5e20',
    badgeBg: '#e8f5e9',
    borderColor: '#4caf50',
    count: 55,
    subtitle: '16 overdue',
  },
];

// --- Insight cards ---

interface InsightCardProps {
  label: string;
  value: string;
  valueColor?: string;
  icon: React.ReactNode;
  iconBg: string;
}

function InsightCard({ label, value, valueColor, icon, iconBg }: InsightCardProps) {
  return (
    <Card variant="outlined" sx={{ borderRadius: 3, height: '100%' }}>
      <CardContent
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          p: 2.5,
          '&:last-child': { pb: 2.5 },
        }}
      >
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: 2,
            bgcolor: iconBg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {icon}
        </Box>
        <Box>
          <Typography
            variant="caption"
            sx={{
              fontWeight: 700,
              fontSize: 10,
              letterSpacing: 0.8,
              color: 'text.secondary',
              display: 'block',
              mb: 0.5,
            }}
          >
            {label}
          </Typography>
          <Typography
            sx={{
              fontWeight: 700,
              fontSize: 15,
              color: valueColor ?? 'text.primary',
              lineHeight: 1.3,
            }}
          >
            {value}
          </Typography>
        </Box>
      </CardContent>
    </Card>
  );
}

const INSIGHT_CARDS: InsightCardProps[] = [
  {
    label: 'TOTAL ACTIVE SKUS',
    value: '51 Active Categories',
    icon: <Inventory2OutlinedIcon sx={{ fontSize: 22, color: '#607d8b' }} />,
    iconBg: '#eceff1',
  },
  {
    label: 'TOP PERFORMANCE REGION',
    value: 'Pune Corridor',
    icon: <PlaceOutlinedIcon sx={{ fontSize: 22, color: '#00897b' }} />,
    iconBg: '#e0f2f1',
  },
  {
    label: 'HIGHEST SELLING PRODUCT',
    value: '100G Transceiver',
    icon: <FlashOnOutlinedIcon sx={{ fontSize: 22, color: '#f57c00' }} />,
    iconBg: '#fff8e1',
  },
  {
    label: 'OVERALL BUFFER INDEX',
    value: 'Optimal (1.2x)',
    valueColor: '#00897b',
    icon: <LeaderboardOutlinedIcon sx={{ fontSize: 22, color: '#0288d1' }} />,
    iconBg: '#e1f5fe',
  },
];

// --- Region Map component ---

function PinFlyController({ target }: { target: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo(target, 8, { duration: 1.2 });
  }, [map, target]);
  return null;
}

function buildPinIcon(pin: RegionPin, focused: boolean): L.DivIcon {
  const size = focused ? 30 : 24;
  const half = size / 2;
  return L.divIcon({
    className: '',
    html: `
      <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center">
        <div style="position:absolute;inset:-6px;border-radius:50%;background:${pin.color};opacity:0.22;"></div>
        <div style="width:${size}px;height:${size}px;border-radius:50%;background:${pin.color};border:2.5px solid #fff;
          display:flex;align-items:center;justify-content:center;
          box-shadow:0 2px 10px rgba(0,0,0,0.35);cursor:pointer;position:relative;z-index:1">
          <span style="color:#fff;font-size:${focused ? 11 : 9}px;font-weight:700;line-height:1">${pin.count}</span>
        </div>
      </div>`,
    iconSize: [size, size],
    iconAnchor: [half, half],
    popupAnchor: [0, -(half + 6)],
  });
}

function RegionMap({ pins = [] }: { pins?: RegionPin[] }) {
  const [activePin, setActivePin] = useState<string | null>(null);
  const [flyTarget, setFlyTarget] = useState<[number, number] | null>(null);

  const validPins = pins.filter((p) => p.lat != null && p.lng != null && !isNaN(p.lat) && !isNaN(p.lng));
  const firstValid = validPins[0];
  const center: [number, number] = firstValid ? [firstValid.lat, firstValid.lng] : [20.5937, 78.9629];

  return (
    <Card variant="outlined" sx={{ borderRadius: 3 }}>
      <CardContent sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
          <PlaceOutlinedIcon sx={{ color: 'primary.main', fontSize: 20 }} />
          <Typography sx={{ fontWeight: 700, fontSize: 15 }}>
            Region-wise Critical Supplies
          </Typography>
        </Box>
        <Box
          sx={{
            height: 250,
            borderRadius: 2,
            overflow: 'hidden',
            border: '1px solid',
            borderColor: 'divider',
          }}
        >
          <MapContainer
            center={center}
            zoom={5}
            style={{ width: '100%', height: '100%' }}
            zoomControl
            attributionControl={false}
          >
            <TileLayer url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" />
            <PinFlyController target={flyTarget} />
            {validPins.map((pin) => {
              const focused = activePin === pin.label;
              return (
                <Marker
                  key={pin.label}
                  position={[pin.lat, pin.lng]}
                  icon={buildPinIcon(pin, focused)}
                  eventHandlers={{
                    click: () => {
                      const next = focused ? null : pin.label;
                      setActivePin(next);
                      if (!focused) setFlyTarget([pin.lat, pin.lng]);
                    },
                  }}
                >
                  <Popup>
                    <strong style={{ color: pin.color }}>{pin.label}</strong>
                    <br />
                    {pin.count} critical shortage{pin.count !== 1 ? 's' : ''}
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.5 }}>
          <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'primary.main' }} />
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {activePin
              ? `Viewing: ${activePin} — click elsewhere on the map to deselect.`
              : 'Click any pin to fly to that region and see shortage details.'}
          </Typography>
        </Box>
      </CardContent>
    </Card>
  );
}

// --- Inbound Logistics data ---

const INBOUND_STAT_CARDS = [
  {
    label: 'TOTAL SUPPLIERS',
    value: '17 Partner Hubs',
    icon: <Inventory2OutlinedIcon sx={{ fontSize: 22, color: '#607d8b' }} />,
    iconBg: '#eceff1',
  },
  {
    label: 'ACTIVE INBOUND POS',
    value: '37 Inbound POs',
    icon: <ClipboardIcon sx={{ fontSize: 22, color: '#0288d1' }} />,
    iconBg: '#e1f5fe',
  },
  {
    label: 'ON-TIME PERFORMANCE',
    value: '86.5% Rating',
    valueColor: '#00897b',
    icon: <CheckCircleOutlineIcon sx={{ fontSize: 22, color: '#00897b' }} />,
    iconBg: '#e0f2f1',
  },
  {
    label: 'MOST FREQUENT SUPPLIER',
    value: 'Celestica India',
    icon: <PersonOutlineIcon sx={{ fontSize: 22, color: '#f57c00' }} />,
    iconBg: '#fff8e1',
  },
];

// --- Outbound Operations data ---

const OUTBOUND_STAT_CARDS = [
  {
    label: 'ACTIVE CUSTOMERS',
    value: '11 Portals Active',
    icon: <GroupsOutlinedIcon sx={{ fontSize: 22, color: '#607d8b' }} />,
    iconBg: '#eceff1',
  },
  {
    label: 'OUTBOUND DISPATCHES',
    value: '37 Active Orders',
    icon: <ClipboardIcon sx={{ fontSize: 22, color: '#0288d1' }} />,
    iconBg: '#e1f5fe',
  },
  {
    label: 'SKU SCOPE DEMANDED',
    value: '26 Unique Types',
    icon: <Inventory2OutlinedIcon sx={{ fontSize: 22, color: '#00897b' }} />,
    iconBg: '#e0f2f1',
  },
  {
    label: 'AT-RISK BACKLOGS',
    value: '3 High-Risk',
    valueColor: '#c62828',
    icon: <WarningAmberIcon sx={{ fontSize: 22, color: '#e53935' }} />,
    iconBg: '#fdecea',
  },
];


export default function HomePage() {
  const [tab, setTab] = useState(0);
  const [dateRange, setDateRange] = useState(() => {
    const to = new Date().toISOString().split('T')[0];
    const d = new Date(); d.setDate(d.getDate() - 30);
    return { from: d.toISOString().split('T')[0], to };
  });

  const summaryQ = useQuery({ queryKey: ['dashboard-summary', dateRange], queryFn: () => dashboardApi.getSummary(dateRange) });
  const inventoryQ = useQuery({ queryKey: ['dashboard-inventory', dateRange], queryFn: () => dashboardApi.getInventoryInsights(dateRange) });
  const inboundQ = useQuery({ queryKey: ['dashboard-inbound', dateRange], queryFn: () => dashboardApi.getInboundOverview(dateRange) });
  const outboundQ = useQuery({ queryKey: ['dashboard-outbound', dateRange], queryFn: () => dashboardApi.getOutboundOverview(dateRange) });

  const isFetching = summaryQ.isFetching || inventoryQ.isFetching || inboundQ.isFetching || outboundQ.isFetching;
  const isLoading = summaryQ.isLoading || inventoryQ.isLoading || inboundQ.isLoading || outboundQ.isLoading;
  const hasError = summaryQ.isError || inventoryQ.isError || inboundQ.isError || outboundQ.isError;

  if (isLoading) return <HomePageSkeleton />;

  const sumData = summaryQ.data;
  const statCards = sumData ? [
    { ...STAT_CARDS[0], count: sumData.criticalShortages.count, subtitle: `of ${sumData.criticalShortages.total} SKUs` },
    { ...STAT_CARDS[1], count: sumData.inboundDelays.count, subtitle: `of ${sumData.inboundDelays.total} inbound` },
    { ...STAT_CARDS[2], count: sumData.outboundAtRisk.count, subtitle: `of ${sumData.outboundAtRisk.total} orders` },
    { ...STAT_CARDS[3], count: sumData.openActions.count, subtitle: `${sumData.openActions.overdue} overdue` },
  ] : [];

  const invData = inventoryQ.data;
  const insightCards = invData ? [
    { ...INSIGHT_CARDS[0], value: `${invData.totalActiveSkus} Active Categories` },
    { ...INSIGHT_CARDS[1], value: invData.topPerformanceRegion },
    { ...INSIGHT_CARDS[2], value: invData.highestSellingProduct },
    { ...INSIGHT_CARDS[3], value: invData.bufferIndexLabel, valueColor: invData.bufferIndexHealthy ? '#00897b' : '#f57c00' },
  ] : [];
  const categoryData = invData?.categoryDistribution.map((c) => ({ ...c, value: c.pct })) ?? [];
  const demandData = invData?.quarterlyDemand ?? [];
  const mapPins = invData?.regionPins ?? [];
  const quarterlyData = invData?.quarterlyForecast ?? [];

  const inData = inboundQ.data;
  const inboundStatCards = inData ? [
    { ...INBOUND_STAT_CARDS[0], value: `${inData.totalSuppliers} Partner Hubs` },
    { ...INBOUND_STAT_CARDS[1], value: `${inData.activeInboundPOs} Inbound POs` },
    { ...INBOUND_STAT_CARDS[2], value: `${inData.onTimePerformancePct}% Rating` },
    { ...INBOUND_STAT_CARDS[3], value: inData.mostFrequentSupplier },
  ] : [];
  const suppliers = inData?.suppliers.map((s) => ({
    name: s.name, orders: s.orders, onTime: s.onTimePct,
    color: s.onTimePct === 100 ? '#43a047' : s.onTimePct >= 75 ? '#fb8c00' : '#e53935',
  })) ?? [];
  const poPipeline = inData?.poPipeline ?? [];

  const outData = outboundQ.data;
  const outboundStatCards = outData ? [
    { ...OUTBOUND_STAT_CARDS[0], value: `${outData.activeCustomers} Portals Active` },
    { ...OUTBOUND_STAT_CARDS[1], value: `${outData.outboundDispatches} Active Orders` },
    { ...OUTBOUND_STAT_CARDS[2], value: `${outData.uniqueSkusDemanded} Unique Types` },
    { ...OUTBOUND_STAT_CARDS[3], value: `${outData.atRiskBacklogs} High-Risk` },
  ] : [];
  const enterpriseCustomers = outData?.customers ?? [];
  const dispatchStatus = outData?.dispatchStatusBreakdown ?? [];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {isFetching && <LinearProgress sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 9999 }} />}
      {hasError && (
        <Alert severity="error" onClose={() => { summaryQ.refetch(); inventoryQ.refetch(); inboundQ.refetch(); outboundQ.refetch(); }}>
          Failed to load dashboard data. Click × to retry.
        </Alert>
      )}
      <DateRangeFilter value={dateRange} onChange={(from, to) => setDateRange({ from, to })} />
      <Grid container spacing={3}>
        {statCards.map((card) => (
          <Grid key={card.title} size={{ xs: 12, sm: 6, md: 3 }}>
            <StatCard {...card} />
          </Grid>
        ))}
      </Grid>

      <Box>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            mb: 2,
          }}
        >
          <Tabs
            value={tab}
            onChange={(_, v: number) => setTab(v)}
            sx={{
              minHeight: 36,
              '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, fontSize: 13, minHeight: 36, py: 0.5 },
              '& .MuiTabs-indicator': { bgcolor: 'primary.main' },
            }}
          >
            <Tab icon={<Inventory2OutlinedIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="Inventory Insights" />
            <Tab icon={<MoveToInboxOutlinedIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="Inbound Logistics" />
            <Tab icon={<OutboxOutlinedIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="Outbound Operations" />
          </Tabs>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {/* <WifiTetheringIcon sx={{ fontSize: 18, color: '#9e9e9e' }} /> */}
            {/* <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500 }}>
              Real-time feed active
            </Typography> */}
          </Box>
        </Box>

        {tab === 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Grid container spacing={2}>
              {insightCards.map((card) => (
                <Grid key={card.label} size={{ xs: 12, sm: 6, md: 3 }}>
                  <InsightCard {...card} />
                </Grid>
              ))}
            </Grid>

            <Grid container spacing={2} sx={{ alignItems: 'stretch' }}>
              <Grid size={{ xs: 12, md: 6 }} sx={{ display: 'flex' }}>
                <Card variant="outlined" sx={{ borderRadius: 3, width: '100%' }}>
                  <CardContent
                    sx={{
                      p: 3,
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      '&:last-child': { pb: 3 },
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                      <LeaderboardOutlinedIcon sx={{ color: 'primary.main', fontSize: 20 }} />
                      <Typography sx={{ fontWeight: 700, fontSize: 15 }}>
                        Product Category Distribution
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexGrow: 1 }}>
                      <Box sx={{ position: 'relative', flexShrink: 0, width: 200, height: 200 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={categoryData}
                              cx="50%"
                              cy="50%"
                              innerRadius={62}
                              outerRadius={88}
                              paddingAngle={2}
                              dataKey="value"
                            >
                              {categoryData.map((entry) => (
                                <Cell key={entry.name} fill={entry.color} />
                              ))}
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                        <Box
                          sx={{
                            position: 'absolute',
                            inset: 0,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            pointerEvents: 'none',
                          }}
                        >
                          <Typography sx={{ fontWeight: 800, fontSize: 28, lineHeight: 1 }}>
                            5
                          </Typography>
                          <Typography
                            sx={{
                              fontSize: 10,
                              fontWeight: 600,
                              color: 'text.secondary',
                              letterSpacing: 0.5,
                            }}
                          >
                            CATEGORIES
                          </Typography>
                        </Box>
                      </Box>
                      <Box
                        sx={{
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'center',
                          gap: 1.8,
                          flex: 1,
                        }}
                      >
                        {categoryData.map((entry) => (
                          <Box
                            key={entry.name}
                            sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                          >
                            <Box
                              sx={{
                                width: 10,
                                height: 10,
                                borderRadius: '50%',
                                bgcolor: entry.color,
                                flexShrink: 0,
                              }}
                            />
                            <Typography variant="body2" sx={{ flex: 1, fontSize: 13 }}>
                              {entry.name}
                            </Typography>
                            <Typography variant="caption" sx={{ color: 'text.secondary', mr: 1 }}>
                              {entry.skus} SKUs
                            </Typography>
                            <Typography
                              variant="caption"
                              sx={{
                                fontWeight: 700,
                                color: 'text.primary',
                                minWidth: 32,
                                textAlign: 'right',
                              }}
                            >
                              {entry.pct}%
                            </Typography>
                          </Box>
                        ))}
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>

              <Grid size={{ xs: 12, md: 6 }} sx={{ display: 'flex' }}>
                <Card variant="outlined" sx={{ borderRadius: 3, width: '100%' }}>
                  <CardContent sx={{ p: 3 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                      <FlashOnOutlinedIcon sx={{ color: 'primary.main', fontSize: 20 }} />
                      <Typography sx={{ fontWeight: 700, fontSize: 15 }}>
                        Timeframe Peak of Product Demand (Q1-Q4)
                      </Typography>
                    </Box>
                    <ResponsiveContainer width="100%" height={200}>
                      <AreaChart
                        data={demandData}
                        margin={{ top: 20, right: 20, left: -20, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="demandGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#00897b" stopOpacity={0.25} />
                            <stop offset="95%" stopColor="#00897b" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: '#9e9e9e' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis hide />
                        <Tooltip />
                        <Area
                          type="monotone"
                          dataKey="demand"
                          stroke="#00897b"
                          strokeWidth={2.5}
                          fill="url(#demandGrad)"
                          dot={false}
                        />
                        <ReferenceDot
                          x="Q2 (EXPANSION)"
                          y={90}
                          r={6}
                          fill="#ef5350"
                          stroke="#fff"
                          strokeWidth={2}
                          label={{
                            value: 'Q2 Peak',
                            position: 'top',
                            fontSize: 11,
                            fill: '#ef5350',
                          }}
                        />
                        <ReferenceDot
                          x="Q4 (RUNOUT)"
                          y={72}
                          r={6}
                          fill="#00897b"
                          stroke="#fff"
                          strokeWidth={2}
                          label={{
                            value: 'Q4 Stable',
                            position: 'top',
                            fontSize: 11,
                            fill: '#00897b',
                          }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>

            {/* Row 3: Region map + Quarterly table */}
            <Grid container spacing={2}>
              {/* Region map */}
              <Grid size={{ xs: 12, md: 6 }}>
                <RegionMap pins={mapPins} />
              </Grid>

              {/* Quarterly table */}
              <Grid size={{ xs: 12, md: 6 }}>
                <Card variant="outlined" sx={{ borderRadius: 3, height: '100%' }}>
                  <CardContent sx={{ p: 3 }}>
                    <Typography
                      variant="caption"
                      sx={{
                        fontWeight: 700,
                        letterSpacing: 1,
                        color: 'text.secondary',
                        display: 'block',
                        mb: 2,
                      }}
                    >
                      QUARTERLY DEMAND FORECASTING INDEX
                    </Typography>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell
                            sx={{ fontWeight: 700, color: 'text.secondary', border: 0, pl: 0 }}
                          >
                            Category
                          </TableCell>
                          {['Q1', 'Q2', 'Q3', 'Q4'].map((q) => (
                            <TableCell
                              key={q}
                              sx={{
                                fontWeight: 700,
                                border: 0,
                                color: q === 'Q2' ? '#e65100' : 'text.secondary',
                              }}
                            >
                              {q}
                            </TableCell>
                          ))}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {quarterlyData.map((row) => (
                          <TableRow key={row.category} sx={{ '&:last-child td': { border: 0 } }}>
                            <TableCell sx={{ fontWeight: 700, pl: 0 }}>{row.category}</TableCell>
                            <TableCell sx={{ color: 'text.secondary' }}>{row.q1}</TableCell>
                            <TableCell sx={{ color: '#e65100', fontWeight: 600 }}>
                              {row.q2}
                            </TableCell>
                            <TableCell sx={{ color: 'text.secondary' }}>{row.q3}</TableCell>
                            <TableCell sx={{ color: 'text.secondary' }}>{row.q4}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          </Box>
        )}

        {tab === 1 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Inbound stat cards */}
            <Grid container spacing={2}>
              {inboundStatCards.map((card) => (
                <Grid key={card.label} size={{ xs: 12, sm: 6, md: 3 }}>
                  <InsightCard {...card} />
                </Grid>
              ))}
            </Grid>

            {/* Supplier reliability + PO pipeline */}
            <Grid container spacing={2}>
              {/* Supplier Ordering Frequency */}
              <Grid size={{ xs: 12, md: 6 }}>
                <Card variant="outlined" sx={{ borderRadius: 3 }}>
                  <CardContent sx={{ p: 3 }}>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        mb: 2.5,
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <LeaderboardOutlinedIcon sx={{ color: 'primary.main', fontSize: 20 }} />
                        <Typography sx={{ fontWeight: 700, fontSize: 15 }}>
                          Supplier Ordering Frequency &amp; Reliability
                        </Typography>
                      </Box>
                      <Chip
                        label="LIVE SLA"
                        size="small"
                        sx={{
                          bgcolor: '#e8f5e9',
                          color: '#2e7d32',
                          fontWeight: 700,
                          fontSize: 10,
                          height: 22,
                          borderRadius: 1,
                        }}
                      />
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {suppliers.map((s) => (
                        <Box key={s.name}>
                          <Box
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 1,
                              mb: 0.75,
                            }}
                          >
                            <Box
                              sx={{
                                width: 10,
                                height: 10,
                                borderRadius: '50%',
                                bgcolor: s.color,
                                flexShrink: 0,
                              }}
                            />
                            <Typography sx={{ flex: 1, fontSize: 13, fontWeight: 600 }}>
                              {s.name}
                            </Typography>
                            <Box
                              sx={{
                                px: 1,
                                py: 0.25,
                                borderRadius: 1,
                                bgcolor: '#f5f5f5',
                                textAlign: 'center',
                                minWidth: 44,
                              }}
                            >
                              <Typography sx={{ fontSize: 13, fontWeight: 700, lineHeight: 1.2 }}>
                                {s.orders}
                              </Typography>
                              <Typography
                                sx={{ fontSize: 9, color: 'text.secondary', letterSpacing: 0.3 }}
                              >
                                ORDERS
                              </Typography>
                            </Box>
                            <Box
                              sx={{
                                px: 1,
                                py: 0.25,
                                borderRadius: 1,
                                bgcolor:
                                  s.onTime === 100
                                    ? '#e8f5e9'
                                    : s.onTime >= 75
                                      ? '#fff8e1'
                                      : '#fdecea',
                                minWidth: 52,
                                textAlign: 'center',
                              }}
                            >
                              <Typography
                                sx={{
                                  fontSize: 13,
                                  fontWeight: 700,
                                  lineHeight: 1.2,
                                  color:
                                    s.onTime === 100
                                      ? '#2e7d32'
                                      : s.onTime >= 75
                                        ? '#e65100'
                                        : '#c62828',
                                }}
                              >
                                {s.onTime}%
                              </Typography>
                              <Typography
                                sx={{ fontSize: 9, color: 'text.secondary', letterSpacing: 0.3 }}
                              >
                                ON-TIME
                              </Typography>
                            </Box>
                          </Box>
                          <Box
                            sx={{
                              height: 6,
                              borderRadius: 3,
                              bgcolor: '#f0f0f0',
                              overflow: 'hidden',
                            }}
                          >
                            <Box
                              sx={{
                                height: '100%',
                                width: `${s.onTime}%`,
                                bgcolor: s.color,
                                borderRadius: 3,
                                transition: 'width 0.6s ease',
                              }}
                            />
                          </Box>
                        </Box>
                      ))}
                    </Box>

                    {/* <Typography
                      variant="caption"
                      sx={{ color: 'primary.main', display: 'block', mt: 2, cursor: 'pointer' }}
                    >
                      Click on any supplier row to isolate current logistics performance profiles.
                    </Typography> */}
                  </CardContent>
                </Card>
              </Grid>

              {/* Inbound PO Pipeline */}
              <Grid size={{ xs: 12, md: 6 }}>
                <Card variant="outlined" sx={{ borderRadius: 3, height: '100%' }}>
                  <CardContent sx={{ p: 3 }}>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        mb: 1,
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <WarningAmberIcon sx={{ color: 'primary.main', fontSize: 20 }} />
                        <Typography sx={{ fontWeight: 700, fontSize: 15 }}>
                          Inbound PO Pipeline Status — Live
                        </Typography>
                      </Box>
                      <Chip
                        label="LIVE PIPE"
                        size="small"
                        sx={{
                          bgcolor: '#e8f5e9',
                          color: '#2e7d32',
                          fontWeight: 700,
                          fontSize: 10,
                          height: 22,
                          borderRadius: 1,
                        }}
                      />
                    </Box>

                    <Typography
                      variant="caption"
                      sx={{ color: 'text.secondary', display: 'block', mb: 2 }}
                    >
                      Real-time breakdown of all inbound purchase orders by fulfilment stage — from
                      open orders through transit to delivered, surfacing where delays are
                      concentrated.
                    </Typography>

                    {/* Stacked progress bar */}
                    <Box
                      sx={{
                        display: 'flex',
                        height: 12,
                        borderRadius: 2,
                        overflow: 'hidden',
                        mb: 2.5,
                      }}
                    >
                      {poPipeline.map((s) => (
                        <Box
                          key={s.label}
                          sx={{ width: `${s.pct}%`, bgcolor: s.color, transition: 'width 0.4s' }}
                        />
                      ))}
                    </Box>

                    {/* Legend grid */}
                    <Grid container spacing={1}>
                      {poPipeline.map((s) => (
                        <Grid key={s.label} size={{ xs: 6 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            <Box
                              sx={{
                                width: 10,
                                height: 10,
                                borderRadius: '50%',
                                bgcolor: s.color,
                                flexShrink: 0,
                              }}
                            />
                            <Typography variant="body2" sx={{ fontSize: 13 }}>
                              {s.label}
                            </Typography>
                            <Typography variant="caption" sx={{ color: 'text.secondary', ml: 0.5 }}>
                              {s.count} POs ({s.pct}%)
                            </Typography>
                          </Box>
                        </Grid>
                      ))}
                    </Grid>

                    {/* <Typography
                      variant="caption"
                      sx={{ color: 'primary.main', display: 'block', mt: 2, cursor: 'pointer' }}
                    >
                      Select any status segment above to inspect pipeline distribution.
                    </Typography> */}
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          </Box>
        )}

        {tab === 2 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Outbound stat cards */}
            <Grid container spacing={2}>
              {outboundStatCards.map((card) => (
                <Grid key={card.label} size={{ xs: 12, sm: 6, md: 3 }}>
                  <InsightCard {...card} />
                </Grid>
              ))}
            </Grid>

            <Grid container spacing={2} sx={{ alignItems: 'stretch' }}>
              {/* Enterprise Customer Metrics */}
              <Grid size={{ xs: 12, md: 6 }} sx={{ display: 'flex' }}>
                <Card variant="outlined" sx={{ borderRadius: 3, width: '100%' }}>
                  <CardContent sx={{ p: 3, '&:last-child': { pb: 3 } }}>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        mb: 2.5,
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <LeaderboardOutlinedIcon sx={{ color: 'primary.main', fontSize: 20 }} />
                        <Typography sx={{ fontWeight: 700, fontSize: 15 }}>
                          Enterprise Customer Metrics &amp; Delay Risks
                        </Typography>
                      </Box>
                      <Chip
                        label="CUSTOMER MATRIX"
                        size="small"
                        sx={{
                          bgcolor: '#e0f2f1',
                          color: '#00695c',
                          fontWeight: 700,
                          fontSize: 10,
                          height: 22,
                          borderRadius: 1,
                        }}
                      />
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {enterpriseCustomers.map((c) => (
                        <Box key={c.name}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.75 }}>
                            <Box
                              sx={{
                                width: 10,
                                height: 10,
                                borderRadius: '50%',
                                bgcolor: c.color,
                                flexShrink: 0,
                              }}
                            />
                            <Typography sx={{ flex: 1, fontSize: 13, fontWeight: 600 }}>
                              {c.name}
                            </Typography>
                            <Box
                              sx={{
                                px: 1,
                                py: 0.25,
                                borderRadius: 1,
                                bgcolor: '#f5f5f5',
                                textAlign: 'center',
                                minWidth: 44,
                              }}
                            >
                              <Typography sx={{ fontSize: 13, fontWeight: 700, lineHeight: 1.2 }}>
                                {c.orders}
                              </Typography>
                              <Typography
                                sx={{ fontSize: 9, color: 'text.secondary', letterSpacing: 0.3 }}
                              >
                                ORDERS
                              </Typography>
                            </Box>
                            <Box
                              sx={{
                                px: 1,
                                py: 0.25,
                                borderRadius: 1,
                                bgcolor: c.riskBg,
                                minWidth: 60,
                                textAlign: 'center',
                              }}
                            >
                              <Typography
                                sx={{
                                  fontSize: 12,
                                  fontWeight: 700,
                                  lineHeight: 1.2,
                                  color: c.riskColor,
                                }}
                              >
                                {c.riskLabel}
                              </Typography>
                              <Typography
                                sx={{ fontSize: 9, color: 'text.secondary', letterSpacing: 0.3 }}
                              >
                                RISK
                              </Typography>
                            </Box>
                          </Box>
                          <Box
                            sx={{
                              height: 6,
                              borderRadius: 3,
                              bgcolor: '#f0f0f0',
                              overflow: 'hidden',
                            }}
                          >
                            <Box
                              sx={{
                                height: '100%',
                                width: `${c.progress}%`,
                                bgcolor: c.color,
                                borderRadius: 3,
                              }}
                            />
                          </Box>
                        </Box>
                      ))}
                    </Box>

                    {/* <Typography
                      variant="caption"
                      sx={{ color: 'primary.main', display: 'block', mt: 2, cursor: 'pointer' }}
                    >
                      Click on any enterprise customer to inspect active dispatch health.
                    </Typography> */}
                  </CardContent>
                </Card>
              </Grid>

              {/* Outbound Dispatch Status Breakdown */}
              <Grid size={{ xs: 12, md: 6 }} sx={{ display: 'flex' }}>
                <Card variant="outlined" sx={{ borderRadius: 3, width: '100%' }}>
                  <CardContent sx={{ p: 3, '&:last-child': { pb: 3 } }}>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        mb: 1,
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <OutboxOutlinedIcon sx={{ color: 'primary.main', fontSize: 20 }} />
                        <Typography sx={{ fontWeight: 700, fontSize: 15 }}>
                          Outbound Dispatch Status — Live
                        </Typography>
                      </Box>
                      <Chip
                        label="LIVE STATUS"
                        size="small"
                        sx={{
                          bgcolor: '#e8f5e9',
                          color: '#2e7d32',
                          fontWeight: 700,
                          fontSize: 10,
                          height: 22,
                          borderRadius: 1,
                        }}
                      />
                    </Box>

                    <Typography
                      variant="caption"
                      sx={{ color: 'text.secondary', display: 'block', mb: 2 }}
                    >
                      Real-time breakdown of all outbound orders by fulfilment stage — from
                      processing through packing, scheduling, pickup and shipment.
                    </Typography>

                    {/* Stacked progress bar */}
                    <Box
                      sx={{
                        display: 'flex',
                        height: 12,
                        borderRadius: 2,
                        overflow: 'hidden',
                        mb: 2.5,
                      }}
                    >
                      {dispatchStatus.map((s) => (
                        <Box
                          key={s.label}
                          sx={{ width: `${s.pct}%`, bgcolor: s.color, transition: 'width 0.4s' }}
                        />
                      ))}
                    </Box>

                    {/* Legend grid */}
                    <Grid container spacing={1}>
                      {dispatchStatus.map((s) => (
                        <Grid key={s.label} size={{ xs: 6 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            <Box
                              sx={{
                                width: 10,
                                height: 10,
                                borderRadius: '50%',
                                bgcolor: s.color,
                                flexShrink: 0,
                              }}
                            />
                            <Typography variant="body2" sx={{ fontSize: 13 }}>
                              {s.label}
                            </Typography>
                            <Typography variant="caption" sx={{ color: 'text.secondary', ml: 0.5 }}>
                              {s.count} ({s.pct}%)
                            </Typography>
                          </Box>
                        </Grid>
                      ))}
                    </Grid>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          </Box>
        )}
      </Box>
    </Box>
  );
}
