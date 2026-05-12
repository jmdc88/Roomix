export const ANIMALS = [
  { id: 0, name: "Fox",    bg: "#FF7043" },
  { id: 1, name: "Cat",    bg: "#90A4AE" },
  { id: 2, name: "Dog",    bg: "#FFCA28" },
  { id: 3, name: "Bear",   bg: "#8D6E63" },
  { id: 4, name: "Rabbit", bg: "#F48FB1" },
  { id: 5, name: "Panda",  bg: "#78909C" },
  { id: 6, name: "Owl",    bg: "#7E57C2" },
  { id: 7, name: "Tiger",  bg: "#FF8A65" },
  { id: 8, name: "Deer",   bg: "#A5D6A7" },
  { id: 9, name: "Wolf",   bg: "#B0BEC5" },
] as const;

export type AnimalId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

/* ── individual animal face SVGs ─────────────────────── */

function Fox() {
  return (
    <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Ears */}
      <polygon points="18,42 28,12 42,38" fill="#FF7043"/>
      <polygon points="58,38 72,12 82,42" fill="#FF7043"/>
      <polygon points="22,40 28,18 38,36" fill="#FFCCBC"/>
      <polygon points="62,36 72,18 78,40" fill="#FFCCBC"/>
      {/* Face */}
      <ellipse cx="50" cy="58" rx="30" ry="26" fill="#FF7043"/>
      {/* White cheeks */}
      <ellipse cx="36" cy="64" rx="12" ry="9" fill="#FFCCBC"/>
      <ellipse cx="64" cy="64" rx="12" ry="9" fill="#FFCCBC"/>
      {/* Eyes */}
      <ellipse cx="38" cy="52" rx="5" ry="5.5" fill="#1A1A2E"/>
      <ellipse cx="62" cy="52" rx="5" ry="5.5" fill="#1A1A2E"/>
      <circle cx="39.5" cy="50.5" r="1.5" fill="white"/>
      <circle cx="63.5" cy="50.5" r="1.5" fill="white"/>
      {/* Nose */}
      <ellipse cx="50" cy="63" rx="4" ry="2.5" fill="#1A1A2E"/>
      {/* Mouth */}
      <path d="M46 66 Q50 70 54 66" stroke="#1A1A2E" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
    </svg>
  );
}

function Cat() {
  return (
    <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Ears */}
      <polygon points="22,42 26,14 40,38" fill="#90A4AE"/>
      <polygon points="60,38 74,14 78,42" fill="#90A4AE"/>
      <polygon points="25,40 28,20 38,36" fill="#FFB3C6"/>
      <polygon points="62,36 72,20 75,40" fill="#FFB3C6"/>
      {/* Face */}
      <ellipse cx="50" cy="58" rx="28" ry="25" fill="#90A4AE"/>
      {/* Muzzle */}
      <ellipse cx="50" cy="67" rx="11" ry="7" fill="#B0BEC5"/>
      {/* Eyes */}
      <ellipse cx="38" cy="52" rx="6" ry="6" fill="#1A1A2E"/>
      <ellipse cx="62" cy="52" rx="6" ry="6" fill="#1A1A2E"/>
      <ellipse cx="38" cy="52" rx="2.5" ry="5" fill="#455A64"/>
      <ellipse cx="62" cy="52" rx="2.5" ry="5" fill="#455A64"/>
      <circle cx="39.5" cy="50.5" r="1.5" fill="white"/>
      <circle cx="63.5" cy="50.5" r="1.5" fill="white"/>
      {/* Nose */}
      <path d="M47 64 L50 62 L53 64 L50 67 Z" fill="#E91E63"/>
      {/* Whiskers */}
      <line x1="26" y1="64" x2="42" y2="66" stroke="#546E7A" strokeWidth="0.8"/>
      <line x1="26" y1="68" x2="42" y2="68" stroke="#546E7A" strokeWidth="0.8"/>
      <line x1="58" y1="66" x2="74" y2="64" stroke="#546E7A" strokeWidth="0.8"/>
      <line x1="58" y1="68" x2="74" y2="68" stroke="#546E7A" strokeWidth="0.8"/>
    </svg>
  );
}

