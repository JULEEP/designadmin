// LetterheadTemplateEditor.jsx — ADMIN: letterhead image par text layers (placeholders) design karo
// Output (DB me `designTemplate` me store hota hai):
//   { version: 1, ratio: width/height, layers: [ { id, label, text, x, y, w, fs, ls, fontFamily, color,
//       bold, italic, underline, align, rotation, opacity, lineHeight } ] }
// x, y, w = canvas ki width/height ka fraction (0-1), fs & ls = canvas width ka fraction  => kisi bhi size par same dikhta hai
import { useState, useEffect, useRef, useCallback } from "react";
import {
  FaTimes, FaPlus, FaTrash, FaCopy, FaBold, FaItalic, FaUnderline,
  FaAlignLeft, FaAlignCenter, FaAlignRight, FaSave, FaSpinner,
} from "react-icons/fa";

export const TEMPLATE_FONTS = [
  "Arial", "Georgia", "Impact", "Courier New", "Verdana", "Times New Roman",
  "Comic Sans MS", "Trebuchet MS", "Tahoma", "Palatino", "Poppins", "Roboto", "Open Sans", "Abel",
];

const uid = () => `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const newLayer = (n) => ({
  id: uid(),
  label: `Text ${n}`,
  text: "Your Text Here",
  x: 0.1, y: 0.08 + ((n - 1) % 8) * 0.04, w: 0.5,
  fs: 0.03, ls: 0,
  fontFamily: "Poppins", color: "#000000",
  bold: false, italic: false, underline: false, align: "left",
  rotation: 0, opacity: 100, lineHeight: 1.3,
});

// layer -> CSS (container-query units: 1cqw = 1% of canvas width)
export const layerStyle = (l) => ({
  position: "absolute",
  left: `${l.x * 100}%`,
  top: `${l.y * 100}%`,
  width: `${l.w * 100}%`,
  fontSize: `${l.fs * 100}cqw`,
  letterSpacing: l.ls ? `${l.ls * 100}cqw` : undefined,
  fontFamily: `"${l.fontFamily}", sans-serif`,
  color: l.color,
  fontWeight: l.bold ? 700 : 400,
  fontStyle: l.italic ? "italic" : "normal",
  textDecoration: l.underline ? "underline" : "none",
  textAlign: l.align,
  lineHeight: l.lineHeight,
  opacity: (l.opacity ?? 100) / 100,
  transform: l.rotation ? `rotate(${l.rotation}deg)` : undefined,
  transformOrigin: "top left",
  whiteSpace: "pre-wrap",
  wordBreak: "break-word",
});

export default function LetterheadTemplateEditor({ imageUrl, initial, onSave, onClose }) {
  const [layers, setLayers] = useState(() => (initial?.layers || []).map((l) => ({ ...newLayer(1), ...l })));
  const [selId, setSelId] = useState(null);
  const [ratio, setRatio] = useState(initial?.ratio || 0.707);
  const [imgReady, setImgReady] = useState(false);
  const boxRef = useRef(null);
  const dragRef = useRef(null);

  const sel = layers.find((l) => l.id === selId) || null;

  // image ka asli ratio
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

  const patch = useCallback((id, p) => setLayers((ls) => ls.map((l) => (l.id === id ? { ...l, ...p } : l))), []);

  const addLayer = () => {
    const l = newLayer(layers.length + 1);
    setLayers((ls) => [...ls, l]);
    setSelId(l.id);
  };
  const duplicate = () => {
    if (!sel) return;
    const c = { ...sel, id: uid(), label: `${sel.label} copy`, x: clamp(sel.x + 0.02, 0, 0.95), y: clamp(sel.y + 0.02, 0, 0.95) };
    setLayers((ls) => [...ls, c]);
    setSelId(c.id);
  };
  const remove = () => {
    if (!sel) return;
    setLayers((ls) => ls.filter((l) => l.id !== sel.id));
    setSelId(null);
  };

  // ---------- drag / resize ----------
  const startDrag = (e, l, mode) => {
    e.preventDefault();
    e.stopPropagation();
    setSelId(l.id);
    const rect = boxRef.current.getBoundingClientRect();
    dragRef.current = { id: l.id, mode, sx: e.clientX, sy: e.clientY, x: l.x, y: l.y, w: l.w, rect };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", endDrag);
  };
  const onMove = useCallback((e) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = (e.clientX - d.sx) / d.rect.width;
    const dy = (e.clientY - d.sy) / d.rect.height;
    if (d.mode === "move") patch(d.id, { x: clamp(d.x + dx, -0.2, 1), y: clamp(d.y + dy, -0.2, 1) });
    else patch(d.id, { w: clamp(d.w + dx, 0.03, 1.2) });
  }, [patch]);
  const endDrag = useCallback(() => {
    dragRef.current = null;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", endDrag);
  }, [onMove]);
  useEffect(() => () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", endDrag);
  }, [onMove, endDrag]);

  const save = () => {
    if (!layers.length) return onSave(null);
    onSave({ version: 1, ratio, layers });
  };

  const field = "w-full p-1.5 border rounded-lg text-xs";
  const lbl = "block text-[10px] font-semibold text-gray-500 mb-0.5";
  const tgl = (on) => `p-2 rounded-lg border text-xs ${on ? "bg-purple-600 text-white border-purple-600" : "bg-white text-gray-700 hover:bg-gray-50"}`;

  return (
    <div className="fixed inset-0 z-[10000] bg-black/60 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-6xl h-[94vh] flex flex-col overflow-hidden">
        {/* header */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white">
          <h3 className="text-sm font-semibold">Design Template — text layers (customer isi par edit karega)</h3>
          <div className="flex items-center gap-2">
            <button type="button" onClick={save} className="px-3 py-1.5 bg-white text-purple-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><FaSave /> Save Template</button>
            <button type="button" onClick={onClose} className="p-1.5 hover:bg-white/20 rounded-lg"><FaTimes /></button>
          </div>
        </div>

        <div className="flex-1 flex flex-col md:flex-row min-h-0">
          {/* canvas */}
          <div className="flex-1 min-h-0 bg-gray-200 p-3" style={{ containerType: "size" }}>
            {!imgReady ? (
              <div className="h-full flex items-center justify-center text-purple-600"><FaSpinner className="animate-spin text-3xl" /></div>
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <div
                  ref={boxRef}
                  onPointerDown={() => setSelId(null)}
                  className="relative bg-white shadow-xl select-none"
                  style={{ aspectRatio: ratio, width: `min(100cqw - 24px, (100cqh - 24px) * ${ratio})`, containerType: "inline-size", touchAction: "none" }}
                >
                  <img src={imageUrl} alt="template" draggable={false} className="absolute inset-0 w-full h-full object-fill pointer-events-none" />
                  {layers.map((l) => (
                    <div
                      key={l.id}
                      onPointerDown={(e) => startDrag(e, l, "move")}
                      style={{ ...layerStyle(l), cursor: "move", outline: l.id === selId ? "1.5px dashed #7c3aed" : "1px dashed rgba(124,58,237,.25)", outlineOffset: 2 }}
                    >
                      {l.text || " "}
                      {l.id === selId && (
                        <span
                          onPointerDown={(e) => startDrag(e, l, "resize")}
                          style={{ position: "absolute", right: -6, top: "50%", width: 10, height: 18, marginTop: -9, background: "#7c3aed", borderRadius: 3, cursor: "ew-resize" }}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* side panel */}
          <div className="w-full md:w-72 border-t md:border-t-0 md:border-l bg-white overflow-y-auto p-3 space-y-3 max-h-[40vh] md:max-h-none">
            <button type="button" onClick={addLayer} className="w-full py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"><FaPlus /> Add Text</button>

            {layers.length > 0 && (
              <div>
                <p className={lbl}>Layers ({layers.length})</p>
                <div className="space-y-1 max-h-28 overflow-y-auto">
                  {layers.map((l) => (
                    <button type="button" key={l.id} onClick={() => setSelId(l.id)} className={`w-full text-left px-2 py-1 rounded border text-[11px] truncate ${l.id === selId ? "bg-purple-50 border-purple-400 text-purple-700" : "border-gray-200 text-gray-700"}`}>
                      {l.label || l.text}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!sel ? (
              <p className="text-[11px] text-gray-500">Image par text par click karke select karo (drag se move, side ka purple handle width badhane ke liye), ya "Add Text" dabao.</p>
            ) : (
              <div className="space-y-2.5">
                <div><label className={lbl}>Layer name</label><input className={field} value={sel.label} onChange={(e) => patch(sel.id, { label: e.target.value })} /></div>
                <div><label className={lbl}>Text (placeholder)</label><textarea rows={3} className={`${field} resize-none`} value={sel.text} onChange={(e) => patch(sel.id, { text: e.target.value })} /></div>
                <div>
                  <label className={lbl}>Font</label>
                  <select className={field} value={sel.fontFamily} onChange={(e) => patch(sel.id, { fontFamily: e.target.value })}>
                    {TEMPLATE_FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
                <div className="flex gap-2 items-end">
                  <div className="flex-1">
                    <label className={lbl}>Size ({(sel.fs * 100).toFixed(1)}%)</label>
                    <input type="range" min="0.01" max="0.15" step="0.001" value={sel.fs} onChange={(e) => patch(sel.id, { fs: Number(e.target.value) })} className="w-full" />
                  </div>
                  <div>
                    <label className={lbl}>Color</label>
                    <input type="color" value={sel.color} onChange={(e) => patch(sel.id, { color: e.target.value })} className="w-10 h-8 p-0 border rounded cursor-pointer" />
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button type="button" className={tgl(sel.bold)} onClick={() => patch(sel.id, { bold: !sel.bold })}><FaBold /></button>
                  <button type="button" className={tgl(sel.italic)} onClick={() => patch(sel.id, { italic: !sel.italic })}><FaItalic /></button>
                  <button type="button" className={tgl(sel.underline)} onClick={() => patch(sel.id, { underline: !sel.underline })}><FaUnderline /></button>
                  <span className="w-px bg-gray-200 mx-1" />
                  <button type="button" className={tgl(sel.align === "left")} onClick={() => patch(sel.id, { align: "left" })}><FaAlignLeft /></button>
                  <button type="button" className={tgl(sel.align === "center")} onClick={() => patch(sel.id, { align: "center" })}><FaAlignCenter /></button>
                  <button type="button" className={tgl(sel.align === "right")} onClick={() => patch(sel.id, { align: "right" })}><FaAlignRight /></button>
                </div>
                <div><label className={lbl}>Width ({Math.round(sel.w * 100)}%)</label><input type="range" min="0.03" max="1" step="0.005" value={Math.min(sel.w, 1)} onChange={(e) => patch(sel.id, { w: Number(e.target.value) })} className="w-full" /></div>
                <div><label className={lbl}>Rotation ({sel.rotation}°)</label><input type="range" min="-180" max="180" step="1" value={sel.rotation} onChange={(e) => patch(sel.id, { rotation: Number(e.target.value) })} className="w-full" /></div>
                <div><label className={lbl}>Opacity ({sel.opacity}%)</label><input type="range" min="10" max="100" step="1" value={sel.opacity} onChange={(e) => patch(sel.id, { opacity: Number(e.target.value) })} className="w-full" /></div>
                <div><label className={lbl}>Line height ({sel.lineHeight})</label><input type="range" min="0.8" max="3" step="0.05" value={sel.lineHeight} onChange={(e) => patch(sel.id, { lineHeight: Number(e.target.value) })} className="w-full" /></div>
                <div><label className={lbl}>Letter spacing</label><input type="range" min="0" max="0.02" step="0.0005" value={sel.ls} onChange={(e) => patch(sel.id, { ls: Number(e.target.value) })} className="w-full" /></div>
                <div className="flex gap-2 pt-1">
                  <button type="button" onClick={duplicate} className="flex-1 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-xs font-medium flex items-center justify-center gap-1"><FaCopy /> Duplicate</button>
                  <button type="button" onClick={remove} className="flex-1 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-xs font-medium flex items-center justify-center gap-1"><FaTrash /> Delete</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}