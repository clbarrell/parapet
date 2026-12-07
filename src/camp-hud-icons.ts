const paths = {
  crest:'<path d="M3 3h18v10c0 4-4 7-9 9-5-2-9-5-9-9z" fill="#273b3d"/><path d="M12 4v16M5 13l4-5 3 4 3-4 4 5M8 16l4-3 4 3"/>',
  gold:'<ellipse cx="9" cy="15" rx="5" ry="2.5"/><path d="M4 15v3c0 3 10 3 10 0v-3M11 10c0-1.5 2.2-2.5 5-2.5s5 1 5 2.5-2.2 2.5-5 2.5M11 10v3m10-3v3c0 1.5-2.2 2.5-5 2.5"/>',
  grain:'<path d="m6 21 12-17M10 16c-4 0-5-3-4-6 4 1 5 3 4 6Zm3-4c-3-1-4-4-2-7 3 2 4 4 2 7Zm2 1c2-4 4-4 7-3-1 3-4 5-7 3Zm-3 4c1-3 4-3 7-2-1 3-4 4-7 2Z"/>',
  people:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2Zm14-9a2.5 2.5 0 1 0-1.5-4.5M17 14a4 4 0 0 1 4 4v2h-3"/>',
  fire:'<path d="M12 21c-4 0-7-2.9-7-6 0-3 2-4 3-7 1 2 2 3 3 3-1-4 2-5 2-9 3 2 3 6 4 8l2-1c2 6 0 12-7 12Z"/><path d="M12 21c-3-2-2-4 1-7 2 3 3 5-1 7Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
  sunrise:'<path d="M2 17h20M5 21h14M7 17a5 5 0 1 1 10 0M12 3v4M4.5 7l2.6 2.6m9.8 0L19.5 7"/>',
  moon:'<path d="M19.6 16A8.8 8.8 0 0 1 9 4.4 8 8 0 1 0 19.6 16ZM16 4v5m-2.5-2.5h5"/>',
  house:'<path d="m3 11 9-7 9 7M5 10v10h14V10m-9 10v-7h4v7"/>',
  hammer:'<path d="m4 19 9-9m-8 11 10-10m-5-4 4-4 6 6-4 4-3-3-3 1-2-2z"/>',
  fence:'<path d="M4 20V7l2-3 2 3v13m8 0V7l2-3 2 3v13M2 10h20M2 16h20"/>',
  rails:'<path d="M5 19V9m14 10V9M3 11h18M3 16h18M5 9V7m14 2V7"/>',
  raise:'<path d="M3 21V12l3-3 3 3v9m6 0v-9l3-3 3 3v9M3 17h18m-9-6V2m-3 3 3-3 3 3"/>',
  gate:'<path d="M4 20V7l3-3h10l3 3v13m-9 0V9H7v11m6 0V9h4v11M4 20h16"/>',
  stone:'<path d="M3 5h18v14H3zM3 12h18M9 5v7m6 0v7"/>',
  tower:'<path d="M6 21h12l-1-12 3-2V3h-3v3h-3V3h-4v3H7V3H4v4l3 2zm4 0v-4a2 2 0 0 1 4 0v4"/>',
  water:'<path d="M12 3c2 4 6 8 6 12a6 6 0 1 1-12 0c0-4 4-8 6-12Zm-3 12c0 2 1 3 2 3"/>',
  stores:'<path d="m3 7 9-3 9 3v12H3Zm0 3h18m-14 0v9m10-9v9M7 14h10"/>',
  danger:'<path d="M12 3 2 21h20ZM12 9v5m0 3v1"/>',
  post:'<circle cx="12" cy="12" r="6"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
  eye:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  close:'<path d="m6 6 12 12m0-12L6 18"/>',
  peg:'<path d="M12 22v-8M5 4l7-2 7 2v7l-7 4-7-4zM9 8h6m-3-3v6"/>',
} as const

export type HudIcon = keyof typeof paths
export const glyph = (name:HudIcon) => `<svg data-glyph="${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`
