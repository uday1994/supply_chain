import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';

// ── Generic ───────────────────────────────────────────────────────────────────

/** Generic card-shaped skeleton */
export function CardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <Box p={2} border={1} borderColor="divider" borderRadius={2}>
      <Skeleton variant="rectangular" height={140} sx={{ borderRadius: 1, mb: 1.5 }} />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} variant="text" height={24} sx={{ mb: 0.5 }} />
      ))}
    </Box>
  );
}

/** Grid of card skeletons */
export function CardGridSkeleton({ count = 6, rows }: { count?: number; rows?: number }) {
  return (
    <Box display="grid" gridTemplateColumns="repeat(auto-fill, minmax(260px, 1fr))" gap={2} p={2}>
      {Array.from({ length: count }).map((_, i) => (
        <CardSkeleton key={i} rows={rows} />
      ))}
    </Box>
  );
}

/** Table row skeleton */
export function TableSkeleton({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {Array.from({ length: rows }).map((_, r) => (
        <Box key={r} display="flex" gap={2}>
          {Array.from({ length: cols }).map((_c, c) => (
            <Skeleton key={c} variant="text" height={36} sx={{ flex: 1 }} />
          ))}
        </Box>
      ))}
    </Box>
  );
}

/** Fallback for unknown routes */
export function PageSkeleton() {
  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Skeleton variant="text" width="35%" height={40} />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2 }}>
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} variant="rounded" height={120} />
        ))}
      </Box>
      <Skeleton variant="rounded" height={300} />
    </Box>
  );
}

// ── Page-specific ─────────────────────────────────────────────────────────────

/** Skeleton for the Overview / Home dashboard */
export function HomePageSkeleton() {
  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Tab bar */}
      <Box
        sx={{ display: 'flex', gap: 1, borderBottom: '1px solid', borderColor: 'divider', pb: 1 }}
      >
        {[100, 120, 110].map((w, i) => (
          <Skeleton key={i} variant="rounded" width={w} height={34} />
        ))}
      </Box>
      {/* Stat cards row */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2 }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Box key={i} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2 }}>
            <Skeleton variant="text" width="55%" height={18} sx={{ mb: 1 }} />
            <Skeleton variant="text" width="40%" height={44} sx={{ mb: 0.5 }} />
            <Skeleton variant="text" width="70%" height={14} />
          </Box>
        ))}
      </Box>
      {/* Charts row */}
      <Box sx={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 2 }}>
        <Skeleton variant="rounded" height={280} />
        <Skeleton variant="rounded" height={280} />
      </Box>
      {/* Bottom row */}
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
        <Skeleton variant="rounded" height={200} />
        <Skeleton variant="rounded" height={200} />
      </Box>
    </Box>
  );
}

/** Skeleton for the Inventory page */
export function InventoryPageSkeleton() {
  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Status cards */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2 }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Box
            key={i}
            sx={{
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 2,
              pt: 0,
              overflow: 'hidden',
            }}
          >
            <Skeleton variant="rectangular" height={4} sx={{ mb: 1.5 }} />
            <Box sx={{ px: 2, pb: 2 }}>
              <Skeleton variant="text" width="50%" height={48} sx={{ mb: 0.5 }} />
              <Skeleton variant="text" width="70%" height={14} />
            </Box>
          </Box>
        ))}
      </Box>
      {/* Table + heatmap */}
      <Box sx={{ display: 'grid', gridTemplateColumns: '8fr 4fr', gap: 2 }}>
        <Box
          sx={{
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 2,
            p: 2,
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
          }}
        >
          <Skeleton variant="rounded" height={40} width={220} />
          {Array.from({ length: 6 }).map((_, i) => (
            <Box key={i} sx={{ display: 'flex', gap: 2 }}>
              {[1.5, 2, 1, 1, 1.5, 1].map((flex, j) => (
                <Skeleton key={j} variant="text" height={36} sx={{ flex }} />
              ))}
            </Box>
          ))}
        </Box>
        <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2 }}>
          <Skeleton variant="text" width="60%" height={24} sx={{ mb: 2 }} />
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} variant="rounded" height={50} sx={{ mb: 1 }} />
          ))}
        </Box>
      </Box>
      {/* Full-width heatmap */}
      <Skeleton variant="rounded" height={160} />
      {/* AI analysis */}
      <Skeleton variant="rounded" height={240} />
    </Box>
  );
}

