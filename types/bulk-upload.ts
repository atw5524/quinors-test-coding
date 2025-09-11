// 주소 데이터 타입
export interface AddressData {
  sido: string
  gugun: string
  dong: string
  detail: string
  fullAddress: string
  buildingName?: string
  zonecode?: string
  comp_no?: string
  roadAddress?: string
  jibunAddress?: string
}

// 파싱된 데이터 아이템 타입
export interface ParsedDataItem {
  id: string
  name: string
  contact: string
  manager: string
  department: string
  address: {
    sido: string
    gugun: string
    dong: string
    detail: string
  }
  memo: string
  user_id: string
  comp_no?: string
  c_code: string
  contacts: Array<{
    id: string
    name: string
    department: string
    position: string
    phone: string
    internetId: string
    address: {
      sido: string
      gugun: string
      dong: string
      detail: string
    }
  }>
  type: "의뢰자" | "출발지" | "도착지"
  시도: string
  구군: string
  동: string
  상세주소: string
  주소: string
  // 예약 관련 필드
  use_check?: string | boolean
  pickup_date?: string
  pick_hour?: string
  pick_min?: string
  pick_sec?: string
  has_reservation?: boolean
  // 인성 서비스 관련 필드
  kind?: string
  sfast?: string
  pay_gbn?: string
  doc?: string
  insungState?: string
  state?: string
  // 추가 필드 - 운송 및 예약 정보
  운송수단?: string
  할증구분?: string
  결제구분?: string
  왕복구분?: string
  접수형태?: string
  예약시간?: string
  extraDetail?: string
  location?: string
  remark?: string
}

// 주소 처리 큐 아이템 타입
export interface ProcessingQueueItem {
  type: string
  index: number
  address: string
}

// 대기 중인 주소 처리 아이템 타입
export interface PendingAddressItem {
  index: number
  field: string
  value: string
  type: string
}

// 예약 정보 파싱 함수 - 엑셀 업로드 시 예약 정보 처리를 위한 유틸리티 함수
export function parseReservationTime(timeStr: string): {
  use_check: string
  pickup_date: string
  pick_hour: string
  pick_min: string
  pick_sec: string
  has_reservation: boolean // Add this property
} {
  // Default values
  const defaultResult = {
    use_check: "1", // Default: not using reservation
    pickup_date: "",
    pick_hour: "09",
    pick_min: "00",
    pick_sec: "00",
    has_reservation: false, // Default is false
  }

  // If no reservation time, return default
  if (!timeStr || timeStr.trim() === "") {
    return defaultResult
  }

  try {
    // Various date format handling
    // YYYY-MM-DD HH:MM or YYYY/MM/DD HH:MM format
    const dateTimePattern = /(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s+|T)(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/
    const match = timeStr.match(dateTimePattern)

    if (match) {
      const [_, year, month, day, hour, minute, second] = match
      return {
        use_check: "3", // Using reservation
        pickup_date: `${year}${month.padStart(2, "0")}${day.padStart(2, "0")}`,
        pick_hour: hour.padStart(2, "0"),
        pick_min: minute.padStart(2, "0"),
        pick_sec: second ? second.padStart(2, "0") : "00",
        has_reservation: true, // Set to true when we have a reservation
      }
    }

    // HH:MM format only (use today's date)
    const timeOnlyPattern = /^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/
    const timeMatch = timeStr.match(timeOnlyPattern)

    if (timeMatch) {
      const [_, hour, minute, second] = timeMatch
      const today = new Date()
      const year = today.getFullYear()
      const month = String(today.getMonth() + 1).padStart(2, "0")
      const day = String(today.getDate()).padStart(2, "0")

      return {
        use_check: "3", // Using reservation
        pickup_date: `${year}${month}${day}`,
        pick_hour: hour.padStart(2, "0"),
        pick_min: minute.padStart(2, "0"),
        pick_sec: second ? second.padStart(2, "0") : "00",
        has_reservation: true, // Set to true when we have a reservation
      }
    }
  } catch (error) {
    console.error(`Error parsing reservation time: ${timeStr}`, error)
  }

  // Return default if parsing fails
  return defaultResult
}

// 운송 수단 매핑 함수
export function mapTransportType(type: string): string {
  const transportMap: Record<string, string> = {
    오토: "오토",
    다마스: "다마스",
    라보: "라보",
    "1톤": "1톤",
    auto: "오토",
    damas: "다마스",
    labo: "라보",
    "1ton": "1톤",
  }

  return transportMap[type] || ""
}

// 할증 구분 매핑 함수
export function mapSurchargeType(type: string): string {
  const surchargeMap: Record<string, string> = {
    급송: "급송",
    야간: "야간",
    express: "급송",
    night: "야간",
  }

  return surchargeMap[type] || ""
}

// 결제 구분 매핑 함수
export function mapPaymentType(type: string): string {
  const paymentMap: Record<string, string> = {
    착불: "착불",
    선불: "선불",
    cod: "착불",
    prepaid: "선불",
  }

  return paymentMap[type] || ""
}

// 왕복 구분 매핑 함수
export function mapRoundTripType(type: string): string {
  const roundTripMap: Record<string, string> = {
    편도: "편도",
    왕복: "왕복",
    "one-way": "편도",
    "round-trip": "왕복",
  }

  return roundTripMap[type] || ""
}

// 접수 형태 매핑 함수
export function mapReceiptType(type: string): string {
  const receiptMap: Record<string, string> = {
    대기: "대기",
    접수: "접수",
    waiting: "대기",
    received: "접수",
  }

  return receiptMap[type] || ""
}
