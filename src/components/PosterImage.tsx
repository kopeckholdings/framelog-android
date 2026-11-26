import { useState } from 'react';
import { Film, Tv } from 'lucide-react';
import type { MediaType } from '../types.ts';

interface PosterImageProps {
  src: string | null;
  alt: string;
  mediaType?: MediaType;
  className?: string;
}

export function PosterImage({
  src,
  alt,
  mediaType = 'movie',
  className = '',
}: PosterImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#191E29] via-[#131720] to-[#0E1118] text-[#94A3B8] p-3 text-center select-none ${className}`}
      >
        {mediaType === 'tv' ? (
          <Tv className="w-6 h-6 mb-2 text-amber-400/70" aria-hidden="true" />
        ) : (
          <Film className="w-6 h-6 mb-2 text-amber-400/70" aria-hidden="true" />
        )}
        <span className="text-xs font-medium text-[#CBD5E1] line-clamp-3 leading-snug">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-[#131720] ${className}`}
    />
  );
}
