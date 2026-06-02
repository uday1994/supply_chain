import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { actionsApi, chatApi } from '@/api';
import type { ActionItem } from '@/api';

import { ActionsPageSkeleton, DateRangeFilter } from '@/components';
import CloseIcon from '@mui/icons-material/Close';
import ElectricBoltIcon from '@mui/icons-material/ElectricBolt';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import NotificationsOutlinedIcon from '@mui/icons-material/NotificationsOutlined';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import MoveToInboxOutlinedIcon from '@mui/icons-material/MoveToInboxOutlined';
import OutboxOutlinedIcon from '@mui/icons-material/OutboxOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import Pagination from '@mui/material/Pagination';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';

// ── Types ─────────────────────────────────────────────────────────────────────
type ActionCategory = 'Inventory' | 'Inbound' | 'Outbound';
type ActionPriority = 'High' | 'Medium' | 'Low';

// ── Data ──────────────────────────────────────────────────────────────────────
// ── Helpers ───────────────────────────────────────────────────────────────────
const PRIORITY_COLOR: Record<ActionPriority, string> = {
    High: '#dc2626',
    Medium: '#f59e0b',
    Low: '#16a34a',
};

const WHATTODO_COLOR: Record<string, string> = {
    'Transfer stock': '#01a982',
    'Reorder': '#01a982',
    'Expedite': '#01a982',
    'Source alternate': '#f59e0b',
    'Redistribute': '#6b7280',
    'Track shipment': '#2563eb',
    'Confirm dispatch': '#01a982',
    'No action': '#9ca3af',
    'Monitor': '#6b7280',
};


const PAGE_SIZE = 5;

/** Returns true when the row should show the AI Validate button */
function canValidate(category: ActionCategory, priority: ActionPriority): boolean {
    if (category === 'Inventory') return priority !== 'Low';
    if (category === 'Inbound') return priority === 'High';
    if (category === 'Outbound') return priority === 'High';
    return false;
}

const VALIDATE_STATUS_STYLE: Record<'blocked' | 'warning' | 'safe', { color: string; bg: string; border: string; label: string }> = {
    blocked: { color: '#dc2626', bg: '#fef2f2', border: '#fecaca', label: 'BLOCKED' },
    warning: { color: '#f59e0b', bg: '#fffbeb', border: '#fde68a', label: 'WARNING' },
    safe: { color: '#01a982', bg: '#f0fdf8', border: '#c8f0e4', label: 'SAFE' },
};

