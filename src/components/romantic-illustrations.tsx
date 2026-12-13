export function GiftIllustration() {
  return (
    <svg aria-hidden="true" className="gift-illustration" viewBox="0 0 300 270" focusable="false">
      <defs>
        <linearGradient id="gift-front" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--gift-pink-light)" />
          <stop offset="100%" stopColor="var(--gift-pink-deep)" />
        </linearGradient>
        <linearGradient id="gift-side" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--gift-side-light)" />
          <stop offset="100%" stopColor="var(--gift-side-deep)" />
        </linearGradient>
        <linearGradient id="gift-ribbon" x1="0" x2="0.85" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--rose-blush-light)" />
          <stop offset="100%" stopColor="var(--rose-blush-deep)" />
        </linearGradient>
      </defs>
      <ellipse cx="150" cy="242" rx="99" ry="15" fill="var(--paper-shadow)" />
      <path
        d="m63 119 92 32v83l-92-31Z"
        fill="url(#gift-front)"
        stroke="var(--gift-outline)"
        strokeWidth="2.1"
      />
      <path
        d="m155 151 82-33v86l-82 30Z"
        fill="url(#gift-side)"
        stroke="var(--gift-outline)"
        strokeWidth="2.1"
      />
      <g className="lid">
        <path
          d="m63 119 79-43 95 42-82 33Z"
          fill="var(--gift-top)"
          stroke="var(--gift-outline)"
          strokeWidth="2.1"
        />
        <path
          d="m137 126-44 18v13l44-18Zm18 7 37-15 14 6-43 18Z"
          fill="var(--gift-top-line)"
          opacity=".6"
        />
      </g>
      <path
        d="m132 129 21 8v89l-21-7Z"
        fill="url(#gift-ribbon)"
        stroke="var(--rose-blush-deep)"
        strokeOpacity=".68"
        strokeWidth="1.3"
      />
      <path
        d="m155 137 19-8v81l-19 8Z"
        fill="var(--rose-blush)"
        stroke="var(--rose-blush-deep)"
        strokeOpacity=".68"
        strokeWidth="1.3"
      />
      <g className="bow">
        <path
          d="M145 83c-25-38-70-34-74-13-4 19 24 31 65 34-39 2-59 18-48 34 13 19 48 2 67-36 12 38 44 57 57 40 14-17-7-34-48-40 40-2 68-14 63-31-6-21-49-25-77 12Z"
          fill="url(#gift-ribbon)"
          stroke="var(--rose-blush-deep)"
          strokeLinejoin="round"
          strokeWidth="2.3"
        />
        <path
          d="M145 81c-20-26-46-27-54-16m75 16c20-25 45-27 53-16M90 128c16 2 33-10 49-31m57 38c-16-2-33-14-45-32"
          fill="none"
          stroke="var(--rose-blush-light)"
          strokeLinecap="round"
          strokeWidth="3.2"
        />
        <path
          d="M146 91c-9 10-13 21-13 34 0 12 8 18 17 18s17-7 17-17c0-15-7-27-21-35Z"
          fill="var(--rose-blush-deep)"
          stroke="var(--gift-outline)"
          strokeWidth="1.5"
        />
      </g>
      <path
        d="m75 126 7 2v75l-7-3Zm148-5 5-2v75l-5 2Z"
        fill="var(--paper-highlight)"
        opacity=".45"
      />
      <path
        d="M75 116c13-2 25-2 38 3m95 23 17-8M78 207c24 6 40 13 54 21m40-6c19-6 34-13 48-18"
        fill="none"
        stroke="var(--paper-highlight)"
        strokeLinecap="round"
        strokeOpacity=".62"
        strokeWidth="2"
      />
    </svg>
  );
}

export function HeartLock() {
  return (
    <svg aria-hidden="true" className="heart-lock" viewBox="0 0 112 112">
      <path
        d="M35 51V32a21 21 0 0 1 42 0v20"
        fill="none"
        stroke="#98644b"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path
        d="M56 104C-27 49 28 12 56 46C84 12 139 49 56 104Z"
        fill="#df8393"
        stroke="#92324a"
        strokeWidth="3"
      />
      <path
        d="M23 56Q30 39 46 48"
        fill="none"
        stroke="#fff2df"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M52 69a8 8 0 1 1 8 0l3 13H49Z" fill="#752642" />
    </svg>
  );
}
