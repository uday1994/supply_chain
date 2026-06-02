import { Suspense } from 'react';
import type { ReactNode } from 'react';

import { PageSkeleton } from '@/components/Skeletons/Skeletons';

interface SuspenseWrapperProps {
  children: ReactNode;
  fallback?: ReactNode;
}

/**
 * Thin wrapper around React.Suspense with a default skeleton fallback.
 * Use this around lazy-loaded route components.
 */
export function SuspenseWrapper({ children, fallback }: SuspenseWrapperProps) {
  return <Suspense fallback={fallback ?? <PageSkeleton />}>{children}</Suspense>;
}
