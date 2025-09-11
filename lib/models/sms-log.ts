import type { ObjectId } from "mongodb"

export interface SmsLog {
  _id?: ObjectId
  orderId: string // 내부 주문 ID
  orderSerialNumber: string // 접수번호 (인성데이터 API의 serial_number)
  type: "dispatch" | "pickup" | "complete" | "custom"
  recipient: string
  recipientName?: string
  content: string
  sentBy: string
  sentAt: Date
  status: "success" | "failed"
  errorMessage?: string
  receiptNum?: string // SMS 발송 접수번호 (팝빌에서 반환)
}

export interface SmsLogSummary {
  orderId: string
  orderSerialNumber: string // 접수번호
  sentTypes: {
    dispatch: boolean
    pickup: boolean
    complete: boolean
  }
  lastSentAt?: Date
}
