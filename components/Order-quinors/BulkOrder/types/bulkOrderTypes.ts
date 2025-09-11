export interface BulkOrderFormProps {
  selectedInternetId?: string
  onSuccess: (result: BulkOrderResult) => void
  onClose: () => void
  initialClientInfo?: ClientInfo
  initialSenderList?: AddressInfo[]
  initialReceiverList?: AddressInfo[]
  initialStep?: BulkStep
}

export type BulkStep = 'client' | 'sender' | 'receiver' | 'orders'

export interface BulkProgress {
  current: number
  total: number
  successCount: number
  failCount: number
  currentOrderInfo?: string
}

export interface ManualInputState {
  isOpen: boolean
  type: 'client' | 'sender' | 'receiver'
  editingId?: string
  data: AddressInfo | ClientInfo
}

export interface AddressInfo {
  id: string
  name: string
  phone: string
  postcode: string
  address: string
  detailAddress: string
  deptName: string
  chargeName: string
}

export interface ClientInfo {
  name: string
  phone: string
  deptName: string
  chargeName: string
}

export interface ItemDeliveryInfo {
  itemName: string
  itemType: string
  itemWeight: string
  itemSize: string
  deliveryType: string
  deliveryOption: string
  tonnage: string
  carKind: string
  paymentMethod: string
  deliveryMethod: string
  speedType: string
  tripType: string
  sfast: string
  isReservation: boolean
  reservationDate: string
  reservationTime: string
  handleWithCare: boolean
  directReceipt: boolean
  memo: string
  additionalMemo: string
}

export interface OrderItem {
  id: string
  senderId: string
  receiverId: string
  itemDelivery: ItemDeliveryInfo
  calculatedCost: number
  isValid: boolean
  errors: string[]
  senderAddressParsed?: any
  receiverAddressParsed?: any
}

export interface BulkOrderResult {
  success: boolean
  results: Array<{
    success: boolean
    serialNumber?: string
    data?: any
    rawResponse?: any
  }>
  totalCount: number
  successCount: number
  failCount: number
  clientInfo: ClientInfo
  senderList: AddressInfo[]
  receiverList: AddressInfo[]
}

export interface ExcelParsedData {
  userId?: string
  clientInfo: ClientInfo
  senderList: AddressInfo[]
  receiverList: AddressInfo[]
  orderDetails: Array<{
    senderId: string
    receiverId: string
    itemDelivery: ItemDeliveryInfo
  }>
}

// 상수들
export const TRIP_TYPES = {
  '1': { name: '편도', description: '편도 배송' },
  '2': { name: '왕복', description: '왕복 배송' },
  '3': { name: '경유', description: '경유 배송' }
} as const

export const SFAST_TYPES = {
  '1': { name: '일반', description: '일반 배송' },
  '3': { name: '급송', description: '급송 배송' },
  '5': { name: '조조', description: '조조 배송' },
  '7': { name: '야간', description: '야간 배송' },
  '8': { name: '할증', description: '할증 배송' },
  '9': { name: '과적', description: '과적 배송' },
  '0': { name: '택배', description: '택배 배송' },
  'A': { name: '심야', description: '심야 배송' },
  'B': { name: '휴일', description: '휴일 배송' },
  'C': { name: '납품', description: '납품 배송' },
  'D': { name: '대기', description: '대기 배송' },
  'F': { name: '눈비', description: '눈비 배송' },
  '4': { name: '독차', description: '독차 배송' },
  '6': { name: '혼적', description: '혼적 배송' },
  'G': { name: '할인', description: '할인 배송' },
  'M': { name: '마일', description: '마일 배송' },
  'H': { name: '우편', description: '우편 배송' },
  'I': { name: '행랑', description: '행랑 배송' },
  'J': { name: '해외', description: '해외 배송' },
  'K': { name: '신문', description: '신문 배송' },
  'Q': { name: '퀵', description: '퀵 배송' },
  'N': { name: '보관', description: '보관 배송' },
  'O': { name: '혹한', description: '혹한 배송' },
  'P': { name: '상하차', description: '상하차 배송' },
  'R': { name: '명절', description: '명절 배송' }
} as const