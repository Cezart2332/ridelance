import { useState } from 'react'

import { Button, Check } from '../../../../components/dashboard/pfa-ui'
import { accountingApi } from '../../api/accountingApi'
import type { Asset, AssetKind, FixedAssetCandidate, FixedAssetDecision } from '../../api/types'
import { EMPTY, formatAmount, formatDate, parseAmount } from '../../format'
import { ASSET_KIND_LABEL, ASSET_STATUS } from '../../statusLabels'
import { AccountingBadge, DateField, EmptyText, ErrorBlock, LoadingBlock, ReasonDialog, SelectField, TextInput } from '../components'
import { useAction } from '../notify'
import type { DossierTabProps } from '../pfa/PfaDossierView'
import { downloadBlob, useApi } from '../useApi'

const DECISIONS: { value: FixedAssetDecision; label: string }[] = [
  { value: 'FIXED_ASSET', label: 'Mijloc fix' },
  { value: 'INVENTORY_OBJECT', label: 'Obiect de inventar' },
  { value: 'EXPENSE', label: 'Cheltuială curentă' },
]

interface ClassifyForm {
  name: string
  documentRef: string
  supplierName: string
  inServiceDate: string
  depreciationClassCode: string
  normalLifeMonths: string
  isPassengerCar: boolean
  monthlyDeductionCap: string
}

/** Codul autoturismelor în Catalogul duratelor normale (HG 2139/2004) și intervalul lor: 4–6 ani. */
const CAR_CLASS_CODE = '2.3.2.1.1'
const CAR_LIFE = { min: 48, max: 72 }

interface ManualForm {
  name: string
  kind: AssetKind
  entryDate: string
  entryValue: string
  documentRef: string
}

const today = () => new Date().toISOString().slice(0, 10)

