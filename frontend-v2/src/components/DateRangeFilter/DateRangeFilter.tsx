import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

type Preset = '7D' | '14D' | '30D' | '90D';

const PRESETS: { key: Preset; label: string; days: number }[] = [
    { key: '7D', label: '7D', days: 7 },
    { key: '14D', label: '14D', days: 14 },
    { key: '30D', label: '30D', days: 30 },
    { key: '90D', label: '90D', days: 90 },
];

function toDateStr(d: Date): string {
    return d.toISOString().split('T')[0];
}

/** Returns the matching preset key if `from`/`to` align with a preset window, otherwise null. */
function detectPreset(from: string, to: string): Preset | null {
    const today = toDateStr(new Date());
    if (to !== today) return null;
    const diffMs = new Date(to).getTime() - new Date(from).getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
    return PRESETS.find((p) => p.days === diffDays)?.key ?? null;
}

interface DateRangeFilterProps {
    /** Current date range owned by the parent. */
    value: { from: string; to: string };
    onChange: (from: string, to: string) => void;
}

export function DateRangeFilter({ value, onChange }: DateRangeFilterProps) {
    const activePreset = detectPreset(value.from, value.to);

    function handlePreset(days: number) {
        const newTo = toDateStr(new Date());
        const d = new Date();
        d.setDate(d.getDate() - days);
        onChange(toDateStr(d), newTo);
    }

    return (
        <Box
            sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                flexWrap: 'wrap',
                bgcolor: '#f8fafc',
                border: '1px solid #e5e7eb',
                borderRadius: 2,
                px: 2.5,
                py: 1.25,
            }}
        >
            <Typography
                sx={{ fontSize: 11, fontWeight: 700, color: '#6b7280', letterSpacing: 0.8, textTransform: 'uppercase' }}
            >
                Date Range
            </Typography>

            <Box sx={{ display: 'flex', gap: 0.5 }}>
                {PRESETS.map(({ key, label, days }) => (
                    <Button
                        key={key}
                        size="small"
                        onClick={() => handlePreset(days)}
                        sx={{
                            minWidth: 44,
                            height: 28,
                            fontSize: 12,
                            fontWeight: 700,
                            textTransform: 'none',
                            borderRadius: '14px',
                            border: '1.5px solid',
                            borderColor: activePreset === key ? '#01a982' : '#d1d5db',
                            bgcolor: activePreset === key ? '#01a982' : 'transparent',
                            color: activePreset === key ? '#fff' : '#374151',
                            px: 1.5,
                            '&:hover': { bgcolor: activePreset === key ? '#018a6e' : '#f1faf8', borderColor: '#01a982' },
                        }}
                    >
                        {label}
                    </Button>
                ))}
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TextField
                    size="small"
                    type="date"
                    value={value.from}
                    onChange={(e) => onChange(e.target.value, value.to)}
                    slotProps={{ htmlInput: { max: value.to } }}
                    sx={{ width: 148, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: 13 } }}
                />
                <Typography sx={{ fontSize: 13, color: '#9ca3af' }}>–</Typography>
                <TextField
                    size="small"
                    type="date"
                    value={value.to}
                    onChange={(e) => onChange(value.from, e.target.value)}
                    slotProps={{ htmlInput: { min: value.from } }}
                    sx={{ width: 148, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: 13 } }}
                />
            </Box>
        </Box>
    );
}
