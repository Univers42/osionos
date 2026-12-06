import React, { useState } from 'react';

import { profileImageSrc } from '@/shared/lib/media/bridgeMediaUrl';

interface ProfilePhotoProps {
  src: string | null | undefined;
  /** Drawn when there is no photo, it is unsafe, or it failed to load (usually initials). */
  fallback: React.ReactNode;
  alt?: string;
  className?: string;
}

/**
 * The content of a round avatar slot: the person's photo, resolved against the bridge, or
 * the fallback. The slot itself (size, tint, outline) stays with the caller.
 */
export const ProfilePhoto: React.FC<ProfilePhotoProps> = ({ src, fallback, alt = '', className = 'h-full w-full object-cover' }) => {
  const resolved = profileImageSrc(src);
  // Remembers which URL failed, not that one did: a new src gets its own attempt.
  const [failedSrc, setFailedSrc] = useState<string | undefined>(undefined);
  if (!resolved || resolved === failedSrc) return <>{fallback}</>;
  return <img src={resolved} alt={alt} className={className} onError={() => setFailedSrc(resolved)} />;
};
