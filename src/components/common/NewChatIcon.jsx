import React from 'react';

export default function NewChatIcon({ size = 18, className = '', style = {} }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0, ...style }}
      aria-hidden="true"
    >
      <path d="M12 3.5H6.5A3 3 0 0 0 3.5 6.5v11A3 3 0 0 0 6.5 20.5h11a3 3 0 0 0 3-3V12" />
      <path d="M18.4 3.1a1.77 1.77 0 0 1 2.5 2.5L11.6 14.9l-3.4.9.9-3.4Z" />
    </svg>
  );
}
