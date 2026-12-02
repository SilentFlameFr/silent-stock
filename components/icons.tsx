type P = { size?: number };
const base = (size = 22) => ({
  width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true,
});

export const IconHome = ({ size }: P) => (<svg {...base(size)}><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>);
export const IconScan = ({ size }: P) => (<svg {...base(size)}><path d="M3 7V4h3M21 7V4h-3M3 17v3h3M21 17v3h-3M8 8v8M12 8v8M16 8v8" /></svg>);
export const IconBox = ({ size }: P) => (<svg {...base(size)}><path d="M4 7l8-4 8 4v10l-8 4-8-4z" /><path d="M4 7l8 4 8-4M12 11v10" /></svg>);
export const IconFlame = ({ size }: P) => (<svg {...base(size)}><path d="M12 2c2 3 4 5 4 8a4 4 0 0 1-8 0c0-3 2-5 4-8z" /><rect x="7" y="14" width="10" height="8" rx="1.5" /></svg>);
export const IconBag = ({ size }: P) => (<svg {...base(size)}><path d="M5 8h14l-1 12H6z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>);
export const IconGear = ({ size }: P) => (<svg {...base(size)}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></svg>);
export const IconPlus = ({ size }: P) => (<svg {...base(size)}><path d="M12 5v14M5 12h14" /></svg>);
export const IconBack = ({ size }: P) => (<svg {...base(size)}><path d="M15 18l-6-6 6-6" /></svg>);
export const IconChevron = ({ size }: P) => (<svg {...base(size)}><path d="M9 6l6 6-6 6" /></svg>);
export const IconSync = ({ size }: P) => (<svg {...base(size)}><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4" /></svg>);
export const IconClipboard = ({ size }: P) => (<svg {...base(size)}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 3v2h6V3M9 11l2 2 4-4M9 17h6" /></svg>);
