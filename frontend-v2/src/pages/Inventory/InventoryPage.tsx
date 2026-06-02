import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { chatApi, inventoryApi } from '@/api';
import { useDebounce } from '@/hooks';

import CloseIcon from '@mui/icons-material/Close';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import Grid from '@mui/material/Grid2';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import LinearProgress from '@mui/material/LinearProgress';
import Skeleton from '@mui/material/Skeleton';
import Tab from '@mui/material/Tab';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { DateRangeFilter, InventoryPageSkeleton } from '@/components';

interface StatusCardProps {
    status: string;
    icon: string;
    iconColor: string;
    topColor: string;
    count: number;
    total: number;
}

function StatusCard({ status, icon, iconColor, topColor, count, total }: StatusCardProps) {
    return (
        <Card
            variant="outlined"
            sx={{
                borderRadius: 3,
                borderTop: `4px solid ${topColor}`,
                borderLeft: 'none',
                height: '100%',
                cursor: 'pointer',
                transition: 'box-shadow 0.2s',
                '&:hover': { boxShadow: 4 },
            }}
        >
            <CardContent
                sx={{
                    p: 3,
                    '&:last-child': { pb: 3 },
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: 1,
                }}
            >
                {/* Status label with icon */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    <Typography sx={{ fontSize: 13, color: iconColor, lineHeight: 1 }}>{icon}</Typography>
                    <Typography
                        sx={{
                            fontSize: 12,
                            fontWeight: 800,
                            color: iconColor,
                            letterSpacing: 1,
                            textTransform: 'uppercase',
                        }}
                    >
                        {status}
                    </Typography>
                </Box>

                {/* Count */}
                <Typography
                    sx={{
                        fontSize: 52,
                        fontWeight: 900,
                        lineHeight: 1,
                        color: '#1a2230',
                        mt: 0.5,
                    }}
                >
                    {count}
                </Typography>

                {/* Subtitle */}
                <Typography
                    sx={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: 'text.disabled',
                        letterSpacing: 1,
                        textTransform: 'uppercase',
                    }}
                >
                    of {total} SKUs
                </Typography>
            </CardContent>
        </Card>
    );
}

const STATUS_CARDS: StatusCardProps[] = [
    {
        status: 'Critical',
        icon: '♦',
        iconColor: '#e53935',
        topColor: '#e53935',
        count: 8,
        total: 51,
    },
    {
        status: 'Low Stock',
        icon: '▲',
        iconColor: '#f9a825',
        topColor: '#f9a825',
        count: 13,
        total: 51,
    },
    {
        status: 'Healthy',
        icon: '●',
        iconColor: '#43a047',
        topColor: '#43a047',
        count: 13,
        total: 51,
    },
    {
        status: 'Excess',
        icon: '■',
        iconColor: '#0288d1',
        topColor: '#0288d1',
        count: 17,
        total: 51,
    },
];

type SkuStatus = 'CRITICAL' | 'LOW STOCK' | 'HEALTHY' | 'EXCESS';

const STATUS_COLORS: Record<SkuStatus, string> = {
    CRITICAL: '#e53935',
    'LOW STOCK': '#f9a825',
    HEALTHY: '#43a047',
    EXCESS: '#0288d1',
};

const STATUS_BG: Record<SkuStatus, string> = {
    CRITICAL: '#fdecea',
    'LOW STOCK': '#fff8e1',
    HEALTHY: '#e8f5e9',
    EXCESS: '#e1f5fe',
};

const HEATMAP_CATEGORIES: { status: SkuStatus; icon: string }[] = [
    { status: 'CRITICAL', icon: '♦' },
    { status: 'LOW STOCK', icon: '▲' },
    { status: 'HEALTHY', icon: '●' },
    { status: 'EXCESS', icon: '■' },
];

