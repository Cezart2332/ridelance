import { Skeleton } from '../../dashboard/pfa-ui'

/**
 * Scheletul paginii, cu exact dimensiunile variantei finale — galeria cu raportul 16/10, titlul,
 * cardul lateral — ca să nu sară conținutul la sosire.
 */
export function VehicleDetailSkeleton() {
  return (
    <div className="s-vdp-skel">
      <div className="s-vdp-skel__gallery p-skel" />
      <div className="s-vdp__grid">
        <div className="s-vdp-skel__main">
          <Skeleton h={38} w="55%" />
          <Skeleton h={18} w="35%" />
          <div className="s-vdp-skel__pills">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} w={110} h={40} r={999} />
            ))}
          </div>
          <Skeleton h={160} r={12} style={{ marginTop: 24 }} />
        </div>
        <div className="s-vdp-skel__side">
          <Skeleton h={420} r={12} />
        </div>
      </div>
    </div>
  )
}
