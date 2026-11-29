import React, { useState, useEffect } from 'react';

const C = {
  bg: '#0a0d18',
  card: '#12162a',
  cardSubtle: '#171c35',
  border: '#21284a',
  borderLight: '#2c3664',
  accent: '#2563eb',
  accentLight: 'rgba(37, 99, 235, 0.15)',
  text: '#f8fafc',
  muted: '#8e9aba',
  green: '#10b981',
  red: '#ef4444',
  yellow: '#f59e0b',
};

const GAMES_LIST = [
  { id: 'all', name: 'Barchasi', icon: '🎮' },
  { id: 'pubg-mobile', name: 'PUBG Mobile', icon: '🔫' },
  { id: 'free-fire', name: 'Free Fire', icon: '🔥' },
  { id: 'mobile-legends', name: 'Mobile Legends', icon: '⚔️' },
  { id: 'standoff-2', name: 'Standoff 2', icon: '🎯' },
  { id: 'telegram', name: 'Telegram Stars', icon: '⭐' },
  { id: 'telegram-premium', name: 'TG Premium', icon: '👑' },
  { id: 'steam', name: 'Steam Wallet', icon: '💨' },
  { id: 'brawl-stars', name: 'Brawl Stars', icon: '👾' },
  { id: 'cs2', name: 'CS2 Skins', icon: '💣' },
];

interface AdminPackagesPageProps {
  adminApi: any;
}