export default function InventoryPage() {
    const [search, setSearch] = useState('');
    const [activeLocation, setActiveLocation] = useState<string>('Chennai');
    const [rootCauseOpen, setRootCauseOpen] = useState(false);
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(5);
    const [aiTab, setAiTab] = useState(0);
    const [dateRange, setDateRange] = useState(() => {
        const to = new Date().toISOString().split('T')[0];
        const d = new Date(); d.setDate(d.getDate() - 30);
        return { from: d.toISOString().split('T')[0], to };
    });

    const debouncedSearch = useDebounce(search, 400);

    const summaryQ = useQuery({ queryKey: ['inventory-summary', dateRange], queryFn: () => inventoryApi.getSummary(dateRange) });
    const skusQ = useQuery({ queryKey: ['inventory-skus', dateRange, debouncedSearch], queryFn: () => inventoryApi.getSkus({ ...dateRange, search: debouncedSearch }) });
    const analyzeQ = useQuery({ queryKey: ['inventory-analyze'], queryFn: () => chatApi.analyze() });
    const heatmapQ = useQuery({ queryKey: ['inventory-heatmap', dateRange], queryFn: () => inventoryApi.getHeatmap(dateRange) });
    const rootCauseQ = useQuery({
        queryKey: ['root-cause', activeLocation],
        queryFn: () => chatApi.getRootCause(activeLocation),
        enabled: rootCauseOpen,
    });

    const isLoading = summaryQ.isLoading || skusQ.isLoading;
    const hasError = summaryQ.isError || skusQ.isError || analyzeQ.isError || heatmapQ.isError;

    const sumData = summaryQ.data;
    const statusCards = sumData ? [
        { ...STATUS_CARDS[0], count: sumData.statusCounts['CRITICAL'].count, total: sumData.statusCounts['CRITICAL'].total },
        { ...STATUS_CARDS[1], count: sumData.statusCounts['LOW STOCK'].count, total: sumData.statusCounts['LOW STOCK'].total },
        { ...STATUS_CARDS[2], count: sumData.statusCounts['HEALTHY'].count, total: sumData.statusCounts['HEALTHY'].total },
        { ...STATUS_CARDS[3], count: sumData.statusCounts['EXCESS'].count, total: sumData.statusCounts['EXCESS'].total },
    ] : [];

    const skuItems = skusQ.data?.items ?? [];
    const topActions = analyzeQ.data?.top_actions ?? [];
    const confidencePct = analyzeQ.data?.confidence ?? 0;
    const heatmapLocations = heatmapQ.data?.locations ?? [];

    const filtered = skuItems.filter(
        (r) =>
            r.sku.toLowerCase().includes(search.toLowerCase()) ||
            r.product.toLowerCase().includes(search.toLowerCase()) ||
            r.location.toLowerCase().includes(search.toLowerCase()),
    );

    const paginated = filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

    if (isLoading) return <InventoryPageSkeleton />;

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {hasError && (
                <Alert severity="error" onClose={() => { summaryQ.refetch(); skusQ.refetch(); analyzeQ.refetch(); heatmapQ.refetch(); }}>
                    Failed to load inventory data. Click × to retry.
                </Alert>
            )}
            <DateRangeFilter value={dateRange} onChange={(from, to) => setDateRange({ from, to })} />
            <Grid container spacing={3}>
                {statusCards.map((card) => (
                    <Grid key={card.status} size={{ xs: 12, sm: 6, md: 3 }}>
                        <StatusCard {...card} />
                    </Grid>
                ))}
            </Grid>

            {/* AI Analysis Panel */}
            <Card
                variant="outlined"
                sx={{
                    borderRadius: 3,
                    borderColor: '#c8f0e4',
                    background: 'linear-gradient(135deg, #f0fdf8 0%, #ffffff 100%)',
                }}
            >
                {analyzeQ.isFetching && (
                    <LinearProgress
                        sx={{
                            borderRadius: '12px 12px 0 0',
                            height: 3,
                            '& .MuiLinearProgress-bar': { bgcolor: '#01a982' },
                            bgcolor: '#c8f0e4',
                        }}
                    />
                )}
                <CardContent sx={{ p: 3, '&:last-child': { pb: 3 } }}>
                    {/* Tabs + confidence */}
                    <Box
                        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}
                    >
                        <Tabs
                            value={aiTab}
                            onChange={(_e, v) => setAiTab(v)}
                            sx={{
                                minHeight: 32,
                                '& .MuiTabs-indicator': { display: 'none' },
                                '& .MuiTab-root': {
                                    minHeight: 32,
                                    py: 0,
                                    px: 1.5,
                                    fontSize: 11,
                                    fontWeight: 800,
                                    letterSpacing: 0.8,
                                    textTransform: 'uppercase',
                                    color: 'text.disabled',
                                },
                                '& .Mui-selected': { color: '#fff !important' },
                            }}
                        >
                            <Tab
                                label="AI Analysis"
                                value={0}
                                sx={{
                                    bgcolor: aiTab === 0 ? '#01a982' : 'transparent',
                                    borderRadius: 6,
                                    color: aiTab === 0 ? '#fff !important' : 'text.disabled',
                                }}
                            />
                        </Tabs>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            {analyzeQ.isFetching ? (
                                <Skeleton variant="text" width={90} height={20} sx={{ borderRadius: 1 }} />
                            ) : (
                                <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                                    Confidence: {confidencePct}%
                                </Typography>
                            )}
                            <RefreshIcon
                                sx={{ fontSize: 16, color: 'text.disabled', cursor: 'pointer' }}
                                onClick={() => analyzeQ.refetch()}
                            />
                        </Box>
                    </Box>

                    {/* Body */}
                    <Grid container spacing={4}>
                        {/* Left: Root cause */}
                        <Grid size={{ xs: 12, md: 6 }}>
                            <Typography
                                sx={{
                                    fontSize: 10,
                                    fontWeight: 800,
                                    color: 'text.disabled',
                                    letterSpacing: 1,
                                    mb: 1.5,
                                    textTransform: 'uppercase',
                                }}
                            >
                                Root Cause Detected
                            </Typography>
                            {analyzeQ.isFetching ? (
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                                    <Skeleton variant="text" width="92%" height={18} />
                                    <Skeleton variant="text" width="85%" height={18} />
                                    <Skeleton variant="text" width="78%" height={18} />
                                    <Skeleton variant="text" width="60%" height={18} />
                                </Box>
                            ) : (
                                <Typography sx={{ fontSize: 13, color: '#444', lineHeight: 1.8 }}>
                                    {analyzeQ.data?.insight ?? '—'}
                                </Typography>
                            )}
                        </Grid>

                        {/* Right: Recommended actions */}
                        <Grid size={{ xs: 12, md: 6 }}>
                            <Typography
                                sx={{
                                    fontSize: 10,
                                    fontWeight: 800,
                                    color: 'text.disabled',
                                    letterSpacing: 1,
                                    mb: 1.5,
                                    textTransform: 'uppercase',
                                }}
                            >
                                Recommended Actions
                            </Typography>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                                {analyzeQ.isFetching
                                    ? [0, 1, 2].map((i) => (
                                        <Box
                                            key={i}
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 1.5,
                                                border: '1px solid #e8e8e8',
                                                borderRadius: 2,
                                                px: 2,
                                                py: 1.25,
                                                bgcolor: '#fff',
                                            }}
                                        >
                                            <Skeleton variant="rounded" width={52} height={22} sx={{ borderRadius: 1, flexShrink: 0 }} />
                                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                                <Skeleton variant="text" width="80%" height={18} />
                                                <Skeleton variant="text" width="40%" height={14} />
                                            </Box>
                                            <Skeleton variant="rounded" width={68} height={28} sx={{ borderRadius: 6, flexShrink: 0 }} />
                                        </Box>
                                    ))
                                    : topActions.map((action, i) => {
                                        const isHigh = action.priority === 'High';
                                        const isMed = action.priority === 'Medium';
                                        const chipBg = isHigh ? '#fdecea' : isMed ? '#fff8e1' : '#e8f5e9';
                                        const chipColor = isHigh ? '#e53935' : isMed ? '#f9a825' : '#2e7d32';
                                        return (
                                            <Box
                                                key={i}
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: 1.5,
                                                    border: '1px solid #e8e8e8',
                                                    borderRadius: 2,
                                                    px: 2,
                                                    py: 1.25,
                                                    bgcolor: '#fff',
                                                }}
                                            >
                                                <Chip
                                                    label={action.priority.toUpperCase()}
                                                    size="small"
                                                    sx={{
                                                        bgcolor: chipBg,
                                                        color: chipColor,
                                                        fontWeight: 800,
                                                        fontSize: 10,
                                                        height: 22,
                                                        borderRadius: 1,
                                                        flexShrink: 0,
                                                    }}
                                                />
                                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                                    <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#1a2230' }}>
                                                        {action.action}
                                                    </Typography>
                                                    <Typography sx={{ fontSize: 11, color: 'text.secondary', fontWeight: 600 }}>
                                                        {action.source}
                                                    </Typography>
                                                </Box>
                                                <Button
                                                    variant="outlined"
                                                    size="small"
                                                    sx={{
                                                        borderRadius: 6,
                                                        fontSize: 11,
                                                        fontWeight: 700,
                                                        textTransform: 'none',
                                                        borderColor: '#e0e0e0',
                                                        color: 'text.secondary',
                                                        px: 1.5,
                                                        flexShrink: 0,
                                                        '&:hover': { borderColor: '#01a982', color: '#01a982' },
                                                    }}
                                                >
                                                    {action.source}
                                                </Button>
                                            </Box>
                                        );
                                    })}
                            </Box>
                        </Grid>

                    </Grid>
                </CardContent>
            </Card>

            {/* SKU Table + Heatmap */}
            <Grid container spacing={3} sx={{ alignItems: 'flex-start' }}>
                {/* Left: SKU table */}
                <Grid size={{ xs: 12, md: 8 }}>
                    <Card variant="outlined" sx={{ borderRadius: 3 }}>
                        <CardContent sx={{ p: 3, '&:last-child': { pb: 3 } }}>
                            {/* Header */}
                            <Box
                                sx={{
                                    display: 'flex',
                                    alignItems: 'flex-start',
                                    justifyContent: 'space-between',
                                    mb: 3,
                                    flexWrap: 'wrap',
                                    gap: 2,
                                }}
                            >
                                <Box>
                                    <Typography sx={{ fontWeight: 800, fontSize: 16, color: '#1a2230' }}>
                                        All SKUs — Inventory Status
                                    </Typography>
                                    <Typography sx={{ fontSize: 12, color: 'text.secondary', mt: 0.25 }}>
                                        Tracking and sorting active components scope
                                    </Typography>
                                </Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                    <TextField
                                        size="small"
                                        placeholder="Search SKUs, locations…"
                                        value={search}
                                        onChange={(e) => {
                                            setSearch(e.target.value);
                                            setPage(0);
                                        }}
                                        slotProps={{
                                            input: {
                                                startAdornment: (
                                                    <InputAdornment position="start">
                                                        <SearchIcon sx={{ fontSize: 16, color: 'text.disabled' }} />
                                                    </InputAdornment>
                                                ),
                                            },
                                        }}
                                        sx={{ width: 220, '& .MuiOutlinedInput-root': { borderRadius: 6 } }}
                                    />
                                    <Typography sx={{ fontSize: 13, color: 'text.secondary', whiteSpace: 'nowrap' }}>
                                        {filtered.length} items
                                    </Typography>
                                </Box>
                            </Box>

                            {/* Table */}
                            <Table size="small" sx={{ tableLayout: 'fixed' }}>
                                <TableHead>
                                    <TableRow>
                                        {[
                                            'SKU',
                                            'PRODUCT',
                                            'LOCATION',
                                            'STOCK QTY',
                                            'DAILY DEMAND',
                                            'DAYS OF SUPPLY',
                                            'STATUS',
                                        ].map((col) => (
                                            <TableCell
                                                key={col}
                                                sx={{
                                                    fontSize: 10,
                                                    fontWeight: 800,
                                                    color: 'text.disabled',
                                                    letterSpacing: 0.8,
                                                    borderBottom: '1px solid',
                                                    borderColor: 'divider',
                                                    pb: 1,
                                                    width: col === 'DAYS OF SUPPLY' ? 160 : undefined,
                                                }}
                                            >
                                                {col}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {paginated.map((row) => (
                                        <TableRow
                                            key={row.sku}
                                            sx={{ '&:last-child td': { borderBottom: 0 }, '& td': { py: 1.5 } }}
                                        >
                                            <TableCell sx={{ fontWeight: 800, fontSize: 13, color: '#1a2230' }}>
                                                {row.sku}
                                            </TableCell>
                                            <TableCell
                                                sx={{
                                                    fontSize: 13,
                                                    color: '#01a982',
                                                    fontWeight: 500,
                                                    overflow: 'hidden',
                                                    textOverflow: 'ellipsis',
                                                    whiteSpace: 'nowrap',
                                                }}
                                            >
                                                {row.product}
                                            </TableCell>
                                            <TableCell sx={{ fontSize: 13, color: '#1a2230' }}>{row.location}</TableCell>
                                            <TableCell sx={{ fontSize: 13, color: '#1a2230', fontWeight: 600 }}>
                                                {row.stockQty}
                                            </TableCell>
                                            <TableCell sx={{ fontSize: 13, color: 'text.secondary' }}>
                                                {row.dailyDemand}
                                            </TableCell>
                                            <TableCell>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                    <LinearProgress
                                                        variant="determinate"
                                                        value={Math.min((row.daysOfSupply / 10) * 100, 100)}
                                                        sx={{
                                                            flex: 1,
                                                            height: 6,
                                                            borderRadius: 3,
                                                            bgcolor: '#f0f0f0',
                                                            '& .MuiLinearProgress-bar': {
                                                                bgcolor: STATUS_COLORS[row.status],
                                                                borderRadius: 3,
                                                            },
                                                        }}
                                                    />
                                                    <Typography
                                                        sx={{
                                                            fontSize: 12,
                                                            fontWeight: 700,
                                                            color: STATUS_COLORS[row.status],
                                                            minWidth: 28,
                                                            textAlign: 'right',
                                                        }}
                                                    >
                                                        {row.daysOfSupply}d
                                                    </Typography>
                                                </Box>
                                            </TableCell>
                                            <TableCell>
                                                <Chip
                                                    label={row.status}
                                                    size="small"
                                                    sx={{
                                                        bgcolor: STATUS_BG[row.status],
                                                        color: STATUS_COLORS[row.status],
                                                        fontWeight: 800,
                                                        fontSize: 10,
                                                        letterSpacing: 0.5,
                                                        height: 22,
                                                        borderRadius: 1,
                                                    }}
                                                />
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            <TablePagination
                                component="div"
                                count={filtered.length}
                                page={page}
                                rowsPerPage={rowsPerPage}
                                rowsPerPageOptions={[5, 10, 25]}
                                onPageChange={(_e, newPage) => setPage(newPage)}
                                onRowsPerPageChange={(e) => {
                                    setRowsPerPage(parseInt(e.target.value, 10));
                                    setPage(0);
                                }}
                                sx={{
                                    borderTop: '1px solid',
                                    borderColor: 'divider',
                                    mt: 1,
                                    '& .MuiTablePagination-toolbar': { px: 0 },
                                    '& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': {
                                        fontSize: 12,
                                        color: 'text.secondary',
                                    },
                                }}
                            />
                        </CardContent>
                    </Card>
                </Grid>

                {/* Right: Heatmap */}
                <Grid size={{ xs: 12, md: 4 }}>
                    <Card variant="outlined" sx={{ borderRadius: 3 }}>
                        <CardContent sx={{ p: 3, '&:last-child': { pb: 3 } }}>
                            <Typography sx={{ fontWeight: 800, fontSize: 16, color: '#1a2230', mb: 0.25 }}>
                                Inventory Health Heatmap
                            </Typography>
                            <Typography
                                sx={{
                                    fontSize: 10,
                                    fontWeight: 700,
                                    color: 'text.disabled',
                                    letterSpacing: 1,
                                    mb: 2.5,
                                }}
                            >
                                CLICK A LOCATION FOR ROOT CAUSE
                            </Typography>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                {HEATMAP_CATEGORIES.map(({ status, icon }) => {
                                    const locs = heatmapLocations.filter((l) => l.status === status);
                                    if (locs.length === 0) return null;
                                    const color = STATUS_COLORS[status];
                                    const bg = STATUS_BG[status];
                                    return (
                                        <Box key={status}>
                                            {/* Category header */}
                                            <Box
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: 0.75,
                                                    mb: 1,
                                                    pb: 0.75,
                                                    borderBottom: `2px solid ${color}`,
                                                }}
                                            >
                                                <Typography sx={{ fontSize: 12, color, lineHeight: 1 }}>{icon}</Typography>
                                                <Typography
                                                    sx={{
                                                        fontSize: 11,
                                                        fontWeight: 800,
                                                        color,
                                                        letterSpacing: 1,
                                                        textTransform: 'uppercase',
                                                    }}
                                                >
                                                    {status}
                                                </Typography>
                                                <Box
                                                    sx={{
                                                        ml: 'auto',
                                                        bgcolor: bg,
                                                        color,
                                                        fontWeight: 800,
                                                        fontSize: 10,
                                                        px: 1,
                                                        py: 0.25,
                                                        borderRadius: 10,
                                                    }}
                                                    component="span"
                                                >
                                                    {locs.length}
                                                </Box>
                                            </Box>
                                            {/* Location chips */}
                                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                                                {locs.map((loc) => {
                                                    const active = activeLocation === loc.name;
                                                    return (
                                                        <Box
                                                            key={loc.name}
                                                            onClick={() => { setActiveLocation(loc.name); setRootCauseOpen(true); }}
                                                            sx={{
                                                                border: '1.5px solid',
                                                                borderColor: active ? color : '#e0e0e0',
                                                                bgcolor: active ? bg : '#fafafa',
                                                                borderRadius: 2,
                                                                px: 1.5,
                                                                py: 0.75,
                                                                cursor: 'pointer',
                                                                transition: 'all 0.15s',
                                                                '&:hover': { borderColor: color, bgcolor: bg },
                                                            }}
                                                        >
                                                            <Typography
                                                                sx={{
                                                                    fontSize: 12,
                                                                    fontWeight: active ? 800 : 600,
                                                                    color: active ? color : '#555',
                                                                    letterSpacing: 0.3,
                                                                }}
                                                            >
                                                                {loc.name}
                                                            </Typography>
                                                        </Box>
                                                    );
                                                })}
                                            </Box>
                                        </Box>
                                    );
                                })}
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            {/* Root Cause Drawer */}
            <Drawer
                anchor="right"
                open={rootCauseOpen}
                onClose={() => setRootCauseOpen(false)}
                PaperProps={{ sx: { width: 500 } }}
            >
                {/* Header */}
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        px: 3,
                        py: 2,
                        borderBottom: '1px solid',
                        borderColor: 'divider',
                        bgcolor: '#f8fdfc',
                        flexShrink: 0,
                    }}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                        <Typography sx={{ fontWeight: 800, fontSize: 15, color: '#1a2230' }}>
                            {activeLocation}
                        </Typography>
                        {rootCauseQ.data && (
                            <Chip
                                label={rootCauseQ.data.status.toUpperCase()}
                                size="small"
                                sx={{
                                    bgcolor: rootCauseQ.data.status === 'critical' ? '#fdecea' : '#fff8e1',
                                    color: rootCauseQ.data.status === 'critical' ? '#e53935' : '#f9a825',
                                    fontWeight: 800,
                                    fontSize: 10,
                                    height: 22,
                                    borderRadius: 1,
                                }}
                            />
                        )}
                    </Box>
                    <IconButton size="small" onClick={() => setRootCauseOpen(false)}>
                        <CloseIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                </Box>

                {/* Progress bar while fetching */}
                {rootCauseQ.isFetching && (
                    <LinearProgress
                        sx={{
                            height: 3,
                            flexShrink: 0,
                            '& .MuiLinearProgress-bar': { bgcolor: '#01a982' },
                            bgcolor: '#c8f0e4',
                        }}
                    />
                )}

                {/* Body */}
                <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2.5, overflowY: 'auto', flex: 1 }}>
                    {rootCauseQ.isFetching ? (
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <Skeleton variant="rounded" height={84} sx={{ borderRadius: 2 }} />
                            <Skeleton variant="text" width="35%" height={14} />
                            {[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={46} sx={{ borderRadius: 2 }} />)}
                            <Skeleton variant="text" width="40%" height={14} sx={{ mt: 1 }} />
                            {[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={62} sx={{ borderRadius: 2 }} />)}
                            <Skeleton variant="rounded" height={72} sx={{ borderRadius: 2, mt: 1 }} />
                        </Box>
                    ) : rootCauseQ.data ? (
                        <>
                            {/* Root cause paragraph */}
                            <Box
                                sx={{
                                    bgcolor: '#f0fdf8',
                                    border: '1px solid #c8f0e4',
                                    borderRadius: 2,
                                    px: 2,
                                    py: 1.75,
                                }}
                            >
                                <Typography sx={{ fontSize: 13, color: '#1a2230', lineHeight: 1.8 }}>
                                    {rootCauseQ.data.root_cause}
                                </Typography>
                            </Box>

                            {/* Affected SKUs */}
                            <Box>
                                <Typography
                                    sx={{
                                        fontSize: 10, fontWeight: 800, color: 'text.disabled',
                                        letterSpacing: 1, textTransform: 'uppercase', mb: 1.25,
                                    }}
                                >
                                    Affected SKUs
                                </Typography>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                    {rootCauseQ.data.affected_skus.map((sku) => {
                                        const isCritical = sku.risk_level === 'critical';
                                        const isLow = sku.risk_level === 'low_stock';
                                        const chipBg = isCritical ? '#fdecea' : isLow ? '#fff8e1' : '#e8f5e9';
                                        const chipColor = isCritical ? '#e53935' : isLow ? '#f9a825' : '#2e7d32';
                                        return (
                                            <Box
                                                key={sku.sku}
                                                sx={{
                                                    display: 'flex', alignItems: 'center', gap: 1.5,
                                                    px: 2, py: 1, border: '1px solid #e8e8e8',
                                                    borderRadius: 2, bgcolor: '#fff',
                                                }}
                                            >
                                                <Typography sx={{ flex: 1, fontSize: 13, fontWeight: 700, color: '#1a2230' }}>
                                                    {sku.sku}
                                                </Typography>
                                                <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                                                    {sku.days_of_supply}d supply
                                                </Typography>
                                                <Chip
                                                    label={sku.risk_level.replace('_', ' ').toUpperCase()}
                                                    size="small"
                                                    sx={{
                                                        bgcolor: chipBg, color: chipColor,
                                                        fontWeight: 800, fontSize: 10, height: 22, borderRadius: 1,
                                                    }}
                                                />
                                            </Box>
                                        );
                                    })}
                                </Box>
                            </Box>

                            <Divider />

                            {/* Contributing delays — commented out for now
                            <Box>
                                <Typography
                                    sx={{
                                        fontSize: 10, fontWeight: 800, color: 'text.disabled',
                                        letterSpacing: 1, textTransform: 'uppercase', mb: 1.25,
                                    }}
                                >
                                    Contributing Delays
                                </Typography>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                    {rootCauseQ.data.contributing_delays.map((delay) => {
                                        const isHigh = delay.risk_level === 'High';
                                        const isMed = delay.risk_level === 'Medium';
                                        const chipBg = isHigh ? '#fdecea' : isMed ? '#fff8e1' : '#e8f5e9';
                                        const chipColor = isHigh ? '#e53935' : isMed ? '#f9a825' : '#2e7d32';
                                        return (
                                            <Box
                                                key={delay.po_number}
                                                sx={{
                                                    px: 2, py: 1.25,
                                                    border: '1px solid #e8e8e8',
                                                    borderRadius: 2, bgcolor: '#fff',
                                                }}
                                            >
                                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                                                    <Typography sx={{ fontSize: 13, fontWeight: 800, color: '#1a2230' }}>
                                                        {delay.po_number}
                                                    </Typography>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                        <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>
                                                            ETA {delay.eta}
                                                        </Typography>
                                                        <Chip
                                                            label={delay.risk_level.toUpperCase()}
                                                            size="small"
                                                            sx={{
                                                                bgcolor: chipBg, color: chipColor,
                                                                fontWeight: 800, fontSize: 10, height: 22, borderRadius: 1,
                                                            }}
                                                        />
                                                    </Box>
                                                </Box>
                                                <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                                                    {delay.supplier} · {delay.material}
                                                </Typography>
                                            </Box>
                                        );
                                    })}
                                </Box>
                            </Box>
                            */}

                            <Divider />

                            {/* Recommendation */}
                            <Box
                                sx={{
                                    bgcolor: '#f0fdf8',
                                    border: '1.5px solid #01a982',
                                    borderRadius: 2,
                                    px: 2,
                                    py: 1.75,
                                }}
                            >
                                <Typography
                                    sx={{
                                        fontSize: 10, fontWeight: 800, color: '#01a982',
                                        letterSpacing: 1, textTransform: 'uppercase', mb: 0.75,
                                    }}
                                >
                                    Recommendation
                                </Typography>
                                <Typography sx={{ fontSize: 13, color: '#1a2230', lineHeight: 1.7 }}>
                                    {rootCauseQ.data.recommendation}
                                </Typography>
                            </Box>
                        </>
                    ) : (
                        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>No data available.</Typography>
                    )}
                </Box>
            </Drawer>

        </Box>
    );
}
