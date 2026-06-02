import { useRef, useState } from 'react';

import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import DownloadIcon from '@mui/icons-material/Download';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Container from '@mui/material/Container';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';

// ── Types ─────────────────────────────────────────────────────────────────────

interface UploadSection {
    id: string;
    title: string;
    columns: string;
    note?: string;
    sampleFilename: string;
    sampleRows: string[][];
    sampleHeaders: string[];
}

// ── Config ────────────────────────────────────────────────────────────────────

const UPLOAD_SECTIONS: UploadSection[] = [
    {
        id: 'inventory',
        title: 'Inventory Data',
        columns: 'sku, product_name, location, stock_qty, daily_demand, reorder_point',
        sampleFilename: 'sample_inventory.csv',
        sampleHeaders: ['sku', 'product_name', 'location', 'stock_qty', 'daily_demand', 'reorder_point'],
        sampleRows: [
            ['GPU-H100-96G', 'H100 96GB GPU', 'Chennai', '12', '3', '15'],
            ['CPU-EPYC-9654', 'EPYC 9654 CPU', 'Bangalore', '8', '2', '10'],
            ['RAM-DDR5-128', 'DDR5 128GB RAM', 'Mumbai', '25', '5', '20'],
        ],
    },
    {
        id: 'inbound',
        title: 'Inbound Orders (Purchase Orders)',
        columns: 'po_number, supplier, material, eta',
        note: 'status & risk computed automatically',
        sampleFilename: 'sample_inbound_orders.csv',
        sampleHeaders: ['po_number', 'supplier', 'material', 'eta'],
        sampleRows: [
            ['PO-1001', 'NVIDIA Corp', 'GPU-H100-96G', '2026-05-28'],
            ['PO-1002', 'AMD Inc', 'CPU-EPYC-9654', '2026-06-03'],
            ['PO-1003', 'Samsung', 'RAM-DDR5-128', '2026-05-25'],
        ],
    },
    {
        id: 'outbound',
        title: 'Outbound Orders',
        columns: 'order_number, customer, material, expected_ship_date',
        note: 'status computed automatically',
        sampleFilename: 'sample_outbound_orders.csv',
        sampleHeaders: ['order_number', 'customer', 'material', 'expected_ship_date'],
        sampleRows: [
            ['ORD-2001', 'HCL Technologies', 'SSD-3840G', '2026-05-22'],
            ['ORD-2002', 'Wipro Ltd', 'NIC-100G', '2026-05-24'],
            ['ORD-2003', 'TCS', 'GPU-A100-80G', '2026-05-30'],
        ],
    },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildCsv(headers: string[], rows: string[][]): string {
    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

function downloadCsv(filename: string, content: string) {
    const blob = new Blob([content], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

// ── Sub-component ─────────────────────────────────────────────────────────────

interface UploadCardProps {
    section: UploadSection;
}

function UploadCard({ section }: UploadCardProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [fileName, setFileName] = useState<string | null>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) setFileName(file.name);
    };

    const handleDownloadSample = () => {
        const csv = buildCsv(section.sampleHeaders, section.sampleRows);
        downloadCsv(section.sampleFilename, csv);
    };

    return (
        <Paper
            variant="outlined"
            sx={{
                borderRadius: 3,
                borderStyle: 'dashed',
                borderColor: 'divider',
                p: 3,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 3,
                transition: 'border-color 0.2s',
                '&:hover': { borderColor: 'primary.main' },
            }}
        >
            {/* Left: labels */}
            <Box sx={{ flex: 1 }}>
                <Typography variant="subtitle1" fontWeight={700} mb={0.75}>
                    {section.title}
                </Typography>

                <Typography
                    variant="body2"
                    sx={{ fontFamily: 'monospace', color: 'text.secondary', mb: section.note ? 0.25 : 1 }}
                >
                    {section.columns}
                </Typography>

                {section.note && (
                    <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary', mb: 1 }}>
                        {section.note}
                    </Typography>
                )}

                {fileName ? (
                    <Chip
                        icon={<CheckCircleOutlineIcon />}
                        label={fileName}
                        size="small"
                        color="success"
                        variant="outlined"
                        onDelete={() => {
                            setFileName(null);
                            if (inputRef.current) inputRef.current.value = '';
                        }}
                    />
                ) : (
                    <Typography
                        component="span"
                        variant="body2"
                        onClick={handleDownloadSample}
                        sx={{
                            color: 'success.main',
                            cursor: 'pointer',
                            fontWeight: 500,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 0.5,
                            '&:hover': { textDecoration: 'underline' },
                        }}
                    >
                        <DownloadIcon fontSize="inherit" />
                        Download sample CSV
                    </Typography>
                )}
            </Box>

            {/* Right: choose file button */}
            <Box>
                <input
                    ref={inputRef}
                    type="file"
                    accept=".csv"
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                />
                <Button
                    variant="outlined"
                    startIcon={<CloudUploadIcon />}
                    onClick={() => inputRef.current?.click()}
                    sx={{ textTransform: 'none', fontWeight: 600, borderRadius: 2, whiteSpace: 'nowrap' }}
                >
                    Choose CSV
                </Button>
            </Box>
        </Paper>
    );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function UploadPage() {
    return (
        <Container maxWidth="md" sx={{ py: 5 }}>
            {/* Page header */}
            <Box mb={1}>
                <Typography variant="h5" fontWeight={700}>
                    Upload Supply Chain Data
                </Typography>
                <Typography variant="body2" color="text.secondary" mt={0.5}>
                    CSV files replace the current dashboard data immediately.
                </Typography>
            </Box>

            <Divider sx={{ my: 3 }} />

            {/* Upload sections */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                {UPLOAD_SECTIONS.map((section) => (
                    <UploadCard key={section.id} section={section} />
                ))}
            </Box>
        </Container>
    );
}
