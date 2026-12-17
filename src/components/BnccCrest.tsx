import { useState } from 'react';

interface BnccCrestProps {
  className?: string;
}

export function BnccCrest({ className = 'w-12 h-12' }: BnccCrestProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M32 4L54 12V30C54 44.5 44.5 55.2 32 60C19.5 55.2 10 44.5 10 30V12L32 4Z"
          fill="#8B1E24"
          stroke="#F8FAFC"
          strokeWidth="2"
        />
        <path
          d="M32 14L33.9 19.3H39.5L35 22.6L36.7 28L32 24.7L27.3 28L29 22.6L24.5 19.3H30.1L32 14Z"
          fill="#F8FAFC"
        />
      </svg>
    );
  }

  return (
    <img
      src={`${import.meta.env.BASE_URL}assets/aistudio/Bncc_logo_fbe55b7e.png`}
      alt="Bangladesh National Cadet Corps (BNCC) Official Logo"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${className} rounded-full object-contain`}
    />
  );
}
