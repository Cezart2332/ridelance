import { useCallback, useEffect, useMemo, useState } from 'react';
import { LuArrowLeft, LuChevronLeft, LuChevronRight, LuCircleCheck, LuClock, LuMapPin, LuCalendarClock } from 'react-icons/lu';

import { Badge, Button, Field, IconButton, Input, Note, Spinner, Textarea, cx } from '../dashboard/pfa-ui';
import { ROMANIAN_MONTHS } from '../../utils/monthLabels';
import { getErrorMessage } from '../../utils/errorHandler';
import {
  officeService,
  type OfficeDayAvailability,
  type OfficeDaySlots,
} from '../../services/office.service';

const WEEKDAYS = ['Lu', 'Ma', 'Mi', 'Jo', 'Vi', 'Sâ', 'Du'];

export const OFFICE_ADDRESS = 'Biroul RIDElance, București';
const VISIT_MINUTES = 30;

function toDateKey(year: number, monthIndex: number, day: number) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatSelectedDate(dateKey: string) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return `${d} ${ROMANIAN_MONTHS[m - 1]} ${y}`;
}

interface OfficeBookingCalendarProps {
  /** Prefill for logged-in users (PFA dashboard). */
  defaultName?: string;
  defaultEmail?: string;
  defaultPhone?: string;
  /** Compact paddings for embedding inside dashboard tabs. */
  compact?: boolean;
  /** Single-column layout without the info panel, for narrow containers (e.g. contact page). */
  embedded?: boolean;
}

