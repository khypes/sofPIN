import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Inbox, Info, Loader2, Search } from 'lucide-react';
import './admin.css';

/* ───────── Formatlar ───────── */
export const fmtMoney = (n: number | string | null | undefined) =>
  `${Math.round(Number(n || 0)).toLocaleString('ru-RU').replace(/ /g, ' ')} so'm`;

export const fmtShort = (n: number) => {
  const v = Math.abs(n);
  if (v >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')} mln`;
  if (v >= 1_000) return `${Math.round(n / 1_000)} ming`;
  return String(Math.round(n));
};

export const fmtDate = (d: string | Date) => {
  const date = new Date(d);
  return date.toLocaleString('uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const timeAgo = (d: string | Date) => {
  const s = Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 1000));
  if (s < 60) return 'hozir';
  if (s < 3600) return `${Math.floor(s / 60)} daq oldin`;
  if (s < 86400) return `${Math.floor(s / 3600)} soat oldin`;
  return `${Math.floor(s / 86400)} kun oldin`;
};

/* ───────── Statuslar ───────── */
type Tone = 'blue' | 'green' | 'amber' | 'red' | 'violet' | 'sky' | 'gray';

const STATUS: Record<string, { label: string; tone: Tone }> = {
  ADMIN_REVIEW: { label: 'Kutilmoqda', tone: 'amber' },
  PENDING_PAYMENT: { label: "To'lov kutilmoqda", tone: 'amber' },
  ESCROW_HELD: { label: 'Jarayonda', tone: 'sky' },
  CREDENTIALS_SENT: { label: 'Yuborildi', tone: 'blue' },
  BUYER_CONFIRMED: { label: 'Tasdiqlandi', tone: 'green' },
  COMPLETED: { label: 'Bajarildi', tone: 'green' },
  DISPUTED: { label: 'Nizo', tone: 'red' },
  CANCELLED: { label: 'Bekor qilindi', tone: 'gray' },
  REJECTED: { label: 'Rad etildi', tone: 'red' },
  REFUNDED: { label: 'Qaytarildi', tone: 'violet' },
  PENDING: { label: 'Kutilmoqda', tone: 'amber' },
  APPROVED: { label: 'Tasdiqlandi', tone: 'green' },
};

export const statusLabel = (s: string) => STATUS[s]?.label || s;

export const StatusChip: React.FC<{ status: string }> = ({ status }) => {
  const st = STATUS[status] || { label: status, tone: 'gray' as Tone };
  return <span className={`adm-chip tone-${st.tone}`}>{st.label}</span>;
};

/* ───────── Asosiy bloklar ───────── */
export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="adm-head">
    <div style={{ minWidth: 0 }}>
      <h1 className="adm-h1">{title}</h1>
      {subtitle && <p className="adm-sub">{subtitle}</p>}
    </div>
    {actions && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{actions}</div>}
  </div>
);

export const Card: React.FC<{
  children: React.ReactNode;
  pad?: boolean;
  className?: string;
  style?: React.CSSProperties;
}> = ({ children, pad, className = '', style }) => (
  <div className={`adm-card ${pad ? 'adm-card-pad' : ''} ${className}`} style={style}>
    {children}
  </div>
);

export const StatCard: React.FC<{
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  tone?: Tone;
  hint?: string;
  onClick?: () => void;
}> = ({ label, value, icon, tone = 'blue', hint, onClick }) => {
  const inner = (
    <>
      <div className="ico">{icon}</div>
      <div className="lbl">{label}</div>
      <div className="val">{value}</div>
      {hint && <div className="hint">{hint}</div>}
    </>
  );
  const cls = `adm-card adm-stat tone-${tone}`;
  return onClick ? (
    <button type="button" className={cls} onClick={onClick}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  );
};

export const Btn: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'default' | 'primary' | 'success' | 'danger' | 'ghost';
    size?: 'md' | 'sm';
    icon?: boolean;
    loading?: boolean;
  }
> = ({ variant = 'default', size = 'md', icon, loading, children, className = '', disabled, ...rest }) => (
  <button
    type="button"
    {...rest}
    disabled={disabled || loading}
    className={`adm-btn ${variant !== 'default' ? variant : ''} ${size === 'sm' ? 'sm' : ''} ${icon ? 'icon' : ''} ${className}`}
  >
    {loading ? <Loader2 size={15} className="adm-spin" /> : children}
  </button>
);

export const SearchBox: React.FC<{
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}> = ({ value, onChange, placeholder }) => (
  <div className="adm-search">
    <Search size={16} />
    <input
      className="adm-input"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder || 'Qidirish...'}
      inputMode="search"
    />
  </div>
);

