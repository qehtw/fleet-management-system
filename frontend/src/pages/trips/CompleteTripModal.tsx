import { FormEvent, useState } from 'react';
import { api } from '../../api/client';
import { Trip } from '../../api/types';
import { ErrorBox, Field, Modal } from '../../components/ui';
import { useSubmit } from '../../hooks/useSubmit';
import { fmtKm, vehicleName } from '../../utils/format';

export function CompleteTripModal({ trip, onClose, onSaved }: { trip: Trip; onClose: () => void; onSaved: () => void }) {
  const start = trip.startMileage ?? 0;
  const [endMileage, setEndMileage] = useState(String(start));
  const [notes, setNotes] = useState('');
  const { busy, error, run } = useSubmit();
  const distance = Number(endMileage) - start;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await run(() =>
      api(`/trips/${trip._id}/complete`, { method: 'POST', body: { endMileage: Number(endMileage), ...(notes ? { notes } : {}) } }),
    );
    if (ok) onSaved();
  };

  return (
    <Modal
      title="Завершення поїздки"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Скасувати
          </button>
          <button className="btn btn-success" form="complete-trip" disabled={busy || distance < 0}>
            Завершити
          </button>
        </>
      }
    >
      <ErrorBox message={error} />
      <p className="muted" style={{ marginBottom: 12 }}>
        {vehicleName(trip.vehicle)} · {trip.routeFrom} → {trip.routeTo}
      </p>
      <form id="complete-trip" className="stack" onSubmit={submit}>
        <Field label="Показник одометра після повернення, км" hint={`На початку поїздки: ${fmtKm(start)}${distance > 0 ? ` · пройдено ${fmtKm(distance)}` : ''}`}>
          <input type="number" min={start} value={endMileage} onChange={(e) => setEndMileage(e.target.value)} required autoFocus />
        </Field>
        <Field label="Примітки">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}
