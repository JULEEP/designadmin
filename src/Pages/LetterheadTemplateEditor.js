// LetterheadTemplateEditor.jsx — ADMIN: ADVANCED Canva-style template designer for letterhead image
//
// Output (DB me `designTemplate` me store hota hai):
//   { version: 2, ratio: width/height, layers: [ Layer, ... ] }     (layers ka order = z-order, last = sabse upar)
//
//   TEXT layer  : { id,label,type:"text",text,x,y,w,fs,ls,fontFamily,color,bold,italic,underline,strike,align,
//                   textTransform,rotation,opacity,lineHeight, locked,hidden,
//                   shadow:{on,color,opacity,blur,x,y}, outline:{on,color,w}, bgBox:{on,color,opacity,radius,pad},
//                   gradient:{on,c1,c2,angle} }
//   SHAPE layer : { id,label,type:"rect"|"ellipse",x,y,w,h,fill,fillOpacity,border:{w,color,style},radius,
//                   shadow:{...},rotation,opacity,locked,hidden }
//
//   x, w = canvas width ka fraction, y, h = canvas height ka fraction, baaki sizes (fs, ls, blur, radius...) = canvas
//   width ka fraction  => kisi bhi size par same dikhta hai.  Purane (version 1) text-only templates bhi chalte hain.
import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from "react";
import {
  FaTimes, FaPlus, FaTrash, FaBold, FaItalic, FaUnderline, FaStrikethrough,
  FaAlignLeft, FaAlignCenter, FaAlignRight, FaAlignJustify, FaSave, FaSpinner,
  FaUndo, FaRedo, FaSearchPlus, FaSearchMinus, FaExpand, FaThLarge, FaMagnet,
  FaEye, FaEyeSlash, FaLock, FaUnlock, FaLayerGroup, FaFont, FaSquare, FaCircle,
  FaClone, FaEyeDropper, FaGripVertical, FaKeyboard, FaAngleUp, FaAngleDown,
  FaAngleDoubleUp, FaAngleDoubleDown, FaRegSquare, FaRulerCombined,
} from "react-icons/fa";

/* ═══════════════════════════ fonts ═══════════════════════════ */
export const SYSTEM_FONTS = [
  "Arial", "Georgia", "Impact", "Courier New", "Verdana", "Times New Roman",
  "Comic Sans MS", "Trebuchet MS", "Tahoma", "Palatino",
];
export const GOOGLE_FONT_GROUPS = {
  "Sans Serif": ["Poppins", "Roboto", "Open Sans", "Montserrat", "Lato", "Inter", "Nunito", "Raleway", "Work Sans", "Rubik", "Josefin Sans", "Quicksand", "Barlow", "Source Sans 3", "Ubuntu", "Abel"],
  "Serif": ["Playfair Display", "Merriweather", "Libre Baskerville", "Cormorant Garamond", "EB Garamond", "Crimson Text", "PT Serif", "DM Serif Display", "Cinzel"],
  "Display / Bold": ["Bebas Neue", "Oswald", "Anton", "Archivo Black", "Abril Fatface", "Teko", "Permanent Marker"],
  "Script / Handwriting": ["Great Vibes", "Dancing Script", "Pacifico", "Lobster", "Satisfy", "Sacramento", "Caveat", "Alex Brush", "Allura", "Yellowtail"],
};
const GOOGLE_FONTS = Object.values(GOOGLE_FONT_GROUPS).flat();
export const TEMPLATE_FONTS = [...SYSTEM_FONTS, ...GOOGLE_FONTS];

