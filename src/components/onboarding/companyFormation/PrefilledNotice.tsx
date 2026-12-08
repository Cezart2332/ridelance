/**
 * RL-04 — o singură linie deasupra grupului de câmpuri precompletate din buletin, nu câte un
 * semn pe fiecare rând.
 */
export function PrefilledNotice({ show }: { show: boolean }) {
  if (!show) return null
  return <p className="o-prefilled">Completat automat din buletin. Verifică datele.</p>
}
