import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { chatApi, supplyAgentApi } from '@/api';
import type { AgentOverviewResponse, SupplyDelayResponse } from '@/api';

import { DateRangeFilter, SupplyAgentPageSkeleton } from '@/components';
import RefreshIcon from '@mui/icons-material/Refresh';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import MoveToInboxOutlinedIcon from '@mui/icons-material/MoveToInboxOutlined';
import OutboxOutlinedIcon from '@mui/icons-material/OutboxOutlined';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import CheckIcon from '@mui/icons-material/Check';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Grid2 from '@mui/material/Grid2';
import LinearProgress from '@mui/material/LinearProgress';
import Paper from '@mui/material/Paper';
import Tab from '@mui/material/Tab';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Pagination from '@mui/material/Pagination';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';

// ── Types ─────────────────────────────────────────────────────────────────────
type Priority = 'HIGH' | 'MEDIUM' | 'LOW';
type TrackStatus = 'Delayed' | 'Ready for Pickup' | 'In Transit' | 'On Schedule';
type RiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';

interface InboundRow {
    po: string;
    supplier: string;
    material: string;
    status: TrackStatus;
    risk: RiskLevel;
    supplierScore: number;
    arrivalDate: string;
    overdue: string | null;
}

interface OutboundRow {
    ord: string;
    customer: string;
    material: string;
    status: TrackStatus;
    dispatchRisk: RiskLevel;
    fulfillmentScore: number;
    shipDate: string;
    overdue: string | null;
}

// ── Static data ───────────────────────────────────────────────────────────────
const PRIORITY_COLOR: Record<Priority, string> = { HIGH: '#dc2626', MEDIUM: '#f97316', LOW: '#16a34a' };
const PRIORITY_BG: Record<Priority, string> = { HIGH: '#fef2f2', MEDIUM: '#fff7ed', LOW: '#f0fdf4' };

const STATUS_TRACK: Record<TrackStatus, { barColor: string; textColor: string; fill: number }> = {
    'Delayed': { barColor: '#dc2626', textColor: '#dc2626', fill: 60 },
    'Ready for Pickup': { barColor: '#f59e0b', textColor: '#f59e0b', fill: 68 },
    'In Transit': { barColor: '#2563eb', textColor: '#2563eb', fill: 80 },
    'On Schedule': { barColor: '#16a34a', textColor: '#16a34a', fill: 90 },
};

const RISK_CHIP: Record<RiskLevel, { bgcolor: string; color: string }> = {
    HIGH: { bgcolor: '#dc2626', color: '#fff' },
    MEDIUM: { bgcolor: '#f59e0b', color: '#fff' },
    LOW: { bgcolor: '#dcfce7', color: '#16a34a' },
};

const PAGE_SIZE = 5;

function StatusBar({ status }: { status: TrackStatus }) {
    const s = STATUS_TRACK[status];
    return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ width: 80, height: 6, bgcolor: '#f3f4f6', borderRadius: 3, overflow: 'hidden', flexShrink: 0 }}>
                <Box sx={{ width: `${s.fill}%`, height: '100%', bgcolor: s.barColor, borderRadius: 3 }} />
            </Box>
            <Typography sx={{ fontSize: 12, fontWeight: 700, color: s.textColor, whiteSpace: 'nowrap' }}>{status}</Typography>
        </Box>
    );
}

function ScoreCell({ score }: { score: number }) {
    const color = score < 30 ? '#dc2626' : score < 65 ? '#f59e0b' : '#16a34a';
    return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} />
            <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#374151' }}>{score}</Typography>
        </Box>
    );
}