export const AdminPackagesPage: React.FC<AdminPackagesPageProps> = ({ adminApi }) => {
  const [packages, setPackages] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedGame, setSelectedGame] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [savingId, setSavingId] = useState<string | null>(null);

  // Price edit state: map packageId -> number
  const [editedPrices, setEditedPrices] = useState<Record<string, number>>({});

  // Image change modal
  const [imageModalPack, setImageModalPack] = useState<any | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState<string>('');
  const [previewImage, setPreviewImage] = useState<string>('');

  // Add new package modal
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [newPack, setNewPack] = useState({
    id: '',
    gameId: 'pubg-mobile',
    gameTitle: 'PUBG Mobile',
    name: '',
    price: 15000,
    productType: 'UC',
    inStock: true,
    imageUrl: '',
  });

  const loadPackages = async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/admin/packages');
      setPackages(res.data || []);
    } catch (e) {
      console.error('Failed to load packages', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPackages();
  }, []);

  const handlePriceChange = (id: string, value: string) => {
    const num = parseInt(value, 10);
    setEditedPrices((prev) => ({
      ...prev,
      [id]: isNaN(num) ? 0 : num,
    }));
  };

  const savePrice = async (pack: any) => {
    const newPrice = editedPrices[pack.id];
    if (newPrice === undefined || newPrice === pack.price) return;
    setSavingId(pack.id);
    try {
      await adminApi.patch(`/admin/packages/${pack.id}`, { price: newPrice });
      setPackages((prev) =>
        prev.map((p) => (p.id === pack.id ? { ...p, price: newPrice } : p))
      );
      alert(`${pack.name} narxi ${newPrice.toLocaleString()} UZS ga yangilandi!`);
    } catch (e: any) {
      alert(e.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setSavingId(null);
    }
  };

  const toggleStock = async (pack: any) => {
    const nextStatus = !pack.inStock;
    setSavingId(pack.id);
    try {
      await adminApi.patch(`/admin/packages/${pack.id}`, { inStock: nextStatus });
      setPackages((prev) =>
        prev.map((p) => (p.id === pack.id ? { ...p, inStock: nextStatus } : p))
      );
    } catch (e: any) {
      alert(e.response?.data?.message || 'Holatni o\'zgartirib bo\'lmadi');
    } finally {
      setSavingId(null);
    }
  };

  const deletePack = async (pack: any) => {
    if (!window.confirm(`${pack.name} paketini rostdan ham o'chirmoqchimisiz?`)) return;
    try {
      await adminApi.delete(`/admin/packages/${pack.id}`);
      setPackages((prev) => prev.filter((p) => p.id !== pack.id));
    } catch (e: any) {
      alert(e.response?.data?.message || 'O\'chirishda xatolik');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const b64 = reader.result as string;
      setImageUrlInput(b64);
      setPreviewImage(b64);
    };
    reader.readAsDataURL(file);
  };

  const saveCustomImage = async () => {
    if (!imageModalPack) return;
    try {
      await adminApi.patch(`/admin/packages/${imageModalPack.id}`, {
        imageUrl: previewImage || imageUrlInput,
      });
      setPackages((prev) =>
        prev.map((p) =>
          p.id === imageModalPack.id
            ? { ...p, imageUrl: previewImage || imageUrlInput }
            : p
        )
      );
      setImageModalPack(null);
      setImageUrlInput('');
      setPreviewImage('');
      alert('Rasm muvaffaqiyatli saqlandi!');
    } catch (e: any) {
      alert(e.response?.data?.message || 'Rasmni saqlab bo\'lmadi');
    }
  };

  const handleCreatePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPack.id || !newPack.name || newPack.price <= 0) {
      alert('Barcha maydonlarni to\'ldiring');
      return;
    }
    try {
      await adminApi.post('/admin/packages', newPack);
      setIsAddModalOpen(false);
      loadPackages();
      alert('Yangi paket qo\'shildi!');
    } catch (e: any) {
      alert(e.response?.data?.message || 'Paket qo\'shishda xatolik');
    }
  };

  const filtered = packages.filter((p) => {
    const matchesGame = selectedGame === 'all' || p.gameId === selectedGame;
    const matchesSearch =
      !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.gameTitle?.toLowerCase().includes(search.toLowerCase()) ||
      p.id.toLowerCase().includes(search.toLowerCase());
    return matchesGame && matchesSearch;
  });

  return (
    <div>
      {/* Header & Actions */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: '1.45rem', fontWeight: 900, color: C.text, margin: 0, letterSpacing: '-0.3px' }}>
            Paketlar va Narxlar Boshqaruvi
          </h1>
          <p style={{ fontSize: '0.82rem', color: C.muted, margin: '4px 0 0' }}>
            O'yinlar paketlari narxini, rasmini, mavjudligini istalgancha tahrirlang
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            onClick={() => setIsAddModalOpen(true)}
            style={{
              padding: '10px 18px',
              borderRadius: 14,
              background: 'linear-gradient(135deg, #2563eb, #3b82f6)',
              border: 'none',
              color: '#fff',
              fontSize: '0.85rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              boxShadow: '0 4px 14px rgba(37,99,235,0.4)',
            }}
          >
            <span>+</span> Yangi paket
          </button>
        </div>
      </div>

      {/* Games Filter Tabs (Horizontal Scroll iOS style) */}
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 12, marginBottom: 16 }}>
        {GAMES_LIST.map((g) => {
          const active = selectedGame === g.id;
          return (
            <button
              key={g.id}
              onClick={() => setSelectedGame(g.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                padding: '8px 14px',
                borderRadius: 20,
                background: active ? '#2563eb' : C.card,
                border: active ? '1px solid #3b82f6' : `1px solid ${C.border}`,
                color: active ? '#fff' : C.muted,
                fontWeight: active ? 800 : 600,
                fontSize: '0.8rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'all 0.15s ease',
              }}
            >
              <span>{g.icon}</span>
              <span>{g.name}</span>
            </button>
          );
        })}
      </div>

      {/* Search & Counter Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div style={{ position: 'relative', width: 'min(280px, 100%)' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔍 Paket nomi yoki ID bo'yicha..."
            style={{
              width: '100%',
              background: C.card,
              border: `1px solid ${C.border}`,
              borderRadius: 12,
              padding: '9px 14px',
              color: C.text,
              fontSize: '0.82rem',
              outline: 'none',
              boxSizing: 'border-box',
            }}
          />
        </div>
        <div style={{ fontSize: '0.8rem', color: C.muted, fontWeight: 700 }}>
          Topildi: <span style={{ color: '#fff' }}>{filtered.length} ta paket</span>
        </div>
      </div>

      {/* Packages Grid */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
          <div style={{ width: 36, height: 36, border: `3px solid ${C.border}`, borderTopColor: C.accent, borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 20, padding: 50, textAlign: 'center', color: C.muted }}>
          Paketlar topilmadi
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(320px, 100%), 1fr))', gap: 14 }}>
          {filtered.map((pack) => {
            const currentPrice = editedPrices[pack.id] !== undefined ? editedPrices[pack.id] : pack.price;
            const hasPriceChanged = editedPrices[pack.id] !== undefined && editedPrices[pack.id] !== pack.price;

            return (
              <div
                key={pack.id}
                style={{
                  background: C.card,
                  border: `1px solid ${pack.inStock ? C.border : 'rgba(239,68,68,0.25)'}`,
                  borderRadius: 18,
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  position: 'relative',
                  opacity: pack.inStock ? 1 : 0.65,
                  transition: 'all 0.2s ease',
                }}
              >
                {/* Top Row: Icon + Name + Game */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div
                    onClick={() => {
                      setImageModalPack(pack);
                      setImageUrlInput(pack.imageUrl || '');
                      setPreviewImage(pack.imageUrl || '');
                    }}
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 14,
                      background: C.cardSubtle,
                      border: `1px solid ${C.borderLight}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      overflow: 'hidden',
                      flexShrink: 0,
                      position: 'relative',
                    }}
                    title="Rasmni o'zgartirish uchun bosing"
                  >
                    {pack.imageUrl ? (
                      <img src={pack.imageUrl} alt={pack.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : pack.iconImg ? (
                      <img src={pack.iconImg} alt={pack.name} style={{ width: 32, height: 32, objectFit: 'contain' }} />
                    ) : (
                      <span style={{ fontSize: '1.4rem' }}>🎮</span>
                    )}
                    <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)', opacity: 0, transition: 'opacity 0.2s', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', color: '#fff', fontWeight: 800 }} onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')} onMouseLeave={(e) => (e.currentTarget.style.opacity = '0')}>
                      ✏️
                    </div>
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.92rem', fontWeight: 800, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {pack.name}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: C.muted, fontWeight: 600, marginTop: 2 }}>
                      {pack.gameTitle || pack.gameId} • <span style={{ opacity: 0.7 }}>{pack.id}</span>
                    </div>
                  </div>

                  {/* Stock Toggle Switch */}
                  <button
                    type="button"
                    onClick={() => toggleStock(pack)}
                    style={{
                      width: 44,
                      height: 25,
                      borderRadius: 20,
                      background: pack.inStock ? C.green : '#334155',
                      border: 'none',
                      cursor: 'pointer',
                      position: 'relative',
                      padding: 2,
                      transition: 'background 0.2s',
                    }}
                    title={pack.inStock ? 'Paket faol' : 'Paket o\'chirilgan'}
                  >
                    <div
                      style={{
                        width: 21,
                        height: 21,
                        borderRadius: '50%',
                        background: '#fff',
                        transform: pack.inStock ? 'translateX(19px)' : 'translateX(0px)',
                        transition: 'transform 0.2s',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
                      }}
                    />
                  </button>
                </div>

                {/* Price Editor Row */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: C.cardSubtle, padding: '8px 12px', borderRadius: 12 }}>
                  <span style={{ fontSize: '0.75rem', color: C.muted, fontWeight: 700 }}>Narxi:</span>
                  <input
                    type="number"
                    value={currentPrice}
                    onChange={(e) => handlePriceChange(pack.id, e.target.value)}
                    style={{
                      flex: 1,
                      background: 'transparent',
                      border: 'none',
                      color: '#fff',
                      fontSize: '0.92rem',
                      fontWeight: 800,
                      outline: 'none',
                    }}
                  />
                  <span style={{ fontSize: '0.75rem', color: C.muted, fontWeight: 600 }}>UZS</span>

                  {hasPriceChanged && (
                    <button
                      onClick={() => savePrice(pack)}
                      disabled={savingId === pack.id}
                      style={{
                        padding: '4px 10px',
                        background: C.accent,
                        border: 'none',
                        borderRadius: 8,
                        color: '#fff',
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      {savingId === pack.id ? '...' : 'Saqlash'}
                    </button>
                  )}
                </div>

                {/* Action Buttons */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4, borderTop: `1px solid ${C.borderLight}` }}>
                  <button
                    onClick={() => {
                      setImageModalPack(pack);
                      setImageUrlInput(pack.imageUrl || '');
                      setPreviewImage(pack.imageUrl || '');
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#60a5fa',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: 0,
                    }}
                  >
                    <span>🖼️</span> Rasmni almashtirish
                  </button>

                  <button
                    onClick={() => deletePack(pack)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: C.red,
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: 0,
                    }}
                  >
                    <span>🗑️</span> O'chirish
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Image Upload / Change Modal */}
      {imageModalPack && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            backdropFilter: 'blur(8px)',
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setImageModalPack(null);
          }}
        >
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 24, padding: 24, width: '100%', maxWidth: 440, margin: 'auto' }}>
            <h3 style={{ color: C.text, fontSize: '1.15rem', fontWeight: 900, margin: '0 0 4px' }}>
              Paket Rasmini Almashtirish
            </h3>
            <p style={{ color: C.muted, fontSize: '0.8rem', margin: '0 0 18px' }}>
              {imageModalPack.name} ({imageModalPack.gameTitle})
            </p>

            {/* Preview Box */}
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}>
              <div style={{ width: 100, height: 100, borderRadius: 20, background: C.cardSubtle, border: `1.5px dashed ${C.borderLight}`, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {previewImage ? (
                  <img src={previewImage} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <span style={{ color: C.muted, fontSize: '0.8rem' }}>Rasm yo'q</span>
                )}
              </div>
            </div>

            {/* File Upload Button */}
            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: '0.78rem', color: C.muted, fontWeight: 700, marginBottom: 6 }}>
                Kompyuterdan rasm yuklash:
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                style={{
                  width: '100%',
                  background: C.cardSubtle,
                  border: `1px solid ${C.border}`,
                  borderRadius: 12,
                  padding: '8px 12px',
                  color: C.text,
                  fontSize: '0.8rem',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {/* Or URL input */}
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: '0.78rem', color: C.muted, fontWeight: 700, marginBottom: 6 }}>
                Yoki to'g'ridan-to'g'ri rasm havolasi (URL):
              </label>
              <input
                type="text"
                value={imageUrlInput}
                onChange={(e) => {
                  setImageUrlInput(e.target.value);
                  setPreviewImage(e.target.value);
                }}
                placeholder="https://... yoki /games/pubg.png"
                style={{
                  width: '100%',
                  background: C.cardSubtle,
                  border: `1px solid ${C.border}`,
                  borderRadius: 12,
                  padding: '10px 14px',
                  color: C.text,
                  fontSize: '0.85rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => setImageModalPack(null)}
                style={{
                  flex: 1,
                  padding: 12,
                  background: 'transparent',
                  border: `1px solid ${C.border}`,
                  borderRadius: 12,
                  color: C.muted,
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                }}
              >
                Bekor qilish
              </button>
              <button
                onClick={saveCustomImage}
                style={{
                  flex: 2,
                  padding: 12,
                  background: 'linear-gradient(135deg, #2563eb, #3b82f6)',
                  border: 'none',
                  borderRadius: 12,
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                }}
              >
                Rasmni Saqlash
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add New Package Modal */}
      {isAddModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            backdropFilter: 'blur(8px)',
            zIndex: 100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsAddModalOpen(false);
          }}
        >
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 24, padding: 24, width: '100%', maxWidth: 460, margin: 'auto' }}>
            <h3 style={{ color: C.text, fontSize: '1.2rem', fontWeight: 900, margin: '0 0 16px' }}>
              Yangi Paket Qo'shish
            </h3>
            <form onSubmit={handleCreatePackage}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: '0.78rem', color: C.muted, fontWeight: 700, marginBottom: 5 }}>
                  O'yin tanlang:
                </label>
                <select
                  value={newPack.gameId}
                  onChange={(e) => {
                    const sel = GAMES_LIST.find((g) => g.id === e.target.value);
                    setNewPack({
                      ...newPack,
                      gameId: e.target.value as any,
                      gameTitle: sel?.name || e.target.value,
                    });
                  }}
                  style={{
                    width: '100%',
                    background: C.cardSubtle,
                    border: `1px solid ${C.border}`,
                    borderRadius: 12,
                    padding: '10px 14px',
                    color: C.text,
                    fontSize: '0.85rem',
                    outline: 'none',
                  }}
                >
                  {GAMES_LIST.filter((g) => g.id !== 'all').map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: '0.78rem', color: C.muted, fontWeight: 700, marginBottom: 5 }}>
                  Paket ID (unikal bo'lishi kerak):
                </label>
                <input
                  type="text"
                  value={newPack.id}
                  onChange={(e) => setNewPack({ ...newPack, id: e.target.value })}
                  placeholder="masalan: pubg-custom-600"
                  style={{
                    width: '100%',
                    background: C.cardSubtle,
                    border: `1px solid ${C.border}`,
                    borderRadius: 12,
                    padding: '10px 14px',
                    color: C.text,
                    fontSize: '0.85rem',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: '0.78rem', color: C.muted, fontWeight: 700, marginBottom: 5 }}>
                  Paket Nomi:
                </label>
                <input
                  type="text"
                  value={newPack.name}
                  onChange={(e) => setNewPack({ ...newPack, name: e.target.value })}
                  placeholder="masalan: 600 UC Super Pack"
                  style={{
                    width: '100%',
                    background: C.cardSubtle,
                    border: `1px solid ${C.border}`,
                    borderRadius: 12,
                    padding: '10px 14px',
                    color: C.text,
                    fontSize: '0.85rem',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: '0.78rem', color: C.muted, fontWeight: 700, marginBottom: 5 }}>
                  Narxi (UZS):
                </label>
                <input
                  type="number"
                  value={newPack.price}
                  onChange={(e) => setNewPack({ ...newPack, price: Number(e.target.value) })}
                  placeholder="masalan: 95000"
                  style={{
                    width: '100%',
                    background: C.cardSubtle,
                    border: `1px solid ${C.border}`,
                    borderRadius: 12,
                    padding: '10px 14px',
                    color: C.text,
                    fontSize: '0.85rem',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  style={{
                    flex: 1,
                    padding: 12,
                    background: 'transparent',
                    border: `1px solid ${C.border}`,
                    borderRadius: 12,
                    color: C.muted,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  style={{
                    flex: 2,
                    padding: 12,
                    background: 'linear-gradient(135deg, #2563eb, #3b82f6)',
                    border: 'none',
                    borderRadius: 12,
                    color: '#fff',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  Paketni Qo'shish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPackagesPage;
