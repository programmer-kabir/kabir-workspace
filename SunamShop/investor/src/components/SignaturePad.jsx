import { useRef, useState, useEffect } from 'react';
import { Eraser, PenTool, Check } from 'lucide-react';

export default function SignaturePad({ value, onChange }) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(Boolean(value));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = '#0B1915';

    if (value) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = value;
    }
  }, []);

  const getPoint = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext('2d');
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    drawingRef.current = true;
  };

  const handlePointerMove = (e) => {
    if (!drawingRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    if (!hasStroke) setHasStroke(true);
  };

  const finishStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    onChange(canvas.toDataURL('image/png'));
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
    onChange('');
  };

  return (
    <div className="rounded-2xl border border-[#DFDBD0] bg-[#FAF9F6] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="inline-flex items-center gap-2 text-xs font-bold text-[#0B1915]">
          <PenTool className="h-4 w-4 text-emerald-700" />
          চুক্তিপত্রে সংযুক্তির জন্য ডিজিটাল স্বাক্ষর
        </span>
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D4CFC3] bg-white px-3 py-1 text-xs font-semibold text-[#354842] hover:bg-[#ECE9E0] transition-colors"
        >
          <Eraser className="h-3.5 w-3.5" />
          মুছে ফেলুন
        </button>
      </div>

      <div className="relative">
        <canvas
          ref={canvasRef}
          width={640}
          height={210}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="w-full h-44 rounded-xl border border-dashed border-[#C5BFB2] bg-white touch-none cursor-crosshair shadow-inner"
        />
        <div className="pointer-events-none absolute inset-x-8 bottom-7 border-b border-dashed border-slate-200" />
      </div>

      <p className="mt-2.5 flex items-center gap-1.5 text-xs text-[#4B5E58]">
        {hasStroke ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-700" />
            <span className="font-semibold text-emerald-800">
              স্বাক্ষর সংরক্ষিত হয়েছে — অনুমোদনের পর ৩০০ টাকার স্ট্যাম্প চুক্তিপত্রে যুক্ত হবে।
            </span>
          </>
        ) : (
          <span>সাদা বক্সে আঙুল বা মাউস দিয়ে আপনার স্বাক্ষর দিন।</span>
        )}
      </p>
    </div>
  );
}
