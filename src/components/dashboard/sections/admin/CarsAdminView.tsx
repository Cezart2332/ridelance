import { useState, useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LuCar, LuEye, LuFileText, LuMousePointerClick, LuPencil, LuPlus, LuTrash2, LuUsers } from 'react-icons/lu';
import { carsService, getCarImageUrl, type Car, type CarLead } from '../../../../services/cars.service';
import {
  formatCarStatus,
  getCarStatusColor,
  formatApprovalStatus,
  getApprovalStatusColor,
} from '../../../../utils/carLabels';
import { Badge, Button, Card, IconButton, Loading, Note, Search, Select, Switch, Tabs, type Tone } from '../../pfa-ui'
import { AddCarWizard } from '../../addCar/AddCarWizard'
import { CarEditDialog } from '../../srl/CarEditDialog'

/**
 * Ce scrie sub comutator. „Publicat" nu înseamnă „se vede": pentru asta se colorează eticheta,
 * după `car.active`, care ține cont și de aprobare, și de plată.
 */
const LISTING_STATE_LABELS: Record<string, string> = {
  Draft: 'Nepublicat',
  Published: 'Publicat',
  Paused: 'Pe pauză',
  Archived: 'Arhivat',
};

const PAYMENT_LABELS: Record<string, string> = {
  NotRequired: 'Nu necesită',
  Pending: 'Necesită plată',
  Paid: 'Plătit',
  PastDue: 'Plată eșuată',
  Cancelled: 'Anulat',
};

const PAYMENT_TONES: Record<string, Tone> = {
  NotRequired: 'neutral',
  Pending: 'warn',
  Paid: 'pos',
  PastDue: 'neg',
  Cancelled: 'neutral',
};

const LEAD_TONES: Record<string, Tone> = {
  Nou: 'accent',
  Contactat: 'warn',
  'În discuție': 'accent',
  Acceptat: 'pos',
  Respins: 'neg',
};

const LEAD_STATUSES = ['Nou', 'Contactat', 'În discuție', 'Acceptat', 'Respins'];

/** Culorile din `carLabels` sunt pentru pagina publică; aici devin tonurile kitului. */
const toneOf = (color: string): Tone =>
  color === '#10b981' ? 'pos' : color === '#f59e0b' ? 'warn' : color === '#ef4444' ? 'neg' : color === '#6366f1' ? 'accent' : 'neutral';

/**
 * Tab-urile paginii. Parcul auto era un singur tabel cu mașinile platformei amestecate printre
 * cele ale firmelor; acum fiecare are tabul lui.
 */
const TAB = { ridelance: 'ridelance', srl: 'srl', leads: 'leads', stats: 'stats', review: 'review' } as const;
type TabId = (typeof TAB)[keyof typeof TAB];

