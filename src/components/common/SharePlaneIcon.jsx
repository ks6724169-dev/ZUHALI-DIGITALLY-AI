import React from 'react';

export default function SharePlaneIcon({ size = 16, className = '', style = {} }) {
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
      <path d="M20.2 3.8 4.2 10.4c-.65.27-.62 1.2.05 1.43L10 14l2.17 5.75c.23.67 1.16.7 1.43.05L20.2 3.8Z" />
      <path d="M10 14 20.2 3.8" />
    </svg>
  );
}
