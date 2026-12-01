import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ImageIcon, Package as PackageIcon, Plus, Trash2 } from 'lucide-react';
import { mediaUrl } from '../../lib/apiBase';
import { ImageUploader } from './ImageUploader';
import {
  Btn,
  Card,
  ConfirmSheet,
  EmptyState,
  ListSkeleton,
  PageHeader,
  SearchBox,
  Sheet,
  errText,
  fmtMoney,
  useAdminToast,
} from './ui';
import type { ConfirmState } from './ui';

const GAMES = [
  { id: 'pubg-mobile', name: 'PUBG Mobile' },
  { id: 'mobile-legends', name: 'Mobile Legends' },
  { id: 'standoff-2', name: 'Standoff 2' },
  { id: 'brawl-stars', name: 'Brawl Stars' },
  { id: 'cs2', name: 'CS2' },
  { id: 'telegram', name: 'Telegram Stars' },
  { id: 'telegram-premium', name: 'Telegram Premium' },
  { id: 'steam', name: 'Steam' },
];

interface Pack {
  id: string;
  gameId: string;
  gameTitle?: string;
  name: string;
  price: number;
  inStock: boolean;
  imageUrl?: string;
}

const emptyNew = { id: '', gameId: 'pubg-mobile', name: '', price: '', inStock: true, imageUrl: '' };