/** Registre §6: posibilele mijloace fixe, decizia Adminului, activele, clasificarea, ieșirea, fișa MF. */
export function AssetsCard({ summary, onChanged }: DossierTabProps & { onChanged: () => void }) {
  const { busy, run } = useAction()
  const assets = useApi(() => accountingApi.assets.list(summary.id), [summary.id])
  const candidates = useApi(() => accountingApi.assets.candidates(summary.id), [summary.id])
  const [deciding, setDeciding] = useState<{ candidate: FixedAssetCandidate; decision: FixedAssetDecision; name: string } | null>(null)
  const [classifying, setClassifying] = useState<{ asset: Asset; form: ClassifyForm } | null>(null)
  const [disposing, setDisposing] = useState<{ asset: Asset; date: string } | null>(null)
  const [manual, setManual] = useState<ManualForm | null>(null)
  const readOnly = summary.readOnly

  const reload = () => {
    assets.reload()
    candidates.reload()
    onChanged()
  }

  const classifyForm = classifying?.form
  const setClassify = (patch: Partial<ClassifyForm>) => setClassifying((current) => current && { ...current, form: { ...current.form, ...patch } })
  const life = classifyForm?.normalLifeMonths ? Number(classifyForm.normalLifeMonths) : null
  const lifeRange = classifyForm?.isPassengerCar ? CAR_LIFE : { min: 12, max: 600 }
  const lifeValid = life === null || (life >= lifeRange.min && life <= lifeRange.max)
  const cap = classifyForm?.monthlyDeductionCap.trim() ? parseAmount(classifyForm.monthlyDeductionCap) : null
  const capValid = !classifyForm?.monthlyDeductionCap.trim() || (cap !== null && cap > 0)
  const classifyValid = Boolean(classifyForm?.name.trim() && classifyForm.documentRef.trim() && lifeValid && capValid)
  const manualValid = Boolean(manual?.name.trim() && manual.documentRef.trim() && manual.entryDate && parseAmount(manual.entryValue))

  return (
    <section id="registers-assets" className="ac-surface">
      <div className="ac-stack" style={{ padding: 20 }}>
        <div className="ac-row ac-row--between ac-row--lg">
          <h2 className="ac-title">Active și fișe MF</h2>
          <div className="ac-row">
            {!readOnly && (
              <Button size="sm" onClick={() => setManual({ name: '', kind: 'FIXED_ASSET', entryDate: today(), entryValue: '', documentRef: '' })}>
                Activ adus ca aport
              </Button>
            )}
            <Button
              size="sm"
              disabled={busy !== null}
              onClick={() => run('list', async () => downloadBlob(await accountingApi.assets.exportList(summary.id, today(), 'pdf'), `Lista_active_${summary.cui}.pdf`))}
            >
              Lista activelor
            </Button>
          </div>
        </div>

        {(candidates.data?.length ?? 0) > 0 && (
          <div className="ac-stack ac-stack--sm" id="registers-asset-candidates">
            <h3 className="ac-subtitle">Posibile mijloace fixe</h3>
            <div className="ac-tablewrap">
              <table className="p-table ac-table--dense">
                <tbody>
                  {candidates.data!.map((candidate, index) => (
                    <tr key={candidate.ledgerEntryId} id={index === 0 ? 'registers-asset-candidate' : undefined}>
                      <td className="ac-nowrap">{formatDate(candidate.date)}</td>
                      <td>{candidate.counterparty ? `${candidate.description} – ${candidate.counterparty}` : candidate.description}</td>
                      <td className="p-r ac-num ac-nowrap">{formatAmount(Math.abs(candidate.amount))}</td>
                      <td className="p-r">
                        {!readOnly && (
                          <div className="ac-row ac-row--end">
                            <Button size="sm" variant="primary" onClick={() => setDeciding({ candidate, decision: 'FIXED_ASSET', name: candidate.description })}>
                              Mijloc fix
                            </Button>
                            <Button size="sm" onClick={() => setDeciding({ candidate, decision: 'EXPENSE', name: candidate.description })}>
                              Cheltuială curentă
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {assets.error && <ErrorBlock message={assets.error} onRetry={assets.reload} />}
      {!assets.data && !assets.error && <LoadingBlock />}
      {assets.data && assets.data.length === 0 && (
        <div style={{ padding: '0 20px 20px' }}>
          <EmptyText>Niciun activ.</EmptyText>
        </div>
      )}
      {assets.data && assets.data.length > 0 && (
        <div className="ac-tablewrap ac-tablewrap--flat">
          <table className="p-table ac-table--dense" style={{ minWidth: 820 }}>
            <thead>
              <tr>
                <th>Nr.</th>
                <th>Denumire</th>
                <th>Fel</th>
                <th>Intrare</th>
                <th className="p-r">Valoare</th>
                <th className="p-r">Amortizat</th>
                <th className="p-r">Rămas</th>
                <th>Stare</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {assets.data.map((asset) => (
                <tr key={asset.id} id={asset.id === assets.data!.find((item) => item.status === 'PENDING_CLASSIFICATION')?.id ? 'registers-asset-pending' : undefined}>
                  <td className="ac-nowrap">{asset.inventoryNumber}</td>
                  <td>{asset.name}</td>
                  <td>{ASSET_KIND_LABEL[asset.kind]}</td>
                  <td className="ac-nowrap">{formatDate(asset.entryDate)}</td>
                  <td className="p-r ac-num">{formatAmount(asset.entryValue)}</td>
                  <td className="p-r ac-num">{asset.kind === 'FIXED_ASSET' ? formatAmount(asset.accumulated) : EMPTY}</td>
                  <td className="p-r ac-num">{formatAmount(asset.remaining)}</td>
                  <td>
                    <AccountingBadge descriptor={ASSET_STATUS[asset.status]} />
                  </td>
                  <td className="p-r ac-nowrap">
                    {!readOnly && asset.status !== 'DISPOSED' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setClassifying({
                            asset,
                            form: {
                              name: asset.name,
                              documentRef: asset.documentRef,
                              supplierName: asset.supplierName ?? '',
                              inServiceDate: asset.inServiceDate ?? '',
                              depreciationClassCode: asset.depreciationClassCode ?? '',
                              normalLifeMonths: asset.normalLifeMonths ? String(asset.normalLifeMonths) : '',
                              isPassengerCar: asset.isPassengerCar,
                              monthlyDeductionCap: asset.monthlyDeductionCap === null ? '' : String(asset.monthlyDeductionCap),
                            },
                          })
                        }
                      >
                        {asset.status === 'PENDING_CLASSIFICATION' ? 'Clasifică' : 'Modifică'}
                      </Button>
                    )}
                    {asset.kind === 'FIXED_ASSET' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy !== null}
                        onClick={() =>
                          run(`sheet-${asset.id}`, async () =>
                            downloadBlob(await accountingApi.assets.exportSheet(summary.id, asset.id, 'pdf'), `Fisa_MF_${asset.inventoryNumber}_${summary.cui}.pdf`),
                          )
                        }
                      >
                        Fișa MF
                      </Button>
                    )}
                    {!readOnly && asset.status !== 'DISPOSED' && (
                      <Button size="sm" variant="ghost" onClick={() => setDisposing({ asset, date: today() })}>
                        Ieșire
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ReasonDialog
        open={deciding !== null}
        title={deciding ? `${deciding.candidate.description} · ${formatAmount(Math.abs(deciding.candidate.amount))} lei` : ''}
        requireReason={false}
        canSubmit={Boolean(deciding && (deciding.decision === 'EXPENSE' || deciding.name.trim()))}
        onClose={() => setDeciding(null)}
        onSubmit={async (reason) => {
          if (!deciding) return
          await accountingApi.assets.decide(summary.id, deciding.candidate.ledgerEntryId, deciding.decision, deciding.name.trim() || null, reason || null)
          reload()
        }}
      >
        {deciding && (
          <>
            <SelectField label="Tratament" value={deciding.decision} onChange={(decision: FixedAssetDecision) => setDeciding({ ...deciding, decision })} options={DECISIONS} />
            {deciding.decision !== 'EXPENSE' && <TextInput label="Denumire" value={deciding.name} onChange={(name) => setDeciding({ ...deciding, name })} />}
          </>
        )}
      </ReasonDialog>

      <ReasonDialog
        open={classifying !== null}
        title={classifying ? `${classifying.asset.inventoryNumber} ${classifying.asset.name}` : ''}
        requireReason={false}
        canSubmit={classifyValid}
        onClose={() => setClassifying(null)}
        onSubmit={async (reason) => {
          if (!classifying) return
          const form = classifying.form
          await accountingApi.assets.classify(summary.id, classifying.asset.id, {
            name: form.name.trim(),
            documentRef: form.documentRef.trim(),
            supplierName: form.supplierName.trim() || null,
            inServiceDate: form.inServiceDate || null,
            depreciationClassCode: form.depreciationClassCode.trim() || null,
            normalLifeMonths: form.normalLifeMonths ? Number(form.normalLifeMonths) : null,
            reason: reason || null,
            isPassengerCar: classifying.asset.kind === 'FIXED_ASSET' && form.isPassengerCar,
            monthlyDeductionCap: classifying.asset.kind === 'FIXED_ASSET' ? cap : null,
          })
          reload()
        }}
      >
        {classifyForm && classifying && (
          <>
            <TextInput label="Denumire" value={classifyForm.name} onChange={(name) => setClassify({ name })} />
            <div className="ac-fields ac-fields--2">
              <TextInput label="Document de achiziție" value={classifyForm.documentRef} onChange={(documentRef) => setClassify({ documentRef })} />
              <TextInput label="Furnizor" value={classifyForm.supplierName} onChange={(supplierName) => setClassify({ supplierName })} />
            </div>
            <DateField label="Punere în funcțiune" value={classifyForm.inServiceDate} onChange={(iso) => setClassify({ inServiceDate: iso })} />
            {classifying.asset.kind === 'FIXED_ASSET' && (
              <Check
                checked={classifyForm.isPassengerCar}
                onChange={(checked) =>
                  setClassify({
                    isPassengerCar: checked,
                    // Autoturismele au un singur cod în catalog.
                    depreciationClassCode: checked && !classifyForm.depreciationClassCode.trim() ? CAR_CLASS_CODE : classifyForm.depreciationClassCode,
                  })
                }
              >
                Autoturism
              </Check>
            )}
            {classifying.asset.kind === 'FIXED_ASSET' && (
              <div className="ac-fields ac-fields--2">
                <TextInput label="Clasa (HG 2139/2004)" value={classifyForm.depreciationClassCode} onChange={(depreciationClassCode) => setClassify({ depreciationClassCode })} />
                <TextInput
                  label="Durata normală (luni)"
                  type="number"
                  value={classifyForm.normalLifeMonths}
                  onChange={(normalLifeMonths) => setClassify({ normalLifeMonths })}
                  error={lifeValid ? undefined : classifyForm.isPassengerCar ? `${CAR_LIFE.min}–${CAR_LIFE.max}` : `${lifeRange.min}–${lifeRange.max}`}
                  hint={lifeValid && classifyForm.isPassengerCar ? `${CAR_LIFE.min}–${CAR_LIFE.max}` : undefined}
                />
              </div>
            )}
            {classifying.asset.kind === 'FIXED_ASSET' && (
              <TextInput
                label="Plafon deductibil lunar (lei)"
                value={classifyForm.monthlyDeductionCap}
                onChange={(monthlyDeductionCap) => setClassify({ monthlyDeductionCap })}
                error={capValid ? undefined : 'Sumă invalidă'}
              />
            )}
          </>
        )}
      </ReasonDialog>

      <ReasonDialog
        open={disposing !== null}
        title={disposing ? `Ieșire din gestiune · ${disposing.asset.inventoryNumber}` : ''}
        reasonLabel="Motivul ieșirii"
        destructive
        onClose={() => setDisposing(null)}
        onSubmit={async (reason) => {
          if (!disposing) return
          await accountingApi.assets.dispose(summary.id, disposing.asset.id, disposing.date, reason)
          reload()
        }}
      >
        {disposing && (
          <DateField label="Data ieșirii" value={disposing.date} onChange={(iso) => setDisposing({ ...disposing, date: iso })} />
        )}
      </ReasonDialog>

      <ReasonDialog
        open={manual !== null}
        title="Activ adus ca aport"
        requireReason={false}
        canSubmit={manualValid}
        onClose={() => setManual(null)}
        onSubmit={async (reason) => {
          if (!manual) return
          await accountingApi.assets.create(summary.id, {
            name: manual.name.trim(),
            kind: manual.kind,
            entryDate: manual.entryDate,
            entryValue: parseAmount(manual.entryValue) ?? 0,
            documentRef: manual.documentRef.trim(),
            supplierName: null,
            reason: reason || null,
          })
          reload()
        }}
      >
        {manual && (
          <>
            <TextInput label="Denumire" value={manual.name} onChange={(name) => setManual({ ...manual, name })} />
            <SelectField
              label="Fel"
              value={manual.kind}
              onChange={(kind: AssetKind) => setManual({ ...manual, kind })}
              options={[
                { value: 'FIXED_ASSET', label: ASSET_KIND_LABEL.FIXED_ASSET },
                { value: 'INVENTORY_OBJECT', label: ASSET_KIND_LABEL.INVENTORY_OBJECT },
              ]}
            />
            <div className="ac-fields ac-fields--2">
              <DateField label="Data intrării" value={manual.entryDate} onChange={(iso) => setManual({ ...manual, entryDate: iso })} fullWidth />
              <TextInput label="Valoare de intrare (lei)" value={manual.entryValue} onChange={(entryValue) => setManual({ ...manual, entryValue })} />
            </div>
            <TextInput label="Document (proces-verbal de aport)" value={manual.documentRef} onChange={(documentRef) => setManual({ ...manual, documentRef })} />
          </>
        )}
      </ReasonDialog>
    </section>
  )
}
