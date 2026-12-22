import { useState } from 'react';
import { ImageOff } from 'lucide-react';

interface StudioImageProps {
  src: string;
  alt: string;
  title?: string;
  flipped?: boolean;
  className?: string;
  imgClassName?: string;
  objectFit?: 'cover' | 'contain';
  zoom?: number;
}

export function StudioImage({
  src,
  alt,
  title,
  flipped = false,
  className = '',
  imgClassName = '',
  objectFit = 'cover',
  zoom = 1,
}: StudioImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const hasError = failedSrc === src;

  if (hasError) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#FDE7DC] via-[#FAD4CC] to-[#F7C3CE] p-6 text-center text-[#5A2D3C] ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="h-8 w-8 opacity-70" aria-hidden="true" />
        <p className="text-sm font-medium">{title || alt}</p>
        <p className="text-xs opacity-75">تصویر موقتاً در دسترس نیست</p>
      </div>
    );
  }

  const transforms: string[] = [];
  if (flipped) transforms.push('scaleX(-1)');
  if (zoom !== 1) transforms.push(`scale(${zoom})`);
  const fitClass = objectFit === 'contain' ? 'object-contain' : 'object-cover';

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(src)}
        className={`h-full w-full select-none ${fitClass} transition-transform duration-200 ease-out ${imgClassName}`}
        style={transforms.length > 0 ? { transform: transforms.join(' ') } : undefined}
      />
    </div>
  );
}
