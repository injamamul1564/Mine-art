/** Clean custom SVG icons for Lasso Select, Lasso Fill, Lasso Erase, and Eraser */

export function LassoSelectIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M5.5 11.5C4.5 7.5 8 4 12.8 4.2C17.4 4.4 20.5 7.4 19.8 11.2C19.2 14.5 15.8 16.5 12 16.3C8.5 16.1 6.2 14.2 5.5 11.5Z"
        strokeDasharray="3.2 2.4"
      />
      <circle cx="8" cy="15.8" r="1.6" fill="currentColor" stroke="none" />
      <path d="M7.6 17.3C7.2 19 6.2 20.2 5 20.8" />
    </svg>
  );
}

export function LassoFillIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M5.2 11.2C4.3 7.2 7.8 3.9 12.6 4.1C17.3 4.3 20.4 7.3 19.7 11.1C19.1 14.4 15.7 16.3 11.9 16.1C8.4 15.9 6 14 5.2 11.2Z"
        fill="currentColor"
        fillOpacity={0.28}
        strokeDasharray="3 2"
      />
      <circle cx="8" cy="15.8" r="1.6" fill="currentColor" stroke="none" />
      <path d="M7.6 17.3C7.1 19.1 6.1 20.3 4.9 20.9" />
      <path
        d="M12.5 7.3C12.5 7.3 15 10.1 15 11.7C15 13.1 13.9 14.1 12.5 14.1C11.1 14.1 10 13.1 10 11.7C10 10.1 12.5 7.3 12.5 7.3Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

export function LassoEraseIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M5.2 11.2C4.3 7.2 7.8 3.9 12.6 4.1C17.3 4.3 20.4 7.3 19.7 11.1C19.1 14.4 15.7 16.3 11.9 16.1C8.4 15.9 6 14 5.2 11.2Z"
        strokeDasharray="3 2"
      />
      <circle cx="8" cy="15.8" r="1.6" fill="currentColor" stroke="none" />
      <path d="M7.6 17.3C7.1 19.1 6.1 20.3 4.9 20.9" />
      <path d="M10.2 8.2L15 12.8" strokeWidth={2} />
      <path d="M15 8.2L10.2 12.8" strokeWidth={2} />
    </svg>
  );
}

export function StudioEraserIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M14.7 3.8L20.2 9.3C21 10.1 21 11.4 20.2 12.2L12.6 19.8H7.2L3.8 16.4C3 15.6 3 14.3 3.8 13.5L11.8 5.5"
      />
      <path
        d="M14.7 3.8L11.8 5.5L17.4 11.1L20.2 9.3L14.7 3.8Z"
        fill="currentColor"
        fillOpacity={0.28}
        stroke="none"
      />
      <path d="M8.5 8.8L15.2 15.5" />
      <path d="M12.6 19.8H21" strokeOpacity={0.8} />
    </svg>
  );
}
