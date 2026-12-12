export type DeliveryStatus =
  | 'PENDING'
  | 'TIMED_OUT'
  | 'CONFIRMED'
  | 'FAILED'

export type Attempt = {
  id?: string
  attemptNumber: number
  status: DeliveryStatus
  idempotencyKey?: string
  partnerResponse: string | null
  errorMessage: string | null
  createdAt?: string
  completedAt?: string | null
}

export type ReferralSummary = {
  id: string
  patientReference: string
  partnerId: string
  status: DeliveryStatus
  attemptCount: number
  partnerReceiptCount: number
  createdAt: string
}

export type Referral = {
  id: string
  patientReference: string
  partnerId: string
  status: DeliveryStatus
  createdAt: string
  attempts: Attempt[]
  partnerReceiptCount: number
}
