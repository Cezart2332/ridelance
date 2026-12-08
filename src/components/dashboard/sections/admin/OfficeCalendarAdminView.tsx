import { useCallback, useEffect, useMemo, useState } from 'react';
import { LuBan, LuCalendarX, LuChevronLeft, LuChevronRight, LuLockOpen, LuTrash2 } from 'react-icons/lu';

import { Badge, Button, IconButton, Loading, Note, Select, Switch, Tabs, cx, useToast, type Tone } from '../../pfa-ui';
import { ROMANIAN_MONTHS } from '../../../../utils/monthLabels';
import { getErrorMessage } from '../../../../utils/errorHandler';
import {
  officeService,
  type OfficeAppointment,
  type OfficeDayAvailability,
  type OfficeDaySlots,
  type OfficeScheduleDay,
} from '../../../../services/office.service';

const WEEKDAYS_SHORT = ['Lu', 'Ma', 'Mi', 'Jo', 'Vi', 'Sâ', 'Du'];
const WEEKDAYS_FULL = ['Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă', 'Duminică'];
/** Maps Monday-first UI order to .NET DayOfWeek values (0 = Sunday). */
const DOTNET_DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

const HOUR_OPTIONS = Array.from({ length: 29 }, (_, i) => {
  const minutes = 7 * 60 + i * 30; // 07:00 – 21:00
  const h = String(Math.floor(minutes / 60)).padStart(2, '0');
  const m = String(minutes % 60).padStart(2, '0');
  return `${h}:${m}`;
});

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatDateRo(dateKey: string) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return `${d} ${ROMANIAN_MONTHS[m - 1]} ${y}`;
}

const SLOT_STYLES: Record<string, { label: string; tone: Tone }> = {
  free: { label: 'Liber', tone: 'pos' },
  booked: { label: 'Rezervat', tone: 'accent' },
  blocked: { label: 'Blocat', tone: 'neg' },
  past: { label: 'Trecut', tone: 'neutral' },
};

type TabId = 'calendar' | 'programari' | 'program';

const HOURS = HOUR_OPTIONS.map((h) => ({ value: h, label: h }));

