import { useCallback, useEffect, useState } from 'react'
import { LuRefreshCw } from 'react-icons/lu'

import { Badge, Button, Card, Loading, Note, Search, Segmented } from '../../pfa-ui'
import { getErrorMessage } from '../../../../utils/errorHandler'
import {
  adminCompanyPageService,
  type AdminCompanyPageDetail,
  type AdminCompanyPageListItem,
} from '../../../../services/adminCompanyPage.service'
import type { CompanyPageReviewStatus } from '../../../../services/company.service'
import { BLOCKABLE_SECTIONS } from '../../../company/sections'
import { CompanyPageReviewPanel } from './companyPages/CompanyPageReviewPanel'
import { statusChip } from './companyPages/statusChip'
import { PUBLIC_SITE_URL } from '../../../../native/platform'

/**
 * Paginile publice ale firmelor, cu verificarea lor.
 *
 * Mini-site-ul e singurul loc din platformă unde un cont scrie text liber și încarcă o fotografie
 * care ajung pe un domeniu al nostru, lângă marca RIDElance. De aceea nu se publică singur:
 * proprietarul salvează o ciornă, iar de aici se decide dacă pleacă mai departe.
 *
 * Lista se deschide pe „De verificat" — restul e istorie, iar ce contează e coada.
 */

type Filter = CompanyPageReviewStatus | 'all'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'Pending', label: 'De verificat' },
  { id: 'Approved', label: 'Publicate' },
  { id: 'Rejected', label: 'Refuzate' },
  { id: 'all', label: 'Toate' },
]

export function CompanyPagesAdminView() {
  const [filter, setFilter] = useState<Filter>('Pending')
  const [search, setSearch] = useState('')
  const [items, setItems] = useState<AdminCompanyPageListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<AdminCompanyPageDetail | null>(null)
  const [opening, setOpening] = useState<string | null>(null)

  /**
   * Se aduce lista întreagă, o dată, iar filtrul și căutarea lucrează pe ea în memorie.
   *
   * Serverul știe și el să filtreze, dar o cerere la fiecare literă tastată ar fi însemnat un
   * debounce, o cerere de anulat și o stare de încărcare care clipește — pentru câteva sute de
   * firme, cât are lista asta.
   */
  const load = useCallback(() => {
    adminCompanyPageService
      .list()
      .then((data) => {
        setItems(data)
        setError(null)
      })
      .catch((requestError) => setError(getErrorMessage(requestError)))
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  /** Reîncărcarea cerută de om. Spre deosebire de cea de la montare, arată că se întâmplă ceva. */
  const reload = () => {
    setLoading(true)
    load()
  }

  const needle = search.trim().toLowerCase()
  const visible = items.filter((item) => {
    if (filter !== 'all' && item.status !== filter) return false
    if (needle.length === 0) return true

    return [item.legalName, item.slug, item.ownerEmail, item.cui ?? ''].some((field) =>
      field.toLowerCase().includes(needle),
    )
  })

  const open = async (profileId: string) => {
    setOpening(profileId)
    setError(null)
    try {
      setSelected(await adminCompanyPageService.get(profileId))
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setOpening(null)
    }
  }

  if (selected) {
    return (
      <CompanyPageReviewPanel
        detail={selected}
        onBack={() => {
          setSelected(null)
          reload()
        }}
        onChanged={setSelected}
      />
    )
  }

  const pendingCount = items.filter((item) => item.status === 'Pending').length

  return (
    <div className="p-stack" style={{ gap: 20 }}>
      <header className="p-head">
        <h1>Pagini firme</h1>
      </header>

      <Card>
        <div className="p-cpfilters">
          <Segmented
            value={filter}
            onChange={setFilter}
            label="Filtru pagini"
            options={FILTERS.map((entry) => ({
              value: entry.id,
              label: `${entry.label}${entry.id === 'Pending' && pendingCount > 0 ? ` (${pendingCount})` : ''}`,
            }))}
          />

          <div className="p-row" style={{ gap: 12 }}>
            <Search value={search} onChange={setSearch} placeholder="Denumire, CUI, adresă publică sau e-mail" style={{ minWidth: 0, flex: 1, width: 320 }} />
            <Button variant="secondary" icon={LuRefreshCw} onClick={reload}>
              Reîncarcă
            </Button>
          </div>
        </div>
      </Card>

      {error && <Note tone="neg">{error}</Note>}

      {loading ? (
        <Loading />
      ) : visible.length === 0 ? (
        <Note tone="pos">{filter === 'Pending' ? 'Nicio pagină nu așteaptă verificarea.' : 'Nicio pagină care să corespundă filtrului.'}</Note>
      ) : (
        <Card flush>
          <div className="p-table-wrap">
            <table className="p-table">
              <thead>
                <tr>
                  {['Firmă', 'Adresă publică', 'Stare', 'Secțiuni oprite', 'Trimisă', ''].map((heading, index) => (
                    <th key={heading || index}>{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => (
                  <tr key={item.profileId}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{item.legalName}</div>
                      <div className="p-xs p-muted">
                        {item.ownerEmail}
                        {item.cui && ` · CUI ${item.cui}`}
                        {` · ${item.publicCarCount} ${item.publicCarCount === 1 ? 'mașină' : 'mașini'}`}
                      </div>
                    </td>

                    <td>
                      <a href={`${PUBLIC_SITE_URL}/${item.slug}`} target="_blank" rel="noopener" className="p-link" style={{ fontFamily: 'monospace', fontSize: 13 }}>
                        /{item.slug}
                      </a>
                    </td>

                    <td>
                      <div className="p-row" style={{ gap: 6 }}>
                        {statusChip(item.status)}
                        {/* Statutul singur nu spune dacă publicul vede ceva: o pagină „de verificat"
                            poate fi online cu versiunea aprobată data trecută. */}
                        {item.publishedAtUtc && item.status !== 'Approved' && <Badge>online</Badge>}
                      </div>
                    </td>

                    <td className="p-small">
                      {item.blockedSections.length === 0 ? (
                        <span className="p-subtle">—</span>
                      ) : (
                        item.blockedSections.map((id) => BLOCKABLE_SECTIONS.find((s) => s.id === id)?.label ?? id).join(', ')
                      )}
                    </td>

                    <td className="p-small p-muted">{formatDate(item.submittedAtUtc)}</td>

                    <td style={{ textAlign: 'right' }}>
                      <Button variant="primary" size="sm" loading={opening === item.profileId} disabled={opening === item.profileId} onClick={() => void open(item.profileId)}>
                        Verifică
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('ro-RO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}