export function OfficeBookingCalendar({
  defaultName = '',
  defaultEmail = '',
  defaultPhone = '',
  compact = false,
  embedded = false,
}: OfficeBookingCalendarProps) {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0-based
  const [availability, setAvailability] = useState<Map<string, OfficeDayAvailability>>(new Map());
  const [availabilityLoading, setAvailabilityLoading] = useState(true);

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [daySlots, setDaySlots] = useState<OfficeDaySlots | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);

  const [step, setStep] = useState<'pick' | 'form' | 'done'>('pick');
  const [fullName, setFullName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [phone, setPhone] = useState(defaultPhone);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // NB: no synchronous setState here — this runs inside an effect.
  const loadAvailability = useCallback((year: number, monthIndex: number) => {
    officeService
      .getAvailability(year, monthIndex + 1)
      .then((data) => {
        setAvailability(new Map(data.days.map((d) => [d.date, d])));
      })
      .catch(() => setAvailability(new Map()))
      .finally(() => setAvailabilityLoading(false));
  }, []);

  useEffect(() => {
    loadAvailability(viewYear, viewMonth);
  }, [loadAvailability, viewYear, viewMonth]);

  const handleSelectDay = (dateKey: string) => {
    setSelectedDate(dateKey);
    setSelectedTime(null);
    setError(null);
    setSlotsLoading(true);
    officeService
      .getDaySlots(dateKey)
      .then(setDaySlots)
      .catch((err) => setError(getErrorMessage(err, 'Nu am putut încărca orele disponibile.')))
      .finally(() => setSlotsLoading(false));
  };

  const handlePrevMonth = () => {
    const prev = new Date(viewYear, viewMonth - 1, 1);
    const startOfCurrentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    if (prev < startOfCurrentMonth) return;
    setAvailabilityLoading(true);
    setViewYear(prev.getFullYear());
    setViewMonth(prev.getMonth());
    setSelectedDate(null);
    setDaySlots(null);
  };

  const handleNextMonth = () => {
    const next = new Date(viewYear, viewMonth + 1, 1);
    setAvailabilityLoading(true);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
    setSelectedDate(null);
    setDaySlots(null);
  };

  const handleSubmit = async () => {
    if (!selectedDate || !selectedTime) return;
    if (!fullName.trim() || !email.trim() || !phone.trim()) {
      setError('Completează numele, emailul și numărul de telefon.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await officeService.bookVisit({
        date: selectedDate,
        time: selectedTime,
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        reason: reason.trim(),
      });
      setStep('done');
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut înregistra programarea. Încearcă din nou.'));
      // The slot may have just been taken — refresh the day.
      if (selectedDate) handleSelectDay(selectedDate);
      setStep('pick');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAll = () => {
    setStep('pick');
    setSelectedDate(null);
    setSelectedTime(null);
    setDaySlots(null);
    setReason('');
    setError(null);
    loadAvailability(viewYear, viewMonth);
  };

  // ── Month grid (Monday-first) ──
  const weeks = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const leadingBlanks = (firstDay.getDay() + 6) % 7; // Monday = 0
    const cells: (number | null)[] = [
      ...Array.from({ length: leadingBlanks }, () => null),
      ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ];
    while (cells.length % 7 !== 0) cells.push(null);
    const rows: (number | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return rows;
  }, [viewYear, viewMonth]);

  const freeSlotTimes = (daySlots?.slots ?? []).filter((s) => s.status === 'free');

  // ── Success state ──
  if (step === 'done' && selectedDate && selectedTime) {
    return (
      <div className="p-office p-office--done">
        <LuCircleCheck aria-hidden className="p-office__ok" />
        <h3 className="p-office__title">Programare confirmată</h3>
        <p className="p-muted">
          Te așteptăm {formatSelectedDate(selectedDate)}, la ora {selectedTime}, la {OFFICE_ADDRESS}. Ți-am rezervat {VISIT_MINUTES} de minute.
        </p>
        <Button variant="secondary" onClick={resetAll}>
          Fă o altă programare
        </Button>
      </div>
    );
  }

  const chosen = selectedDate && selectedTime && (
    <div className="p-office__chosen">
      <span>Intervalul ales</span>
      <strong>
        {formatSelectedDate(selectedDate)} · {selectedTime}
      </strong>
    </div>
  );

  return (
    <div className={cx('p-office', embedded && 'p-office--embedded', compact && 'p-office--compact', step === 'form' && 'p-office--form')}>
      {/* ── Info panel ── */}
      {!embedded && (
        <div className="p-office__pane p-office__info">
          <Badge tone="accent">Vizită la birou</Badge>
          <h3 className="p-office__title">Programează o vizită la biroul RIDElance</h3>
          <p className="p-small p-muted">Alege ziua și ora care ți se potrivesc, iar un coleg te va aștepta la birou.</p>
          <ul className="p-office__facts">
            <li>
              <LuClock aria-hidden />
              {VISIT_MINUTES} de minute
            </li>
            <li>
              <LuMapPin aria-hidden />
              {OFFICE_ADDRESS}
            </li>
            <li>
              <LuCalendarClock aria-hidden />
              <span>
                Luni – Vineri, 09:00 – 17:00
                <small>Intervale din 30 în 30 de minute</small>
              </span>
            </li>
          </ul>
          {step === 'form' && chosen}
        </div>
      )}

      {step === 'form' ? (
        /* ── Booking form ── */
        <div className="p-office__pane">
          <div className="p-row" style={{ marginBottom: 16 }}>
            <IconButton
              icon={LuArrowLeft}
              label="Înapoi la calendar"
              size="sm"
              onClick={() => {
                setStep('pick');
                setError(null);
              }}
            />
            <strong>Datele tale</strong>
          </div>
          {embedded && chosen}
          <form
            className="p-stack"
            style={{ maxWidth: 460 }}
            onSubmit={(e) => {
              e.preventDefault();
              void handleSubmit();
            }}
          >
            <Field label="Nume și prenume" htmlFor="office-name">
              <Input id="office-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required autoComplete="name" />
            </Field>
            <Field label="Email" htmlFor="office-email">
              <Input id="office-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </Field>
            <Field label="Număr de telefon" htmlFor="office-phone">
              <Input id="office-phone" value={phone} onChange={(e) => setPhone(e.target.value)} required autoComplete="tel" />
            </Field>
            <Field label="Motivul programării" htmlFor="office-reason">
              <Textarea id="office-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="Scrie pe scurt cu ce te putem ajuta…" />
            </Field>
            {error && <Note tone="neg">{error}</Note>}
            <Button type="submit" variant="primary" size="lg" loading={submitting}>
              {submitting ? 'Se trimite…' : 'Confirmă programarea'}
            </Button>
          </form>
        </div>
      ) : (
        <>
          {/* ── Month calendar ── */}
          <div className="p-office__pane p-office__cal">
            <div className="p-row p-row--between" style={{ marginBottom: 14 }}>
              <strong>
                {ROMANIAN_MONTHS[viewMonth]} {viewYear}
              </strong>
              <div className="p-row" style={{ gap: 4 }}>
                <IconButton icon={LuChevronLeft} size="sm" label="Luna anterioară" onClick={handlePrevMonth} />
                <IconButton icon={LuChevronRight} size="sm" label="Luna următoare" onClick={handleNextMonth} />
              </div>
            </div>

            <div className="p-office__week p-office__weekdays">
              {WEEKDAYS.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>

            {availabilityLoading ? (
              <div className="p-office__wait">
                <Spinner />
              </div>
            ) : (
              <div className="p-stack p-stack--xs">
                {weeks.map((week, wi) => (
                  <div key={wi} className="p-office__week">
                    {week.map((day, di) => {
                      if (day === null) return <span key={di} />;
                      const dateKey = toDateKey(viewYear, viewMonth, day);
                      const info = availability.get(dateKey);
                      const status = info?.status ?? 'closed';
                      const selectable = status === 'available';
                      const isSelected = selectedDate === dateKey;
                      return (
                        <button
                          key={di}
                          type="button"
                          onClick={() => selectable && handleSelectDay(dateKey)}
                          disabled={!selectable}
                          title={
                            status === 'available'
                              ? `${info?.freeSlots} intervale libere`
                              : status === 'full'
                                ? 'Zi ocupată complet'
                                : status === 'past'
                                  ? undefined
                                  : 'Biroul este închis'
                          }
                          className={cx('p-office__day', `is-${status}`, isSelected && 'is-selected')}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}

            <div className="p-office__legend">
              <span className="is-available">Zile libere</span>
              <span className="is-full">Ocupat complet</span>
              <span className="is-closed">Închis</span>
            </div>
          </div>

          {/* ── Slots ── */}
          <div className="p-office__pane p-office__slots">
            {!selectedDate ? (
              <p className="p-office__hint">Alege o zi din calendar ca să vezi orele disponibile.</p>
            ) : slotsLoading ? (
              <div className="p-office__wait">
                <Spinner />
              </div>
            ) : (
              <>
                <strong>{formatSelectedDate(selectedDate)}</strong>
                {daySlots?.openTime && (
                  <p className="p-small p-muted" style={{ margin: '2px 0 12px' }}>
                    Program: {daySlots.openTime} – {daySlots.closeTime}
                  </p>
                )}
                {error && <Note tone="neg">{error}</Note>}
                {freeSlotTimes.length === 0 ? (
                  <p className="p-small p-muted">Nu mai sunt intervale libere în această zi.</p>
                ) : (
                  <div className="p-office__times">
                    {freeSlotTimes.map((slot) => (
                      <Button
                        key={slot.time}
                        variant={selectedTime === slot.time ? 'primary' : 'secondary'}
                        onClick={() => {
                          setSelectedTime(slot.time);
                          setStep('form');
                          setError(null);
                        }}
                      >
                        {slot.time}
                      </Button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
