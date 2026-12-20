import { useEffect, useState } from 'react';
import { Car } from 'lucide-react';
import { getSignedFileUrl, isStoragePath } from '../lib/supabaseStorage';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  variant?: 'photo' | 'logo';
  loading?: 'lazy' | 'eager';
  decoding?: 'async' | 'sync' | 'auto';
}

function isSafeRenderUrl(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/')
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  variant = 'photo',
  loading = 'lazy',
  decoding = 'async',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const [resolvedSrc, setResolvedSrc] = useState<string>(() =>
    src && !isStoragePath(src) ? src : ''
  );

  useEffect(() => {
    let cancelled = false;
    setFailed(false);

    if (!src || !src.trim()) {
      setResolvedSrc('');
      return;
    }

    if (!isStoragePath(src)) {
      setResolvedSrc(isSafeRenderUrl(src) ? src : '');
      return;
    }

    setResolvedSrc('');
    void getSignedFileUrl(src).then((signedUrl) => {
      if (cancelled) return;
      if (signedUrl && isSafeRenderUrl(signedUrl)) {
        setResolvedSrc(signedUrl);
      } else {
        setFailed(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [src]);

  if (failed || !resolvedSrc) {
    if (variant === 'logo') {
      return (
        <div
          className={`inline-flex items-center justify-center rounded-lg bg-light-primary text-light-secondary-container font-display font-bold tracking-tight ${className}`}
          aria-label={alt}
        >
          CC
        </div>
      );
    }

    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-light-surface-container-low via-light-surface-container to-light-surface-container-high text-light-primary p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Car className="w-8 h-8 opacity-60" aria-hidden="true" />
        {fallbackLabel && (
          <span className="font-label text-xs font-semibold text-light-on-surface-variant">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading={loading}
      decoding={decoding}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