function Dog() {
  return (
    <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Floppy ears */}
      <ellipse cx="24" cy="52" rx="10" ry="18" fill="#D4A017" transform="rotate(-15 24 52)"/>
      <ellipse cx="76" cy="52" rx="10" ry="18" fill="#D4A017" transform="rotate(15 76 52)"/>
      {/* Face */}
      <ellipse cx="50" cy="56" rx="28" ry="25" fill="#FFCA28"/>
      {/* Muzzle */}
      <ellipse cx="50" cy="67" rx="14" ry="10" fill="#FFE082"/>
      {/* Eyes */}
      <ellipse cx="38" cy="50" rx="5.5" ry="5.5" fill="#3E2723"/>
      <ellipse cx="62" cy="50" rx="5.5" ry="5.5" fill="#3E2723"/>
      <circle cx="39.5" cy="48.5" r="1.5" fill="white"/>
      <circle cx="63.5" cy="48.5" r="1.5" fill="white"/>
      {/* Nose */}
      <ellipse cx="50" cy="63" rx="5.5" ry="4" fill="#212121"/>
      <ellipse cx="49" cy="62" rx="1.5" ry="1" fill="white" opacity="0.5"/>
      {/* Mouth */}
      <path d="M46 68 Q50 73 54 68" stroke="#5D4037" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
      <line x1="50" y1="67" x2="50" y2="69" stroke="#5D4037" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  );
}

function Bear() {
  return (
    <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Ears */}
      <circle cx="26" cy="32" r="12" fill="#6D4C41"/>
      <circle cx="74" cy="32" r="12" fill="#6D4C41"/>
      <circle cx="26" cy="32" r="7" fill="#8D6E63"/>
      <circle cx="74" cy="32" r="7" fill="#8D6E63"/>
      {/* Face */}
      <ellipse cx="50" cy="58" rx="30" ry="27" fill="#8D6E63"/>
      {/* Muzzle */}
      <ellipse cx="50" cy="68" rx="14" ry="10" fill="#BCAAA4"/>
      {/* Eyes */}
      <circle cx="38" cy="52" r="5.5" fill="#212121"/>
      <circle cx="62" cy="52" r="5.5" fill="#212121"/>
      <circle cx="39.5" cy="50.5" r="1.5" fill="white"/>
      <circle cx="63.5" cy="50.5" r="1.5" fill="white"/>
      {/* Nose */}
      <ellipse cx="50" cy="64" rx="5" ry="3.5" fill="#212121"/>
      {/* Mouth */}
      <path d="M46 68 Q50 73 54 68" stroke="#4E342E" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
      <line x1="50" y1="67" x2="50" y2="69" stroke="#4E342E" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  );
}

function Rabbit() {
  return (
    <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Tall ears */}
      <ellipse cx="35" cy="22" rx="8" ry="20" fill="#F8BBD0"/>
      <ellipse cx="65" cy="22" rx="8" ry="20" fill="#F8BBD0"/>
      <ellipse cx="35" cy="22" rx="4" ry="15" fill="#F48FB1"/>
      <ellipse cx="65" cy="22" rx="4" ry="15" fill="#F48FB1"/>
      {/* Face */}
      <ellipse cx="50" cy="62" rx="28" ry="24" fill="#FCE4EC"/>
      {/* Cheeks */}
      <ellipse cx="34" cy="68" rx="8" ry="5" fill="#F48FB1" opacity="0.5"/>
      <ellipse cx="66" cy="68" rx="8" ry="5" fill="#F48FB1" opacity="0.5"/>
      {/* Eyes */}
      <circle cx="39" cy="56" r="5" fill="#AD1457"/>
      <circle cx="61" cy="56" r="5" fill="#AD1457"/>
      <circle cx="40.5" cy="54.5" r="1.5" fill="white"/>
      <circle cx="62.5" cy="54.5" r="1.5" fill="white"/>
      {/* Nose */}
      <ellipse cx="50" cy="66" rx="3.5" ry="2.5" fill="#E91E63"/>
      {/* Mouth */}
      <path d="M47 68 Q50 72 53 68" stroke="#AD1457" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
      <line x1="50" y1="68" x2="50" y2="70" stroke="#AD1457" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  );
}

