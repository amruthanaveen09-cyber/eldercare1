import { useState } from 'react';
import api, { errorMessage } from '../services/api';
import { Modal, Field } from './UI';

/** Add / edit an emergency contact (family member) of a resident. */
export default function ContactForm({ residentId, contact, onSaved, onCancel }) {
  const [form, setForm] = useState({
    name: contact?.name || '', relationship: contact?.relationship || '', phone: contact?.phone || '',
    alternatePhone: contact?.alternatePhone || '', primaryContact: contact?.primaryContact || false,
  });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function submit(e) {
    e.preventDefault();
    try {
      const body = { ...form, alternatePhone: form.alternatePhone || null };
      const { data } = contact ? await api.put(`/emergency-contacts/${contact.id}`, body) : await api.post(`/residents/${residentId}/contacts`, body);
      onSaved(data);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <Modal title={contact ? 'Edit emergency contact' : 'Add emergency contact'} onClose={onCancel}
      footer={<><button className="btn btn-light" onClick={onCancel}>Cancel</button><button className="btn btn-primary" form="contact-form">Save</button></>}>
      <form id="contact-form" className="form-grid" onSubmit={submit}>
        <Field label="Name" required><input value={form.name} onChange={set('name')} required maxLength={100} /></Field>
        <Field label="Relationship"><input value={form.relationship} onChange={set('relationship')} maxLength={50} placeholder="Son, daughter, guardian…" /></Field>
        <Field label="Phone" required><input value={form.phone} onChange={set('phone')} required maxLength={20} /></Field>
        <Field label="Alternate phone"><input value={form.alternatePhone} onChange={set('alternatePhone')} maxLength={20} /></Field>
        <label className="check field-full"><input type="checkbox" checked={form.primaryContact} onChange={set('primaryContact')} /> Primary contact</label>
        {error && <div className="alert alert-error field-full">{error}</div>}
      </form>
    </Modal>
  );
}
