import React, { useEffect, useRef, useState } from 'react';
import { Eraser, ImagePlus, Link2, Trash2, UploadCloud } from 'lucide-react';
import { mediaUrl } from '../../lib/apiBase';
import { Btn, errText, useAdminToast } from './ui';

const OUT_SIZE = 512; // kvadrat, px
const MAX_BYTES = 300 * 1024;

/** Rasmni markazdan kvadratga qirqib, 512x512 ga kichraytiradi va WEBP/JPEG ga siqadi. */
async function compress(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const sx = (bmp.width - side) / 2;
  const sy = (bmp.height - side) / 2;
  const canvas = document.createElement('canvas');
  canvas.width = OUT_SIZE;
  canvas.height = OUT_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas mavjud emas');
  ctx.drawImage(bmp, sx, sy, side, side, 0, 0, OUT_SIZE, OUT_SIZE);
  bmp.close?.();

  for (const type of ['image/webp', 'image/jpeg']) {
    for (const q of [0.88, 0.78, 0.66, 0.54]) {
      const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, type, q));
      if (blob && blob.type === type && blob.size <= MAX_BYTES) {
        return await new Promise<string>((res, rej) => {
          const fr = new FileReader();
          fr.onload = () => res(String(fr.result));
          fr.onerror = () => rej(new Error('Faylni o\'qib bo\'lmadi'));
          fr.readAsDataURL(blob);
        });
      }
    }
  }
  throw new Error('Rasmni yetarlicha kichraytirib bo\'lmadi. Boshqa rasm tanlang');
}

const CHECKER =
  'repeating-conic-gradient(rgba(128,128,128,.28) 0% 25%, transparent 0% 50%) 50% / 16px 16px';

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise<string>((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result));
    fr.onerror = () => rej(new Error("Faylni o'qib bo'lmadi"));
    fr.readAsDataURL(blob);
  });
}

/**
 * Orqa fonni olib tashlaydi: chekkadan boshlab fon rangiga o'xshash piksellarni shaffof qiladi (flood-fill),
 * keyin mazmun atrofini qirqib, shaffof kvadratga joylaydi. Bir xil rangli fonlarda eng yaxshi ishlaydi.
 */
async function cutout(file: File, removeBg: boolean, tol: number): Promise<string> {
  const bmp = await createImageBitmap(file);
  const W = 640;
  const k = Math.min(1, W / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k));
  const h = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas mavjud emas');
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();

  if (removeBg) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const at = (x: number, y: number) => (y * w + x) * 4;
    // fon rangi: to'rt burchak va chekkalar medianasi
    const samples: number[][] = [];
    const push = (x: number, y: number) => {
      const i = at(x, y);
      if (d[i + 3] > 200) samples.push([d[i], d[i + 1], d[i + 2]]);
    };
    for (let x = 0; x < w; x += Math.max(1, (w / 24) | 0)) {
      push(x, 0);
      push(x, h - 1);
    }
    for (let y = 0; y < h; y += Math.max(1, (h / 24) | 0)) {
      push(0, y);
      push(w - 1, y);
    }
    if (samples.length) {
      const med = (ch: number) => {
        const a = samples.map((s) => s[ch]).sort((m, n) => m - n);
        return a[(a.length / 2) | 0];
      };
      const bg = [med(0), med(1), med(2)];
      const dist = (i: number) => {
        const dr = d[i] - bg[0];
        const dg = d[i + 1] - bg[1];
        const db = d[i + 2] - bg[2];
        return Math.sqrt(dr * dr + dg * dg + db * db);
      };
      const seen = new Uint8Array(w * h);
      const stack: number[] = [];
      const seed = (x: number, y: number) => {
        const p = y * w + x;
        if (!seen[p]) {
          seen[p] = 1;
          stack.push(p);
        }
      };
      for (let x = 0; x < w; x++) {
        seed(x, 0);
        seed(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        seed(0, y);
        seed(w - 1, y);
      }
      const removed = new Uint8Array(w * h);
      while (stack.length) {
        const p = stack.pop()!;
        const i = p * 4;
        if (d[i + 3] < 10 || dist(i) <= tol) {
          removed[p] = 1;
          const x = p % w;
          const y = (p / w) | 0;
          if (x > 0) seed(x - 1, y);
          if (x < w - 1) seed(x + 1, y);
          if (y > 0) seed(x, y - 1);
          if (y < h - 1) seed(x, y + 1);
        }
      }
      for (let p = 0; p < w * h; p++) {
        const i = p * 4;
        if (removed[p]) {
          d[i + 3] = 0;
          continue;
        }
        // chegara pikselini yumshatish
        const x = p % w;
        const y = (p / w) | 0;
        const nearRemoved =
          (x > 0 && removed[p - 1]) || (x < w - 1 && removed[p + 1]) || (y > 0 && removed[p - w]) || (y < h - 1 && removed[p + w]);
        if (nearRemoved) {
          const t = (dist(i) - tol) / (tol * 0.6 + 1);
          d[i + 3] = Math.round(255 * Math.max(0.15, Math.min(1, t)));
        }
      }
      ctx.putImageData(img, 0, 0);
    }
  }

  // mazmun chegarasi
  const data = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 12) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) throw new Error("Rasmda ko'rinadigan qism qolmadi. Sezgirlikni kamaytiring yoki fonni o'chirmang");
  const cw = x1 - x0 + 1;
  const ch = y1 - y0 + 1;

  const out = document.createElement('canvas');
  out.width = OUT_SIZE;
  out.height = OUT_SIZE;
  const octx = out.getContext('2d');
  if (!octx) throw new Error('Canvas mavjud emas');
  const pad = Math.round(OUT_SIZE * 0.06);
  const scale = (OUT_SIZE - pad * 2) / Math.max(cw, ch);
  const dw = cw * scale;
  const dh = ch * scale;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(c, x0, y0, cw, ch, (OUT_SIZE - dw) / 2, (OUT_SIZE - dh) / 2, dw, dh);

  const tries: Array<[string, number[]]> = [
    ['image/webp', [0.9, 0.8, 0.68, 0.55]],
    ['image/png', [1]],
  ];
  for (const [type, qs] of tries) {
    for (const q of qs) {
      const blob: Blob | null = await new Promise((r) => out.toBlob(r, type, q));
      if (blob && blob.type === type && blob.size <= MAX_BYTES + 50 * 1024) return blobToDataUrl(blob);
    }
  }
  throw new Error("Rasmni yetarlicha kichraytirib bo'lmadi. Boshqa rasm tanlang");
}

