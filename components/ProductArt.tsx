import { CATS, type Category } from "@/lib/catalog";

// Simple drawn pictures per category, used until real product photos are added.
const BG: Record<Category, [string, string]> = {
  ram: ["#e7f4ea", "#cde6d5"], ssd: ["#eef0f6", "#d8dcea"], nvme: ["#e7f2ef", "#cbe3dc"], hdd: ["#f1f1ee", "#dcdcd6"],
  gpu: ["#f5ece8", "#e8d5cd"], ext: ["#edf0f8", "#d4dcee"], laptop: ["#f3f0eb", "#e1dbd1"],
};

function Shapes({ cat, bg }: { cat: Category; bg: string }) {
  switch (cat) {
    case "ram":
      return (<>
        <rect x="25" y="48" width="150" height="40" rx="3" fill="#1f7a4a" />
        {[0, 1, 2, 3, 4, 5].map(i => <rect key={i} x={35 + i * 23} y="54" width="17" height="20" rx="1.5" fill="#1b1d22" />)}
        <rect x="28" y="82" width="144" height="6" fill="#d4a52a" /><rect x="96" y="80" width="6" height="9" fill={bg} />
      </>);
    case "ssd":
      return (<>
        <rect x="50" y="28" width="100" height="84" rx="6" fill="#2a2d34" /><rect x="60" y="40" width="80" height="46" rx="3" fill="#e9e9ee" />
        <text x="100" y="69" textAnchor="middle" fontFamily="system-ui,sans-serif" fontWeight="700" fontSize="16" fill="#2a2d34">SSD</text>
        <rect x="60" y="100" width="34" height="5" rx="1" fill="#8d9199" />
      </>);
    case "nvme":
      return (<>
        <rect x="20" y="58" width="160" height="24" rx="2" fill="#1c6b54" /><rect x="20" y="60" width="9" height="20" fill="#d4a52a" />
        <rect x="40" y="62" width="30" height="16" rx="1" fill="#1b1d22" /><rect x="80" y="62" width="42" height="16" rx="1" fill="#1b1d22" />
        <rect x="132" y="62" width="24" height="16" rx="1" fill="#1b1d22" /><circle cx="178" cy="70" r="5" fill={bg} />
      </>);
    case "hdd":
      return (<>
        <rect x="50" y="22" width="100" height="96" rx="5" fill="#b9bcc2" /><circle cx="100" cy="62" r="34" fill="#dcdee3" />
        <circle cx="100" cy="62" r="6" fill="#9a9ea6" /><path d="M136 104 L108 68" stroke="#55585f" strokeWidth="5" strokeLinecap="round" />
        <circle cx="136" cy="104" r="6" fill="#55585f" />
      </>);
    case "gpu":
      return (<>
        <rect x="12" y="34" width="6" height="74" fill="#9a9ea6" /><rect x="18" y="38" width="164" height="64" rx="6" fill="#23262d" />
        <rect x="18" y="38" width="164" height="4" fill="#ff3b36" />
        {[62, 138].map(cx => (<g key={cx}><circle cx={cx} cy="71" r="24" fill="#16181c" stroke="#3a3e47" strokeWidth="2" /><circle cx={cx} cy="71" r="7" fill="#3a3e47" /></g>))}
        <rect x="40" y="102" width="100" height="6" fill="#d4a52a" />
      </>);
    case "ext":
      return (<>
        <rect x="62" y="28" width="76" height="86" rx="10" fill="#3b4a6b" /><rect x="70" y="36" width="60" height="70" rx="6" fill="#4b5d85" />
        <text x="100" y="75" textAnchor="middle" fontFamily="system-ui,sans-serif" fontWeight="700" fontSize="11" fill="#fff">USB-C</text>
        <rect x="92" y="112" width="16" height="5" rx="2" fill="#222" />
      </>);
    case "laptop":
      return (<>
        <rect x="45" y="22" width="110" height="74" rx="5" fill="#2a2d34" /><rect x="51" y="28" width="98" height="62" rx="2" fill="#5b7fb8" />
        <path d="M51 90 L149 28 V90 Z" fill="#6f91c6" /><path d="M30 100 H170 L160 113 H40 Z" fill="#8d9199" />
        <rect x="88" y="100" width="24" height="3" fill="#6b6f76" />
      </>);
  }
}

export function ProductArt({ cat }: { cat: Category }) {
  const bg = BG[cat] ?? ["#eeeeee", "#dddddd"];
  const gid = `bg-${cat}`;
  return (
    <svg viewBox="0 0 200 140" xmlns="http://www.w3.org/2000/svg" role="img" aria-label={CATS[cat] ?? "Product"}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={bg[0]} /><stop offset="1" stopColor={bg[1]} />
        </linearGradient>
      </defs>
      <rect width="200" height="140" fill={`url(#${gid})`} />
      <Shapes cat={cat} bg={bg[1]} />
    </svg>
  );
}