// ── Page ──────────────────────────────────────────────────────────────────────
export default function ActionsPage() {
    const [category, setCategory] = useState<ActionCategory>('Inventory');
    const [page, setPage] = useState(1);
    const [validateItem, setValidateItem] = useState<ActionItem | null>(null);
    const queryClient = useQueryClient();

    const approveMutation = useMutation({
        mutationFn: (payload: Parameters<typeof chatApi.validateApprove>[0]) =>
            chatApi.validateApprove(payload),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['actions'] });
        },
    });

    function closeDialog() {
        setValidateItem(null);
        approveMutation.reset();
    }
    const [dateRange, setDateRange] = useState(() => {
        const to = new Date().toISOString().split('T')[0];
        const d = new Date(); d.setDate(d.getDate() - 30);
        return { from: d.toISOString().split('T')[0], to };
    });

    const actionsQ = useQuery({
        queryKey: ['actions', dateRange, category],
        queryFn: () => actionsApi.getActions({ ...dateRange, category }),
    });

    const validateQ = useQuery({
        queryKey: ['validate-action', validateItem?.id],
        queryFn: () => {
            const item = validateItem!;
            const base = {
                id: item.id,
                source: item.category.toLowerCase(),
                priority: item.priority,
                location: item.location,
                issue: (item.issueText + item.issueRed).trim(),
                impact: item.impact,
                suggested: item.whatToDo,
                status: item.overdue ? 'overdue' : 'pending',
            };
            if (item.category === 'Inbound') {
                return chatApi.validateAction({
                    ...base,
                    sku: item.po_number ?? item.sku,
                    product_name: item.material,
                    po_number: item.po_number ?? item.sku,
                    supplier: item.supplier ?? item.location,
                    material: item.material,
                });
            }
            if (item.category === 'Outbound') {
                return chatApi.validateAction({
                    ...base,
                    sku: item.order_number ?? item.sku,
                    product_name: item.material,
                    order_number: item.order_number ?? item.sku,
                    customer: item.customer ?? item.location,
                    material: item.material,
                });
            }
            // Inventory
            return chatApi.validateAction({
                ...base,
                sku: item.sku,
                product_name: item.product_name,
            });
        },
        enabled: !!validateItem,
        retry: false,
    });

    const filtered = actionsQ.data?.items ?? [];
    const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const pageCount = Math.ceil(filtered.length / PAGE_SIZE);
    const catLabels = actionsQ.data?.summary.categoryCounts ? [
        { key: 'Inventory' as ActionCategory, badge: actionsQ.data.summary.categoryCounts.Inventory },
        { key: 'Inbound' as ActionCategory, badge: actionsQ.data.summary.categoryCounts.Inbound },
        { key: 'Outbound' as ActionCategory, badge: actionsQ.data.summary.categoryCounts.Outbound },
    ] : [{ key: 'Inventory' as ActionCategory, badge: 0 }, { key: 'Inbound' as ActionCategory, badge: 0 }, { key: 'Outbound' as ActionCategory, badge: 0 }];
    const overdueCount = actionsQ.data?.summary.overdueCount ?? 0;
    const highPriorityCount = actionsQ.data?.summary.highPriorityCount ?? 0;
    const totalCount = actionsQ.data?.summary.totalCount ?? 0;

    function handleCategory(cat: ActionCategory) {
        setCategory(cat);
        setPage(1);
    }

    if (actionsQ.isLoading) return <ActionsPageSkeleton />;

    return (
        <>
            <Paper
                variant="outlined"
                sx={{ borderRadius: 3, p: 3, display: 'flex', flexDirection: 'column', gap: 2.5 }}
            >
                {actionsQ.isFetching && <LinearProgress sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 9999 }} />}
                {actionsQ.isError && (
                    <Alert severity="error" onClose={() => actionsQ.refetch()}>
                        Failed to load actions. Click × to retry.
                    </Alert>
                )}
                {/* Header */}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="h6" fontWeight={700}>
                        Priority Action Queue
                    </Typography>
                    <Button
                        size="small"
                        sx={{ color: '#01a982', textTransform: 'none', fontWeight: 600, p: 0, minWidth: 0 }}
                    >
                        Refresh
                    </Button>
                </Box>

                <DateRangeFilter value={dateRange} onChange={(from, to) => setDateRange({ from, to })} />

                {/* Summary chips */}
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    <Chip
                        size="small"
                        icon={<Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: '#dc2626', ml: '8px !important' }} />}
                        label={`${overdueCount} overdue`}
                        sx={{ bgcolor: '#fef2f2', color: '#dc2626', fontWeight: 700, fontSize: 12, height: 28, '& .MuiChip-icon': { mr: 0 } }}
                    />
                    <Chip
                        size="small"
                        icon={<ElectricBoltIcon sx={{ fontSize: 14, color: '#f59e0b', ml: '6px !important' }} />}
                        label={`${highPriorityCount} high priority`}
                        sx={{ bgcolor: '#fffbeb', color: '#f59e0b', fontWeight: 700, fontSize: 12, height: 28, '& .MuiChip-icon': { mr: 0 } }}
                    />
                    <Chip
                        size="small"
                        label={`${totalCount} total`}
                        variant="outlined"
                        sx={{ color: '#6b7280', fontWeight: 600, fontSize: 12, height: 28, borderColor: '#d1d5db' }}
                    />
                </Box>

                {/* Category filter */}
                <Box sx={{ display: 'flex', gap: 1 }}>
                    {catLabels.map(({ key, badge }) => {
                        const active = category === key;
                        return (
                            <Button
                                key={key}
                                onClick={() => handleCategory(key)}
                                size="small"
                                startIcon={
                                    key === 'Inventory' ? <Inventory2OutlinedIcon sx={{ fontSize: 15 }} /> :
                                        key === 'Inbound' ? <MoveToInboxOutlinedIcon sx={{ fontSize: 15 }} /> :
                                            <OutboxOutlinedIcon sx={{ fontSize: 15 }} />
                                }
                                endIcon={
                                    <Box
                                        sx={{
                                            minWidth: 22, height: 18, borderRadius: '9px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            bgcolor: active ? 'rgba(255,255,255,0.25)' : '#e5e7eb',
                                            px: 0.75,
                                        }}
                                    >
                                        <Typography sx={{ fontSize: 11, fontWeight: 700, color: active ? '#fff' : '#374151', lineHeight: 1 }}>
                                            {badge}
                                        </Typography>
                                    </Box>
                                }
                                sx={{
                                    textTransform: 'none', fontWeight: 700, fontSize: 13, px: 2, py: 0.75, borderRadius: '20px',
                                    bgcolor: active ? '#01a982' : 'transparent',
                                    color: active ? '#fff' : '#374151',
                                    border: active ? '1.5px solid #01a982' : '1.5px solid #d1d5db',
                                    '&:hover': { bgcolor: active ? '#018a6e' : '#f9fafb' },
                                }}
                            >
                                {key}
                            </Button>
                        );
                    })}
                </Box>

                {/* Table */}
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            {['PRIORITY', 'SKU', 'LOCATION', 'ISSUE', 'WHAT TO DO', 'ACTION'].map((h) => (
                                <TableCell
                                    key={h}
                                    sx={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', letterSpacing: 0.7, py: 1.25, borderBottom: '1px solid #f3f4f6' }}
                                >
                                    {h}
                                </TableCell>
                            ))}
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {rows.map((item) => (
                            <TableRow key={item.id} hover sx={{ '& td': { py: 1.75, borderBottom: '1px solid #f9fafb' } }}>

                                {/* Priority */}
                                <TableCell>
                                    <Typography sx={{ fontSize: 13, fontWeight: 700, color: PRIORITY_COLOR[item.priority] }}>
                                        {item.priority}
                                    </Typography>
                                </TableCell>

                                {/* SKU */}
                                <TableCell>
                                    <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>{item.sku}</Typography>
                                </TableCell>

                                {/* Location */}
                                <TableCell>
                                    <Typography sx={{ fontSize: 13, color: '#01a982', fontWeight: 500 }}>{item.location}</Typography>
                                </TableCell>

                                {/* Issue */}
                                <TableCell>
                                    <Typography component="span" sx={{ fontSize: 13, color: '#374151' }}>
                                        {item.issueText}
                                    </Typography>
                                    <Typography component="span" sx={{ fontSize: 13, color: '#dc2626', fontWeight: 600 }}>
                                        {item.issueRed}
                                    </Typography>
                                </TableCell>

                                {/* What to do */}
                                <TableCell>
                                    <Typography
                                        sx={{ fontSize: 13, fontWeight: 700, color: WHATTODO_COLOR[item.whatToDo] ?? '#01a982' }}
                                    >
                                        {item.whatToDo}
                                    </Typography>
                                </TableCell>

                                {/* Action */}
                                <TableCell>
                                    {canValidate(item.category, item.priority) ? (
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            startIcon={<SmartToyOutlinedIcon sx={{ fontSize: 14 }} />}
                                            onClick={() => setValidateItem(item)}
                                            sx={{
                                                textTransform: 'none', fontWeight: 600, fontSize: 12, px: 1.5, py: 0.5, borderRadius: 1.5,
                                                borderColor: '#d1d5db', color: '#374151',
                                                '&:hover': { borderColor: '#01a982', color: '#01a982', bgcolor: 'rgba(1,169,130,.04)' },
                                            }}
                                        >
                                            AI Validate
                                        </Button>
                                    ) : (
                                        <Typography sx={{ fontSize: 12, color: '#9ca3af', fontStyle: 'italic' }}>
                                            No action required
                                        </Typography>
                                    )}
                                </TableCell>

                            </TableRow>
                        ))}
                    </TableBody>
                </Table>

                {/* Pagination */}
                {pageCount > 1 && (
                    <Box sx={{ display: 'flex', justifyContent: 'center', pt: 0.5 }}>
                        <Pagination
                            count={pageCount}
                            page={page}
                            onChange={(_, v) => setPage(v)}
                            size="small"
                            sx={{
                                '& .MuiPaginationItem-root': { fontWeight: 600 },
                                '& .Mui-selected': { bgcolor: '#01a982 !important', color: '#fff !important' },
                            }}
                        />
                    </Box>
                )}
            </Paper>

            {/* AI Validate Dialog */}
            <Dialog
                open={!!validateItem}
                onClose={() => setValidateItem(null)}
                maxWidth="sm"
                fullWidth
                PaperProps={{ sx: { borderRadius: 3 } }}
            >
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <SmartToyOutlinedIcon sx={{ fontSize: 20, color: '#01a982' }} />
                        <Typography fontWeight={700} fontSize={16}>AI Validate Action</Typography>
                    </Box>
                    <IconButton size="small" onClick={closeDialog}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>

                <Divider />

                <DialogContent sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {/* Action summary */}
                    {validateItem && (
                        <Box sx={{ bgcolor: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 2, p: 2, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.25 }}>
                                <Chip
                                    label={validateItem.priority}
                                    size="small"
                                    sx={{ fontSize: 11, fontWeight: 800, height: 22, bgcolor: PRIORITY_COLOR[validateItem.priority] + '1a', color: PRIORITY_COLOR[validateItem.priority], border: `1px solid ${PRIORITY_COLOR[validateItem.priority]}44` }}
                                />
                                <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>{validateItem.sku}</Typography>
                            </Box>
                            <Typography sx={{ fontSize: 12, color: '#01a982', fontWeight: 600 }}>{validateItem.location}</Typography>
                            <Typography sx={{ fontSize: 12, color: '#374151' }}>
                                {validateItem.issueText}<Box component="span" sx={{ color: '#dc2626', fontWeight: 700 }}>{validateItem.issueRed}</Box>
                            </Typography>
                            <Typography sx={{ fontSize: 12, color: '#6b7280' }}>Suggested: <Box component="span" sx={{ fontWeight: 600, color: '#374151' }}>{validateItem.whatToDo}</Box></Typography>
                        </Box>
                    )}

                    {/* Validation result */}
                    {validateQ.isFetching && (
                        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, py: 3 }}>
                            <CircularProgress size={32} sx={{ color: '#01a982' }} />
                            <Typography sx={{ fontSize: 13, fontWeight: 600, color: '#01a982' }}>Agent is validating...</Typography>
                        </Box>
                    )}

                    {validateQ.isError && !validateQ.isFetching && (
                        <Alert severity="error" onClose={() => validateQ.refetch()} sx={{ borderRadius: 2 }}>
                            Validation failed. Click × to retry.
                        </Alert>
                    )}

                    {validateQ.data && !validateQ.isFetching && (() => {
                        const d = validateQ.data;
                        const s = VALIDATE_STATUS_STYLE[d.status] ?? VALIDATE_STATUS_STYLE.warning;
                        return (
                            <Box sx={{ bgcolor: s.bg, border: `1px solid ${s.border}`, borderRadius: 2, p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                                {/* Status chip */}
                                <Chip
                                    label={s.label}
                                    size="small"
                                    sx={{ alignSelf: 'flex-start', fontSize: 11, fontWeight: 800, height: 22, bgcolor: s.color, color: '#fff', letterSpacing: 0.6 }}
                                />
                                {/* Verdict */}
                                <Typography sx={{ fontSize: 14, fontWeight: 700, color: s.color, lineHeight: 1.5 }}>
                                    {d.verdict}
                                </Typography>
                                <Divider sx={{ borderColor: s.border }} />
                                {/* Reasoning */}
                                <Typography variant="body2" sx={{ color: '#374151', lineHeight: 1.75 }}>
                                    {d.reasoning}
                                </Typography>
                                {/* Transfer source location */}
                                {d.source_location && (
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pt: 0.25 }}>
                                        <LocationOnOutlinedIcon sx={{ fontSize: 15, color: '#01a982', flexShrink: 0 }} />
                                        <Typography sx={{ fontSize: 12, color: '#374151' }}>
                                            Transfer source: <Box component="span" sx={{ fontWeight: 700, color: '#01a982' }}>{d.source_location}</Box>
                                        </Typography>
                                    </Box>
                                )}
                                {/* Notification */}
                                {d.notification && (
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, bgcolor: '#fffbeb', border: '1px solid #fde68a', borderRadius: 1.5, px: 1.5, py: 1, mt: 0.25 }}>
                                        <NotificationsOutlinedIcon sx={{ fontSize: 15, color: '#f59e0b', flexShrink: 0 }} />
                                        <Typography sx={{ fontSize: 12, color: '#92400e', lineHeight: 1.5 }}>
                                            Notify: <Box component="span" sx={{ fontWeight: 700 }}>{d.notification}</Box>
                                        </Typography>
                                    </Box>
                                )}
                            </Box>
                        );
                    })()}

                    {/* Approval result */}
                    {approveMutation.isPending && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1 }}>
                            <CircularProgress size={18} sx={{ color: '#01a982' }} />
                            <Typography sx={{ fontSize: 13, fontWeight: 600, color: '#01a982' }}>Processing approval...</Typography>
                        </Box>
                    )}
                    {approveMutation.isError && (
                        <Alert severity="error" sx={{ borderRadius: 2 }}>Approval failed. Please try again.</Alert>
                    )}
                    {approveMutation.data && (() => {
                        const ar = approveMutation.data;
                        const effectEntries = Object.entries(ar.approval?.effects ?? {}).filter(([k]) => k !== 'message');
                        return (
                            <Box sx={{ bgcolor: ar.approved ? '#f0fdf8' : '#fef2f2', border: `1px solid ${ar.approved ? '#c8f0e4' : '#fecaca'}`, borderRadius: 2, p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                                <Chip
                                    label={ar.approved ? 'APPROVED' : 'BLOCKED'}
                                    size="small"
                                    sx={{ alignSelf: 'flex-start', fontSize: 11, fontWeight: 800, height: 22, bgcolor: ar.approved ? '#01a982' : '#dc2626', color: '#fff', letterSpacing: 0.6 }}
                                />
                                <Typography sx={{ fontSize: 13, fontWeight: 700, color: ar.approved ? '#01a982' : '#dc2626', lineHeight: 1.5 }}>
                                    {ar.message}
                                </Typography>
                                {ar.validation.notification && (
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, bgcolor: '#fffbeb', border: '1px solid #fde68a', borderRadius: 1.5, px: 1.5, py: 1 }}>
                                        <NotificationsOutlinedIcon sx={{ fontSize: 15, color: '#f59e0b', flexShrink: 0 }} />
                                        <Typography sx={{ fontSize: 12, color: '#92400e', lineHeight: 1.5 }}>
                                            Notify: <Box component="span" sx={{ fontWeight: 700 }}>{ar.validation.notification}</Box>
                                        </Typography>
                                    </Box>
                                )}
                                {effectEntries.length > 0 && (
                                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, pt: 0.25 }}>
                                        {effectEntries.map(([k, v]) => (
                                            <Box key={k} sx={{ display: 'flex', gap: 1 }}>
                                                <Typography sx={{ fontSize: 12, color: '#6b7280', minWidth: 100 }}>
                                                    {k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}:
                                                </Typography>
                                                <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{v}</Typography>
                                            </Box>
                                        ))}
                                    </Box>
                                )}
                            </Box>
                        );
                    })()}
                </DialogContent>

                <Divider />
                <DialogActions sx={{ px: 2.5, py: 1.75, gap: 1 }}>
                    <Button
                        variant="outlined"
                        size="small"
                        onClick={closeDialog}
                        sx={{ textTransform: 'none', fontWeight: 600, borderColor: '#d1d5db', color: '#374151', '&:hover': { borderColor: '#9ca3af', bgcolor: '#f9fafb' } }}
                    >
                        Cancel
                    </Button>
                    {validateQ.data && !validateQ.isFetching && (() => {
                        const status = validateQ.data.status;
                        const isBlocked = status === 'blocked';
                        const isWarning = status === 'warning';
                        const alreadyActed = !!approveMutation.data;
                        const isPending = approveMutation.isPending;
                        return (
                            <Button
                                variant="contained"
                                size="small"
                                disabled={isBlocked || alreadyActed || isPending}
                                onClick={() => {
                                    if (!validateItem) return;
                                    const base = {
                                        sku: validateItem.sku,
                                        location: validateItem.location,
                                        issue: (validateItem.issueText + validateItem.issueRed).trim(),
                                        suggested: validateItem.whatToDo,
                                        priority: validateItem.priority,
                                        impact: validateItem.impact,
                                        source: validateItem.category.toLowerCase(),
                                    };
                                    if (validateItem.category === 'Inbound') {
                                        approveMutation.mutate({ ...base, sku: validateItem.po_number ?? validateItem.sku, po_number: validateItem.po_number ?? validateItem.sku, supplier: validateItem.supplier ?? validateItem.location, material: validateItem.material });
                                    } else if (validateItem.category === 'Outbound') {
                                        approveMutation.mutate({ ...base, sku: validateItem.order_number ?? validateItem.sku, order_number: validateItem.order_number ?? validateItem.sku, customer: validateItem.customer ?? validateItem.location, material: validateItem.material });
                                    } else {
                                        approveMutation.mutate({ ...base, product_name: validateItem.product_name });
                                    }
                                }}
                                sx={{
                                    textTransform: 'none', fontWeight: 700, boxShadow: 'none', minWidth: 140,
                                    bgcolor: isBlocked || alreadyActed ? undefined : isWarning ? '#f59e0b' : '#01a982',
                                    '&:hover': { bgcolor: isBlocked || alreadyActed ? undefined : isWarning ? '#d97706' : '#018a6e', boxShadow: 'none' },
                                }}
                            >
                                {isPending
                                    ? <><CircularProgress size={14} sx={{ color: '#fff', mr: 1 }} />Approving...</>
                                    : alreadyActed ? 'Done'
                                        : isBlocked ? 'Cannot Approve'
                                            : isWarning ? 'Approve with Caution'
                                                : 'Approve'}
                            </Button>
                        );
                    })()}
                </DialogActions>
            </Dialog>
        </>
    );
}