interface Props {
  /** Paket rasmlari uchun: fonni olib tashlash va shaffof kvadratga joylash */
  transparent?: boolean;
  adminApi: any;
  value: string;
  onChange: (url: string) => void;
}

/** Rasm yuklash: tanlash yoki tashlash → avtomatik siqish → serverga yuklash. Yoki https havola. */
export const ImageUploader: React.FC<Props> = ({ adminApi, value, onChange, transparent }) => {
  const toast = useAdminToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const [urlText, setUrlText] = useState('');
  const [pending, setPending] = useState<File | null>(null);
  const [removeBg, setRemoveBg] = useState(true);
  const [tol, setTol] = useState(48);
  const [preview, setPreview] = useState('');
  const [working, setWorking] = useState(false);

  // transparent rejimida tanlangan fayl uchun jonli ko'rinish
  useEffect(() => {
    if (!pending) return;
    let dead = false;
    setWorking(true);
    const t = setTimeout(async () => {
      try {
        const u = await cutout(pending, removeBg, tol);
        if (!dead) setPreview(u);
      } catch (e: any) {
        if (!dead) {
          setPreview('');
          toast(e?.message || 'Rasmni qayta ishlab bo\'lmadi', 'error');
        }
      } finally {
        if (!dead) setWorking(false);
      }
    }, 180);
    return () => {
      dead = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, removeBg, tol]);

  const upload = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      const res = await adminApi.post('/admin/media', { dataUrl: preview });
      onChange(res.data.url);
      toast('Rasm yuklandi');
      setPending(null);
      setPreview('');
    } catch (e: any) {
      toast(e?.response ? errText(e, "Rasmni yuklab bo'lmadi") : e?.message || "Rasmni yuklab bo'lmadi", 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|gif|avif)$/i.test(file.type)) {
      toast('Faqat rasm fayli (PNG, JPG, WEBP) tanlang', 'error');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast('Fayl juda katta (15 MB dan kichik bo\'lsin)', 'error');
      return;
    }
    if (transparent) {
      setPending(file);
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await compress(file);
      const res = await adminApi.post('/admin/media', { dataUrl });
      onChange(res.data.url);
      toast('Rasm yuklandi');
    } catch (e: any) {
      toast(e?.response ? errText(e, 'Rasmni yuklab bo\'lmadi') : e?.message || 'Rasmni yuklab bo\'lmadi', 'error');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const applyUrl = () => {
    const u = urlText.trim();
    if (!/^https:\/\/\S{4,500}$/.test(u)) {
      toast('Havola https:// bilan boshlansin', 'error');
      return;
    }
    onChange(u);
    setShowUrl(false);
    setUrlText('');
  };

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
        onClick={() => !busy && fileRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
        style={{
          cursor: busy ? 'wait' : 'pointer',
          border: `1.5px dashed ${drag ? 'var(--accent)' : 'var(--line-2)'}`,
          background: drag ? 'rgba(59,111,255,0.08)' : 'var(--surface-2)',
          borderRadius: 18,
          padding: 16,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          transition: 'all .15s',
        }}
      >
        <div
          style={{
            width: 88,
            height: 88,
            borderRadius: 18,
            overflow: 'hidden',
            flexShrink: 0,
            background: transparent && value ? CHECKER : 'var(--surface-3)',
            display: 'grid',
            placeItems: 'center',
            color: 'var(--muted)',
          }}
        >
          {value ? (
            <img src={mediaUrl(value)} alt="Rasm" style={{ width: '100%', height: '100%', objectFit: transparent ? 'contain' : 'cover' }} />
          ) : (
            <ImagePlus size={28} />
          )}
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <UploadCloud size={16} />
            {busy ? 'Yuklanmoqda...' : value ? 'Rasmni almashtirish' : 'Rasm tanlang yoki tashlang'}
          </div>
          <div style={{ color: 'var(--muted)', fontSize: '0.74rem', marginTop: 4, lineHeight: 1.4 }}>
            {transparent ? 'PNG, JPG yoki WEBP. Orqa fon avtomatik olib tashlanadi, rasm shaffof kvadratga joylanadi.' : 'PNG, JPG yoki WEBP. Rasm avtomatik kvadratga qirqilib, 512×512 ga kichraytiriladi.'}
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>

      {pending && (
        <div style={{ border: '1px solid var(--line)', borderRadius: 18, padding: 14, display: 'grid', gap: 12, background: 'var(--surface-2)' }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <div
              style={{
                width: 120,
                height: 120,
                borderRadius: 16,
                background: CHECKER,
                display: 'grid',
                placeItems: 'center',
                overflow: 'hidden',
                flexShrink: 0,
                opacity: working ? 0.55 : 1,
                transition: 'opacity .15s',
              }}
            >
              {preview ? <img src={preview} alt="Ko'rinish" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : null}
            </div>
            <div style={{ display: 'grid', gap: 10, flex: 1, minWidth: 0 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '0.86rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={removeBg} onChange={(e) => setRemoveBg(e.target.checked)} />
                <Eraser size={15} /> Orqa fonni olib tashlash
              </label>
              {removeBg && (
                <label style={{ display: 'grid', gap: 4, fontSize: '0.74rem', color: 'var(--muted)' }}>
                  Sezgirlik: {tol}
                  <input type="range" min={10} max={140} value={tol} onChange={(e) => setTol(+e.target.value)} />
                </label>
              )}
              <div style={{ color: 'var(--muted)', fontSize: '0.72rem', lineHeight: 1.4 }}>
                Bir xil rangli fonda yaxshi ishlaydi. Fon qolsa sezgirlikni oshiring, rasm yeyilsa kamaytiring.
              </div>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Btn onClick={() => { setPending(null); setPreview(''); }} disabled={busy}>
              Bekor qilish
            </Btn>
            <Btn variant="primary" loading={busy} disabled={!preview || working} onClick={upload}>
              Yuklash
            </Btn>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Btn size="sm" onClick={() => setShowUrl((v) => !v)}>
          <Link2 size={14} /> Havola orqali
        </Btn>
        {value && (
          <Btn size="sm" variant="danger" onClick={() => onChange('')}>
            <Trash2 size={14} /> Rasmni olib tashlash
          </Btn>
        )}
      </div>

      {showUrl && (
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="adm-input"
            value={urlText}
            onChange={(e) => setUrlText(e.target.value)}
            placeholder="https://..."
            inputMode="url"
          />
          <Btn variant="primary" onClick={applyUrl}>
            OK
          </Btn>
        </div>
      )}
    </div>
  );
};

export default ImageUploader;
