import { AddressInfo, ClientInfo, OrderItem, ItemDeliveryInfo } from '../types/bulkOrderTypes'

// 새 주소 정보 생성
export const createNewAddress = (baseAddress?: Partial<AddressInfo>): AddressInfo => ({
  id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
  name: baseAddress?.name || '',
  phone: baseAddress?.phone || '',
  postcode: baseAddress?.postcode || '',
  address: baseAddress?.address || '',
  detailAddress: baseAddress?.detailAddress || '',
  deptName: baseAddress?.deptName || '',
  chargeName: baseAddress?.chargeName || ''
})

// 기본 물품 배송 정보
export const getDefaultItemDelivery = (): ItemDeliveryInfo => ({
  itemName: '',
  itemType: '3',
  itemWeight: '',
  itemSize: '',
  deliveryType: '1',
  deliveryOption: '',
  tonnage: '1t',
  carKind: '',
  paymentMethod: '1',
  deliveryMethod: '1',
  speedType: '1',
  tripType: '1',
  sfast: '1',
  isReservation: false,
  reservationDate: '',
  reservationTime: '',
  handleWithCare: false,
  directReceipt: false,
  memo: '',
  additionalMemo: ''
})

// 최종 메모 생성 함수
export const generateFinalMemo = (itemName: string, additionalMemo: string = ''): string => {
  const parts = []
  if (itemName.trim()) {
    parts.push(itemName.trim())
  }
  if (additionalMemo.trim()) {
    parts.push(additionalMemo.trim())
  }
  return parts.join('\n')
}

// 의뢰자 정보를 주소 정보로 변환
export const clientInfoToAddressInfo = (clientInfo: ClientInfo): Partial<AddressInfo> => ({
  name: clientInfo.name,
  phone: clientInfo.phone,
  deptName: clientInfo.deptName,
  chargeName: clientInfo.chargeName
})

// 주소 정보를 의뢰자 정보로 변환
export const addressInfoToClientInfo = (addressInfo: AddressInfo): ClientInfo => ({
  name: addressInfo.name,
  phone: addressInfo.phone,
  deptName: addressInfo.deptName,
  chargeName: addressInfo.chargeName
})

// 자동 스크롤 함수
export const scrollToElement = (elementId: string) => {
  setTimeout(() => {
    const element = document.querySelector(`[data-id="${elementId}"]`)
    if (element) {
      element.scrollIntoView({ 
        behavior: 'smooth', 
        block: 'center',
        inline: 'nearest'
      })
    }
  }, 100)
}

// 주문 생성 함수
export const generateOrders = (
  senderList: AddressInfo[], 
  receiverList: AddressInfo[], 
  getDefaultItemDelivery: () => ItemDeliveryInfo
): OrderItem[] => {
  if (senderList.length === 0 || receiverList.length === 0) return []

  const orders: OrderItem[] = []
  
  // 1:N 또는 N:1 매칭
  if (senderList.length === 1) {
    // 출발지 1개, 도착지 N개
    receiverList.forEach(receiver => {
      orders.push({
        id: `${senderList[0].id}-${receiver.id}`,
        senderId: senderList[0].id,
        receiverId: receiver.id,
        itemDelivery: getDefaultItemDelivery(),
        calculatedCost: 0,
        isValid: false,
        errors: []
      })
    })
  } else if (receiverList.length === 1) {
    // 출발지 N개, 도착지 1개
    senderList.forEach(sender => {
      orders.push({
        id: `${sender.id}-${receiverList[0].id}`,
        senderId: sender.id,
        receiverId: receiverList[0].id,
        itemDelivery: getDefaultItemDelivery(),
        calculatedCost: 0,
        isValid: false,
        errors: []
      })
    })
  } else {
    // N:N 매칭 (최소값 기준)
    const minLength = Math.min(senderList.length, receiverList.length)
    for (let i = 0; i < minLength; i++) {
      orders.push({
        id: `${senderList[i].id}-${receiverList[i].id}`,
        senderId: senderList[i].id,
        receiverId: receiverList[i].id,
        itemDelivery: getDefaultItemDelivery(),
        calculatedCost: 0,
        isValid: false,
        errors: []
      })
    }
  }

  return orders
}

// 대량접수 유효성 검사
export const validateBulkOrder = (clientInfo: ClientInfo, orderItems: OrderItem[]) => {
  const errors: string[] = []
  
  if (!clientInfo.name || !clientInfo.phone) {
    errors.push('의뢰자 정보를 입력해주세요.')
  }
  
  if (orderItems.length === 0) {
    errors.push('주문 항목을 추가해주세요.')
  }
  
  const invalidOrders = orderItems.filter(order => !order.isValid)
  if (invalidOrders.length > 0) {
    errors.push(`${invalidOrders.length}개의 주문에 오류가 있습니다.`)
  }
  
  return {
    isValid: errors.length === 0,
    errors
  }
}