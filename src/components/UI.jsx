import { useEffect } from 'react';
import { X, AlertTriangle, Loader2, Inbox } from 'lucide-react';
import { initials, label } from '../services/format';

/** Small reusable building blocks used by every page. */

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      <div className="page-actions">{children}</div>
    </div>
  );
}

export function StatCard({ icon: Icon, label: text, value, tone = 'navy', hint, onClick }) {
  return (
    <div className={`stat-card tone-${tone} ${onClick ? 'clickable' : ''}`} onClick={onClick}>
      <div className="stat-icon">{Icon && <Icon size={24} />}</div>
      <div>
        <div className="stat-value">{value ?? '—'}</div>
        <div className="stat-label">{text}</div>
        {hint && <div className="stat-hint">{hint}</div>}
      </div>
    </div>
  );
}

const STATUS_TONE = {
  PENDING: 'amber', GIVEN: 'green', MISSED: 'red', SKIPPED: 'grey',
  REPORTED: 'red', ACKNOWLEDGED: 'amber', UNDER_REVIEW: 'blue', RESOLVED: 'green',
  AVAILABLE: 'green', ON_CALL: 'blue', UNAVAILABLE: 'red', ON_LEAVE: 'grey',
  ACTIVE: 'green', INACTIVE: 'grey', DISCONTINUED: 'grey', COMPLETED: 'blue',
};

export function StatusBadge({ status }) {
  return <span className={`badge badge-${STATUS_TONE[status] || 'grey'}`}>{label(status)}</span>;
}

export function Avatar({ name, src, size = 40 }) {
  if (src) return <img className="avatar" src={src} alt={name} style={{ width: size, height: size }} />;
  return <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38 }}>{initials(name)}</span>;
}

export function Loading({ text = 'Loading…' }) {
  return <div className="loading"><Loader2 className="spin" size={20} /> {text}</div>;
}

export function ErrorBox({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="alert alert-error">
      <AlertTriangle size={18} /> <span>{message}</span>
      {onRetry && <button className="btn btn-sm btn-light" onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function Empty({ text = 'Nothing to show yet.' }) {
  return <div className="empty"><Inbox size={28} /><span>{text}</span></div>;
}

export function Modal({ title, onClose, children, footer, wide, tone }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal ${wide ? 'modal-wide' : ''} ${tone ? `modal-${tone}` : ''}`} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h2>{title}</h2>
          {onClose && <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>}
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

/** Asks "are you sure?" before a delete or another important action. */
export function ConfirmDialog({ title, message, confirmText = 'Confirm', danger, busy, onConfirm, onCancel }) {
  return (
    <Modal title={title} onClose={onCancel}
      footer={<>
        <button className="btn btn-light" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
          {busy ? 'Please wait…' : confirmText}
        </button>
      </>}>
      <p>{message}</p>
    </Modal>
  );
}

/** A labelled form field. */
export function Field({ label: text, required, children, hint, full }) {
  return (
    <label className={`field ${full ? 'field-full' : ''}`}>
      <span className="field-label">{text}{required && <em> *</em>}</span>
      {children}
      {hint && <small className="muted">{hint}</small>}
    </label>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={value === t.value}
          className={`tab ${value === t.value ? 'active' : ''}`} onClick={() => onChange(t.value)}>
          {t.label}{t.count !== undefined && <span className="tab-count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
