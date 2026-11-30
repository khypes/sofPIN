import React, { useRef, useState } from 'react';
import { ImagePlus, Link2, Trash2, UploadCloud } from 'lucide-react';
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

interface Props {
  adminApi: any;
  value: string;
  onChange: (url: string) => void;
}

/** Rasm yuklash: tanlash yoki tashlash → avtomatik siqish → serverga yuklash. Yoki https havola. */
export const ImageUploader: React.FC<Props> = ({ adminApi, value, onChange }) => {
  const toast = useAdminToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const [urlText, setUrlText] = useState('');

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
            background: 'var(--surface-3)',
            display: 'grid',
            placeItems: 'center',
            color: 'var(--muted)',
          }}
        >
          {value ? (
            <img src={mediaUrl(value)} alt="Rasm" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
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
            PNG, JPG yoki WEBP. Rasm avtomatik kvadratga qirqilib, 512×512 ga kichraytiriladi.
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