export function CarsAdminView() {
  // Notificarea „Mașină de validat” deschide direct tabul de validare.
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<TabId>(searchParams.get('section') === 'validare' ? TAB.review : TAB.ridelance);
  const [cars, setCars] = useState<Car[]>([]);
  const [leads, setLeads] = useState<CarLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isCarModalOpen, setIsCarModalOpen] = useState(false);
  const [isAddingCar, setIsAddingCar] = useState(false);
  /** Mașina editată. `null` = adăugare rapidă din dialog. */
  const [editingCar, setEditingCar] = useState<Car | null>(null);


  // Fără spinner la reîncărcare: lista rămâne pe ecran până vin datele noi.
  const fetchData = useCallback(
    () =>
      Promise.all([carsService.getAllAdmin(), carsService.getLeads()])
        .then(([carsData, leadsData]) => {
          setCars(carsData);
          setLeads(leadsData);
        })
        .catch((error) => console.error('Error fetching data:', error))
        .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDeleteCar = async (id: string) => {
    if (window.confirm('Ești sigur că vrei să ștergi această mașină? Toate datele asociate vor fi pierdute.')) {
      try {
        await carsService.delete(id);
        setCars(prev => prev.filter(c => c.id !== id));
      } catch {
        alert('Eroare la ștergerea mașinii.');
      }
    }
  };

  const handleToggleCarActive = async (id: string) => {
    try {
      const next = await carsService.toggleActive(id);
      setCars(prev => prev.map(c => c.id === id ? { ...c, ...next } : c));
    } catch {
      alert('Eroare la modificarea vizibilității.');
    }
  };


  const handleUpdateLeadStatus = async (id: string, label: string, adminNote?: string) => {
    const statusMap: Record<string, string> = {
      'Nou': 'New',
      'Contactat': 'Contacted',
      'În discuție': 'InDiscussion',
      'Acceptat': 'Accepted',
      'Respins': 'Rejected'
    };
    const backendStatus = statusMap[label] || label;
    try {
      await carsService.updateLeadStatus(id, backendStatus, adminNote);
      setLeads(prev => prev.map(l => l.id === id ? { ...l, status: label, adminNote: adminNote ?? l.adminNote } : l));
    } catch {
      alert('Eroare la actualizarea statusului.');
    }
  };

  const openCarModal = (car: Car) => {
    setEditingCar(car);
    setIsCarModalOpen(true);
  };

  const analyticsTotals = cars.reduce(
    (acc, car) => ({
      views: acc.views + (car.stats?.views ?? 0),
      clicks: acc.clicks + (car.stats?.clicks ?? 0),
      forms: acc.forms + (car.stats?.forms ?? 0),
    }),
    { views: 0, clicks: 0, forms: 0 },
  );


  const handleApproveCar = async (id: string, approve: boolean) => {
    try {
      await carsService.approveListing(id, approve);
      await fetchData();
    } catch {
      alert(approve ? 'Eroare la aprobare.' : 'Eroare la respingere.');
    }
  };


  const ridelanceCount = cars.filter((c) => c.approvalStatus === 'Approved' && c.postedByAdmin).length;
  const srlCount = cars.filter((c) => c.approvalStatus === 'Approved' && !c.postedByAdmin).length;
  // Ce așteaptă o decizie: anunțuri noi sau modificate de firme.
  const pendingCount = cars.filter((c) => c.approvalStatus === 'Pending').length;

  const filteredCars = cars.filter(c => {
    const matchesSearch =
      c.brand.toLowerCase().includes(search.toLowerCase()) ||
      c.model.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    // Mașinile RIDElance sunt cele publicate de admin; restul sunt ale firmelor. Validarea le
    // strânge pe toate cele care așteaptă, indiferent de cine le-a pus.
    if (activeTab === TAB.ridelance) return c.approvalStatus === 'Approved' && c.postedByAdmin;
    if (activeTab === TAB.srl) return c.approvalStatus === 'Approved' && !c.postedByAdmin;
    if (activeTab === TAB.review) return c.approvalStatus !== 'Approved';
    return true;
  });

  /*
   * Adăugarea trece prin wizard și la admin, nu doar la SRL. Dialogul rapid rămâne pentru
   * editare: acolo se schimbă un câmp-două pe o mașină care există deja, iar șase pași ar fi
   * doar drum în plus. Wizardul ia locul listei în loc să se deschidă ca rută, pentru că
   * dashboard-ul de admin comută secțiuni pe stare, nu pe adrese.
   */
  if (isAddingCar) {
    return (
      <AddCarWizard
        mode="admin"
        onCancel={() => setIsAddingCar(false)}
        onSaved={() => {
          setIsAddingCar(false);
          void fetchData();
        }}
      />
    );
  }

  return (
    <div className="p-stack" style={{ gap: 20 }}>
      <div className="p-head p-row p-row--between p-row--wrap" style={{ gap: 16 }}>
        <h1>Mașini ridesharing</h1>
        {activeTab === TAB.ridelance && (
          <Button variant="primary" icon={LuPlus} onClick={() => setIsAddingCar(true)}>
            Adaugă mașină
          </Button>
        )}
      </div>

      {pendingCount > 0 && activeTab !== TAB.review && (
        <Note
          tone="warn"
          actions={
            <Button size="sm" onClick={() => setActiveTab(TAB.review)}>
              Deschide validarea
            </Button>
          }
        >
          {pendingCount === 1 ? 'O mașină așteaptă validarea.' : `${pendingCount} mașini așteaptă validarea.`}
        </Note>
      )}

      <Tabs<TabId>
        value={activeTab}
        onChange={setActiveTab}
        label="Secțiunile parcului auto"
        items={[
          { value: TAB.ridelance, label: 'Mașini RIDElance', count: ridelanceCount },
          { value: TAB.srl, label: 'Mașini SRL', count: srlCount },
          { value: TAB.leads, label: 'Solicitări', count: leads.length },
          { value: TAB.stats, label: 'Statistici' },
          { value: TAB.review, label: 'Validare', count: pendingCount || undefined, warn: pendingCount > 0 },
        ]}
      />

      {loading && <Loading />}

      {!loading && (activeTab === TAB.ridelance || activeTab === TAB.srl || activeTab === TAB.review) && (
        <div className="p-stack" style={{ gap: 16 }}>
          <Search value={search} onChange={setSearch} placeholder="Caută după brand sau model..." style={{ maxWidth: 400 }} />
          <Card flush>
            <div className="p-table-wrap">
              <table className="p-table" style={{ minWidth: 980 }}>
                <thead>
                  <tr>
                    <th>Mașină</th>
                    <th>Preț săptămână</th>
                    <th>Media</th>
                    <th>Status</th>
                    <th>Validare</th>
                    <th>Plată</th>
                    <th>Vizibilă</th>
                    <th style={{ textAlign: 'right' }}>Acțiuni</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCars.map((car) => (
                    <tr key={car.id}>
                      <td>
                        <div className="p-row" style={{ gap: 14 }}>
                          <CarThumb src={car.images[0]?.imageUrl} size={56} />
                          <div style={{ minWidth: 0 }}>
                            {/* Adminul administrează anunțuri, nu operează o flotă: numele nu
                                duce nicăieri, iar scorul e al proprietarului, nu al lui. */}
                            <div style={{ fontWeight: 650 }}>
                              {car.brand} {car.model}
                            </div>
                            <div className="p-xs p-muted">
                              {car.year} • {car.engine} • {car.transmission}
                            </div>
                            {!car.postedByAdmin && (
                              <div className="p-xs p-accent" style={{ fontWeight: 650 }}>
                                {car.owner?.displayName ?? 'Firmă fără profil completat'}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 700 }} className="p-accent">{car.pricePerWeek} RON</div>
                        {car.discountActive && (
                          <div className="p-xs p-muted" style={{ textDecoration: 'line-through' }}>
                            {car.oldPrice} RON
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="p-row" style={{ gap: 4 }}>
                          {car.images.slice(0, 3).map((img) => (
                            <CarThumb key={img.id} src={img.imageUrl} size={32} />
                          ))}
                          {car.images.length > 3 && <span className="p-thumbmore">+{car.images.length - 3}</span>}
                        </div>
                      </td>
                      <td>
                        <Badge tone={toneOf(getCarStatusColor(car.status))}>{formatCarStatus(car.status)}</Badge>
                      </td>
                      <td>
                        <Badge tone={toneOf(getApprovalStatusColor(car.approvalStatus))}>
                          {formatApprovalStatus(car.approvalStatus)}
                        </Badge>
                      </td>
                      <td>
                        <Badge tone={PAYMENT_TONES[car.paymentStatus] ?? 'neutral'}>
                          {PAYMENT_LABELS[car.paymentStatus] ?? car.paymentStatus}
                        </Badge>
                      </td>
                      <td>
                        {/* Comutatorul arată intenția, eticheta de dedesubt arată realitatea.
                            Un anunț publicat dar neaprobat sau neplătit nu se vede — iar dacă
                            bifa ar reflecta vizibilitatea, ar părea că se stinge singură. */}
                        <div className="p-stack" style={{ gap: 5, alignItems: 'flex-start' }}>
                          <Switch
                            checked={car.listingStatus === 'Published'}
                            onChange={() => void handleToggleCarActive(car.id)}
                            disabled={car.listingStatus === 'Archived'}
                            label={`Publică ${car.brand} ${car.model}`}
                          />
                          <Badge tone={car.active ? 'pos' : 'neutral'}>
                            {LISTING_STATE_LABELS[car.listingStatus] ?? car.listingStatus}
                          </Badge>
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="p-row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                          {car.approvalStatus === 'Pending' && (
                            <>
                              <Button size="sm" variant="primary" onClick={() => void handleApproveCar(car.id, true)}>
                                Aprobă
                              </Button>
                              <Button size="sm" variant="danger" onClick={() => void handleApproveCar(car.id, false)}>
                                Respinge
                              </Button>
                            </>
                          )}
                          <IconButton icon={LuPencil} size="sm" label="Editează" onClick={() => openCarModal(car)} />
                          {/* Proprietarul își scoate mașina din flotă, din dashboardul lui.
                              Adminul o șterge: o mașină ștearsă ia cu ea închirierile, dosarul
                              și mentenanța. */}
                          <IconButton
                            icon={LuTrash2}
                            size="sm"
                            className="p-iconbtn--danger"
                            label="Șterge"
                            onClick={() => void handleDeleteCar(car.id)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {!loading && activeTab === TAB.leads && (
        <Card flush>
          <div className="p-table-wrap">
            <table className="p-table" style={{ minWidth: 860 }}>
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Mașină solicitată</th>
                  <th>Data</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Acțiuni</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead.id} style={{ verticalAlign: 'top' }}>
                    <td>
                      <div style={{ fontWeight: 650 }}>{lead.userName}</div>
                      <div className="p-xs p-muted">
                        {lead.userEmail} • {lead.userPhone}
                      </div>
                      <div className="p-xs p-accent" style={{ fontWeight: 650, marginTop: 4 }}>
                        Oraș: {lead.city} • Opțiune: {lead.interestType}
                      </div>
                    </td>
                    <td>
                      <div className="p-row p-row--wrap" style={{ gap: 8 }}>
                        <span style={{ fontWeight: 600 }}>{lead.carName}</span>
                        {/* Lista de așteptare e altă discuție decât o cerere obișnuită. */}
                        {lead.intent === 'Waitlist' && <Badge tone="warn">Listă de așteptare</Badge>}
                      </div>
                      <div className="p-xs p-muted">
                        {[
                          lead.weeks ? `${lead.weeks} săpt.` : null,
                          lead.preferredStartDate
                            ? `de la ${new Date(lead.preferredStartDate).toLocaleDateString('ro-RO')}`
                            : null,
                          lead.hasPlatformAccount === true ? 'are cont pe platforme' : null,
                          lead.hasPlatformAccount === false ? 'fără cont pe platforme' : null,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </div>
                      {lead.message && (
                        <div className="p-xs" style={{ marginTop: 4, fontStyle: 'italic' }}>
                          „{lead.message}”
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="p-xs">{new Date(lead.createdAtUtc).toLocaleDateString('ro-RO')}</div>
                      {/* Sursa apare doar când chiar spune ceva: „direct" e valoarea tuturor. */}
                      {lead.source && lead.source !== 'vdp' && <div className="p-xs p-muted">din {lead.source}</div>}
                    </td>
                    <td>
                      <Badge tone={LEAD_TONES[lead.status] ?? 'neutral'}>{lead.status}</Badge>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ width: 150, marginLeft: 'auto' }}>
                        <Select
                          value={lead.status}
                          onValueChange={(value) => void handleUpdateLeadStatus(lead.id, value)}
                          aria-label={`Status ${lead.userName}`}
                          options={LEAD_STATUSES.map((opt) => ({ value: opt, label: opt }))}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {!loading && activeTab === TAB.stats && (
        <div className="p-stack" style={{ gap: 20 }}>
          <div className="p-srl-stats3">
            {[
              { label: 'Vizualizări totale', value: analyticsTotals.views, icon: LuEye },
              { label: 'Click-uri închiriere', value: analyticsTotals.clicks, icon: LuMousePointerClick },
              { label: 'Cereri trimise', value: analyticsTotals.forms, icon: LuUsers },
            ].map((item) => (
              <Card key={item.label} icon={item.icon} title={item.label}>
                <div className="p-carstat__big">{item.value.toLocaleString('ro-RO')}</div>
              </Card>
            ))}
          </div>
          <div className="p-fleetgrid">
            {cars.map((car) => (
              <Card key={car.id}>
                <div className="p-row" style={{ gap: 14, marginBottom: 20 }}>
                  <CarThumb src={car.images[0]?.imageUrl} size={44} />
                  <div>
                    <div style={{ fontWeight: 650 }}>
                      {car.brand} {car.model}
                    </div>
                    <div className="p-xs p-muted">{car.images.length} fotografii</div>
                  </div>
                </div>
                <div className="p-carstat">
                  {[
                    { icon: LuEye, value: car.stats?.views ?? 0, label: 'Vizualizări' },
                    { icon: LuMousePointerClick, value: car.stats?.clicks ?? 0, label: 'Click-uri' },
                    { icon: LuFileText, value: car.stats?.forms ?? 0, label: 'Cereri' },
                  ].map((stat) => (
                    <div key={stat.label}>
                      <stat.icon aria-hidden />
                      <strong>{stat.value}</strong>
                      <span>{stat.label}</span>
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      <CarEditDialog
        open={isCarModalOpen}
        car={editingCar}
        mode="admin"
        onClose={() => setIsCarModalOpen(false)}
        onSaved={() => {
          setIsCarModalOpen(false);
          void fetchData();
        }}
      />
    </div>
  );
}

/** Miniatura unei mașini; fără poză, o iconiță în loc. */
function CarThumb({ src, size }: { src?: string; size: number }) {
  return (
    <span className="p-carthumb" style={{ width: size, height: size }}>
      {src ? <img src={getCarImageUrl(src)} alt="" /> : <LuCar aria-hidden />}
    </span>
  );
}
