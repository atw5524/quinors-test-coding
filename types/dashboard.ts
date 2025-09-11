// 경로: types/dashboard.ts

export interface User {
  id: string
  email?: string
  name?: string
  role?: string
}

export type OrderState = "10" | "11" | "12" | "20" | "30" | "40" | "50" | "90"
export type SortField = "order_date" | "serial_number" | "s_start" | "s_dest" | "state"
export type SortOrder = "asc" | "desc"

export interface Order {
  serial_number: string
  order_date: string
  s_start: string
  s_dest: string
  start_telno: string
  dest_telno: string
  charge_name: string
  dest_charge: string
  start_location: string
  dest_location: string
  state: OrderState
  kind: string
  pay_gbn: string
  doc: string
  memo: string
  price: string
  sfast?: string
  rider_id?: string
  rider_name?: string
  rider_mobile?: string
  rider_lon?: string
  rider_lat?: string
  estimated_arrival_time?: string
  last_updated?: string
  allocation_time?: string
  pickup_time?: string
  complete_time?: string
  car_weight?: string
  resolve_time?: string
  internet_id?: string 
}

export interface OrderDetailData {
  rider_lon?: string
  rider_lat?: string
  start_lon?: string
  start_lat?: string
  dest_lat?: string
  dest_lon?: string
  customer_name?: string
  customer_tel_number?: string
  customer_department?: string
  customer_duty?: string
  rider_code_no?: string
  rider_name?: string
  rider_tel_number?: string
  car_weight?: string
  serial_number?: string
  order_time?: string
  allocation_time?: string
  pickup_time?: string
  resolve_time?: string
  complete_time?: string
  reason?: string
  state?: OrderState | string
  departure_dong_name?: string
  departure_address?: string
  departure_tel_number?: string
  departure_company_name?: string
  destination_dong_name?: string
  destination_address?: string
  destination_tel_number?: string
  destination_company_name?: string
  summary?: string
  car_type?: string
  cargo_type?: string
  cargo_name?: string
  payment?: string
  save_state?: string
  total_cost?: string
  basic_cost?: string
  addition_cost?: string
  discount_cost?: string
  delivery_cost?: string
  doc?: string
  item_type?: string
  sfast?: string
  start_c_code?: string
  dest_c_code?: string
  start_department?: string
  start_duty?: string
  dest_department?: string
  dest_duty?: string
  happy_call?: string
  distance?: string
  order_regist_type?: boolean
  needsRouteCalculation?: boolean
  [key: string]: any
}

export interface RouteInfo {
  distance: number
  duration: number
  remainingDistance?: number
  remainingDuration?: number
  isTemporary?: boolean
  lastCalculated?: number
}

export interface MongoRouteInfo {
  orderId: string
  startCoordinates?: { lng: number; lat: number }
  destCoordinates?: { lng: number; lat: number }
  riderCoordinates?: { lng: number; lat: number }
  totalDistance: number
  totalDuration: number
  remainingDistance: number
  remainingDuration: number
  routePath: Array<{ lng: number; lat: number }>
  status: "pending" | "calculated" | "in_transit" | "completed" | "error"
  createdAt: Date
  updatedAt: Date
  lastCalculated: Date
  isTemporary?: boolean
}

export interface OrderFilters {
  state: string
  kind: string
  pay_gbn: string
  doc: string
  searchTerm: string
}

export interface AutoSendSettings {
  dispatch: boolean
  pickup: boolean
  complete: boolean
  cancel: boolean
  arrival: boolean
  pickup_zeiss: boolean
  dispatchDelay: number
  completeDelay: number
  
}

export interface InternetId {
  id: string
  username: string
  description: string
  memo?: string
  autoSendSettings?: AutoSendSettings
  locationSmsSettings?: LocationSmsSettings // ✅ 추가
  createdAt?: string
  updatedAt?: string
}

export interface LocationSmsSettings {
  start?: AutoSendSettings
  dest?: AutoSendSettings
}