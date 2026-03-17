import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"

type BadgeVariant = "default" | "secondary" | "destructive" | "outline"

interface StatusConfig {
  label: string
  variant: BadgeVariant
  className?: string
}

const defaultStatusMap: Record<string, StatusConfig> = {
  // General statuses
  ACTIVE: {
    label: "Active",
    variant: "default",
    className: "bg-emerald-600 text-white",
  },
  INACTIVE: {
    label: "Inactive",
    variant: "secondary",
  },
  PENDING: {
    label: "Pending",
    variant: "outline",
    className: "border-amber-500 text-amber-600 dark:text-amber-400",
  },
  SUSPENDED: {
    label: "Suspended",
    variant: "destructive",
  },

  // Attendance statuses
  PRESENT: {
    label: "Present",
    variant: "default",
    className: "bg-emerald-600 text-white",
  },
  ABSENT: {
    label: "Absent",
    variant: "destructive",
  },
  LATE: {
    label: "Late",
    variant: "outline",
    className: "border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
  },
  ON_LEAVE: {
    label: "On Leave",
    variant: "secondary",
  },
  HALF_DAY: {
    label: "Half Day",
    variant: "outline",
    className: "border-sky-500 text-sky-600 dark:text-sky-400",
  },

  // Inventory statuses
  IN_STOCK: {
    label: "In Stock",
    variant: "default",
    className: "bg-emerald-600 text-white",
  },
  LOW_STOCK: {
    label: "Low Stock",
    variant: "destructive",
  },
  OUT_OF_STOCK: {
    label: "Out of Stock",
    variant: "destructive",
    className: "bg-red-600 text-white",
  },

  // Payroll statuses
  PAID: {
    label: "Paid",
    variant: "default",
    className: "bg-emerald-600 text-white",
  },
  UNPAID: {
    label: "Unpaid",
    variant: "destructive",
  },
  PROCESSING: {
    label: "Processing",
    variant: "outline",
    className: "border-blue-500 text-blue-600 dark:text-blue-400",
  },

  // Approval statuses
  APPROVED: {
    label: "Approved",
    variant: "default",
    className: "bg-emerald-600 text-white",
  },
  REJECTED: {
    label: "Rejected",
    variant: "destructive",
  },
  CANCELLED: {
    label: "Cancelled",
    variant: "secondary",
  },

  // Message statuses
  SENT: {
    label: "Sent",
    variant: "default",
    className: "bg-emerald-600 text-white",
  },
  FAILED: {
    label: "Failed",
    variant: "destructive",
  },
  DRAFT: {
    label: "Draft",
    variant: "secondary",
  },
  QUEUED: {
    label: "Queued",
    variant: "outline",
    className: "border-blue-500 text-blue-600 dark:text-blue-400",
  },
  SENDING: {
    label: "Sending",
    variant: "outline",
    className: "border-amber-500 text-amber-600 dark:text-amber-400",
  },

  // Workflow statuses
  SUCCESS: {
    label: "Success",
    variant: "default",
    className: "bg-emerald-600 text-white",
  },
  SKIPPED: {
    label: "Skipped",
    variant: "outline",
    className: "border-amber-500 text-amber-600 dark:text-amber-400",
  },

  // Cash advance statuses
  PARTIALLY_PAID: {
    label: "Partially Paid",
    variant: "outline",
    className: "border-amber-500 text-amber-600 dark:text-amber-400",
  },
  FULLY_PAID: {
    label: "Fully Paid",
    variant: "default",
    className: "bg-emerald-600 text-white",
  },

  // Payroll record statuses
  COMPUTED: {
    label: "Computed",
    variant: "outline",
    className: "border-blue-500 text-blue-600 dark:text-blue-400",
  },
  ADJUSTED: {
    label: "Adjusted",
    variant: "outline",
    className: "border-purple-500 text-purple-600 dark:text-purple-400",
  },
  FINALIZED: {
    label: "Finalized",
    variant: "default",
    className: "bg-emerald-600 text-white",
  },
}

interface StatusBadgeProps {
  status: string
  statusMap?: Record<string, StatusConfig>
  className?: string
}

export function StatusBadge({
  status,
  statusMap,
  className,
}: StatusBadgeProps) {
  const mergedMap = { ...defaultStatusMap, ...statusMap }
  const config = mergedMap[status]

  if (!config) {
    return (
      <Badge variant="outline" className={className}>
        {status}
      </Badge>
    )
  }

  return (
    <Badge
      variant={config.variant}
      className={cn(config.className, className)}
    >
      {config.label}
    </Badge>
  )
}
