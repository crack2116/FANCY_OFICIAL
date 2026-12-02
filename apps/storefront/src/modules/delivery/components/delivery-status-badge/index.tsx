import { Badge } from "@modules/common/components/ui"
import {
  DELIVERY_STATUS_META,
  deliveryStatusLabel,
  type DeliveryStatus,
} from "@lib/delivery"

const DeliveryStatusBadge = ({
  status,
  className,
}: {
  status: DeliveryStatus
  className?: string
}) => {
  return (
    <Badge color={DELIVERY_STATUS_META[status].tone} className={className}>
      {deliveryStatusLabel(status)}
    </Badge>
  )
}

export default DeliveryStatusBadge
