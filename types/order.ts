export interface Order {
    id: string
    customer: string
    date: string
    amount: number
    status: string
    user_id?: string
    company_name?: string // 추가
    company_id?: string // 추가
    departure_customer?: string
    departure_dong_name?: string
    destination_customer?: string
    destination_dong_name?: string
    details?: {
      user_id?: string
      internet_id?: string
      serial_number?: string
      customer_name?: string
      order_date?: string
      total_cost?: string
      order_state_code?: string
      [key: string]: any // 기타 가능한 속성들을 위한 인덱스 시그니처
    }
  }
  
  