import React, { useEffect, useState } from 'react';
import { User as UserIcon } from 'lucide-react';

interface ProfileAvatarProps {
  name?: string | null;
  photoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

function getInitials(name?: string | null): string {
  const cleaned = (name ?? '').trim();
  if (!cleaned) return '';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  name,
  photoUrl,
  size = 'sm',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const sizeClass =
    size === 'lg'
      ? 'w-14 h-14 text-lg rounded-2xl'
      : size === 'md'
        ? 'w-10 h-10 text-sm rounded-xl'
        : 'w-9 h-9 text-xs rounded-full';

  const initials = getInitials(name);
  const showImage = Boolean(photoUrl && !imgFailed);

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden font-display font-bold select-none ${sizeClass} ${className}`}
      style={
        showImage
          ? { backgroundColor: '#f2edf9' }
          : {
              background: 'linear-gradient(145deg, #5e34ae 0%, #47228c 65%, #2d1261 100%)',
              color: '#faf3e1',
            }
      }
      aria-hidden="true"
    >
      {showImage ? (
        <img
          src={photoUrl!}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : initials ? (
        <span>{initials}</span>
      ) : (
        <UserIcon className={size === 'lg' ? 'w-6 h-6' : 'w-4 h-4'} />
      )}
    </span>
  );
};