function DateCell({ date, overdue }: { date: string; overdue: string | null }) {
    return (
        <Box>
            <Typography sx={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>{date}</Typography>
            <Typography sx={{ fontSize: 11, fontWeight: 700, color: overdue ? '#dc2626' : '#16a34a' }}>
                {overdue ?? 'On Schedule'}
            </Typography>
        </Box>
    );
}

// ── Sub-components ────────────────────────────────────────────────────────────
function AgentConsoleTab({
    overview,
    supplyDelay,
    supplyDelayLoading = false,
    onRerun,
}: {
    overview?: AgentOverviewResponse;
    supplyDelay?: SupplyDelayResponse;
    supplyDelayLoading?: boolean;
    onRerun?: () => void;
}) {
    const agentStats = supplyDelay ? [
        { value: supplyDelay.stats.delayed_pos, label: 'DELAYED POS', color: '#f59e0b' },
        { value: supplyDelay.stats.risky_outbound, label: 'AT-RISK OUTBOUND', color: '#ef4444' },
        { value: supplyDelay.stats.critical_suppliers.length, label: 'CRITICAL SUPPLIERS', color: '#f97316' },
        { value: supplyDelay.recommendations.length, label: 'RECOMMENDATIONS', color: '#dc2626' },
    ] : overview?.stats ? [
        { value: overview.stats.delayedPOs, label: 'DELAYED POS', color: '#f59e0b' },
        { value: overview.stats.atRiskOutbound, label: 'AT-RISK OUTBOUND', color: '#ef4444' },
        { value: overview.stats.criticalSuppliers, label: 'CRITICAL SUPPLIERS', color: '#f97316' },
        { value: overview.stats.immediateActions, label: 'IMMEDIATE ACTIONS', color: '#dc2626' },
    ] : [];
    const attentionItems = supplyDelay
        ? supplyDelay.delayed_inbound.map((po) => ({
            po: po.po_number,
            priority: po.risk_level.toUpperCase() as Priority,
            supplier: po.supplier,
            sku: po.material,
            eta: po.eta,
            blocksOrder: po.affected_outbound[0]?.order_number ?? '—',
            blocksLabel: po.affected_outbound[0]?.customer ?? '—',
            suggestion: po.recommendation,
            affectedCount: po.affected_count,
        }))
        : overview?.attentionItems.map((a) => ({
            ...a,
            eta: (() => { try { return new Date(a.eta).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); } catch { return a.eta; } })(),
            affectedCount: 1,
        })) ?? [];
    const recommendedActions = supplyDelay
        ? supplyDelay.recommendations.map((text, i) => ({ id: i + 1, text }))
        : overview?.recommendedActions ?? [
            { id: 1, text: 'Escalate immediately with NVIDIA Enterprise, Mellanox / NVIDIA, AMD Global Supply, SK Hynix Korea, Micron Technology for expedited shipping.' },
            { id: 2, text: 'Trigger emergency reorder for 8 critical SKUs.' },
            { id: 3, text: 'Review 3 high-risk outbound orders — consider partial fulfillment.' },
        ];

    const AGENT_STEPS = [
        'Scanning delayed inbound POs...',
        'Checking at-risk outbound orders...',
        'Assessing inventory impact...',
        'Synthesizing AI insight...',
    ];

    const [animStep, setAnimStep] = useState(0);
    useEffect(() => {
        if (!supplyDelayLoading) { setAnimStep(0); return; }
        setAnimStep(0);
        const timers = [
            setTimeout(() => setAnimStep(1), 700),
            setTimeout(() => setAnimStep(2), 1500),
            setTimeout(() => setAnimStep(3), 2400),
        ];
        return () => timers.forEach(clearTimeout);
    }, [supplyDelayLoading]);

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>

            {/* Agent header */}
            <Paper variant="outlined" sx={{ p: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderRadius: 2 }}>
                <Box>
                    <Typography variant="h6" fontWeight={700}>AI Supply Delay Agent</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                        Multi-step AI agent — scans inbound, outbound &amp; inventory, then synthesises risk insights
                    </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    {supplyDelayLoading ? (
                        <Typography sx={{ fontSize: 14, fontWeight: 700, color: '#01a982' }}>Agent Running...</Typography>
                    ) : (
                        <>
                            <Typography variant="caption" color="text.secondary">Last run: {overview?.lastRunAt ? new Date(overview.lastRunAt).toLocaleTimeString() : '12:03:15 AM'}</Typography>
                            <Button variant="outlined" startIcon={<RefreshIcon />} size="small"
                                onClick={onRerun}
                                sx={{
                                    color: '#01a982', borderColor: '#01a982', textTransform: 'none', fontWeight: 600, whiteSpace: 'nowrap',
                                    '&:hover': { borderColor: '#018a6e', bgcolor: 'rgba(1,169,130,.06)' }
                                }}>
                                Re-run Analysis
                            </Button>
                        </>
                    )}
                </Box>
            </Paper>

            {/* Agent progress panel */}
            {supplyDelayLoading && (
                <Box
                    sx={{
                        bgcolor: '#f0fdf8',
                        border: '1px solid #c8f0e4',
                        borderRadius: 2,
                        p: 2.5,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 0,
                    }}
                >
                    {/* Running header */}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                        <Box
                            sx={{
                                width: 10, height: 10, borderRadius: '50%', bgcolor: '#01a982', flexShrink: 0,
                                animation: 'sdPulse 1.4s ease-in-out infinite',
                                '@keyframes sdPulse': {
                                    '0%, 100%': { opacity: 1, transform: 'scale(1)' },
                                    '50%': { opacity: 0.45, transform: 'scale(0.75)' },
                                },
                            }}
                        />
                        <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#01a982' }}>Agent is running...</Typography>
                    </Box>

                    {/* Steps */}
                    {AGENT_STEPS.map((label, idx) => {
                        const done = idx < animStep;
                        const active = idx === animStep;
                        if (!done && !active) return null;
                        return (
                            <Box
                                key={idx}
                                sx={{
                                    display: 'flex', alignItems: 'center', gap: 1.5,
                                    py: 1.25,
                                    borderBottom: idx < AGENT_STEPS.length - 1 ? '1px solid #d1fae8' : 'none',
                                }}
                            >
                                {done ? (
                                    <CheckIcon sx={{ fontSize: 18, color: '#01a982', flexShrink: 0 }} />
                                ) : (
                                    <AutorenewIcon
                                        sx={{
                                            fontSize: 18, color: '#01a982', flexShrink: 0,
                                            animation: 'sdSpin 1s linear infinite',
                                            '@keyframes sdSpin': {
                                                from: { transform: 'rotate(0deg)' },
                                                to: { transform: 'rotate(360deg)' },
                                            },
                                        }}
                                    />
                                )}
                                <Typography
                                    sx={{
                                        fontSize: 13,
                                        fontWeight: active ? 700 : 600,
                                        color: done ? '#059669' : '#01a982',
                                    }}
                                >
                                    {label}
                                </Typography>
                            </Box>
                        );
                    })}
                </Box>
            )}

            {!supplyDelayLoading && (<>

                {/* Critical alert */}
                <Box sx={{ bgcolor: '#fef2f2', border: '1px solid #fecaca', borderRadius: 2, p: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#dc2626' }} />
                            <Typography sx={{ fontSize: 12, fontWeight: 800, color: '#dc2626', letterSpacing: 1 }}>CRITICAL ALERT</Typography>
                        </Box>
                        <Chip label={`LLM BASED — ${supplyDelay?.confidence ?? overview?.confidencePct ?? 94}% CONFIDENCE`} size="small"
                            sx={{ fontSize: 10, fontWeight: 700, bgcolor: '#f3f4f6', color: '#6b7280', height: 22 }} />
                    </Box>
                    {supplyDelayLoading && (
                        <LinearProgress sx={{ height: 3, borderRadius: 1, my: 0.75, '& .MuiLinearProgress-bar': { bgcolor: '#dc2626' }, bgcolor: '#fecaca' }} />
                    )}
                    <Typography variant="body2" sx={{ lineHeight: 1.8, color: '#374151' }}>
                        {supplyDelay?.insight ?? (overview?.criticalAlert ? (
                            <>
                                <strong>{overview.criticalAlert.overdueSuppliers.length} inbound POs</strong> are critically overdue from{' '}
                                {overview.criticalAlert.overdueSuppliers.map((s, i, arr) => (
                                    <Box key={s} component="span">
                                        <Box component="span" sx={{ color: '#2563eb', fontWeight: 600 }}>{s}</Box>
                                        {i < arr.length - 1 ? ', ' : '. '}
                                    </Box>
                                ))}
                                <strong>{overview.criticalAlert.criticalSkuCount} SKUs</strong> are at critical stock levels — immediate action required.{' '}
                                <strong>{overview.criticalAlert.atRiskOutboundCount} outbound orders</strong> are at high dispatch risk.
                            </>
                        ) : (
                            <>
                                <strong>5 inbound POs</strong> are critically overdue from{' '}
                                {['NVIDIA Enterprise', 'Mellanox / NVIDIA', 'AMD Global Supply', 'SK Hynix Korea', 'Micron Technology'].map((s, i, arr) => (
                                    <Box key={s} component="span">
                                        <Box component="span" sx={{ color: '#2563eb', fontWeight: 600 }}>{s}</Box>
                                        {i < arr.length - 1 ? ', ' : '. '}
                                    </Box>
                                ))}
                                <strong>8 SKUs</strong> are at critical stock levels — immediate action required.{' '}
                                <strong>3 outbound orders</strong> are at high dispatch risk.
                            </>
                        ))}
                    </Typography>
                </Box>

                {/* Stat cards */}
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2 }}>
                    {agentStats.map((s) => (
                        <Paper key={s.label} variant="outlined" sx={{ p: 2.5, textAlign: 'center', borderRadius: 2, borderBottom: `3px solid ${s.color}` }}>
                            <Typography sx={{ fontSize: 40, fontWeight: 800, lineHeight: 1, color: '#111827', mb: 0.5 }}>{s.value}</Typography>
                            <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#6b7280', letterSpacing: 0.8 }}>{s.label}</Typography>
                        </Paper>
                    ))}
                </Box>

                {/* Two-column section */}
                <Grid2 container spacing={2.5}>

                    {/* Recommended actions */}
                    <Grid2 size={{ xs: 12, md: 5 }}>
                        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
                            <Box sx={{ px: 2.5, py: 1.5, bgcolor: '#f9fafb', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography sx={{ fontSize: 12, fontWeight: 800, letterSpacing: 0.8, color: '#374151' }}>RECOMMENDED ACTIONS</Typography>
                                <Typography sx={{ fontSize: 11, color: '#9ca3af', fontWeight: 600 }}>Automated Strategy</Typography>
                            </Box>
                            <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
                                {recommendedActions.map((a) => (
                                    <Box key={a.id} sx={{ display: 'flex', gap: 1.5 }}>
                                        <Box sx={{ width: 24, height: 24, borderRadius: '50%', bgcolor: '#01a982', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                            <Typography sx={{ fontSize: 12, fontWeight: 800, color: '#fff' }}>{a.id}</Typography>
                                        </Box>
                                        <Typography variant="body2" sx={{ lineHeight: 1.75, color: '#374151', pt: 0.25 }}>{a.text}</Typography>
                                    </Box>
                                ))}
                            </Box>
                        </Paper>
                    </Grid2>

                    {/* Needs immediate attention */}
                    <Grid2 size={{ xs: 12, md: 7 }}>
                        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
                            <Box sx={{ px: 2.5, py: 1.5, bgcolor: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                                <Typography sx={{ fontSize: 12, fontWeight: 800, letterSpacing: 0.8, color: '#374151' }}>NEEDS IMMEDIATE ATTENTION</Typography>
                            </Box>
                            <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5, maxHeight: 440, overflowY: 'auto' }}>
                                {attentionItems.map((item) => (
                                    <Box key={item.po} sx={{ border: '1px solid #e5e7eb', borderRadius: 1.5, p: 1.75 }}>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
                                            <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#6b7280', fontFamily: 'monospace' }}>{item.po}</Typography>
                                            <Chip label={item.priority} size="small"
                                                sx={{ fontSize: 10, fontWeight: 800, height: 20, bgcolor: PRIORITY_BG[item.priority], color: PRIORITY_COLOR[item.priority], border: `1px solid ${PRIORITY_COLOR[item.priority]}44` }} />
                                        </Box>
                                        <Typography sx={{ fontSize: 14, fontWeight: 700, color: '#111827', mb: 0.5 }}>
                                            {item.supplier} — {item.sku}
                                        </Typography>
                                        <Typography sx={{ fontSize: 12, color: '#6b7280', mb: 0.75 }}>ETA: {item.eta}</Typography>
                                        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.75, mb: 0.5 }}>
                                            <WarningAmberIcon sx={{ fontSize: 14, color: '#dc2626', mt: 0.1, flexShrink: 0 }} />
                                            <Typography sx={{ fontSize: 12, color: '#dc2626', fontWeight: 600, lineHeight: 1.5 }}>
                                                Blocks {item.affectedCount ?? 1} outbound order{(item.affectedCount ?? 1) !== 1 ? 's' : ''} : {item.blocksOrder} — {item.blocksLabel}
                                            </Typography>
                                        </Box>
                                        <Typography sx={{ fontSize: 11, color: '#9ca3af', fontStyle: 'italic', mb: 1.25 }}>{item.suggestion}</Typography>
                                        <Button variant="contained" size="small" fullWidth
                                            sx={{ bgcolor: '#111827', color: '#fff', textTransform: 'none', fontWeight: 700, fontSize: 12, borderRadius: 1, '&:hover': { bgcolor: '#1f2937' } }}>
                                            + Create Action
                                        </Button>
                                    </Box>
                                ))}
                            </Box>
                        </Paper>
                    </Grid2>
                </Grid2>
            </>)}
        </Box>
    );
}

function InboundOrdersTab({ items = [] }: { items?: InboundRow[] }) {
    const [page, setPage] = useState(1);
    const rows = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const pageCount = Math.ceil(items.length / PAGE_SIZE);

    return (
        <Paper variant="outlined" sx={{ borderRadius: 2 }}>
            <Box sx={{ px: 2.5, pt: 2.5, pb: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box>
                    <Typography variant="h6" fontWeight={700}>Inbound Supply Tracker</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>Tracking currently overdue purchase manifestations</Typography>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{rows.length} items listed</Typography>
            </Box>
            <TableContainer>
                <Table>
                    <TableHead>
                        <TableRow>
                            {['PO NUMBER', 'SUPPLIER', 'MATERIAL', 'STATUS & TIMELINE', 'RISK', 'SUPPLIER SCORE', 'ARRIVAL DATE'].map((h) => (
                                <TableCell key={h} sx={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', letterSpacing: 0.6, py: 1.5, borderBottom: '1px solid #f3f4f6' }}>{h}</TableCell>
                            ))}
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {rows.map((o) => (
                            <TableRow key={o.po} hover sx={{ '& td': { py: 2, borderBottom: '1px solid #f9fafb' } }}>
                                <TableCell sx={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>{o.po}</TableCell>
                                <TableCell sx={{ fontSize: 13, color: '#374151' }}>{o.supplier}</TableCell>
                                <TableCell sx={{ fontSize: 13, color: '#01a982', fontWeight: 600 }}>{o.material}</TableCell>
                                <TableCell><StatusBar status={o.status} /></TableCell>
                                <TableCell>
                                    <Chip label={o.risk} size="small"
                                        sx={{ fontSize: 11, fontWeight: 800, height: 24, borderRadius: 1, minWidth: 64, bgcolor: RISK_CHIP[o.risk].bgcolor, color: RISK_CHIP[o.risk].color }} />
                                </TableCell>
                                <TableCell><ScoreCell score={o.supplierScore} /></TableCell>
                                <TableCell><DateCell date={o.arrivalDate} overdue={o.overdue} /></TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
            {pageCount > 1 && (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 2, borderTop: '1px solid #f3f4f6' }}>
                    <Pagination count={pageCount} page={page} onChange={(_, v) => setPage(v)} size="small"
                        sx={{ '& .MuiPaginationItem-root': { fontWeight: 600 }, '& .Mui-selected': { bgcolor: '#01a982 !important', color: '#fff !important' } }} />
                </Box>
            )}
        </Paper>
    );
}

function OutboundOrdersTab({ items = [] }: { items?: OutboundRow[] }) {
    const [page, setPage] = useState(1);
    const rows = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const pageCount = Math.ceil(items.length / PAGE_SIZE);

    return (
        <Paper variant="outlined" sx={{ borderRadius: 2 }}>
            <Box sx={{ px: 2.5, pt: 2.5, pb: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Box>
                    <Typography variant="h6" fontWeight={700}>Outbound Supply Tracker</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>Tracking currently overdue customer consignments</Typography>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{rows.length} items listed</Typography>
            </Box>
            <TableContainer>
                <Table>
                    <TableHead>
                        <TableRow>
                            {['ORDER NUMBER', 'CUSTOMER / DESTINATION', 'MATERIAL', 'STATUS & TIMELINE', 'DISPATCH RISK', 'FULFILLMENT SCORE', 'EXP. SHIP DATE'].map((h) => (
                                <TableCell key={h} sx={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', letterSpacing: 0.6, py: 1.5, borderBottom: '1px solid #f3f4f6' }}>{h}</TableCell>
                            ))}
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {rows.map((o) => (
                            <TableRow key={o.ord} hover sx={{ '& td': { py: 2, borderBottom: '1px solid #f9fafb' } }}>
                                <TableCell sx={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>{o.ord}</TableCell>
                                <TableCell sx={{ fontSize: 13, color: '#374151' }}>{o.customer}</TableCell>
                                <TableCell sx={{ fontSize: 13, color: '#01a982', fontWeight: 600 }}>{o.material}</TableCell>
                                <TableCell><StatusBar status={o.status} /></TableCell>
                                <TableCell>
                                    <Chip label={o.dispatchRisk} size="small"
                                        sx={{ fontSize: 11, fontWeight: 800, height: 24, borderRadius: 1, minWidth: 64, bgcolor: RISK_CHIP[o.dispatchRisk].bgcolor, color: RISK_CHIP[o.dispatchRisk].color }} />
                                </TableCell>
                                <TableCell><ScoreCell score={o.fulfillmentScore} /></TableCell>
                                <TableCell><DateCell date={o.shipDate} overdue={o.overdue} /></TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
            {pageCount > 1 && (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 2, borderTop: '1px solid #f3f4f6' }}>
                    <Pagination count={pageCount} page={page} onChange={(_, v) => setPage(v)} size="small"
                        sx={{ '& .MuiPaginationItem-root': { fontWeight: 600 }, '& .Mui-selected': { bgcolor: '#01a982 !important', color: '#fff !important' } }} />
                </Box>
            )}
        </Paper>
    );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function SupplyAgentPage() {
    const [tab, setTab] = useState(0);
    const [dateRange, setDateRange] = useState(() => {
        const to = new Date().toISOString().split('T')[0];
        const d = new Date(); d.setDate(d.getDate() - 30);
        return { from: d.toISOString().split('T')[0], to };
    });

    const overviewQ = useQuery({ queryKey: ['supply-agent-overview', dateRange], queryFn: () => supplyAgentApi.getOverview(dateRange) });
    const inboundQ = useQuery({ queryKey: ['supply-agent-inbound', dateRange], queryFn: () => supplyAgentApi.getInboundOrders(dateRange) });
    const outboundQ = useQuery({ queryKey: ['supply-agent-outbound', dateRange], queryFn: () => supplyAgentApi.getOutboundOrders(dateRange) });
    const supplyDelayQ = useQuery({ queryKey: ['supply-delay'], queryFn: () => chatApi.getSupplyDelay() });

    const isFetching = overviewQ.isFetching || inboundQ.isFetching || outboundQ.isFetching;
    const isLoading = overviewQ.isLoading || inboundQ.isLoading || outboundQ.isLoading;
    const hasError = overviewQ.isError || inboundQ.isError || outboundQ.isError || supplyDelayQ.isError;

    const inboundItems = inboundQ.data?.items.map((r) => ({ ...r, overdue: r.overdueLabel })) ?? [];
    const outboundItems = outboundQ.data?.items.map((r) => ({ ...r, overdue: r.overdueLabel })) ?? [];

    if (isLoading) return <SupplyAgentPageSkeleton />;

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {isFetching && <LinearProgress sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 9999 }} />}
            {hasError && (
                <Alert severity="error" onClose={() => { overviewQ.refetch(); inboundQ.refetch(); outboundQ.refetch(); }}>
                    Failed to load supply agent data. Click × to retry.
                </Alert>
            )}
            <DateRangeFilter value={dateRange} onChange={(from, to) => setDateRange({ from, to })} />
            <Box sx={{ borderBottom: '1px solid #e5e7eb' }}>
                <Tabs value={tab} onChange={(_, v: number) => setTab(v)}
                    sx={{ minHeight: 36, '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, fontSize: 13, minHeight: 36, py: 0.5 }, '& .MuiTabs-indicator': { bgcolor: '#01a982' }, '& .Mui-selected': { color: '#01a982 !important' } }}>
                    <Tab icon={<SmartToyOutlinedIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="Agent Console" />
                    <Tab icon={<MoveToInboxOutlinedIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="Inbound Orders" />
                    <Tab icon={<OutboxOutlinedIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="Outbound Orders" />
                </Tabs>
            </Box>

            {tab === 0 && <AgentConsoleTab overview={overviewQ.data} supplyDelay={supplyDelayQ.data} supplyDelayLoading={supplyDelayQ.isFetching} onRerun={() => supplyDelayQ.refetch()} />}
            {tab === 1 && <InboundOrdersTab items={inboundItems} />}
            {tab === 2 && <OutboundOrdersTab items={outboundItems} />}
        </Box>
    );
}