function Panda() {
  return (
    <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Ears */}
      <circle cx="24" cy="30" r="13" fill="#212121"/>
      <circle cx="76" cy="30" r="13" fill="#212121"/>
      {/* Face */}
      <circle cx="50" cy="58" r="28" fill="white"/>
      {/* Eye patches */}
      <ellipse cx="37" cy="52" rx="10" ry="9" fill="#212121" transform="rotate(-10 37 52)"/>
      <ellipse cx="63" cy="52" rx="10" ry="9" fill="#212121" transform="rotate(10 63 52)"/>
      {/* Eyes */}
      <circle cx="37" cy="52" r="5" fill="white"/>
      <circle cx="63" cy="52" r="5" fill="white"/>
      <circle cx="37" cy="52" r="3" fill="#212121"/>
      <circle cx="63" cy="52" r="3" fill="#212121"/>
      <circle cx="38" cy="51" r="1" fill="white"/>
      <circle cx="64" cy="51" r="1" fill="white"/>
      {/* Muzzle */}
      <ellipse cx="50" cy="68" rx="12" ry="8" fill="#FAFAFA"/>
      {/* Nose */}
      <ellipse cx="50" cy="64" rx="4" ry="2.5" fill="#212121"/>
      {/* Mouth */}
      <path d="M46 68 Q50 73 54 68" stroke="#9E9E9E" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
    </svg>
  );
}

function Owl() {
  return (
    <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Ear tufts */}
      <polygon points="33,36 38,18 44,36" fill="#4527A0"/>
      <polygon points="56,36 62,18 67,36" fill="#4527A0"/>
      {/* Body/face */}
      <ellipse cx="50" cy="60" rx="28" ry="26" fill="#7E57C2"/>
      {/* Face disc */}
      <ellipse cx="50" cy="60" rx="22" ry="20" fill="#B39DDB"/>
      {/* Eye rings */}
      <circle cx="38" cy="55" r="11" fill="white"/>
      <circle cx="62" cy="55" r="11" fill="white"/>
      <circle cx="38" cy="55" r="8" fill="#FDD835"/>
      <circle cx="62" cy="55" r="8" fill="#FDD835"/>
      {/* Pupils */}
      <circle cx="38" cy="55" r="5" fill="#1A1A2E"/>
      <circle cx="62" cy="55" r="5" fill="#1A1A2E"/>
      <circle cx="39.5" cy="53.5" r="1.5" fill="white"/>
      <circle cx="63.5" cy="53.5" r="1.5" fill="white"/>
      {/* Beak */}
      <path d="M46 65 L50 70 L54 65 Z" fill="#FFB300"/>
    </svg>
  );
}

function Tiger() {
  return (
    <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Ears */}
      <polygon points="20,42 28,14 42,38" fill="#FF8A65"/>
      <polygon points="58,38 72,14 80,42" fill="#FF8A65"/>
      <polygon points="24,40 28,20 38,36" fill="#FFCCBC"/>
      <polygon points="62,36 72,20 76,40" fill="#FFCCBC"/>
      {/* Face */}
      <ellipse cx="50" cy="58" rx="30" ry="26" fill="#FF8A65"/>
      {/* Stripes */}
      <path d="M36 36 Q33 44 36 50" stroke="#4E342E" strokeWidth="3" fill="none" strokeLinecap="round"/>
      <path d="M64 36 Q67 44 64 50" stroke="#4E342E" strokeWidth="3" fill="none" strokeLinecap="round"/>
      <path d="M44 34 Q42 40 44 46" stroke="#4E342E" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
      <path d="M56 34 Q58 40 56 46" stroke="#4E342E" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
      {/* Muzzle */}
      <ellipse cx="50" cy="67" rx="14" ry="9" fill="#FFCCBC"/>
      {/* Eyes */}
      <ellipse cx="38" cy="52" rx="5.5" ry="6" fill="#FDD835"/>
      <ellipse cx="62" cy="52" rx="5.5" ry="6" fill="#FDD835"/>
      <ellipse cx="38" cy="52" rx="2.5" ry="5" fill="#1A1A2E"/>
      <ellipse cx="62" cy="52" rx="2.5" ry="5" fill="#1A1A2E"/>
      <circle cx="39.5" cy="50.5" r="1.5" fill="white"/>
      <circle cx="63.5" cy="50.5" r="1.5" fill="white"/>
      {/* Nose */}
      <ellipse cx="50" cy="63" rx="4" ry="2.5" fill="#1A1A2E"/>
      {/* Whiskers */}
      <line x1="26" y1="65" x2="42" y2="66" stroke="#795548" strokeWidth="0.8"/>
      <line x1="58" y1="66" x2="74" y2="65" stroke="#795548" strokeWidth="0.8"/>
    </svg>
  );
}

