import { useEffect, useState } from 'react';
import { RenderIcon } from './BrandIcons';

interface SplashScreenProps {
  onDone: () => void;
}

export function SplashScreen({ onDone }: SplashScreenProps) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setFading(true);
    }, 950);
    const doneTimer = window.setTimeout(() => {
      onDone();
    }, 1250);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  return (
    <div
      onClick={onDone}
      role="status"
      aria-label="iSecrets"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="fade-in-slow flex flex-col items-center">
        <span className="text-3xl font-semibold tracking-tight">iSecrets</span>
        <div className="mt-3 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
          <span>powered by Render</span>
          <RenderIcon className="h-3 w-3 text-[var(--text-primary)]" />
        </div>
      </div>
    </div>
  );
}
