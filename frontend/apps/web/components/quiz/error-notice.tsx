'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ApiError, getErrorMessage } from '@next-feature/client';
import { Button } from '../ui/common/button';

interface Props {
  error: Error | null;
  onRetry?: () => void;
}

export function ErrorNotice({ error, onRetry }: Props) {
  const pathname = usePathname();
  if (!error) return null;

  const signedOut = ApiError.of(error).isUnauthorized;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 border border-destructive/50 p-3 text-sm">
      <p className="flex-1 text-destructive">
        {signedOut ? 'Your session has ended. Sign in again.' : getErrorMessage(error)}
      </p>
      {signedOut ? (
        <Button asChild variant="outline">
          <Link href={`/auth?callbackUrl=${encodeURIComponent(pathname)}`}>Sign in</Link>
        </Button>
      ) : (
        onRetry && <Button variant="outline" onClick={onRetry}>Try again</Button>
      )}
    </div>
  );
}

export default ErrorNotice;
