import React, { useCallback, useEffect, useState } from 'react';
import { ImageIcon, RotateCcw, Trash2 } from 'lucide-react';
import { mediaUrl } from '../../lib/apiBase';
import { ImageUploader } from './ImageUploader';
import {
  Btn,
  Card,
  ConfirmSheet,
  EmptyState,
  PageHeader,
  Sheet,
  Skeleton,
  errText,
  useAdminToast,
} from './ui';
import type { ConfirmState } from './ui';

interface Props {
  adminApi: any;
}

interface CatalogRow {
  gameId: string;
  gameTitle: string;
  total: number;
  active: number;
  coverUrl: string | null;
  deleted: boolean;
}

const AdminCatalogPage: React.FC<Props> = ({ adminApi }) => {
  const toast = useAdminToast();
  const [rows, setRows] = useState<CatalogRow[] | null>(null);
  const [coverFor, setCoverFor] = useState<CatalogRow | null>(null);
  const [cover, setCover] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await adminApi.get('/admin/catalogs');
      setRows(res.data);
    } catch (e) {
      toast(errText(e, "Kataloglarni yuklab bo'lmadi"), 'error');
      setRows([]);
    }
  }, [adminApi, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const saveCover = async () => {
    if (!coverFor) return;
    setSaving(true);
    try {
      await adminApi.patch(`/admin/catalogs/${coverFor.gameId}/cover`, { coverUrl: cover || null });
      toast('Muqova rasmi saqlandi');
      setCoverFor(null);
      load();
    } catch (e) {
      toast(errText(e), 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = (r: CatalogRow) =>
    setConfirm({
      title: `"${r.gameTitle}" katalogini o'chirasizmi?`,
      text: `Katalog ilovadan yo'qoladi va ${r.active} ta paket sotuvdan olinadi. Mavjud buyurtmalar saqlanib qoladi. Keyin "Tiklash" tugmasi bilan qaytarish mumkin.`,
      confirmLabel: "Ha, o'chirish",
      danger: true,
      run: async () => {
        try {
          await adminApi.delete(`/admin/catalogs/${r.gameId}`);
          toast("Katalog o'chirildi", 'info');
          load();
        } catch (e) {
          toast(errText(e), 'error');
        }
      },
    });

  const restore = async (r: CatalogRow) => {
    try {
      await adminApi.patch(`/admin/catalogs/${r.gameId}/restore`);
      toast('Katalog tiklandi');
      load();
    } catch (e) {
      toast(errText(e), 'error');
    }
  };

  return (
    <div>
      <PageHeader title="Kataloglar" subtitle="O'yin va xizmat kataloglari: muqova rasmi, o'chirish va tiklash" />

      {rows === null ? (
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fill, minmax(min(260px,100%), 1fr))' }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} h={150} style={{ borderRadius: 18 }} />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState title="Kataloglar topilmadi" />
        </Card>
      ) : (
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fill, minmax(min(260px,100%), 1fr))' }}>
          {rows.map((r) => (
            <Card key={r.gameId} pad style={{ opacity: r.deleted ? 0.6 : 1 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 14 }}>
                <div
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 16,
                    overflow: 'hidden',
                    flexShrink: 0,
                    background: 'var(--surface-3)',
                    display: 'grid',
                    placeItems: 'center',
                    color: 'var(--muted)',
                  }}
                >
                  {r.coverUrl ? (
                    <img src={mediaUrl(r.coverUrl)} alt={r.gameTitle} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <ImageIcon size={22} />
                  )}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.95rem', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.gameTitle}</div>
                  <div style={{ color: 'var(--muted)', fontSize: '0.76rem', marginTop: 3 }}>
                    {r.active} / {r.total} paket faol
                  </div>
                  {r.deleted && <span className="adm-chip tone-red" style={{ marginTop: 6 }}>O'chirilgan</span>}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Btn
                  size="sm"
                  onClick={() => {
                    setCoverFor(r);
                    setCover(r.coverUrl || '');
                  }}
                >
                  <ImageIcon size={14} /> Rasm
                </Btn>
                {r.deleted ? (
                  <Btn size="sm" variant="success" onClick={() => restore(r)}>
                    <RotateCcw size={14} /> Tiklash
                  </Btn>
                ) : (
                  <Btn size="sm" variant="danger" onClick={() => remove(r)}>
                    <Trash2 size={14} /> O'chirish
                  </Btn>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Sheet open={!!coverFor} onClose={() => !saving && setCoverFor(null)} title={`Muqova: ${coverFor?.gameTitle || ''}`}>
        <div style={{ display: 'grid', gap: 16 }}>
          <ImageUploader adminApi={adminApi} value={cover} onChange={setCover} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Btn onClick={() => setCoverFor(null)} disabled={saving}>
              Bekor qilish
            </Btn>
            <Btn variant="primary" loading={saving} onClick={saveCover}>
              Saqlash
            </Btn>
          </div>
        </div>
      </Sheet>

      <ConfirmSheet state={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
};

export default AdminCatalogPage;