const _loadedFonts = new Set();
/** Google fonts ko page me load karta hai (system fonts skip). Default weight 400 — bold/italic browser synthesize karta hai. */
export const loadTemplateFonts = (names = []) => {
  if (typeof document === "undefined") return;
  names.forEach((n) => {
    if (!n || SYSTEM_FONTS.includes(n) || _loadedFonts.has(n)) return;
    _loadedFonts.add(n);
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(n).replace(/%20/g, "+")}&display=swap`;
    document.head.appendChild(link);
  });
};

/* ═══════════════════════════ helpers ═══════════════════════════ */
const uid = () => `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const MAX_LAYERS = 100;

export const withAlpha = (c, a = 100) => {
  if (!c) return "transparent";
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(c).trim());
  if (!m) return c;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((x) => x + x).join("");
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${(a / 100).toFixed(3)})`;
};

const DEF_SHADOW = { on: false, color: "#000000", opacity: 45, blur: 0.006, x: 0.003, y: 0.003 };

const DEF_TEXT = {
  type: "text", text: "Your Text Here",
  x: 0.1, y: 0.08, w: 0.5,
  fs: 0.03, ls: 0, fontFamily: "Poppins", color: "#000000",
  bold: false, italic: false, underline: false, strike: false, align: "left", textTransform: "none",
  rotation: 0, opacity: 100, lineHeight: 1.3,
  shadow: DEF_SHADOW,
  outline: { on: false, color: "#ffffff", w: 0.002 },
  bgBox: { on: false, color: "#fde68a", opacity: 100, radius: 0.006, pad: 0.008 },
  gradient: { on: false, c1: "#7c3aed", c2: "#ec4899", angle: 90 },
  locked: false, hidden: false,
};

const DEF_SHAPE = {
  type: "rect",
  x: 0.2, y: 0.2, w: 0.3, h: 0.1,
  fill: "#7c3aed", fillOpacity: 100,
  border: { w: 0, color: "#111827", style: "solid" },
  radius: 0,
  shadow: DEF_SHADOW,
  rotation: 0, opacity: 100,
  locked: false, hidden: false,
};

/** purane/adhoore layer ko full layer bana deta hai */
export const normalizeLayer = (l = {}) => {
  const type = l.type === "rect" || l.type === "ellipse" ? l.type : "text";
  const base = type === "text" ? DEF_TEXT : DEF_SHAPE;
  const out = { ...base, ...l, type };
  ["shadow", "outline", "bgBox", "gradient", "border"].forEach((k) => {
    if (base[k]) out[k] = { ...base[k], ...(l[k] || {}) };
  });
  if (!out.id) out.id = uid();
  if (!out.label) out.label = type === "text" ? "Text" : type === "ellipse" ? "Ellipse" : "Rectangle";
  return out;
};

/** layer -> CSS (container-query units: 1cqw = 1% of canvas width). Parent ko `container-type: inline-size` chahiye */
export const layerBoxStyle = (raw) => {
  const l = normalizeLayer(raw);
  const s = {
    position: "absolute",
    left: `${l.x * 100}%`,
    top: `${l.y * 100}%`,
    width: `${l.w * 100}%`,
    boxSizing: "border-box",
    opacity: (l.opacity ?? 100) / 100,
    transform: l.rotation ? `rotate(${l.rotation}deg)` : undefined,
    transformOrigin: "center center",
  };
  const sh = l.shadow;
  const shadowCss = sh.on ? `${sh.x * 100}cqw ${sh.y * 100}cqw ${sh.blur * 100}cqw ${withAlpha(sh.color, sh.opacity)}` : "";

  if (l.type === "text") {
    Object.assign(s, {
      fontSize: `${l.fs * 100}cqw`,
      letterSpacing: l.ls ? `${l.ls * 100}cqw` : undefined,
      fontFamily: `"${l.fontFamily}", sans-serif`,
      color: l.color,
      fontWeight: l.bold ? 700 : 400,
      fontStyle: l.italic ? "italic" : "normal",
      textDecoration: [l.underline && "underline", l.strike && "line-through"].filter(Boolean).join(" ") || "none",
      textAlign: l.align,
      textTransform: l.textTransform || "none",
      lineHeight: l.lineHeight,
      whiteSpace: "pre-wrap",
      wordBreak: "break-word",
    });
    if (l.outline.on && l.outline.w > 0) {
      s.WebkitTextStroke = `${l.outline.w * 100}cqw ${l.outline.color}`;
      s.paintOrder = "stroke fill";
    }
    if (shadowCss) {
      if (l.gradient.on) s.filter = `drop-shadow(${shadowCss})`;
      else s.textShadow = shadowCss;
    }
    if (l.bgBox.on) {
      s.background = withAlpha(l.bgBox.color, l.bgBox.opacity);
      s.borderRadius = `${l.bgBox.radius * 100}cqw`;
      s.padding = `${l.bgBox.pad * 100}cqw`;
    }
  } else {
    s.height = `${l.h * 100}%`;
    s.background = l.fillOpacity > 0 && l.fill ? withAlpha(l.fill, l.fillOpacity) : "transparent";
    if (l.border.w > 0) s.border = `${l.border.w * 100}cqw ${l.border.style} ${l.border.color}`;
    s.borderRadius = l.type === "ellipse" ? "50%" : `${l.radius * 100}cqw`;
    if (shadowCss) s.boxShadow = shadowCss;
  }
  return s;
};

/** layer ka andar ka content (text / gradient text). Shapes me kuch nahi. */
export const LayerBody = ({ l: raw }) => {
  const l = normalizeLayer(raw);
  if (l.type !== "text") return null;
  const txt = l.text || "\u00A0";
  if (l.gradient.on) {
    return (
      <span
        style={{
          display: "block",
          backgroundImage: `linear-gradient(${l.gradient.angle}deg, ${l.gradient.c1}, ${l.gradient.c2})`,
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
          WebkitTextFillColor: "transparent",
        }}
      >
        {txt}
      </span>
    );
  }
  return <>{txt}</>;
};

// purana export (compat) — pehle sirf text layers ke liye tha
export const layerStyle = layerBoxStyle;

/* ═══════════════════════════ presets ═══════════════════════════ */
const TEXT_PRESETS = [
  { name: "Heading", patch: { text: "Your Heading", fs: 0.06, bold: true, fontFamily: "Poppins" } },
  { name: "Subheading", patch: { text: "Your Subheading", fs: 0.035, fontFamily: "Poppins", bold: true } },
  { name: "Body", patch: { text: "Add a little bit of body text", fs: 0.022, fontFamily: "Open Sans" } },
  { name: "Caption", patch: { text: "Small caption text", fs: 0.014, fontFamily: "Open Sans", color: "#555555" } },
  { name: "Script", patch: { text: "Elegant Script", fs: 0.06, fontFamily: "Great Vibes" } },
  { name: "Bold Caps", patch: { text: "COMPANY NAME", fs: 0.045, fontFamily: "Oswald", bold: true, ls: 0.004 } },
  { name: "Outline", patch: { text: "OUTLINE", fs: 0.07, fontFamily: "Anton", color: "#ffffff", outline: { on: true, color: "#111827", w: 0.002 } } },
  { name: "Shadow", patch: { text: "Shadow Title", fs: 0.06, fontFamily: "Archivo Black", color: "#7c3aed", shadow: { on: true, color: "#000000", opacity: 40, blur: 0.005, x: 0.004, y: 0.004 } } },
  { name: "Highlight", patch: { text: "SALE", fs: 0.04, fontFamily: "Poppins", bold: true, color: "#ffffff", align: "center", w: 0.2, bgBox: { on: true, color: "#dc2626", opacity: 100, radius: 0.006, pad: 0.01 } } },
  { name: "Gradient", patch: { text: "Gradient Title", fs: 0.065, fontFamily: "Poppins", bold: true, gradient: { on: true, c1: "#7c3aed", c2: "#ec4899", angle: 90 } } },
];

const LETTERHEAD_BLOCKS = [
  { name: "Company Name", patch: { text: "Company Name", fs: 0.05, fontFamily: "Playfair Display", bold: true, color: "#1f2937", w: 0.6 } },
  { name: "Tagline", patch: { text: "Your tagline goes here", fs: 0.018, fontFamily: "Open Sans", italic: true, color: "#6b7280", w: 0.5 } },
  { name: "Address", patch: { text: "123, Street Name, City - 400001", fs: 0.016, fontFamily: "Open Sans", color: "#374151", w: 0.5 } },
  { name: "Phone / Email", patch: { text: "+91 98765 43210  |  hello@company.com", fs: 0.016, fontFamily: "Open Sans", color: "#374151", w: 0.6 } },
  { name: "Website", patch: { text: "www.yourcompany.com", fs: 0.016, fontFamily: "Open Sans", color: "#7c3aed", underline: true, w: 0.4 } },
  { name: "Date", patch: { text: "Date: ____ / ____ / ________", fs: 0.018, fontFamily: "Open Sans", w: 0.4, align: "right" } },
  { name: "Subject", patch: { text: "Subject: ", fs: 0.02, fontFamily: "Open Sans", bold: true, w: 0.7 } },
  { name: "Salutation", patch: { text: "Dear Sir / Madam,", fs: 0.02, fontFamily: "Open Sans", w: 0.5 } },
];

const SHAPE_PRESETS = [
  { name: "Rectangle", icon: <FaSquare />, patch: { type: "rect", w: 0.3, h: 0.08, radius: 0 } },
  { name: "Rounded", icon: <FaRegSquare />, patch: { type: "rect", w: 0.3, h: 0.08, radius: 0.015 } },
  { name: "Circle", icon: <FaCircle />, patch: { type: "ellipse", w: 0.15, h: 0.15 * 0.707 } },
  { name: "Ellipse", icon: <FaCircle style={{ transform: "scaleX(1.4)" }} />, patch: { type: "ellipse", w: 0.3, h: 0.1 } },
  { name: "Line", icon: <span className="block w-4 h-[3px] bg-current" />, patch: { type: "rect", w: 0.5, h: 0.003, radius: 0 } },
  { name: "V-Line", icon: <span className="block h-4 w-[3px] bg-current" />, patch: { type: "rect", w: 0.004, h: 0.25, radius: 0 } },
  { name: "Frame", icon: <span className="block w-4 h-4 border-2 border-current" />, patch: { type: "rect", w: 0.5, h: 0.2, fillOpacity: 0, border: { w: 0.003, color: "#111827", style: "solid" } } },
  { name: "Dashed", icon: <span className="block w-4 h-0 border-t-2 border-dashed border-current" />, patch: { type: "rect", w: 0.5, h: 0.0001, fillOpacity: 0, border: { w: 0.002, color: "#111827", style: "dashed" } } },
];

const PALETTE = [
  "#000000", "#374151", "#9ca3af", "#ffffff", "#dc2626", "#ea580c", "#f59e0b", "#16a34a",
  "#0d9488", "#2563eb", "#4f46e5", "#7c3aed", "#c026d3", "#db2777", "#92400e", "#0f172a",
];

/* ═══════════════════════════ small UI atoms ═══════════════════════════ */
const lbl = "block text-[10px] font-semibold text-gray-500 mb-0.5";
const field = "w-full p-1.5 border rounded-lg text-xs bg-white";
const tgl = (on) =>
  `p-1.5 min-w-[28px] rounded-md border text-xs flex items-center justify-center ${on ? "bg-purple-600 text-white border-purple-600" : "bg-white text-gray-700 hover:bg-gray-50"}`;
const iconBtn = "p-1.5 rounded-md hover:bg-white/20 disabled:opacity-40 disabled:hover:bg-transparent";

const Section = ({ title, children, defaultOpen = true }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border rounded-lg bg-white">
      <button type="button" onClick={() => setOpen((o) => !o)} className="w-full flex items-center justify-between px-2.5 py-1.5 text-[11px] font-bold text-gray-700">
        <span>{title}</span>
        <span className="text-gray-400">{open ? "−" : "+"}</span>
      </button>
      {open && <div className="px-2.5 pb-2.5 space-y-2">{children}</div>}
    </div>
  );
};

/** slider + number input. `scale` = display multiplier (fraction -> %) */
const Range = ({ label, value, min, max, step, onChange, scale = 1, dp = 1, unit = "" }) => (
  <div>
    <div className="flex items-center justify-between gap-2">
      <label className={lbl}>{label}</label>
      <div className="flex items-center gap-0.5">
        <input
          type="number"
          className="w-14 p-0.5 border rounded text-[10px] text-right"
          value={Number((value * scale).toFixed(dp))}
          step={step * scale}
          onChange={(e) => {
            const v = parseFloat(e.target.value);
            if (!Number.isNaN(v)) onChange(clamp(v / scale, min, max));
          }}
        />
        {unit && <span className="text-[10px] text-gray-400">{unit}</span>}
      </div>
    </div>
    <input type="range" min={min} max={max} step={step} value={clamp(value, min, max)} onChange={(e) => onChange(Number(e.target.value))} className="w-full" />
  </div>
);

const Toggle = ({ label, on, onChange }) => (
  <label className="flex items-center justify-between text-[11px] font-medium text-gray-700 cursor-pointer">
    <span>{label}</span>
    <input type="checkbox" checked={!!on} onChange={(e) => onChange(e.target.checked)} className="w-3.5 h-3.5 accent-purple-600" />
  </label>
);

const ColorField = ({ label, value, onChange, docColors = [] }) => {
  const [hex, setHex] = useState(value);
  useEffect(() => setHex(value), [value]);
  const canPick = typeof window !== "undefined" && "EyeDropper" in window;
  const pick = async () => {
    try {
      const r = await new window.EyeDropper().open();
      onChange(r.sRGBHex);
    } catch (e) { /* cancelled */ }
  };
  const swatches = [...new Set([...docColors, ...PALETTE])].slice(0, 24);
  return (
    <div>
      {label && <label className={lbl}>{label}</label>}
      <div className="flex items-center gap-1.5">
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value)} className="w-9 h-7 p-0 border rounded cursor-pointer flex-shrink-0" />
        <input
          className="flex-1 min-w-0 p-1 border rounded text-[11px] font-mono"
          value={hex}
          onChange={(e) => {
            setHex(e.target.value);
            if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onChange(e.target.value);
          }}
        />
        {canPick && (
          <button type="button" onClick={pick} className="p-1.5 border rounded hover:bg-gray-50" title="Pick colour from screen"><FaEyeDropper size={11} /></button>
        )}
      </div>
      <div className="flex flex-wrap gap-1 mt-1.5">
        {swatches.map((c) => (
          <button type="button" key={c} onClick={() => onChange(c)} title={c} className={`w-4 h-4 rounded border ${value?.toLowerCase() === c.toLowerCase() ? "ring-2 ring-purple-500 ring-offset-1" : "border-gray-300"}`} style={{ background: c }} />
        ))}
      </div>
    </div>
  );
};

const AlignGlyph = ({ k }) => {
  // tiny svg icons: l c r t m b
  const common = { width: 14, height: 14, viewBox: "0 0 14 14", fill: "currentColor" };
  switch (k) {
    case "l": return <svg {...common}><rect x="1" y="1" width="1.5" height="12" /><rect x="4" y="3" width="8" height="3" /><rect x="4" y="8" width="5" height="3" /></svg>;
    case "c": return <svg {...common}><rect x="6.25" y="1" width="1.5" height="12" /><rect x="2" y="3" width="10" height="3" /><rect x="4" y="8" width="6" height="3" /></svg>;
    case "r": return <svg {...common}><rect x="11.5" y="1" width="1.5" height="12" /><rect x="2" y="3" width="8" height="3" /><rect x="5" y="8" width="5" height="3" /></svg>;
    case "t": return <svg {...common}><rect x="1" y="1" width="12" height="1.5" /><rect x="3" y="4" width="3" height="8" /><rect x="8" y="4" width="3" height="5" /></svg>;
    case "m": return <svg {...common}><rect x="1" y="6.25" width="12" height="1.5" /><rect x="3" y="2" width="3" height="10" /><rect x="8" y="4" width="3" height="6" /></svg>;
    default: return <svg {...common}><rect x="1" y="11.5" width="12" height="1.5" /><rect x="3" y="2" width="3" height="8" /><rect x="8" y="5" width="3" height="5" /></svg>;
  }
};

const InlineTextEdit = ({ l, onChange, onDone }) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const t = ref.current;
    if (!t) return;
    t.style.height = "auto";
    t.style.height = `${t.scrollHeight}px`;
  }, [l.text, l.fs, l.w, l.fontFamily]);
  useEffect(() => {
    const t = ref.current;
    if (t) { t.focus(); t.select(); }
  }, []);
  return (
    <textarea
      ref={ref}
      rows={1}
      value={l.text}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onDone}
      onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); onDone(); } e.stopPropagation(); }}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      style={{
        display: "block", width: "100%", background: "transparent", border: 0, outline: 0, resize: "none",
        overflow: "hidden", padding: 0, margin: 0, font: "inherit", color: "inherit", letterSpacing: "inherit",
        lineHeight: "inherit", textAlign: "inherit", textTransform: "inherit", textDecoration: "inherit",
        whiteSpace: "pre-wrap", wordBreak: "break-word", caretColor: l.color, boxSizing: "border-box",
      }}
    />
  );
};

/* ═══════════════════════════ MAIN EDITOR ═══════════════════════════ */
export default function LetterheadTemplateEditor({ imageUrl, initial, onSave, onClose }) {
  const initialLayers = useMemo(() => (initial?.layers || []).map((l) => normalizeLayer(l)), []); // eslint-disable-line
  const [layers, setLayers] = useState(initialLayers);
  const [selIds, setSelIds] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [ratio, setRatio] = useState(initial?.ratio || 0.707);
  const [imgReady, setImgReady] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [avail, setAvail] = useState({ w: 800, h: 600 });
  const [showGrid, setShowGrid] = useState(false);
  const [snapOn, setSnapOn] = useState(true);
  const [showMargins, setShowMargins] = useState(false);
  const [preview, setPreview] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [addTab, setAddTab] = useState("text");
  const [propTab, setPropTab] = useState("style");
  const [guides, setGuides] = useState({ v: [], h: [] });
  const [marquee, setMarquee] = useState(null);
  const [dragLayerId, setDragLayerId] = useState(null);
  const [renamingId, setRenamingId] = useState(null);

  const scrollRef = useRef(null);
  const stageRef = useRef(null);
  const iaRef = useRef(null);
  const layersRef = useRef(layers);
  const selRef = useRef(selIds);
  const optsRef = useRef({});
  const clipRef = useRef([]);
  const moveRef = useRef(() => {});
  const upRef = useRef(() => {});
  const hist = useRef({ stack: [JSON.stringify(initialLayers)], idx: 0 });
  const [, force] = useState(0);

  layersRef.current = layers;
  selRef.current = selIds;
  optsRef.current = { snapOn, showGrid, editingId, preview };

  const sel = selIds.length === 1 ? layers.find((l) => l.id === selIds[0]) || null : null;
  const selLayers = layers.filter((l) => selIds.includes(l.id));

  /* ── fonts: jo layers me use hain unhe load karo ── */
  const usedFonts = useMemo(() => [...new Set(layers.filter((l) => l.type === "text").map((l) => l.fontFamily))], [layers]);
  useEffect(() => { loadTemplateFonts(usedFonts); }, [usedFonts]);
  useEffect(() => { loadTemplateFonts(GOOGLE_FONTS.slice(0, 0)); }, []);

  /* ── image ka asli ratio ── */
  useEffect(() => {
    if (!imageUrl) return;
    const im = new Image();
    im.onload = () => {
      if (im.naturalWidth && im.naturalHeight) setRatio(im.naturalWidth / im.naturalHeight);
      setImgReady(true);
    };
    im.onerror = () => setImgReady(true);
    im.src = imageUrl;
  }, [imageUrl]);

  /* ── scroll area ka size ── */
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const upd = () => setAvail({ w: el.clientWidth, h: el.clientHeight });
    upd();
    const ro = new ResizeObserver(upd);
    ro.observe(el);
    return () => ro.disconnect();
  }, [imgReady]);

  const fit = Math.max(120, Math.min(avail.w - 56, (avail.h - 56) * ratio));
  const canvasW = fit * zoom;
  const canvasH = canvasW / ratio;

  /* ── ctrl + wheel zoom ── */
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      setZoom((z) => clamp(Number((z * (e.deltaY < 0 ? 1.1 : 1 / 1.1)).toFixed(3)), 0.25, 4));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [imgReady]);

  /* ═════════ history (undo / redo) ═════════ */
  const flushHistory = useCallback(() => {
    const h = hist.current;
    const js = JSON.stringify(layersRef.current);
    if (js === h.stack[h.idx]) return;
    h.stack = h.stack.slice(0, h.idx + 1);
    h.stack.push(js);
    if (h.stack.length > 100) h.stack.shift();
    h.idx = h.stack.length - 1;
    force((n) => n + 1);
  }, []);
  useEffect(() => {
    const t = setTimeout(flushHistory, 350);
    return () => clearTimeout(t);
  }, [layers, flushHistory]);

  const undo = useCallback(() => {
    flushHistory();
    const h = hist.current;
    if (h.idx <= 0) return;
    h.idx -= 1;
    const ls = JSON.parse(h.stack[h.idx]);
    setLayers(ls);
    setSelIds((s) => s.filter((id) => ls.some((l) => l.id === id)));
    setEditingId(null);
    force((n) => n + 1);
  }, [flushHistory]);
  const redo = useCallback(() => {
    const h = hist.current;
    if (h.idx >= h.stack.length - 1) return;
    h.idx += 1;
    const ls = JSON.parse(h.stack[h.idx]);
    setLayers(ls);
    setSelIds((s) => s.filter((id) => ls.some((l) => l.id === id)));
    setEditingId(null);
    force((n) => n + 1);
  }, []);
  const canUndo = hist.current.idx > 0 || JSON.stringify(layers) !== hist.current.stack[hist.current.idx];
  const canRedo = hist.current.idx < hist.current.stack.length - 1;

  /* ═════════ layer mutations ═════════ */
  const patch = useCallback((id, p) => setLayers((ls) => ls.map((l) => (l.id === id ? { ...l, ...p } : l))), []);
  const patchSel = (p) => setLayers((ls) => ls.map((l) => (selRef.current.includes(l.id) && !l.locked ? { ...l, ...p } : l)));
  const patchNested = (key, p) => sel && patch(sel.id, { [key]: { ...sel[key], ...p } });

  const addLayer = (partial, labelBase) => {
    if (layersRef.current.length >= MAX_LAYERS) { alert(`Max ${MAX_LAYERS} layers allowed`); return; }
    const n = layersRef.current.length;
    const base = normalizeLayer({ ...partial, id: uid() });
    const l = normalizeLayer({
      ...base,
      label: `${labelBase} ${n + 1}`,
      x: partial.x ?? clamp(0.08 + (n % 6) * 0.03, 0, 0.9),
      y: partial.y ?? clamp(0.08 + (n % 10) * 0.045, 0, 0.9),
    });
    setLayers((ls) => [...ls, l]);
    setSelIds([l.id]);
    setEditingId(null);
    return l;
  };
  const addText = (p = {}) => addLayer({ type: "text", ...p }, "Text");
  const addShape = (p = {}) => addLayer({ ...p }, p.type === "ellipse" ? "Ellipse" : "Shape");

  const duplicateSel = () => {
    const picked = layersRef.current.filter((l) => selRef.current.includes(l.id));
    if (!picked.length) return;
    if (layersRef.current.length + picked.length > MAX_LAYERS) { alert(`Max ${MAX_LAYERS} layers allowed`); return; }
    const copies = picked.map((l) => ({ ...JSON.parse(JSON.stringify(l)), id: uid(), label: `${l.label} copy`, x: clamp(l.x + 0.02, -0.2, 1), y: clamp(l.y + 0.02, -0.2, 1), locked: false }));
    setLayers((ls) => [...ls, ...copies]);
    setSelIds(copies.map((c) => c.id));
  };
  const deleteSel = () => {
    const ids = selRef.current.filter((id) => !layersRef.current.find((l) => l.id === id)?.locked);
    if (!ids.length) return;
    setLayers((ls) => ls.filter((l) => !ids.includes(l.id)));
    setSelIds([]);
    setEditingId(null);
  };
  const copySel = () => { clipRef.current = layersRef.current.filter((l) => selRef.current.includes(l.id)).map((l) => JSON.parse(JSON.stringify(l))); };
  const pasteSel = () => {
    if (!clipRef.current.length) return;
    if (layersRef.current.length + clipRef.current.length > MAX_LAYERS) { alert(`Max ${MAX_LAYERS} layers allowed`); return; }
    const copies = clipRef.current.map((l) => ({ ...JSON.parse(JSON.stringify(l)), id: uid(), x: clamp(l.x + 0.025, -0.2, 1), y: clamp(l.y + 0.025, -0.2, 1), locked: false }));
    clipRef.current = copies.map((c) => JSON.parse(JSON.stringify(c)));
    setLayers((ls) => [...ls, ...copies]);
    setSelIds(copies.map((c) => c.id));
  };

  const reorder = (mode) => {
    setLayers((ls) => {
      const s = new Set(selRef.current);
      if (!s.size) return ls;
      const picked = ls.filter((l) => s.has(l.id));
      const rest = ls.filter((l) => !s.has(l.id));
      if (mode === "front") return [...rest, ...picked];
      if (mode === "back") return [...picked, ...rest];
      const a = [...ls];
      if (mode === "forward") {
        for (let i = a.length - 2; i >= 0; i--) if (s.has(a[i].id) && !s.has(a[i + 1].id)) [a[i], a[i + 1]] = [a[i + 1], a[i]];
      } else {
        for (let i = 1; i < a.length; i++) if (s.has(a[i].id) && !s.has(a[i - 1].id)) [a[i], a[i - 1]] = [a[i - 1], a[i]];
      }
      return a;
    });
  };
  const moveLayerTo = (fromId, toId) => {
    if (!fromId || fromId === toId) return;
    setLayers((ls) => {
      const from = ls.findIndex((l) => l.id === fromId);
      const to = ls.findIndex((l) => l.id === toId);
      if (from < 0 || to < 0) return ls;
      const a = [...ls];
      const [it] = a.splice(from, 1);
      a.splice(to, 0, it);
      return a;
    });
  };

  /* ═════════ geometry ═════════ */
  const measure = (id) => {
    const el = stageRef.current?.querySelector(`[data-lid="${id}"]`);
    const l = layersRef.current.find((x) => x.id === id);
    const W = stageRef.current?.clientWidth || 1;
    const H = stageRef.current?.clientHeight || 1;
    if (!el || !l) return null;
    return { x: l.x, y: l.y, w: el.offsetWidth / W, h: el.offsetHeight / H };
  };

  const alignSel = (k) => {
    const ids = selRef.current.filter((id) => !layersRef.current.find((l) => l.id === id)?.locked);
    if (!ids.length) return;
    const boxes = ids.map((id) => ({ id, b: measure(id) })).filter((o) => o.b);
    if (!boxes.length) return;
    let bound = { x: 0, y: 0, w: 1, h: 1 };
    if (boxes.length > 1) {
      const x1 = Math.min(...boxes.map((o) => o.b.x)); const y1 = Math.min(...boxes.map((o) => o.b.y));
      const x2 = Math.max(...boxes.map((o) => o.b.x + o.b.w)); const y2 = Math.max(...boxes.map((o) => o.b.y + o.b.h));
      bound = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    }
    const upd = {};
    boxes.forEach(({ id, b }) => {
      const p = {};
      if (k === "l") p.x = bound.x;
      if (k === "c") p.x = bound.x + bound.w / 2 - b.w / 2;
      if (k === "r") p.x = bound.x + bound.w - b.w;
      if (k === "t") p.y = bound.y;
      if (k === "m") p.y = bound.y + bound.h / 2 - b.h / 2;
      if (k === "b") p.y = bound.y + bound.h - b.h;
      upd[id] = p;
    });
    setLayers((ls) => ls.map((l) => (upd[l.id] ? { ...l, ...upd[l.id] } : l)));
  };
  const distribute = (axis) => {
    const ids = selRef.current.filter((id) => !layersRef.current.find((l) => l.id === id)?.locked);
    const boxes = ids.map((id) => ({ id, b: measure(id) })).filter((o) => o.b);
    if (boxes.length < 3) return;
    const key = axis === "h" ? "x" : "y";
    const size = axis === "h" ? "w" : "h";
    boxes.sort((a, b) => a.b[key] - b.b[key]);
    const first = boxes[0].b[key];
    const last = boxes[boxes.length - 1].b[key] + boxes[boxes.length - 1].b[size];
    const total = boxes.reduce((s, o) => s + o.b[size], 0);
    const gap = (last - first - total) / (boxes.length - 1);
    let cur = first;
    const upd = {};
    boxes.forEach(({ id, b }) => { upd[id] = { [key]: cur }; cur += b[size] + gap; });
    setLayers((ls) => ls.map((l) => (upd[l.id] ? { ...l, ...upd[l.id] } : l)));
  };

  /* ═════════ pointer interactions ═════════ */
  const attachWindow = () => {
    const mv = (e) => moveRef.current(e);
    const up = (e) => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      upRef.current(e);
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const buildSnapTargets = (excludeIds) => {
    const xs = [0, 0.5, 1];
    const ys = [0, 0.5, 1];
    if (optsRef.current.showMargins) { xs.push(0.05, 0.95); ys.push(0.05, 0.95); }
    layersRef.current.forEach((l) => {
      if (excludeIds.includes(l.id) || l.hidden) return;
      const b = measure(l.id);
      if (!b) return;
      xs.push(b.x, b.x + b.w / 2, b.x + b.w);
      ys.push(b.y, b.y + b.h / 2, b.y + b.h);
    });
    return { xs, ys };
  };

  const onLayerPointerDown = (e, l) => {
    if (preview) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    if (editingId === l.id) return;
    const additive = e.shiftKey || e.ctrlKey || e.metaKey;
    let ids = selRef.current;
    if (additive) {
      ids = ids.includes(l.id) ? ids.filter((i) => i !== l.id) : [...ids, l.id];
      setSelIds(ids);
      return;
    }
    if (!ids.includes(l.id)) { ids = [l.id]; setSelIds(ids); }
    setEditingId(null);
    const movable = layersRef.current.filter((x) => ids.includes(x.id) && !x.locked);
    if (!movable.length) return;
    const boxes = movable.map((x) => measure(x.id)).filter(Boolean);
    const ub = {
      x: Math.min(...boxes.map((b) => b.x)), y: Math.min(...boxes.map((b) => b.y)),
      x2: Math.max(...boxes.map((b) => b.x + b.w)), y2: Math.max(...boxes.map((b) => b.y + b.h)),
    };
    iaRef.current = {
      type: "move", sx: e.clientX, sy: e.clientY, moved: false,
      orig: Object.fromEntries(movable.map((x) => [x.id, { x: x.x, y: x.y }])),
      ub: { x: ub.x, y: ub.y, w: ub.x2 - ub.x, h: ub.y2 - ub.y },
      targets: buildSnapTargets(movable.map((x) => x.id)),
    };
    attachWindow();
  };

  const onHandlePointerDown = (e, l, handle) => {
    e.preventDefault();
    e.stopPropagation();
    if (l.locked) return;
    const stage = stageRef.current;
    const el = stage.querySelector(`[data-lid="${l.id}"]`);
    const W = stage.clientWidth; const H = stage.clientHeight;
    if (handle === "rot") {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2; const cy = r.top + r.height / 2;
      iaRef.current = { type: "rotate", id: l.id, cx, cy, a0: Math.atan2(e.clientY - cy, e.clientX - cx), r0: l.rotation || 0 };
    } else {
      iaRef.current = {
        type: "resize", id: l.id, handle, sx: e.clientX, sy: e.clientY, orig: { ...l },
        W, H, w0: el.offsetWidth, h0: el.offsetHeight,
      };
    }
    attachWindow();
  };

  const onStagePointerDown = (e) => {
    if (preview) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    setEditingId(null);
    const rect = stageRef.current.getBoundingClientRect();
    iaRef.current = {
      type: "marquee", sx: e.clientX, sy: e.clientY, rect, moved: false,
      additive: e.shiftKey || e.ctrlKey || e.metaKey, base: selRef.current,
    };
    attachWindow();
  };

  moveRef.current = (e) => {
    const ia = iaRef.current;
    const stage = stageRef.current;
    if (!ia || !stage) return;
    const rect = stage.getBoundingClientRect();
    const W = rect.width; const H = rect.height;

    if (ia.type === "move") {
      if (!ia.moved && Math.hypot(e.clientX - ia.sx, e.clientY - ia.sy) < 3) return;
      ia.moved = true;
      let dx = (e.clientX - ia.sx) / W;
      let dy = (e.clientY - ia.sy) / H;
      if (e.shiftKey) { if (Math.abs(dx * W) > Math.abs(dy * H)) dy = 0; else dx = 0; }
      const g = { v: [], h: [] };
      if (optsRef.current.snapOn && !e.altKey) {
        const b = { x: ia.ub.x + dx, y: ia.ub.y + dy, w: ia.ub.w, h: ia.ub.h };
        const thrX = 6 / W; const thrY = 6 / H;
        const xs = [b.x, b.x + b.w / 2, b.x + b.w];
        const ys = [b.y, b.y + b.h / 2, b.y + b.h];
        let bx = null; let by = null;
        ia.targets.xs.forEach((t) => xs.forEach((v) => { const d = t - v; if (Math.abs(d) <= thrX && (bx === null || Math.abs(d) < Math.abs(bx.d))) bx = { d, t }; }));
        ia.targets.ys.forEach((t) => ys.forEach((v) => { const d = t - v; if (Math.abs(d) <= thrY && (by === null || Math.abs(d) < Math.abs(by.d))) by = { d, t }; }));
        if (bx) { dx += bx.d; g.v.push(bx.t); }
        if (by) { dy += by.d; g.h.push(by.t); }
      }
      if (optsRef.current.showGrid && !e.altKey) {
        const step = 0.025;
        if (!g.v.length) dx = Math.round((ia.ub.x + dx) / step) * step - ia.ub.x;
        if (!g.h.length) dy = Math.round((ia.ub.y + dy) / (step * ratio)) * (step * ratio) - ia.ub.y;
      }
      setGuides(g);
      setLayers((ls) => ls.map((l) => (ia.orig[l.id] ? { ...l, x: ia.orig[l.id].x + dx, y: ia.orig[l.id].y + dy } : l)));
      return;
    }

    if (ia.type === "rotate") {
      const a = Math.atan2(e.clientY - ia.cy, e.clientX - ia.cx);
      let rot = ia.r0 + ((a - ia.a0) * 180) / Math.PI;
      if (e.shiftKey) rot = Math.round(rot / 15) * 15;
      rot = ((rot + 540) % 360) - 180;
      patch(ia.id, { rotation: Math.round(rot * 10) / 10 });
      return;
    }

    if (ia.type === "resize") {
      const o = ia.orig;
      const th = ((o.rotation || 0) * Math.PI) / 180;
      const cos = Math.cos(th); const sin = Math.sin(th);
      const dxw = e.clientX - ia.sx; const dyw = e.clientY - ia.sy;
      const dlx = dxw * cos + dyw * sin;
      const dly = -dxw * sin + dyw * cos;
      const sx = ia.handle.includes("e") ? 1 : ia.handle.includes("w") ? -1 : 0;
      const sy = ia.handle.includes("s") ? 1 : ia.handle.includes("n") ? -1 : 0;
      const left0 = o.x * ia.W; const top0 = o.y * ia.H;
      const w0 = ia.w0; const h0 = ia.h0;
      const c0x = left0 + w0 / 2; const c0y = top0 + h0 / 2;
      let nw = w0; let nh = h0;
      let patchObj = {};

      if (o.type === "text") {
        nw = Math.max(20, w0 + sx * dlx);
        if (sx !== 0 && sy !== 0) { // corner => font scale
          const f = nw / w0;
          nh = h0 * f;
          patchObj = { fs: clamp(o.fs * f, 0.004, 0.4), ls: o.ls * f };
        }
      } else {
        nw = Math.max(6, w0 + sx * dlx);
        nh = Math.max(2, h0 + sy * dly);
        if (e.shiftKey && sx !== 0 && sy !== 0) {
          const f = Math.max(nw / w0, nh / h0);
          nw = w0 * f; nh = h0 * f;
        }
      }
      const lox = (sx * (nw - w0)) / 2; const loy = (sy * (nh - h0)) / 2;
      const ncx = c0x + lox * cos - loy * sin;
      const ncy = c0y + lox * sin + loy * cos;
      patchObj.x = (ncx - nw / 2) / ia.W;
      patchObj.y = (ncy - nh / 2) / ia.H;
      patchObj.w = nw / ia.W;
      if (o.type !== "text") patchObj.h = nh / ia.H;
      patch(ia.id, patchObj);
      return;
    }

    if (ia.type === "marquee") {
      if (!ia.moved && Math.hypot(e.clientX - ia.sx, e.clientY - ia.sy) < 4) return;
      ia.moved = true;
      const x1 = clamp((Math.min(e.clientX, ia.sx) - rect.left) / W, 0, 1);
      const x2 = clamp((Math.max(e.clientX, ia.sx) - rect.left) / W, 0, 1);
      const y1 = clamp((Math.min(e.clientY, ia.sy) - rect.top) / H, 0, 1);
      const y2 = clamp((Math.max(e.clientY, ia.sy) - rect.top) / H, 0, 1);
      setMarquee({ x: x1, y: y1, w: x2 - x1, h: y2 - y1 });
      const hit = layersRef.current
        .filter((l) => !l.hidden)
        .filter((l) => {
          const b = measure(l.id);
          return b && b.x < x2 && b.x + b.w > x1 && b.y < y2 && b.y + b.h > y1;
        })
        .map((l) => l.id);
      setSelIds(ia.additive ? [...new Set([...ia.base, ...hit])] : hit);
    }
  };

  upRef.current = () => {
    const ia = iaRef.current;
    iaRef.current = null;
    setGuides({ v: [], h: [] });
    setMarquee(null);
    if (ia && ia.type === "marquee" && !ia.moved && !ia.additive) setSelIds([]);
  };

  /* ═════════ keyboard ═════════ */
  const keyRef = useRef(() => {});
  keyRef.current = (e) => {
    const t = e.target;
    const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
    if (typing && !(t.type === "range" || t.type === "checkbox" || t.type === "color")) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (mod && k === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && k === "y") { e.preventDefault(); redo(); return; }
    if (mod && k === "d") { e.preventDefault(); duplicateSel(); return; }
    if (mod && k === "c") { copySel(); return; }
    if (mod && k === "v") { e.preventDefault(); pasteSel(); return; }
    if (mod && k === "a") { e.preventDefault(); setSelIds(layersRef.current.filter((l) => !l.hidden).map((l) => l.id)); return; }
    if (mod && k === "]") { e.preventDefault(); reorder(e.shiftKey ? "front" : "forward"); return; }
    if (mod && k === "[") { e.preventDefault(); reorder(e.shiftKey ? "back" : "backward"); return; }
    if (k === "delete" || k === "backspace") { if (selRef.current.length) { e.preventDefault(); deleteSel(); } return; }
    if (k === "escape") { if (optsRef.current.editingId) setEditingId(null); else setSelIds([]); return; }
    if (k === "enter" && selRef.current.length === 1) {
      const l = layersRef.current.find((x) => x.id === selRef.current[0]);
      if (l && l.type === "text" && !l.locked) { e.preventDefault(); setEditingId(l.id); }
      return;
    }
    if (k.startsWith("arrow") && selRef.current.length) {
      e.preventDefault();
      const st = e.shiftKey ? 0.01 : 0.001;
      const dx = k === "arrowleft" ? -st : k === "arrowright" ? st : 0;
      const dy = k === "arrowup" ? -st : k === "arrowdown" ? st : 0;
      setLayers((ls) => ls.map((l) => (selRef.current.includes(l.id) && !l.locked ? { ...l, x: l.x + dx, y: l.y + dy } : l)));
    }
  };
  useEffect(() => {
    const h = (e) => keyRef.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  /* ═════════ save / close ═════════ */
  const dirty = JSON.stringify(layers) !== JSON.stringify(initialLayers);
  const save = () => {
    if (!layers.length) return onSave(null);
    onSave({ version: 2, ratio, layers: layers.map((l) => normalizeLayer(l)) });
  };
  const close = () => {
    if (dirty && !window.confirm("Unsaved changes hain. Band karein?")) return;
    onClose();
  };

  const docColors = useMemo(() => {
    const set = new Set();
    layers.forEach((l) => {
      if (l.type === "text") { set.add(l.color); if (l.gradient?.on) { set.add(l.gradient.c1); set.add(l.gradient.c2); } }
      else set.add(l.fill);
    });
    return [...set].filter((c) => /^#[0-9a-f]{6}$/i.test(c || "")).slice(0, 8);
  }, [layers]);

  /* ═════════ render pieces ═════════ */
  const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
  const handlePos = (h) => {
    const p = { position: "absolute", width: 10, height: 10, background: "#fff", border: "1.5px solid #7c3aed", borderRadius: 2, zIndex: 5 };
    if (h.includes("n")) p.top = -5; if (h.includes("s")) p.bottom = -5;
    if (h.includes("w")) p.left = -5; if (h.includes("e")) p.right = -5;
    if (h === "n" || h === "s") { p.left = "50%"; p.marginLeft = -5; }
    if (h === "e" || h === "w") { p.top = "50%"; p.marginTop = -5; }
    p.cursor = h === "n" || h === "s" ? "ns-resize" : h === "e" || h === "w" ? "ew-resize" : h === "nw" || h === "se" ? "nwse-resize" : "nesw-resize";
    return p;
  };

  const renderLayer = (l) => {
    if (l.hidden) return null;
    const isSel = selIds.includes(l.id);
    const isEditing = editingId === l.id;
    const single = isSel && selIds.length === 1 && !preview;
    const style = layerBoxStyle(l);
    const hs = l.type === "text" ? ["e", "w", "nw", "ne", "sw", "se"] : HANDLES;
    return (
      <div
        key={l.id}
        data-lid={l.id}
        onPointerDown={(e) => onLayerPointerDown(e, l)}
        onDoubleClick={(e) => { if (l.type === "text" && !l.locked && !preview) { e.stopPropagation(); setSelIds([l.id]); setEditingId(l.id); } }}
        style={{ ...style, cursor: preview ? "default" : l.locked ? "not-allowed" : "move", userSelect: "none" }}
      >
        {isEditing ? (
          <InlineTextEdit l={l} onChange={(text) => patch(l.id, { text })} onDone={() => setEditingId(null)} />
        ) : (
          <LayerBody l={l} />
        )}
        {l.type !== "text" && !preview && <span style={{ position: "absolute", inset: -5 }} />}
        {!preview && (
          <span
            style={{
              position: "absolute", inset: -2, pointerEvents: "none",
              outline: isSel ? "1.5px solid #7c3aed" : "1px dashed rgba(124,58,237,.35)",
              outlineOffset: 0,
              ...(isEditing ? { outline: "1.5px solid #2563eb" } : {}),
            }}
          />
        )}
        {single && !isEditing && !l.locked && (
          <>
            {hs.map((h) => (
              <span key={h} onPointerDown={(e) => onHandlePointerDown(e, l, h)} style={handlePos(h)} />
            ))}
            <span style={{ position: "absolute", left: "50%", top: -30, width: 1.5, height: 26, background: "#7c3aed", marginLeft: -0.75, pointerEvents: "none" }} />
            <span
              onPointerDown={(e) => onHandlePointerDown(e, l, "rot")}
              title="Rotate (Shift = 15° snap)"
              style={{ position: "absolute", left: "50%", top: -42, width: 16, height: 16, marginLeft: -8, borderRadius: "50%", background: "#7c3aed", border: "2px solid #fff", cursor: "grab", boxShadow: "0 1px 4px rgba(0,0,0,.3)", zIndex: 6 }}
            />
          </>
        )}
        {isSel && l.locked && !preview && (
          <span style={{ position: "absolute", right: -8, top: -8, background: "#7c3aed", color: "#fff", borderRadius: 999, width: 16, height: 16, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, pointerEvents: "none" }}><FaLock /></span>
        )}
      </div>
    );
  };

  const mixedOpacity = selLayers.length ? selLayers[0].opacity : 100;
  const anyLocked = selLayers.some((l) => l.locked);
  const anyHidden = selLayers.some((l) => l.hidden);

  return (
    <div className="fixed inset-0 z-[10000] bg-black/60 flex items-center justify-center p-1 sm:p-3">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-[1600px] h-[96vh] flex flex-col overflow-hidden">
        {/* ───── header ───── */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white">
          <h3 className="text-sm font-semibold mr-auto flex items-center gap-2"><FaLayerGroup /> Design Template Studio</h3>

          <div className="flex items-center gap-0.5">
            <button type="button" className={iconBtn} onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)"><FaUndo size={13} /></button>
            <button type="button" className={iconBtn} onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Y)"><FaRedo size={13} /></button>
          </div>
          <div className="flex items-center gap-0.5">
            <button type="button" className={iconBtn} onClick={() => setZoom((z) => clamp(Number((z / 1.2).toFixed(3)), 0.25, 4))} title="Zoom out"><FaSearchMinus size={13} /></button>
            <button type="button" onClick={() => setZoom(1)} className="text-[11px] font-semibold w-11 text-center hover:bg-white/20 rounded py-1" title="Reset zoom">{Math.round(zoom * 100)}%</button>
            <button type="button" className={iconBtn} onClick={() => setZoom((z) => clamp(Number((z * 1.2).toFixed(3)), 0.25, 4))} title="Zoom in"><FaSearchPlus size={13} /></button>
            <button type="button" className={iconBtn} onClick={() => setZoom(1)} title="Fit to screen"><FaExpand size={13} /></button>
          </div>
          <div className="flex items-center gap-0.5">
            <button type="button" className={`${iconBtn} ${showGrid ? "bg-white/30" : ""}`} onClick={() => setShowGrid((v) => !v)} title="Grid (snap)"><FaThLarge size={13} /></button>
            <button type="button" className={`${iconBtn} ${snapOn ? "bg-white/30" : ""}`} onClick={() => setSnapOn((v) => !v)} title="Smart guides / snapping (Alt = temporarily off)"><FaMagnet size={13} /></button>
            <button type="button" className={`${iconBtn} ${showMargins ? "bg-white/30" : ""}`} onClick={() => setShowMargins((v) => !v)} title="Margins (5%)"><FaRulerCombined size={13} /></button>
            <button type="button" className={`${iconBtn} ${preview ? "bg-white/30" : ""}`} onClick={() => { setPreview((v) => !v); setSelIds([]); setEditingId(null); }} title="Preview (hide guides & handles)"><FaEye size={13} /></button>
            <button type="button" className={`${iconBtn} ${showHelp ? "bg-white/30" : ""}`} onClick={() => setShowHelp((v) => !v)} title="Keyboard shortcuts"><FaKeyboard size={13} /></button>
          </div>
          <button type="button" onClick={save} className="px-3 py-1.5 bg-white text-purple-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><FaSave /> Save Template</button>
          <button type="button" onClick={close} className="p-1.5 hover:bg-white/20 rounded-lg" title="Close"><FaTimes /></button>
        </div>

        {showHelp && (
          <div className="px-3 py-2 bg-purple-50 border-b text-[11px] text-gray-700 grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-0.5">
            <span><b>Double click / Enter</b> — text edit</span><span><b>Ctrl+Z / Y</b> — undo / redo</span>
            <span><b>Ctrl+C / V / D</b> — copy / paste / duplicate</span><span><b>Delete</b> — remove layer</span>
            <span><b>Shift+Click</b> — multi select</span><span><b>Drag on empty</b> — select box</span>
            <span><b>Arrows</b> — nudge (Shift = 10×)</span><span><b>Shift+Drag</b> — axis lock / keep ratio / 15° rotate</span>
            <span><b>Alt</b> — snapping off</span><span><b>Ctrl+Wheel</b> — zoom</span>
            <span><b>Ctrl+] / [</b> — layer order</span><span><b>Ctrl+A</b> — select all</span>
          </div>
        )}

        <div className="flex-1 flex flex-col lg:flex-row min-h-0">
          {/* ───── LEFT: add + layers ───── */}
          {!preview && (
            <div className="w-full lg:w-60 border-b lg:border-b-0 lg:border-r bg-gray-50 flex flex-col min-h-0 max-h-[34vh] lg:max-h-none">
              <div className="p-2 border-b bg-white">
                <div className="flex gap-1 mb-2">
                  {[["text", "Text"], ["blocks", "Letterhead"], ["shapes", "Shapes"]].map(([k, n]) => (
                    <button type="button" key={k} onClick={() => setAddTab(k)} className={`flex-1 py-1 rounded-md text-[11px] font-semibold ${addTab === k ? "bg-purple-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>{n}</button>
                  ))}
                </div>
                <div className="max-h-44 overflow-y-auto">
                  {addTab === "text" && (
                    <>
                      <button type="button" onClick={() => addText()} className="w-full mb-2 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"><FaPlus /> Add Text</button>
                      <div className="grid grid-cols-2 gap-1.5">
                        {TEXT_PRESETS.map((p) => (
                          <button type="button" key={p.name} onClick={() => addText(p.patch)} className="border rounded-md bg-white hover:border-purple-400 hover:bg-purple-50 px-1 py-1.5 overflow-hidden text-center" title={`Add ${p.name}`}>
                            <span
                              className="block truncate text-[13px] leading-tight"
                              style={{
                                fontFamily: `"${p.patch.fontFamily || "Poppins"}"`, fontWeight: p.patch.bold ? 700 : 400, fontStyle: p.patch.italic ? "italic" : "normal",
                                color: p.patch.gradient?.on ? "transparent" : (p.patch.color === "#ffffff" && !p.patch.bgBox ? "#fff" : p.patch.color || "#111"),
                                background: p.patch.bgBox?.on ? p.patch.bgBox.color : p.patch.gradient?.on ? `linear-gradient(90deg, ${p.patch.gradient.c1}, ${p.patch.gradient.c2})` : p.patch.color === "#ffffff" ? "#111827" : "transparent",
                                WebkitBackgroundClip: p.patch.gradient?.on ? "text" : undefined,
                                textShadow: p.patch.shadow?.on ? "2px 2px 3px rgba(0,0,0,.4)" : undefined,
                                letterSpacing: p.patch.ls ? "1px" : undefined,
                                borderRadius: 3,
                              }}
                            >
                              {p.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {addTab === "blocks" && (
                    <div className="grid grid-cols-2 gap-1.5">
                      {LETTERHEAD_BLOCKS.map((p) => (
                        <button type="button" key={p.name} onClick={() => addText(p.patch)} className="border rounded-md bg-white hover:border-purple-400 hover:bg-purple-50 px-1.5 py-1.5 text-[11px] font-medium text-gray-700 text-left">{p.name}</button>
                      ))}
                    </div>
                  )}
                  {addTab === "shapes" && (
                    <div className="grid grid-cols-4 gap-1.5">
                      {SHAPE_PRESETS.map((p) => (
                        <button type="button" key={p.name} onClick={() => addShape(p.patch)} title={p.name} className="aspect-square border rounded-md bg-white hover:border-purple-400 hover:bg-purple-50 flex items-center justify-center text-gray-700 text-sm">{p.icon}</button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* layers panel */}
              <div className="flex-1 min-h-0 flex flex-col">
                <div className="flex items-center justify-between px-2 pt-2 pb-1">
                  <p className="text-[11px] font-bold text-gray-700">Layers ({layers.length})</p>
                  {layers.length > 0 && (
                    <button type="button" className="text-[10px] text-red-500 hover:underline" onClick={() => { if (window.confirm("Saari layers delete karein?")) { setLayers([]); setSelIds([]); } }}>Clear all</button>
                  )}
                </div>
                <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-1">
                  {layers.length === 0 && <p className="text-[11px] text-gray-400 py-3 text-center">Koi layer nahi. Upar se Text ya Shape add karo.</p>}
                  {[...layers].reverse().map((l) => (
                    <div
                      key={l.id}
                      draggable
                      onDragStart={() => setDragLayerId(l.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => { moveLayerTo(dragLayerId, l.id); setDragLayerId(null); }}
                      onClick={(e) => setSelIds((s) => ((e.shiftKey || e.ctrlKey || e.metaKey) ? (s.includes(l.id) ? s.filter((i) => i !== l.id) : [...s, l.id]) : [l.id]))}
                      className={`flex items-center gap-1 px-1.5 py-1 rounded border text-[11px] cursor-pointer ${selIds.includes(l.id) ? "bg-purple-50 border-purple-400" : "bg-white border-gray-200 hover:bg-gray-50"} ${l.hidden ? "opacity-50" : ""}`}
                    >
                      <FaGripVertical className="text-gray-300 flex-shrink-0 cursor-grab" size={10} />
                      <span className="text-gray-500 flex-shrink-0">{l.type === "text" ? <FaFont size={10} /> : l.type === "ellipse" ? <FaCircle size={10} /> : <FaSquare size={10} />}</span>
                      {renamingId === l.id ? (
                        <input autoFocus className="flex-1 min-w-0 border rounded px-1 text-[11px]" defaultValue={l.label}
                          onBlur={(e) => { patch(l.id, { label: e.target.value || l.label }); setRenamingId(null); }}
                          onKeyDown={(e) => { if (e.key === "Enter") e.target.blur(); e.stopPropagation(); }}
                          onClick={(e) => e.stopPropagation()} />
                      ) : (
                        <span className="flex-1 min-w-0 truncate" onDoubleClick={(e) => { e.stopPropagation(); setRenamingId(l.id); }} title="Double click to rename">
                          {l.type === "text" ? (l.text || l.label) : l.label}
                        </span>
                      )}
                      <button type="button" title={l.hidden ? "Show" : "Hide"} onClick={(e) => { e.stopPropagation(); patch(l.id, { hidden: !l.hidden }); }} className="text-gray-400 hover:text-gray-700">{l.hidden ? <FaEyeSlash size={11} /> : <FaEye size={11} />}</button>
                      <button type="button" title={l.locked ? "Unlock" : "Lock"} onClick={(e) => { e.stopPropagation(); patch(l.id, { locked: !l.locked }); }} className={l.locked ? "text-purple-600" : "text-gray-300 hover:text-gray-600"}>{l.locked ? <FaLock size={10} /> : <FaUnlock size={10} />}</button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ───── CENTER: canvas ───── */}
          <div ref={scrollRef} className="flex-1 min-h-[240px] min-w-0 bg-gray-300/70 overflow-auto relative" style={{ backgroundImage: "radial-gradient(#cbd5e1 1px, transparent 1px)", backgroundSize: "16px 16px" }}>
            {!imgReady ? (
              <div className="h-full flex items-center justify-center text-purple-600"><FaSpinner className="animate-spin text-3xl" /></div>
            ) : (
              <div className="flex min-w-full min-h-full p-7">
                <div
                  ref={stageRef}
                  onPointerDown={onStagePointerDown}
                  className="relative bg-white shadow-2xl select-none m-auto flex-shrink-0"
                  style={{ width: canvasW, height: canvasH, containerType: "inline-size", touchAction: "none" }}
                >
                  <img src={imageUrl} alt="template" draggable={false} className="absolute inset-0 w-full h-full object-fill pointer-events-none" />

                  {!preview && showGrid && (
                    <div className="absolute inset-0 pointer-events-none" style={{
                      backgroundImage: "linear-gradient(to right, rgba(124,58,237,.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(124,58,237,.18) 1px, transparent 1px)",
                      backgroundSize: `${2.5}% ${2.5 * ratio}%`,
                    }} />
                  )}
                  {!preview && showMargins && (
                    <div className="absolute pointer-events-none" style={{ inset: "5%", border: "1px dashed rgba(220,38,38,.7)" }} />
                  )}

                  {layers.map(renderLayer)}

                  {!preview && guides.v.map((x, i) => <div key={`v${i}`} className="absolute top-0 bottom-0 pointer-events-none" style={{ left: `${x * 100}%`, width: 1, background: "#ec4899" }} />)}
                  {!preview && guides.h.map((y, i) => <div key={`h${i}`} className="absolute left-0 right-0 pointer-events-none" style={{ top: `${y * 100}%`, height: 1, background: "#ec4899" }} />)}
                  {marquee && <div className="absolute pointer-events-none" style={{ left: `${marquee.x * 100}%`, top: `${marquee.y * 100}%`, width: `${marquee.w * 100}%`, height: `${marquee.h * 100}%`, background: "rgba(124,58,237,.12)", border: "1px solid #7c3aed" }} />}
                </div>
              </div>
            )}
          </div>

          {/* ───── RIGHT: properties ───── */}
          {!preview && (
            <div className="w-full lg:w-72 border-t lg:border-t-0 lg:border-l bg-gray-50 overflow-y-auto p-2.5 space-y-2.5 max-h-[40vh] lg:max-h-none">
              {selIds.length === 0 && (
                <div className="text-[11px] text-gray-500 space-y-2 p-1">
                  <p className="font-semibold text-gray-700 text-xs">Properties</p>
                  <p>Canvas par kisi layer ko select karo — drag se move, handles se resize, upar ke gol handle se rotate. Text par double click karke seedha type karo.</p>
                  <p>Khali jagah par drag karke ek saath kai layers select kar sakte ho.</p>
                  <p className="text-gray-400">Canvas ratio: {ratio.toFixed(3)} • Layers: {layers.length}</p>
                </div>
              )}

              {/* multi-select / common */}
              {selIds.length > 1 && (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-gray-700">{selIds.length} layers selected</p>
                  <Range label="Opacity (all)" value={mixedOpacity} min={5} max={100} step={1} dp={0} unit="%" onChange={(v) => patchSel({ opacity: v })} />
                </div>
              )}

              {/* single: tabs */}
              {sel && (
                <>
                  <div className="flex gap-1">
                    {[["style", "Style"], ["effects", "Effects"], ["arrange", "Arrange"]].map(([k, n]) => (
                      <button type="button" key={k} onClick={() => setPropTab(k)} className={`flex-1 py-1 rounded-md text-[11px] font-semibold ${propTab === k ? "bg-purple-600 text-white" : "bg-white border text-gray-600 hover:bg-gray-100"}`}>{n}</button>
                    ))}
                  </div>

                  {propTab === "style" && sel.type === "text" && (
                    <div className="space-y-2">
                      <Section title="Content">
                        <div><label className={lbl}>Layer name</label><input className={field} value={sel.label} onChange={(e) => patch(sel.id, { label: e.target.value })} /></div>
                        <div><label className={lbl}>Text (placeholder — customer isse edit karega)</label><textarea rows={3} className={`${field} resize-none`} value={sel.text} onChange={(e) => patch(sel.id, { text: e.target.value })} /></div>
                      </Section>
                      <Section title="Font">
                        <select className={field} value={sel.fontFamily} onChange={(e) => { loadTemplateFonts([e.target.value]); patch(sel.id, { fontFamily: e.target.value }); }} style={{ fontFamily: `"${sel.fontFamily}"` }}>
                          <optgroup label="System">{SYSTEM_FONTS.map((f) => <option key={f} value={f}>{f}</option>)}</optgroup>
                          {Object.entries(GOOGLE_FONT_GROUPS).map(([g, fs]) => (
                            <optgroup key={g} label={g}>{fs.map((f) => <option key={f} value={f}>{f}</option>)}</optgroup>
                          ))}
                        </select>
                        <Range label="Size" value={sel.fs} min={0.004} max={0.3} step={0.001} scale={100} dp={1} unit="%" onChange={(v) => patch(sel.id, { fs: v })} />
                        <div className="flex gap-1">
                          <button type="button" className={tgl(sel.bold)} onClick={() => patch(sel.id, { bold: !sel.bold })} title="Bold"><FaBold /></button>
                          <button type="button" className={tgl(sel.italic)} onClick={() => patch(sel.id, { italic: !sel.italic })} title="Italic"><FaItalic /></button>
                          <button type="button" className={tgl(sel.underline)} onClick={() => patch(sel.id, { underline: !sel.underline })} title="Underline"><FaUnderline /></button>
                          <button type="button" className={tgl(sel.strike)} onClick={() => patch(sel.id, { strike: !sel.strike })} title="Strikethrough"><FaStrikethrough /></button>
                          <span className="w-px bg-gray-200 mx-0.5" />
                          <button type="button" className={tgl(sel.align === "left")} onClick={() => patch(sel.id, { align: "left" })}><FaAlignLeft /></button>
                          <button type="button" className={tgl(sel.align === "center")} onClick={() => patch(sel.id, { align: "center" })}><FaAlignCenter /></button>
                          <button type="button" className={tgl(sel.align === "right")} onClick={() => patch(sel.id, { align: "right" })}><FaAlignRight /></button>
                          <button type="button" className={tgl(sel.align === "justify")} onClick={() => patch(sel.id, { align: "justify" })}><FaAlignJustify /></button>
                        </div>
                        <div className="flex gap-1">
                          {[["none", "Aa"], ["uppercase", "AA"], ["lowercase", "aa"], ["capitalize", "Ab"]].map(([v, n]) => (
                            <button type="button" key={v} className={`${tgl((sel.textTransform || "none") === v)} flex-1 font-semibold`} onClick={() => patch(sel.id, { textTransform: v })} title={v}>{n}</button>
                          ))}
                        </div>
                      </Section>
                      <Section title="Colour">
                        <ColorField value={sel.color} onChange={(c) => patch(sel.id, { color: c, gradient: { ...sel.gradient, on: false } })} docColors={docColors} />
                      </Section>
                      <Section title="Spacing">
                        <Range label="Line height" value={sel.lineHeight} min={0.8} max={3} step={0.05} dp={2} onChange={(v) => patch(sel.id, { lineHeight: v })} />
                        <Range label="Letter spacing" value={sel.ls} min={-0.005} max={0.03} step={0.0005} scale={100} dp={2} unit="%" onChange={(v) => patch(sel.id, { ls: v })} />
                        <Range label="Width" value={sel.w} min={0.03} max={1.2} step={0.005} scale={100} dp={1} unit="%" onChange={(v) => patch(sel.id, { w: v })} />
                      </Section>
                    </div>
                  )}

                  {propTab === "style" && sel.type !== "text" && (
                    <div className="space-y-2">
                      <Section title="Shape">
                        <div><label className={lbl}>Layer name</label><input className={field} value={sel.label} onChange={(e) => patch(sel.id, { label: e.target.value })} /></div>
                        <div className="flex gap-1">
                          <button type="button" className={`${tgl(sel.type === "rect")} flex-1`} onClick={() => patch(sel.id, { type: "rect" })}>Rectangle</button>
                          <button type="button" className={`${tgl(sel.type === "ellipse")} flex-1`} onClick={() => patch(sel.id, { type: "ellipse" })}>Ellipse</button>
                        </div>
                        {sel.type === "rect" && <Range label="Corner radius" value={sel.radius} min={0} max={0.25} step={0.001} scale={100} dp={1} unit="%" onChange={(v) => patch(sel.id, { radius: v })} />}
                      </Section>
                      <Section title="Fill">
                        <ColorField value={sel.fill} onChange={(c) => patch(sel.id, { fill: c, fillOpacity: sel.fillOpacity === 0 ? 100 : sel.fillOpacity })} docColors={docColors} />
                        <Range label="Fill opacity" value={sel.fillOpacity} min={0} max={100} step={1} dp={0} unit="%" onChange={(v) => patch(sel.id, { fillOpacity: v })} />
                      </Section>
                      <Section title="Border">
                        <Range label="Width" value={sel.border.w} min={0} max={0.03} step={0.0005} scale={100} dp={2} unit="%" onChange={(v) => patchNested("border", { w: v })} />
                        <ColorField value={sel.border.color} onChange={(c) => patchNested("border", { color: c })} docColors={docColors} />
                        <div className="flex gap-1">
                          {["solid", "dashed", "dotted", "double"].map((s) => (
                            <button type="button" key={s} className={`${tgl(sel.border.style === s)} flex-1 capitalize text-[10px]`} onClick={() => patchNested("border", { style: s })}>{s}</button>
                          ))}
                        </div>
                      </Section>
                      <Section title="Size">
                        <Range label="Width" value={sel.w} min={0.002} max={1.2} step={0.002} scale={100} dp={1} unit="%" onChange={(v) => patch(sel.id, { w: v })} />
                        <Range label="Height" value={sel.h} min={0.0005} max={1.2} step={0.001} scale={100} dp={1} unit="%" onChange={(v) => patch(sel.id, { h: v })} />
                      </Section>
                    </div>
                  )}

                  {propTab === "effects" && (
                    <div className="space-y-2">
                      <Section title="Shadow">
                        <Toggle label="Enable shadow" on={sel.shadow.on} onChange={(v) => patchNested("shadow", { on: v })} />
                        {sel.shadow.on && (
                          <>
                            <ColorField value={sel.shadow.color} onChange={(c) => patchNested("shadow", { color: c })} />
                            <Range label="Opacity" value={sel.shadow.opacity} min={0} max={100} step={1} dp={0} unit="%" onChange={(v) => patchNested("shadow", { opacity: v })} />
                            <Range label="Blur" value={sel.shadow.blur} min={0} max={0.04} step={0.0005} scale={100} dp={2} unit="%" onChange={(v) => patchNested("shadow", { blur: v })} />
                            <Range label="Offset X" value={sel.shadow.x} min={-0.03} max={0.03} step={0.0005} scale={100} dp={2} unit="%" onChange={(v) => patchNested("shadow", { x: v })} />
                            <Range label="Offset Y" value={sel.shadow.y} min={-0.03} max={0.03} step={0.0005} scale={100} dp={2} unit="%" onChange={(v) => patchNested("shadow", { y: v })} />
                          </>
                        )}
                      </Section>
                      {sel.type === "text" && (
                        <>
                          <Section title="Outline (stroke)" defaultOpen={false}>
                            <Toggle label="Enable outline" on={sel.outline.on} onChange={(v) => patchNested("outline", { on: v })} />
                            {sel.outline.on && (
                              <>
                                <ColorField value={sel.outline.color} onChange={(c) => patchNested("outline", { color: c })} />
                                <Range label="Thickness" value={sel.outline.w} min={0.0005} max={0.01} step={0.0001} scale={100} dp={2} unit="%" onChange={(v) => patchNested("outline", { w: v })} />
                              </>
                            )}
                          </Section>
                          <Section title="Highlight / Background box" defaultOpen={false}>
                            <Toggle label="Enable background" on={sel.bgBox.on} onChange={(v) => patchNested("bgBox", { on: v })} />
                            {sel.bgBox.on && (
                              <>
                                <ColorField value={sel.bgBox.color} onChange={(c) => patchNested("bgBox", { color: c })} docColors={docColors} />
                                <Range label="Opacity" value={sel.bgBox.opacity} min={0} max={100} step={1} dp={0} unit="%" onChange={(v) => patchNested("bgBox", { opacity: v })} />
                                <Range label="Padding" value={sel.bgBox.pad} min={0} max={0.04} step={0.0005} scale={100} dp={2} unit="%" onChange={(v) => patchNested("bgBox", { pad: v })} />
                                <Range label="Corner radius" value={sel.bgBox.radius} min={0} max={0.05} step={0.0005} scale={100} dp={2} unit="%" onChange={(v) => patchNested("bgBox", { radius: v })} />
                              </>
                            )}
                          </Section>
                          <Section title="Gradient text" defaultOpen={false}>
                            <Toggle label="Enable gradient fill" on={sel.gradient.on} onChange={(v) => patchNested("gradient", { on: v })} />
                            {sel.gradient.on && (
                              <>
                                <ColorField label="From" value={sel.gradient.c1} onChange={(c) => patchNested("gradient", { c1: c })} docColors={docColors} />
                                <ColorField label="To" value={sel.gradient.c2} onChange={(c) => patchNested("gradient", { c2: c })} docColors={docColors} />
                                <Range label="Angle" value={sel.gradient.angle} min={0} max={360} step={5} dp={0} unit="°" onChange={(v) => patchNested("gradient", { angle: v })} />
                              </>
                            )}
                          </Section>
                        </>
                      )}
                    </div>
                  )}

                  {propTab === "arrange" && (
                    <div className="space-y-2">
                      <Section title="Position & size">
                        <div className="grid grid-cols-2 gap-1.5">
                          {[["X %", "x"], ["Y %", "y"], ["W %", "w"], ...(sel.type !== "text" ? [["H %", "h"]] : [])].map(([n, k]) => (
                            <div key={k}>
                              <label className={lbl}>{n}</label>
                              <input type="number" step="0.1" className={field} value={Number((sel[k] * 100).toFixed(2))}
                                onChange={(e) => { const v = parseFloat(e.target.value); if (!Number.isNaN(v)) patch(sel.id, { [k]: k === "w" || k === "h" ? Math.max(0.0005, v / 100) : v / 100 }); }} />
                            </div>
                          ))}
                        </div>
                        <Range label="Rotation" value={sel.rotation} min={-180} max={180} step={1} dp={0} unit="°" onChange={(v) => patch(sel.id, { rotation: v })} />
                        <Range label="Opacity" value={sel.opacity} min={5} max={100} step={1} dp={0} unit="%" onChange={(v) => patch(sel.id, { opacity: v })} />
                      </Section>
                    </div>
                  )}
                </>
              )}

              {/* arrange tools — single & multi */}
              {selIds.length > 0 && (selIds.length > 1 || propTab === "arrange") && (
                <div className="space-y-2">
                  <Section title={selIds.length > 1 ? "Align (selection)" : "Align to canvas"}>
                    <div className="grid grid-cols-6 gap-1">
                      {["l", "c", "r", "t", "m", "b"].map((k) => (
                        <button type="button" key={k} className={tgl(false)} onClick={() => alignSel(k)} title={{ l: "Align left", c: "Align centre", r: "Align right", t: "Align top", m: "Align middle", b: "Align bottom" }[k]}><AlignGlyph k={k} /></button>
                      ))}
                    </div>
                    {selIds.length > 2 && (
                      <div className="flex gap-1">
                        <button type="button" className={`${tgl(false)} flex-1 text-[10px]`} onClick={() => distribute("h")}>Distribute ↔</button>
                        <button type="button" className={`${tgl(false)} flex-1 text-[10px]`} onClick={() => distribute("v")}>Distribute ↕</button>
                      </div>
                    )}
                  </Section>
                  <Section title="Layer order">
                    <div className="grid grid-cols-4 gap-1">
                      <button type="button" className={tgl(false)} onClick={() => reorder("front")} title="Bring to front"><FaAngleDoubleUp /></button>
                      <button type="button" className={tgl(false)} onClick={() => reorder("forward")} title="Forward"><FaAngleUp /></button>
                      <button type="button" className={tgl(false)} onClick={() => reorder("backward")} title="Backward"><FaAngleDown /></button>
                      <button type="button" className={tgl(false)} onClick={() => reorder("back")} title="Send to back"><FaAngleDoubleDown /></button>
                    </div>
                  </Section>
                </div>
              )}

              {selIds.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => setLayers((ls) => ls.map((l) => (selIds.includes(l.id) ? { ...l, locked: !anyLocked } : l)))} className="flex-1 py-1.5 bg-white border hover:bg-gray-50 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1">{anyLocked ? <><FaUnlock /> Unlock</> : <><FaLock /> Lock</>}</button>
                    <button type="button" onClick={() => setLayers((ls) => ls.map((l) => (selIds.includes(l.id) ? { ...l, hidden: !anyHidden } : l)))} className="flex-1 py-1.5 bg-white border hover:bg-gray-50 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1">{anyHidden ? <><FaEye /> Show</> : <><FaEyeSlash /> Hide</>}</button>
                  </div>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={duplicateSel} className="flex-1 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-xs font-medium flex items-center justify-center gap-1"><FaClone /> Duplicate</button>
                    <button type="button" onClick={deleteSel} className="flex-1 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-xs font-medium flex items-center justify-center gap-1"><FaTrash /> Delete</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}