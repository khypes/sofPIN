import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CreditCard, Save } from 'lucide-react';
import { Btn, Card, PageHeader, Skeleton, errText, fmtDate, useAdminToast } from './ui';

interface Props {
  adminApi: any;
}

const groupCard = (v: string) =>
  v
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(.{4})/g, '$1 ')
    .trim();

const AdminSettingsPage: React.FC<Props> = ({ adminApi }) => {
  const toast = useAdminToast();
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [current, setCurrent] = useState<any>(null);
  const [number, setNumber] = useState('');
  const [holder, setHolder] = useState('');
  const [bank, setBank] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await adminApi.get('/admin/settings/card');
      const c = res.data || null;
      setCurrent(c);
      setNumber(c?.cardNumber || '');
      setHolder(c?.cardHolder || '');
      setBank(c?.bankName || '');
    } catch (e) {
      toast(errText(e, "Sozlamalarni yuklab bo'lmadi"), 'error');
    } finally {
      setLoaded(true);
    }
  }, [adminApi, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const digits = number.replace(/\D/g, '');
  const valid = digits.length === 16 && holder.trim().length >= 2;
  const changed =
    groupCard(number) !== (current?.cardNumber || '') ||
    holder.trim() !== (current?.cardHolder || '') ||
    bank.trim() !== (current?.bankName || '');

  const save = async () => {
    if (!valid) return;
    setSaving(true);
    try {
      const res = await adminApi.put('/admin/settings/card', {
        cardNumber: digits,
        cardHolder: holder.trim(),
        bankName: bank.trim() || undefined,
      });
      setCurrent(res.data);
      toast("Karta yangilandi. Endi to'lovlar yangi kartaga qabul qilinadi");
    } catch (e) {
      toast(errText(e, "Saqlab bo'lmadi"), 'error');
    } finally {
      setSaving(false);
    }
  };

  const shownNumber = groupCard(number) || '0000 0000 0000 0000';

  return (
    <div style={{ maxWidth: 640 }}>
      <PageHeader title="Sozlamalar" subtitle="Hamyon to'ldirish uchun to'lov kartasi" />

      {!loaded ? (
        <Skeleton h={320} style={{ borderRadius: 18 }} />
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          {/* Karta ko'rinishi */}
          <div
            style={{
              borderRadius: 22,
              padding: '22px 22px 18px',
              color: '#fff',
              background: 'linear-gradient(135deg, #2b49d8 0%, #7c5cff 60%, #a855f7 100%)',
              boxShadow: '0 14px 40px rgba(59,111,255,0.35)',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <div style={{ position: 'absolute', right: -40, top: -40, width: 160, height: 160, borderRadius: '50%', background: 'rgba(255,255,255,0.1)' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative' }}>
              <span style={{ fontWeight: 800, fontSize: '0.85rem', opacity: 0.9 }}>{bank.trim() || 'Uzcard / Humo'}</span>
              <CreditCard size={22} />
            </div>
            <div style={{ fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: 'clamp(1.1rem, 5vw, 1.5rem)', letterSpacing: '0.08em', margin: '26px 0 18px', position: 'relative' }}>
              {shownNumber}
            </div>
            <div style={{ fontSize: '0.72rem', opacity: 0.75 }}>Karta egasi</div>
            <div style={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {holder.trim() || 'ISM FAMILIYA'}
            </div>
          </div>

          <Card pad>
            <div style={{ display: 'grid', gap: 14 }}>
              <label style={{ display: 'grid', gap: 6 }}>
                <span style={{ color: 'var(--muted)', fontSize: '0.78rem', fontWeight: 700 }}>Karta raqami (16 xona)</span>
                <input
                  className="adm-input"
                  value={number}
                  onChange={(e) => setNumber(groupCard(e.target.value))}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="8600 0000 0000 0000"
                />
              </label>
              <label style={{ display: 'grid', gap: 6 }}>
                <span style={{ color: 'var(--muted)', fontSize: '0.78rem', fontWeight: 700 }}>Karta egasi</span>
                <input
                  className="adm-input"
                  value={holder}
                  onChange={(e) => setHolder(e.target.value.slice(0, 40))}
                  autoComplete="off"
                  placeholder="ISM FAMILIYA"
                />
              </label>
              <label style={{ display: 'grid', gap: 6 }}>
                <span style={{ color: 'var(--muted)', fontSize: '0.78rem', fontWeight: 700 }}>Bank nomi (ixtiyoriy)</span>
                <input
                  className="adm-input"
                  value={bank}
                  onChange={(e) => setBank(e.target.value.slice(0, 30))}
                  autoComplete="off"
                  placeholder="Masalan: Uzcard, Humo, Kapitalbank"
                />
              </label>

              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  padding: 12,
                  borderRadius: 14,
                  background: 'rgba(245,158,11,0.08)',
                  border: '1px solid rgba(245,158,11,0.3)',
                  color: '#fcd34d',
                  fontSize: '0.78rem',
                  lineHeight: 1.45,
                }}
              >
                <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>
                  Karta almashgach foydalanuvchilar yangi kartaga to'laydi. Eski kartaga o'tkazilgan, lekin hali
                  tasdiqlanmagan to'lovlarni "To'lovlar" bo'limida alohida tekshiring.
                </span>
              </div>

              <Btn variant="primary" loading={saving} disabled={!valid || !changed} onClick={save} style={{ height: 46 }}>
                <Save size={16} /> Saqlash
              </Btn>
              {current?.updatedAt && (
                <div style={{ color: 'var(--muted)', fontSize: '0.74rem' }}>
                  Oxirgi o'zgarish: {fmtDate(current.updatedAt)}
                </div>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

export default AdminSettingsPage;