/** Skeleton for the Supply Tracker AI agent page */
export function SupplyAgentPageSkeleton() {
  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {/* Tabs */}
      <Box
        sx={{ display: 'flex', gap: 2, borderBottom: '1px solid', borderColor: 'divider', pb: 1 }}
      >
        {[130, 140, 150].map((w, i) => (
          <Skeleton key={i} variant="rounded" width={w} height={34} />
        ))}
      </Box>
      {/* Agent header */}
      <Box
        sx={{
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 2,
          p: 2.5,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Box sx={{ flex: 1 }}>
          <Skeleton variant="text" width="30%" height={28} sx={{ mb: 0.5 }} />
          <Skeleton variant="text" width="60%" height={18} />
        </Box>
        <Skeleton variant="rounded" width={140} height={34} />
      </Box>
      {/* Alert banner */}
      <Skeleton variant="rounded" height={70} sx={{ bgcolor: '#fff0f0' }} />
      {/* Stat cards */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2 }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Box
            key={i}
            sx={{
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 2,
              p: 2,
              textAlign: 'center',
            }}
          >
            <Skeleton variant="text" width="40%" height={52} sx={{ mx: 'auto', mb: 0.5 }} />
            <Skeleton variant="text" width="70%" height={16} sx={{ mx: 'auto' }} />
          </Box>
        ))}
      </Box>
      {/* Two-column */}
      <Box sx={{ display: 'grid', gridTemplateColumns: '5fr 7fr', gap: 2 }}>
        <Box
          sx={{
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 2,
            p: 2,
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
          }}
        >
          <Skeleton variant="text" width="50%" height={20} sx={{ mb: 0.5 }} />
          {Array.from({ length: 3 }).map((_, i) => (
            <Box key={i} sx={{ display: 'flex', gap: 1.5 }}>
              <Skeleton variant="circular" width={24} height={24} sx={{ flexShrink: 0 }} />
              <Skeleton variant="text" sx={{ flex: 1 }} height={60} />
            </Box>
          ))}
        </Box>
        <Box
          sx={{
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 2,
            p: 2,
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
          }}
        >
          <Skeleton variant="text" width="50%" height={20} sx={{ mb: 0.5 }} />
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} variant="rounded" height={100} />
          ))}
        </Box>
      </Box>
    </Box>
  );
}

/** Skeleton for the Global Tracker map page (full-width, dark) */
export function GlobalTrackerSkeleton() {
  return (
    <Box
      sx={{ display: 'flex', height: 'calc(100vh - 64px)', bgcolor: '#030712', overflow: 'hidden' }}
    >
      {/* Left panel */}
      <Box
        sx={{
          width: 320,
          flexShrink: 0,
          borderRight: '1px solid #1f2937',
          p: 1.5,
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
        }}
      >
        {/* Stats */}
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} variant="rounded" height={56} sx={{ bgcolor: '#1f2937' }} />
          ))}
        </Box>
        {/* Nav buttons */}
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} variant="rounded" height={38} sx={{ bgcolor: '#1f2937' }} />
        ))}
        {/* Node cards */}
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} variant="rounded" height={64} sx={{ bgcolor: '#1f2937' }} />
        ))}
      </Box>
      {/* Map area */}
      <Box
        sx={{
          flex: 1,
          bgcolor: '#111827',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Skeleton
          variant="rounded"
          sx={{ width: '100%', height: '100%', bgcolor: '#0d1117', position: 'absolute', inset: 0 }}
        />
      </Box>
    </Box>
  );
}

export function ActionsPageSkeleton() {
  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <Skeleton variant="text" width={220} height={32} />
        <Skeleton variant="rounded" width={70} height={28} />
      </Box>
      <Box sx={{ display: 'flex', gap: 1 }}>
        {[100, 130, 80].map((w, i) => (
          <Skeleton key={i} variant="rounded" width={w} height={28} />
        ))}
      </Box>
      <Box sx={{ display: 'flex', gap: 1 }}>
        {[110, 100, 100].map((w, i) => (
          <Skeleton key={i} variant="rounded" width={w} height={36} sx={{ borderRadius: '20px' }} />
        ))}
      </Box>
      <Skeleton variant="rounded" height={38} />
      {Array.from({ length: 5 }).map((_, i) => (
        <Skeleton key={i} variant="rounded" height={52} />
      ))}
      <Box sx={{ display: 'flex', justifyContent: 'center' }}>
        <Skeleton variant="rounded" width={200} height={32} />
      </Box>
    </Box>
  );
}

/** Skeleton for the Upload Data page */
export function UploadPageSkeleton() {
  return (
    <Box sx={{ p: 5, maxWidth: 760, mx: 'auto', display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Skeleton variant="text" width="45%" height={36} />
      <Skeleton variant="text" width="65%" height={20} />
      <Skeleton variant="rounded" height={1} sx={{ my: 1 }} />
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} variant="rounded" height={110} />
      ))}
    </Box>
  );
}