export const AdminPackagesPage: React.FC<{ adminApi: any }> = ({ adminApi }) => {
  const toast = useAdminToast();
  const [packs, setPacks] = useState<Pack[] | null>(null);
  const [game, setGame] = useState('all');
  const [q, setQ] = useState('');
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [imgFor, setImgFor] = useState<Pack | null>(null);
  const [img, setImg] = useState('');
  const [imgSaving, setImgSaving] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [np, setNp] = useState(emptyNew);
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await adminApi.get('/admin/packages');
      setPacks(res.data || []);
    } catch (e) {
      toast(errText(e, "Paketlarni yuklab bo'lmadi"), 'error');
      setPacks([]);
    }
  }, [adminApi, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const patch = async (p: Pack, body: Record<string, unknown>, okMsg?: string) => {
    setBusyId(p.id);
    try {
      await adminApi.patch(`/admin/packages/${p.id}`, body);
      setPacks((l) => (l || []).map((x) => (x.id === p.id ? { ...x, ...(body as any) } : x)));
      if (okMsg) toast(okMsg);
      return true;
    } catch (e) {
      toast(errText(e), 'error');
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const savePrice = async (p: Pack) => {
    const n = parseInt(prices[p.id] ?? '', 10);
    if (!(n > 0)) return toast("Narx 0 dan katta bo'lsin", 'error');
    if (await patch(p, { price: n }, `${p.name}: narx yangilandi`)) {
      setPrices((m) => {
        const c = { ...m };
        delete c[p.id];
        return c;
      });
    }
  };

  const saveImage = async () => {
    if (!imgFor) return;
    setImgSaving(true);
    const ok = await patch(imgFor, { imageUrl: img || null }, 'Rasm saqlandi');
    setImgSaving(false);
    if (ok) setImgFor(null);
  };

  const remove = (p: Pack) =>
    setConfirm({
      title: `"${p.name}" paketini o'chirasizmi?`,
      text: "Paket ilovadan yo'qoladi. Mavjud buyurtmalar saqlanib qoladi.",
      confirmLabel: "Ha, o'chirish",
      danger: true,
      run: async () => {
        try {
          await adminApi.delete(`/admin/packages/${p.id}`);
          setPacks((l) => (l || []).filter((x) => x.id !== p.id));
          toast("Paket o'chirildi", 'info');
        } catch (e) {
          toast(errText(e), 'error');
        }
      },
    });

  const create = async () => {
    const price = parseInt(String(np.price), 10);
    const id = np.id.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
    if (!id || !np.name.trim() || !(price > 0)) return toast("Barcha maydonlarni to'ldiring", 'error');
    const g = GAMES.find((x) => x.id === np.gameId)!;
    setAdding(true);
    try {
      await adminApi.post('/admin/packages', {
        id,
        gameId: g.id,
        gameTitle: g.name,
        name: np.name.trim(),
        price,
        productType: g.id.startsWith('telegram') ? 'STARS' : 'UC',
        inStock: np.inStock,
        imageUrl: np.imageUrl || undefined,
      });
      toast("Yangi paket qo'shildi");
      setAddOpen(false);
      setNp(emptyNew);
      load();
    } catch (e) {
      toast(errText(e), 'error');
    } finally {
      setAdding(false);
    }
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    (packs || []).forEach((p) => (c[p.gameId] = (c[p.gameId] || 0) + 1));
    return c;
  }, [packs]);

  const list = (packs || []).filter((p) => {
    if (game !== 'all' && p.gameId !== game) return false;
    const s = q.trim().toLowerCase();
    return !s || p.name.toLowerCase().includes(s) || p.id.toLowerCase().includes(s) || (p.gameTitle || '').toLowerCase().includes(s);
  });

  return (
    <div>
      <PageHeader
        title="Paketlar va narxlar"
        subtitle="Narx, rasm va sotuvdagi holatni shu yerda boshqaring"
        actions={
          <Btn variant="primary" onClick={() => setAddOpen(true)}>
            <Plus size={16} /> Yangi paket
          </Btn>
        }
      />

      <div style={{ display: 'grid', gap: 12, marginBottom: 14 }}>
        <SearchBox value={q} onChange={setQ} placeholder="Paket nomi yoki ID bo'yicha qidirish" />
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
          {[{ id: 'all', name: 'Barchasi' }, ...GAMES].map((g) => (
            <Btn
              key={g.id}
              size="sm"
              variant={game === g.id ? 'primary' : 'default'}
              onClick={() => setGame(g.id)}
              style={{ flexShrink: 0, borderRadius: 999 }}
            >
              {g.name}
              {g.id !== 'all' && counts[g.id] ? ` · ${counts[g.id]}` : ''}
            </Btn>
          ))}
        </div>
      </div>

      {packs === null ? (
        <ListSkeleton rows={6} />
      ) : list.length === 0 ? (
        <Card>
          <EmptyState title="Paket topilmadi" text="Filtrni o'zgartiring yoki yangi paket qo'shing" icon={<PackageIcon size={24} />} />
        </Card>
      ) : (
        <Card>
          <div className="adm-list">
            {list.map((p) => {
              const edited = prices[p.id] !== undefined && parseInt(prices[p.id], 10) !== p.price;
              return (
                <div key={p.id} className="adm-row" style={{ opacity: p.inStock ? 1 : 0.7 }}>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', flex: 1, minWidth: 0 }}>
                    <button
                      type="button"
                      onClick={() => {
                        setImgFor(p);
                        setImg(p.imageUrl || '');
                      }}
                      aria-label="Rasmni o'zgartirish"
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: 14,
                        flexShrink: 0,
                        border: '1px solid var(--line)',
                        background: 'var(--surface-3)',
                        display: 'grid',
                        placeItems: 'center',
                        color: 'var(--muted)',
                        cursor: 'pointer',
                        overflow: 'hidden',
                        padding: 4,
                      }}
                    >
                      {p.imageUrl ? (
                        <img src={mediaUrl(p.imageUrl)} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                      ) : (
                        <ImageIcon size={20} />
                      )}
                    </button>
                    <div className="main">
                      <div className="title">
                        {p.name}
                        {!p.inStock && <span className="adm-chip tone-gray">Sotuvda emas</span>}
                      </div>
                      <div className="meta">
                        <span>{p.gameTitle || p.gameId}</span>
                        <span className="adm-mono">{p.id}</span>
                        <span>{fmtMoney(p.price)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="actions" style={{ alignItems: 'center' }}>
                    <input
                      className="adm-input"
                      style={{ width: 120 }}
                      inputMode="numeric"
                      value={prices[p.id] ?? String(p.price)}
                      onChange={(e) => setPrices((m) => ({ ...m, [p.id]: e.target.value.replace(/\D/g, '') }))}
                      aria-label="Narx"
                    />
                    {edited && (
                      <Btn size="sm" variant="primary" loading={busyId === p.id} onClick={() => savePrice(p)}>
                        Saqlash
                      </Btn>
                    )}
                    <Btn
                      size="sm"
                      variant={p.inStock ? 'success' : 'default'}
                      loading={busyId === p.id && !edited}
                      onClick={() => patch(p, { inStock: !p.inStock })}
                    >
                      {p.inStock ? 'Sotuvda' : "O'chiq"}
                    </Btn>
                    <Btn size="sm" icon variant="danger" onClick={() => remove(p)} aria-label="O'chirish">
                      <Trash2 size={15} />
                    </Btn>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Sheet open={!!imgFor} onClose={() => !imgSaving && setImgFor(null)} title={`Rasm: ${imgFor?.name || ''}`}>
        <div style={{ display: 'grid', gap: 16 }}>
          <ImageUploader adminApi={adminApi} value={img} onChange={setImg} transparent />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Btn onClick={() => setImgFor(null)} disabled={imgSaving}>
              Bekor qilish
            </Btn>
            <Btn variant="primary" loading={imgSaving} onClick={saveImage}>
              Saqlash
            </Btn>
          </div>
        </div>
      </Sheet>

      <Sheet open={addOpen} onClose={() => !adding && setAddOpen(false)} title="Yangi paket">
        <div style={{ display: 'grid', gap: 12 }}>
          <select className="adm-input" value={np.gameId} onChange={(e) => setNp({ ...np, gameId: e.target.value })}>
            {GAMES.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <input className="adm-input" placeholder="Nomi (masalan: 660 UC)" value={np.name} onChange={(e) => setNp({ ...np, name: e.target.value })} />
          <input
            className="adm-input"
            placeholder="ID (lotin harf, raqam, tire): pubg-660"
            value={np.id}
            onChange={(e) => setNp({ ...np, id: e.target.value })}
          />
          <input
            className="adm-input"
            placeholder="Narx (so'm)"
            inputMode="numeric"
            value={np.price}
            onChange={(e) => setNp({ ...np, price: e.target.value.replace(/\D/g, '') })}
          />
          <ImageUploader adminApi={adminApi} value={np.imageUrl} onChange={(u) => setNp({ ...np, imageUrl: u })} transparent />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Btn onClick={() => setAddOpen(false)} disabled={adding}>
              Bekor qilish
            </Btn>
            <Btn variant="primary" loading={adding} onClick={create}>
              Qo'shish
            </Btn>
          </div>
        </div>
      </Sheet>

      <ConfirmSheet state={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
};

export default AdminPackagesPage;