function Deer() {
  return (
    <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Antlers */}
      <path d="M35 30 L28 10 M28 10 L22 18 M28 10 L34 16" stroke="#6D4C41" strokeWidth="3" strokeLinecap="round" fill="none"/>
      <path d="M65 30 L72 10 M72 10 L78 18 M72 10 L66 16" stroke="#6D4C41" strokeWidth="3" strokeLinecap="round" fill="none"/>
      {/* Ears */}
      <ellipse cx="26" cy="44" rx="9" ry="14" fill="#A5D6A7" transform="rotate(-20 26 44)"/>
      <ellipse cx="74" cy="44" rx="9" ry="14" fill="#A5D6A7" transform="rotate(20 74 44)"/>
      <ellipse cx="26" cy="44" rx="5" ry="9" fill="#C8E6C9" transform="rotate(-20 26 44)"/>
      <ellipse cx="74" cy="44" rx="5" ry="9" fill="#C8E6C9" transform="rotate(20 74 44)"/>
      {/* Face */}
      <ellipse cx="50" cy="60" rx="26" ry="24" fill="#A5D6A7"/>
      {/* Muzzle */}
      <ellipse cx="50" cy="70" rx="12" ry="8" fill="#C8E6C9"/>
      {/* Eyes */}
      <circle cx="38" cy="54" r="5.5" fill="#2E7D32"/>
      <circle cx="62" cy="54" r="5.5" fill="#2E7D32"/>
      <circle cx="38" cy="54" r="3.5" fill="#1A1A2E"/>
      <circle cx="62" cy="54" r="3.5" fill="#1A1A2E"/>
      <circle cx="39" cy="52.5" r="1.5" fill="white"/>
      <circle cx="63" cy="52.5" r="1.5" fill="white"/>
      {/* Nose */}
      <ellipse cx="50" cy="67" rx="4" ry="2.5" fill="#1B5E20"/>
      {/* Spots */}
      <circle cx="42" cy="64" r="2" fill="#81C784" opacity="0.6"/>
      <circle cx="58" cy="64" r="2" fill="#81C784" opacity="0.6"/>
    </svg>
  );
}

function Wolf() {
  return (
    <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Ears */}
      <polygon points="18,42 28,10 44,38" fill="#90A4AE"/>
      <polygon points="56,38 72,10 82,42" fill="#90A4AE"/>
      <polygon points="23,40 28,16 40,36" fill="#ECEFF1"/>
      <polygon points="60,36 72,16 77,40" fill="#ECEFF1"/>
      {/* Face */}
      <ellipse cx="50" cy="58" rx="30" ry="26" fill="#B0BEC5"/>
      {/* Cheeks/muzzle */}
      <ellipse cx="50" cy="68" rx="16" ry="11" fill="#ECEFF1"/>
      {/* Eyes */}
      <ellipse cx="38" cy="51" rx="5.5" ry="5" fill="#F9A825"/>
      <ellipse cx="62" cy="51" rx="5.5" ry="5" fill="#F9A825"/>
      <ellipse cx="38" cy="51" rx="2.5" ry="4.5" fill="#1A1A2E"/>
      <ellipse cx="62" cy="51" rx="2.5" ry="4.5" fill="#1A1A2E"/>
      <circle cx="39.5" cy="49.5" r="1.5" fill="white"/>
      <circle cx="63.5" cy="49.5" r="1.5" fill="white"/>
      {/* Nose */}
      <ellipse cx="50" cy="63" rx="5" ry="3.5" fill="#37474F"/>
      <ellipse cx="49" cy="62" rx="1.5" ry="1" fill="white" opacity="0.4"/>
      {/* Mouth */}
      <path d="M46 67 Q50 72 54 67" stroke="#546E7A" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
      <line x1="50" y1="66" x2="50" y2="68.5" stroke="#546E7A" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  );
}

const FACE_COMPONENTS = [Fox, Cat, Dog, Bear, Rabbit, Panda, Owl, Tiger, Deer, Wolf];

export function AnimalFace({ id, size = 40 }: { id: number; size?: number }) {
  const FaceComp = FACE_COMPONENTS[id] ?? Fox;
  const animal = ANIMALS[id] ?? ANIMALS[0];
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        backgroundColor: animal.bg + "33",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        flexShrink: 0,
        border: `2px solid ${animal.bg}66`,
      }}
    >
      <div style={{ width: size * 0.85, height: size * 0.85 }}>
        <FaceComp />
      </div>
    </div>
  );
}
