import type { ReactNode } from 'react'
import { LuFlaskConical } from 'react-icons/lu'

import { Button, Card, Empty, Note, Page, PageHeader, Skeleton, cx, type Icon } from '../pfa-ui'
import { setSampleMode } from './data/sampleMode'

/** Piesele comune ale paginilor SRL, peste kitul `pfa-ui`. */

export function PageLoading({ title }: { title: string }) {
  return (
    <Page>
      <PageHeader title={title} />
      <Skeleton h={88} r={14} />
      <Skeleton h={320} r={14} />
    </Page>
  )
}

export function PageError({ title, message, onRetry }: { title: string; message: string; onRetry: () => void }) {
  return (
    <Page>
      <PageHeader title={title} />
      <Note tone="neg" actions={<Button size="sm" onClick={onRetry}>Reîncearcă</Button>}>
        {message}
      </Note>
    </Page>
  )
}

/** Un modul care are interfață, dar nu are încă server: spune asta și oferă exemplul. */
export function SoonPage({ title, icon, tabs }: { title: string; icon: Icon; tabs?: ReactNode }) {
  return (
    <Page>
      <PageHeader title={title} />
      {tabs}
      <Card>
        <Empty
          icon={icon}
          title="În curând"
          action={
            <Button variant="primary" icon={LuFlaskConical} onClick={() => setSampleMode(true)} style={{ marginTop: 6 }}>
              Vezi cu date exemplu
            </Button>
          }
        />
      </Card>
    </Page>
  )
}

export interface Column {
  label: string
  /** Sume și numere: aliniate la dreapta. */
  right?: boolean
  /** Dispare pe telefon, unde rămân doar coloanele care contează. */
  desktop?: boolean
}

/** Tabelul paginilor SRL: într-un card, cu antet opțional și cu mesajul de listă goală. */
export function DataTable({ columns, children, empty, isEmpty }: { columns: Column[]; children: ReactNode; empty: ReactNode; isEmpty: boolean }) {
  if (isEmpty) return <>{empty}</>
  return (
    <div className="p-table-wrap">
      <table className="p-table p-srltable">
        <thead>
          <tr>
            {columns.map((column, index) => (
              <th key={column.label || index} className={cx(column.right && 'p-r', column.desktop && 'p-hide-sm')}>
                {column.label || <span className="p-sr">Acțiuni</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

/** Rând apăsabil: tot rândul deschide detaliul, dar butonul din prima celulă îl face și din tastatură. */
export function OpenRow({ onOpen, children }: { onOpen: () => void; children: ReactNode }) {
  return (
    <tr className="p-openrow" onClick={onOpen}>
      {children}
    </tr>
  )
}

export function OpenCell({ onOpen, title, sub }: { onOpen: () => void; title: ReactNode; sub?: ReactNode }) {
  return (
    <td>
      <button
        type="button"
        className="p-openrow__btn"
        onClick={(event) => {
          event.stopPropagation()
          onOpen()
        }}
      >
        {title}
      </button>
      {sub && <div className="p-xs p-subtle">{sub}</div>}
    </td>
  )
}

/** Perechi etichetă / valoare, pentru panourile de detaliu. Valorile goale nu se arată. */
export function Lines({ rows }: { rows: ReadonlyArray<readonly [ReactNode, ReactNode] | null | false> }) {
  return (
    <div className="p-lines">
      {rows.map(
        (row, index) =>
          row && (
            <div key={index}>
              <span className="p-muted">{row[0]}</span>
              <span className="p-strong" style={{ textAlign: 'right', minWidth: 0, overflowWrap: 'anywhere' }}>{row[1]}</span>
            </div>
          ),
      )}
    </div>
  )
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="p-stack" style={{ gap: 12 }}>
      <div className="p-row p-row--between">
        <h2 className="p-sectitle">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}