export const Segmented: React.FC<{
  options: { value: string; label: string; count?: number }[];
  value: string;
  onChange: (v: string) => void;
}> = ({ options, value, onChange }) => (
  <div className="adm-seg" role="tablist">
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        role="tab"
        aria-selected={value === o.value}
        className={value === o.value ? 'on' : ''}
        onClick={() => onChange(o.value)}
      >
        {o.label}
        {o.count !== undefined && o.count > 0 && <em>{o.count}</em>}
      </button>
    ))}
  </div>
);

export const Skeleton: React.FC<{ h?: number; w?: string | number; style?: React.CSSProperties }> = ({
  h = 16,
  w = '100%',
  style,
}) => <div className="adm-skel" style={{ height: h, width: w, ...style }} />;

export const ListSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <Card>
    <div className="adm-list">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="adm-row">
          <div className="main" style={{ display: 'grid', gap: 8 }}>
            <Skeleton h={16} w="45%" />
            <Skeleton h={12} w="70%" />
          </div>
          <Skeleton h={34} w={110} />
        </div>
      ))}
    </div>
  </Card>
);

export const EmptyState: React.FC<{ title: string; text?: string; icon?: React.ReactNode }> = ({
  title,
  text,
  icon,
}) => (
  <div className="adm-empty">
    <div className="ico">{icon || <Inbox size={24} />}</div>
    <b>{title}</b>
    {text && <span style={{ fontSize: '0.82rem' }}>{text}</span>}
  </div>
);

export const Pager: React.FC<{
  page: number;
  totalPages: number;
  onChange: (p: number) => void;
}> = ({ page, totalPages, onChange }) =>
  totalPages > 1 ? (
    <div className="adm-pager">
      <Btn icon disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Oldingi">
        <ChevronLeft size={18} />
      </Btn>
      <span>
        {page} / {totalPages}
      </span>
      <Btn icon disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label="Keyingi">
        <ChevronRight size={18} />
      </Btn>
    </div>
  ) : null;

/* ───────── Sheet / tasdiqlash ───────── */
export const Sheet: React.FC<{
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="adm-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
    >
      <div className="adm-sheet">
        <div className="grab" />
        {title && (
          <h3 style={{ margin: '0 0 12px', fontSize: '1.05rem', fontWeight: 900 }}>{title}</h3>
        )}
        {children}
      </div>
    </div>
  );
};

export interface ConfirmState {
  title: string;
  text?: string;
  confirmLabel: string;
  danger?: boolean;
  run: () => Promise<void>;
}

export const ConfirmSheet: React.FC<{ state: ConfirmState | null; onClose: () => void }> = ({
  state,
  onClose,
}) => {
  const [busy, setBusy] = useState(false);
  if (!state) return null;
  const go = async () => {
    setBusy(true);
    try {
      await state.run();
    } finally {
      setBusy(false);
      onClose();
    }
  };
  return (
    <Sheet open onClose={() => !busy && onClose()} title={state.title}>
      {state.text && (
        <p style={{ color: 'var(--muted)', fontSize: '0.88rem', lineHeight: 1.5, margin: '0 0 16px' }}>
          {state.text}
        </p>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <Btn onClick={onClose} disabled={busy}>
          Bekor qilish
        </Btn>
        <Btn variant={state.danger ? 'danger' : 'success'} loading={busy} onClick={go}>
          {state.confirmLabel}
        </Btn>
      </div>
    </Sheet>
  );
};

/* ───────── Toast ───────── */
type ToastKind = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  kind: ToastKind;
  text: string;
}
const ToastCtx = createContext<(text: string, kind?: ToastKind) => void>(() => {});
export const useAdminToast = () => useContext(ToastCtx);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<ToastItem[]>([]);
  const idRef = useRef(0);
  const push = useCallback((text: string, kind: ToastKind = 'success') => {
    const id = ++idRef.current;
    setItems((l) => [...l.slice(-2), { id, kind, text }]);
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="adm-toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`adm-toast tone-${t.kind === 'success' ? 'green' : t.kind === 'error' ? 'red' : 'sky'}`}>
            {t.kind === 'success' ? <CheckCircle2 size={18} /> : t.kind === 'error' ? <AlertCircle size={18} /> : <Info size={18} />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
};

/** Server xatosidan o'qiladigan matn olish */
export const errText = (e: any, fallback = 'Xatolik yuz berdi') => {
  const m = e?.response?.data?.message;
  return Array.isArray(m) ? m.join(', ') : m || fallback;
};

/* ───────── Grafik ───────── */
export const MiniBars: React.FC<{
  data: { label: string; value: number; title?: string }[];
}> = ({ data }) => {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="adm-bars">
      {data.map((d, i) => (
        <div key={i} className={`adm-bar ${i === data.length - 1 ? 'today' : ''}`} title={d.title}>
          <i style={{ height: `calc((100% - 22px) * ${Math.max(0.03, d.value / max)})` }} />
          <span>{d.label}</span>
        </div>
      ))}
    </div>
  );
};