export function OfficeCalendarAdminView() {
  const [activeTab, setActiveTab] = useState<TabId>('calendar');
  const toast = useToast();
  const notify = useCallback(
    (message: string, severity: 'success' | 'error' = 'success') => toast(message, severity),
    [toast],
  );

  // ── Day management state ──
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [availability, setAvailability] = useState<Map<string, OfficeDayAvailability>>(new Map());
  const [selectedDate, setSelectedDate] = useState<string>(todayKey());
  const [day, setDay] = useState<OfficeDaySlots | null>(null);
  const [dayLoading, setDayLoading] = useState(true);

  // ── Appointments list state ──
  const [appointments, setAppointments] = useState<OfficeAppointment[]>([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState(true);

  // ── Schedule editor state ──
  const [schedule, setSchedule] = useState<OfficeScheduleDay[]>([]);
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [scheduleSaving, setScheduleSaving] = useState(false);

  const loadAvailability = useCallback((year: number, monthIndex: number) => {
    officeService
      .getAvailability(year, monthIndex + 1)
      .then((data) => setAvailability(new Map(data.days.map((d) => [d.date, d]))))
      .catch(() => setAvailability(new Map()));
  }, []);

  // NB: no synchronous setState in the two loaders below — they run inside effects.
  const loadDay = useCallback((dateKey: string) => {
    officeService
      .getAdminDay(dateKey)
      .then(setDay)
      .catch((err) => notify(getErrorMessage(err, 'Nu am putut încărca ziua.'), 'error'))
      .finally(() => setDayLoading(false));
  }, [notify]);

  const loadAppointments = useCallback(() => {
    officeService
      .getAppointments(todayKey())
      .then(setAppointments)
      .catch(() => setAppointments([]))
      .finally(() => setAppointmentsLoading(false));
  }, []);

  useEffect(() => {
    loadAvailability(viewYear, viewMonth);
  }, [loadAvailability, viewYear, viewMonth]);

  useEffect(() => {
    loadDay(selectedDate);
  }, [loadDay, selectedDate]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  useEffect(() => {
    officeService
      .getSchedule()
      .then(setSchedule)
      .catch(() => notify('Nu am putut încărca programul.', 'error'))
      .finally(() => setScheduleLoading(false));
  }, [notify]);

  const refreshDayAndMonth = () => {
    loadDay(selectedDate);
    loadAvailability(viewYear, viewMonth);
    loadAppointments();
  };

  // ── Actions ──
  const handleBlockSlot = async (time: string | null) => {
    try {
      await officeService.blockSlot(selectedDate, time);
      notify(time ? `Intervalul ${time} a fost blocat.` : 'Ziua a fost blocată complet.');
      refreshDayAndMonth();
    } catch (err) {
      notify(getErrorMessage(err, 'Nu am putut bloca intervalul.'), 'error');
    }
  };

  const handleUnblock = async (blockId: string) => {
    try {
      await officeService.unblock(blockId);
      notify('Intervalul a fost eliberat.');
      refreshDayAndMonth();
    } catch (err) {
      notify(getErrorMessage(err, 'Nu am putut elibera intervalul.'), 'error');
    }
  };

  const handleCancelAppointment = async (id: string) => {
    if (!window.confirm('Sigur anulezi această programare?')) return;
    try {
      await officeService.cancelAppointment(id);
      notify('Programarea a fost anulată.');
      refreshDayAndMonth();
    } catch (err) {
      notify(getErrorMessage(err, 'Nu am putut anula programarea.'), 'error');
    }
  };

  const handleSaveSchedule = async () => {
    setScheduleSaving(true);
    try {
      await officeService.saveSchedule(schedule);
      notify('Programul biroului a fost salvat.');
      refreshDayAndMonth();
    } catch (err) {
      notify(getErrorMessage(err, 'Nu am putut salva programul.'), 'error');
    } finally {
      setScheduleSaving(false);
    }
  };

  // ── Month grid ──
  const weeks = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const leadingBlanks = (firstDay.getDay() + 6) % 7;
    const cells: (number | null)[] = [
      ...Array.from({ length: leadingBlanks }, () => null),
      ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ];
    while (cells.length % 7 !== 0) cells.push(null);
    const rows: (number | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return rows;
  }, [viewYear, viewMonth]);

  const confirmedCount = appointments.filter((a) => a.status === 'Confirmed').length;
  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  return (
    <div className="p-stack" style={{ gap: 20 }}>
      <div className="p-head">
        <h1>Calendar birou</h1>
      </div>

      <Tabs<TabId>
        value={activeTab}
        onChange={setActiveTab}
        label="Secțiunile calendarului"
        items={[
          { value: 'calendar', label: 'Calendar' },
          { value: 'programari', label: 'Programări', count: confirmedCount },
          { value: 'program', label: 'Program de lucru' },
        ]}
      />

      {/* ── Calendar: zilele și intervalele ── */}
      {activeTab === 'calendar' && (
        <div className="p-ocal">
          <section className="p-card p-ocal__month">
            <div className="p-row p-row--between" style={{ marginBottom: 14 }}>
              <strong>
                {ROMANIAN_MONTHS[viewMonth]} {viewYear}
              </strong>
              <div className="p-row" style={{ gap: 4 }}>
                <IconButton icon={LuChevronLeft} size="sm" label="Luna anterioară" onClick={() => shiftMonth(-1)} />
                <IconButton icon={LuChevronRight} size="sm" label="Luna următoare" onClick={() => shiftMonth(1)} />
              </div>
            </div>

            <div className="p-ocal__grid p-ocal__wd">
              {WEEKDAYS_SHORT.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className="p-stack" style={{ gap: 4 }}>
              {weeks.map((week, wi) => (
                <div key={wi} className="p-ocal__grid">
                  {week.map((dayNum, di) => {
                    if (dayNum === null) return <span key={di} />;
                    const dateKey = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                    const info = availability.get(dateKey);
                    const isSelected = selectedDate === dateKey;
                    return (
                      <button
                        key={di}
                        type="button"
                        className={cx('p-ocal__day', isSelected && 'is-selected', info?.status === 'past' && 'is-past')}
                        aria-pressed={isSelected}
                        onClick={() => {
                          if (dateKey !== selectedDate) setDayLoading(true);
                          setSelectedDate(dateKey);
                        }}
                      >
                        {dayNum}
                        <span className={cx('p-ocal__dot', info?.status && `is-${info.status}`)} />
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="p-ocal__legend">
              <span><i className="p-ocal__dot is-available" />Are intervale libere</span>
              <span><i className="p-ocal__dot is-full" />Ocupat complet</span>
              <span><i className="p-ocal__dot is-closed" />Închis / blocat</span>
            </div>
          </section>

          {/* Ziua aleasă */}
          <section className="p-card p-ocal__dayview">
            <div className="p-ocal__dayhead">
              <div>
                <strong>{formatDateRo(selectedDate)}</strong>
                {day?.isOpen && day.openTime && (
                  <div className="p-xs p-muted">
                    Program: {day.openTime} – {day.closeTime}
                  </div>
                )}
              </div>
              {day?.isOpen && !day.wholeDayBlocked && (
                <Button size="sm" variant="danger" icon={LuCalendarX} onClick={() => void handleBlockSlot(null)}>
                  Blochează toată ziua
                </Button>
              )}
            </div>

            {dayLoading ? (
              <Loading />
            ) : !day?.isOpen ? (
              <Note>Biroul este închis în această zi.</Note>
            ) : day.wholeDayBlocked ? (
              <Note
                tone="warn"
                actions={
                  day.wholeDayBlockId && (
                    <Button size="sm" onClick={() => void handleUnblock(day.wholeDayBlockId!)}>
                      Deblochează ziua
                    </Button>
                  )
                }
              >
                Ziua este blocată complet.
              </Note>
            ) : (
              <div className="p-ocal__slots">
                {day.slots.map((slot) => {
                  const style = SLOT_STYLES[slot.status] ?? SLOT_STYLES.free;
                  return (
                    <div key={slot.time} className={cx('p-ocal__slot', `is-${slot.status}`)}>
                      <strong className="p-ocal__time">{slot.time}</strong>
                      <Badge tone={style.tone}>{style.label}</Badge>
                      <div className="p-ellipsis p-xs p-muted" style={{ flex: 1, minWidth: 0 }}>
                        {slot.status === 'booked' && `${slot.visitorName} · ${slot.visitorPhone}`}
                        {slot.status === 'blocked' && slot.blockNote}
                      </div>
                      {slot.status === 'free' && (
                        <IconButton icon={LuBan} size="sm" label="Blochează intervalul" onClick={() => void handleBlockSlot(slot.time)} />
                      )}
                      {slot.status === 'blocked' && slot.blockedSlotId && (
                        <IconButton
                          icon={LuLockOpen}
                          size="sm"
                          label="Eliberează intervalul"
                          onClick={() => void handleUnblock(slot.blockedSlotId!)}
                        />
                      )}
                      {slot.status === 'booked' && slot.appointmentId && (
                        <IconButton
                          icon={LuTrash2}
                          size="sm"
                          className="p-iconbtn--danger"
                          label="Anulează programarea"
                          onClick={() => void handleCancelAppointment(slot.appointmentId!)}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ── Programările viitoare ── */}
      {activeTab === 'programari' &&
        (appointmentsLoading ? (
          <Loading />
        ) : appointments.length === 0 ? (
          <p className="p-muted" style={{ textAlign: 'center', padding: '24px 0', margin: 0 }}>
            Nu există programări viitoare.
          </p>
        ) : (
          <div className="p-stack" style={{ gap: 10 }}>
            {appointments.map((a) => (
              <div key={a.id} className={cx('p-ocal__appt', a.status === 'Cancelled' && 'is-cancelled')}>
                <div style={{ minWidth: 150 }}>
                  <strong className="p-ocal__time">{formatDateRo(a.date)}</strong>
                  <div className="p-xs p-muted" style={{ fontWeight: 650 }}>
                    {a.time} · {a.durationMinutes} min
                  </div>
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 650 }}>{a.fullName}</div>
                  <div className="p-xs p-muted p-ellipsis">
                    {a.email} · {a.phone}
                  </div>
                  {a.reason && (
                    <div className="p-xs p-muted" style={{ marginTop: 4, fontStyle: 'italic' }}>
                      „{a.reason}"
                    </div>
                  )}
                </div>
                <div className="p-row" style={{ gap: 8, flexShrink: 0 }}>
                  <Badge tone={a.status === 'Confirmed' ? 'pos' : 'neg'}>{a.status === 'Confirmed' ? 'Confirmată' : 'Anulată'}</Badge>
                  {a.status === 'Confirmed' && (
                    <Button size="sm" variant="danger" onClick={() => void handleCancelAppointment(a.id)}>
                      Anulează
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ))}

      {/* ── Programul săptămânal ── */}
      {activeTab === 'program' &&
        (scheduleLoading ? (
          <Loading />
        ) : (
          <div style={{ maxWidth: 620 }}>
            <div className="p-stack" style={{ gap: 10 }}>
              {DOTNET_DAY_ORDER.map((dotnetDay, uiIndex) => {
                const row = schedule.find((s) => s.day === dotnetDay);
                if (!row) return null;
                const update = (patch: Partial<OfficeScheduleDay>) =>
                  setSchedule((prev) => prev.map((s) => (s.day === dotnetDay ? { ...s, ...patch } : s)));
                return (
                  <div key={dotnetDay} className={cx('p-ocal__wday', !row.isOpen && 'is-closed')}>
                    <strong style={{ width: 92, flexShrink: 0 }}>{WEEKDAYS_FULL[uiIndex]}</strong>
                    <Switch checked={row.isOpen} onChange={(isOpen) => update({ isOpen })} label={`Deschis ${WEEKDAYS_FULL[uiIndex]}`} />
                    {row.isOpen ? (
                      <div className="p-row" style={{ gap: 8, flex: 1 }}>
                        <div style={{ width: 110 }}>
                          <Select value={row.openTime} onValueChange={(openTime) => update({ openTime })} aria-label="Deschidere" options={HOURS} />
                        </div>
                        <span className="p-muted">–</span>
                        <div style={{ width: 110 }}>
                          <Select value={row.closeTime} onValueChange={(closeTime) => update({ closeTime })} aria-label="Închidere" options={HOURS} />
                        </div>
                      </div>
                    ) : (
                      <span className="p-muted p-small">Închis</span>
                    )}
                  </div>
                );
              })}
            </div>
            <div style={{ marginTop: 20 }}>
              <Button variant="primary" onClick={() => void handleSaveSchedule()} disabled={scheduleSaving} loading={scheduleSaving}>
                {scheduleSaving ? 'Se salvează…' : 'Salvează programul'}
              </Button>
            </div>
          </div>
        ))}
    </div>
  );
}
