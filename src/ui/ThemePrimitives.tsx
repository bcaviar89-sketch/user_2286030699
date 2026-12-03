import React from 'react';
import { ThemeEngine } from '../types/camera';

interface WindowFrameProps {
  theme: ThemeEngine;
  title: string;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onResetApp: () => void;
  children: React.ReactNode;
}

export const DesktopWindowFrame: React.FC<WindowFrameProps> = ({
  theme,
  title,
  isFullscreen,
  onToggleFullscreen,
  onResetApp,
  children,
}) => {
  const isXp = theme === 'xp';

  return (
    <div
      className={`w-full transition-colors ${
        isFullscreen
          ? 'min-h-screen'
          : 'max-w-[1360px] mx-auto my-2 md:my-5'
      } ${isXp ? 'xp-window' : 'win98-window'}`}
    >
      {/* Titlebar */}
      <div
        className={`flex items-center justify-between px-3 py-1.5 select-none ${
          isXp ? 'xp-titlebar rounded-t-[6px]' : 'win98-titlebar'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {/* Retro camera mini emblem */}
          <svg
            width="18"
            height="18"
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              x="2"
              y="5"
              width="16"
              height="11"
              rx="1.5"
              fill="#D6D6D6"
              stroke="#000000"
              strokeWidth="1.2"
            />
            <rect x="6" y="3" width="5" height="2.5" fill="#C0C0C0" stroke="#000" strokeWidth="1" />
            <circle cx="10" cy="10.5" r="3.6" fill="#18122B" stroke="#C026D3" strokeWidth="1.2" />
            <circle cx="10" cy="10.5" r="1.5" fill="#38BDF8" />
          </svg>
          <span className="text-sm font-bold tracking-tight truncate">{title}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Restore window' : 'Maximize window'}
            aria-label={isFullscreen ? 'Restore window' : 'Maximize window'}
            className={`w-6 h-6 text-xs font-bold flex items-center justify-center cursor-pointer ${
              isXp
                ? 'bg-[#3C7FF0] hover:bg-[#5D9BFF] border border-white/60 rounded-[3px] text-white'
                : 'win98-btn'
            }`}
          >
            {isFullscreen ? '❐' : '□'}
          </button>
          <button
            type="button"
            onClick={onResetApp}
            title="Return to Camera"
            aria-label="Return to Camera"
            className={`w-6 h-6 text-xs font-bold flex items-center justify-center cursor-pointer ${
              isXp
                ? 'bg-[#D94A38] hover:bg-[#EC5C49] border border-white/60 rounded-[3px] text-white'
                : 'win98-btn'
            }`}
          >
            ✕
          </button>
        </div>
      </div>

      {/* Window Content */}
      <div className={isXp ? 'p-3 md:p-4 bg-[#D6D6D6]' : 'p-2.5 md:p-3.5 bg-[#C0C0C0]'}>
        {children}
      </div>
    </div>
  );
};

interface RetroButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  theme: ThemeEngine;
  variant?: 'default' | 'primary' | 'active';
}

export const RetroButton: React.FC<RetroButtonProps> = ({
  theme,
  variant = 'default',
  className = '',
  children,
  ...rest
}) => {
  const isXp = theme === 'xp';
  let styleClass = '';

  if (isXp) {
    if (variant === 'primary' || variant === 'active') {
      styleClass = 'xp-btn-primary';
    } else {
      styleClass = 'xp-btn';
    }
  } else {
    if (variant === 'active') {
      styleClass = 'win98-btn-active font-bold';
    } else if (variant === 'primary') {
      styleClass = 'win98-btn font-bold';
    } else {
      styleClass = 'win98-btn';
    }
  }

  return (
    <button
      type="button"
      className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-transform active:translate-y-[0.5px] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#245EDB] ${styleClass} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

interface RetroPanelProps {
  theme: ThemeEngine;
  title?: string;
  className?: string;
  children: React.ReactNode;
}

export const RetroPanel: React.FC<RetroPanelProps> = ({
  theme,
  title,
  className = '',
  children,
}) => {
  const isXp = theme === 'xp';
  return (
    <section
      className={`${isXp ? 'xp-panel' : 'win98-panel'} p-3 ${className}`}
    >
      {title && (
        <h3
          className={`text-xs font-bold mb-2 pb-1.5 border-b ${
            isXp
              ? 'text-[#1941A5] border-[#D6D6D6]'
              : 'text-[#000080] border-[#808080]'
          }`}
        >
          {title}
        </h3>
      )}
      {children}
    </section>
  );
};
