// utils/orderApiMapper.ts

// 주문 API 데이터 매핑 유틸

export interface OrderFormData {
  // 의뢰자 정보 (접수자 정보)
  clientName: string
  clientPhone: string
  clientDeptName: string
  clientChargeName: string
  
  // 출발지 정보
  senderName: string
  senderPhone: string
  senderPostcode: string
  senderAddress: string
  senderDetailAddress: string
  senderDeptName: string
  senderChargeName: string
  
  // 도착지 정보
  receiverName: string
  receiverPhone: string
  receiverPostcode: string
  receiverAddress: string
  receiverDetailAddress: string
  receiverDeptName: string
  receiverChargeName: string
  
  // 물품 정보
  itemName: string
  itemType: string // 1:서류봉투, 2:소박스, 3:중박스, 4:대박스, 5:기타
  itemWeight: string
  itemSize: string
  deliveryType: string // kind - 배송수단 (1:오토, 2:다마스, 3:트럭, 5:라보)
  deliveryOption: string // kind_etc - 배송수단 옵션 (짐받이, 톤수)
  carKind?: string // car_kind - 트럭 차종구분 코드 (트럭일 때만)
  paymentMethod: string // pay_gbn - 지급방법
  deliveryMethod: string // doc - 배송방법 (편도/왕복/경유)
  speedType: string // sfast - 배송선택 (일반/급송)
  
  // 예약 접수
  isReservation: boolean // 예약 여부
  reservationDate: string // 예약일자
  reservationTime: string // 예약시간 (자유입력)
  
  // 추가 옵션
  handleWithCare: boolean // 취급주의
  directReceipt: boolean // 수령인 직접수령
  memo: string // 요청사항 (memo 필드에만 적용)
  additionalMemo?: string // 🎯 추가 요청사항 필드 추가
}

export interface ParsedAddress {
  sido: string
  gugun: string
  dong: string
  ri: string
  jibun?: string 
}

// 🎯 최종 메모 생성 함수 추가
export const generateFinalMemo = (itemName: string = '', additionalMemo: string = ''): string => {
  const parts = []
  
  // 물품명이 있으면 추가
  if (itemName && itemName.trim()) {
    parts.push(itemName.trim())
  }
  
  // 추가 요청사항이 있으면 추가
  if (additionalMemo && additionalMemo.trim()) {
    parts.push(additionalMemo.trim())
  }
  
  // 물품명과 추가 요청사항을 " / "로 구분하여 결합
  return parts.join(' / ')
}

// 에러 메시지 추출 헬퍼 함수
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }
  if (typeof error === 'string') {
    return error
  }
  return '알 수 없는 오류가 발생했습니다'
}

// ✅ 수정된 트럭 여부 확인 함수 (먼저 정의)
export function isTruckType(deliveryType: string): boolean {
  return deliveryType === '3'
}

// ✅ 수정된 배송수단 옵션 필요 여부 확인
export function needsDeliveryOption(deliveryType: string): boolean {
  return deliveryType === '1' || deliveryType === '3' // 오토바이 또는 트럭
}

// ✅ 수정된 배송수단별 옵션 타입 반환
export function getDeliveryOptionType(deliveryType: string): 'carrier' | 'tonnage' | null {
  if (deliveryType === '1') return 'carrier' // 오토바이 - 짐받이
  if (deliveryType === '3') return 'tonnage' // 트럭 - 톤수
  return null
}

// ✅ 수정된 배송수단 카테고리
export const DELIVERY_CATEGORIES = {
  '1': {
    name: '오토바이',
    description: '서류, 소형 물품 (최대 5kg)',
    icon: '🏍️',
    value: '1'
  },
  '2': {
    name: '다마스',
    description: '중소형 박스 (최대 350kg)',
    icon: '🚐',
    value: '2'
  },
  '3': {
    name: '트럭',
    description: '대형 화물 (1톤 이상)',
    icon: '🚛',
    value: '3'
  },
  '5': {
    name: '라보',
    description: '중형 박스 (최대 500kg)',
    icon: '🚚',
    value: '5'
  }
} as const

// ✅ 수정된 트럭 톤수 옵션 (이미지 데이터 기반, 't' 단위)
export const TRUCK_TONNAGE_OPTIONS = {
  '1t': {
    name: '1톤 트럭',
    description: '대형 박스, 가구류 (최대 1톤)',
    icon: '🚛',
    value: '1t'
  },
  '1.4t': {
    name: '1.4톤 트럭',
    description: '중대형 박스 (최대 1.4톤)',
    icon: '🚛',
    value: '1.4t'
  },
  '2.5t': {
    name: '2.5톤 트럭',
    description: '대량 화물 (최대 2.5톤)',
    icon: '🚛',
    value: '2.5t'
  },
  '3.5t': {
    name: '3.5톤 트럭',
    description: '중대형 화물 (최대 3.5톤)',
    icon: '🚛',
    value: '3.5t'
  },
  '5t': {
    name: '5톤 트럭',
    description: '대형 화물 (최대 5톤)',
    icon: '🚛',
    value: '5t'
  },
  '8t': {
    name: '8톤 트럭',
    description: '대형 화물 (최대 8톤)',
    icon: '🚚',
    value: '8t'
  },
  '11t': {
    name: '11톤 트럭',
    description: '대량 화물 (최대 11톤)',
    icon: '🚚',
    value: '11t'
  },
  '14t': {
    name: '14톤 트럭',
    description: '대량 화물 (최대 14톤)',
    icon: '🚚',
    value: '14t'
  },
  '15t': {
    name: '15톤 트럭',
    description: '대량 화물 (최대 15톤)',
    icon: '🚚',
    value: '15t'
  },
  '18t': {
    name: '18톤 트럭',
    description: '초대형 화물 (최대 18톤)',
    icon: '🚚',
    value: '18t'
  },
  '25t': {
    name: '25톤 트럭',
    description: '초대형 화물 (최대 25톤)',
    icon: '🚚',
    value: '25t'
  }
} as const

// 트럭 차종 구분 코드
export const TRUCK_CAR_KINDS = {
  '01': { name: '플축카고', description: '플랫베드 축 카고' },
  '11': { name: '리프트카고', description: '리프트 카고' },
  '12': { name: '플러스리', description: '플러스 리어' },
  '42': { name: '플축리', description: '플랫베드 축 리어' },
  '02': { name: '윙바디', description: '윙바디' },
  '03': { name: '플러스윙', description: '플러스 윙' },
  '04': { name: '축윙', description: '축 윙' },
  '05': { name: '플축윙', description: '플랫베드 축 윙' },
  '14': { name: '리프트윙', description: '리프트 윙' },
  '16': { name: '플러스윙리', description: '플러스 윙 리어' },
  '17': { name: '플축윙리', description: '플랫베드 축 윙 리어' },
  '06': { name: '탑', description: '탑차' },
  '08': { name: '리프트탑', description: '리프트 탑차' },
  '07': { name: '호루', description: '호루' },
  '50': { name: '리프트호루', description: '리프트 호루' },
  '47': { name: '자바라', description: '자바라' },
  '51': { name: '리프트자바라', description: '리프트 자바라' },
  '18': { name: '냉동탑', description: '냉동 탑차' },
  '19': { name: '냉장탑', description: '냉장 탑차' },
  '21': { name: '냉동윙', description: '냉동 윙바디' },
  '22': { name: '냉장윙', description: '냉장 윙바디' },
  '23': { name: '냉동탑리', description: '냉동 탑차 리어' },
  '24': { name: '냉장탑리', description: '냉장 탑차 리어' },
  '25': { name: '냉동플축윙', description: '냉동 플랫베드 축 윙' },
  '26': { name: '냉장플축윙', description: '냉장 플랫베드 축 윙' },
  '27': { name: '냉동플축리', description: '냉동 플랫베드 축 리어' },
  '28': { name: '냉장플축리', description: '냉장 플랫베드 축 리어' },
  '29': { name: '평카', description: '평카' },
  '30': { name: '로브이', description: '로브이' },
  '31': { name: '츄레라', description: '츄레라' },
  '34': { name: '로베드', description: '로베드' },
  '32': { name: '사다리', description: '사다리차' },
  '33': { name: '초장축', description: '초장축' }
} as const

// ✅ 수정된 전체 배송수단
export const DELIVERY_TYPES = {
  '1': {
    name: '오토바이',
    description: '서류, 소형 물품 (최대 5kg)',
    icon: '🏍️'
  },
  '2': {
    name: '다마스',
    description: '중소형 박스 (최대 350kg)',
    icon: '🚐'
  },
  '3': {
    name: '트럭',
    description: '대형 화물 (1톤 이상)',
    icon: '🚛'
  },
  '5': {
    name: '라보',
    description: '중형 박스 (최대 500kg)',
    icon: '🚚'
  }
} as const

// ✅ 수정된 물품 무게 기반 차량 추천 함수
export function getRecommendedDeliveryType(itemWeight: string, itemType: string): string[] {
  const weight = parseFloat(itemWeight.replace(/[^0-9.]/g, '')) || 0
  const unit = itemWeight.toLowerCase()
  
  // kg 단위로 변환
  let weightInKg = weight
  if (unit.includes('g') && !unit.includes('kg')) {
    weightInKg = weight / 1000
  } else if (unit.includes('t') || unit.includes('톤')) {
    weightInKg = weight * 1000
  }
  
  // 서류는 항상 오토바이 추천
  if (itemType === '1') {
    return ['1']
  }
  
  // 무게별 추천 차량
  if (weightInKg <= 5) {
    return ['1', '2'] // 오토바이, 다마스
  } else if (weightInKg <= 350) {
    return ['2', '5'] // 다마스, 라보
  } else if (weightInKg <= 500) {
    return ['5', '3'] // 라보, 트럭
  } else {
    return ['3'] // 트럭
  }
}

// 물품명 기반 자동 분류 함수
export function getAutoItemType(itemName: string): string {
  const name = itemName.toLowerCase().replace(/\s+/g, '')
  
  // 서류봉투 (1)
  const documentKeywords = [
    '서류', '문서', '계약서', '계약', '서신', '편지', '봉투', 
    '증명서', '신청서', '보고서', '명세서', '영수증', '카드',
    '신분증', '여권', '면허증', '등본', '초본', '공문'
  ]
  if (documentKeywords.some(keyword => name.includes(keyword))) {
    return '1'
  }
  
  // 대박스 (4) - 우선 체크
  const largeKeywords = [
    '대형', '큰', '대박스', '가전', '모니터', '티브이', 'tv', 
    '냉장고', '세탁기', '에어컨', '가구', '책상', '의자', '소파',
    '침대', '장롱', '선반', '캐비닛', '테이블'
  ]
  if (largeKeywords.some(keyword => name.includes(keyword))) {
    return '4'
  }
  
  // 소박스 (2)
  const smallKeywords = [
    '소형', '작은', '소박스', '액세서리', '화장품', '약', '의약품',
    '키', '열쇠', '카드', '폰', '핸드폰', '휴대폰', '시계', '반지',
    '목걸이', '귀걸이', '팔찌', '선글라스'
  ]
  if (smallKeywords.some(keyword => name.includes(keyword))) {
    return '2'
  }
  
  // 기본값: 중박스 (3)
  return '3'
}

// 물품 종류별 정보
export const ITEM_TYPES = {
  '1': { name: '서류', icon: '📄', description: '문서, 계약서, 서류 등' },
  '2': { name: '소박스', icon: '📦', description: '소형 물품, 액세서리 등' },
  '3': { name: '중박스', icon: '📦', description: '일반 물품, 의류, 도서 등' },
  '4': { name: '대박스', icon: '📦', description: '대형 물품, 가전제품 등' },
  '5': { name: '기타', icon: '📋', description: '기타 물품' }
}

// 배송수단 옵션
export const DELIVERY_OPTIONS = {
  // 오토바이 옵션
  '': { name: '기본', description: '기본 배송' },
  'carrier': { name: '짐받이', description: '짐받이 이용 배송' }
}

// 지급방법 옵션
export const PAYMENT_METHODS = {
  '1': { name: '현불', description: '현금으로 결제' },
  '2': { name: '착불', description: '도착지에서 결제' },
  '3': { name: '신용', description: '월 신용 결제' },
  '4': { name: '송금', description: '계좌 이체' },
  '5': { name: '수금', description: '수금 결제' }
}

// 배송방법 옵션
export const DELIVERY_METHODS = {
  '1': { name: '편도', description: '편도 배송' },
  '2': { name: '왕복', description: '왕복 배송' },
  '3': { name: '경유', description: '경유 배송' }
}

// 배송선택 옵션
export const SPEED_TYPES = {
  '1': { name: '일반', description: '일반 배송' },
  '3': { name: '급송', description: '긴급 배송' }
}

// 거래처별 운임 계산 함수
export async function calculateClientShippingCost(
  clientCode: string,
  formData: OrderFormData,
  senderAddress: ParsedAddress,
  receiverAddress: ParsedAddress
): Promise<number> {
  try {
    console.log('🔍 거래처별 운임 계산 시작:', {
      clientCode,
      deliveryType: formData.deliveryType,
      itemType: formData.itemType,
      startRegion: senderAddress,
      endRegion: receiverAddress
    })

    // 거래처별 운임 설정 조회
    const response = await fetch(`/api/clients/${clientCode}/shipping-rate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        startDong: senderAddress.dong,
        endDong: receiverAddress.dong,
        deliveryType: formData.deliveryType,
        itemType: formData.itemType
      })
    })

    if (response.status === 404) {
      console.log('⚠️ 거래처별 운임 설정 없음, 폴백 운임 사용')
      throw new Error('거래처별 운임 설정 없음')
    }

    if (!response.ok) {
      console.log(`⚠️ API 응답 오류: ${response.status}, 폴백 운임 사용`)
      throw new Error(`API 응답 오류: ${response.status}`)
    }

    const result = await response.json()
    
    if (result.success && result.data) {
      const rate = result.data
      
      console.log('✅ 거래처별 운임 적용:', {
        basePrice: rate.basePrice,
        isDefault: result.isDefault
      })

      // 기본 운임 계산
      let totalCost = rate.basePrice

      // 급송 추가요금
      if (formData.speedType === '3') {
        totalCost += rate.speedSurcharge
        console.log(`🚀 급송 추가요금: +${rate.speedSurcharge}원`)
      }

      // 배송방법별 추가요금
      if (formData.deliveryMethod === '2') { // 왕복
        totalCost += rate.methodSurcharge
        console.log(`↔️ 왕복 추가요금: +${rate.methodSurcharge}원`)
      } else if (formData.deliveryMethod === '3') { // 경유
        totalCost += rate.methodSurcharge
        console.log(`🔄 경유 추가요금: +${rate.methodSurcharge}원`)
      }

      // 짐받이 추가요금 (오토바이일 때)
      if (formData.deliveryType === '1' && formData.deliveryOption === 'carrier') {
        totalCost += rate.optionSurcharge
        console.log(`📦 짐받이 추가요금: +${rate.optionSurcharge}원`)
      }

      // 취급주의 추가요금
      if (formData.handleWithCare) {
        totalCost += rate.handleWithCareSurcharge
        console.log(`⚠️ 취급주의 추가요금: +${rate.handleWithCareSurcharge}원`)
      }

      const finalCost = Math.round(totalCost)
      
      console.log(`💰 최종 운임 계산:`, {
        basePrice: rate.basePrice,
        additionalCharges: Math.round(totalCost - rate.basePrice),
        finalCost: finalCost,
        routeInfo: result.isDefault ? '기본 운임' : `${senderAddress.dong}→${receiverAddress.dong} 전용 운임`
      })

      return finalCost
    } else {
      console.log('⚠️ 운임 데이터 없음, 폴백 운임 사용')
      throw new Error('운임 데이터 없음')
    }
  } catch (error) {
    const errorMessage = getErrorMessage(error)
    console.log('⚠️ 거래처별 운임 계산 실패, 폴백 운임 사용:', errorMessage)
    throw error
  }
}

// 기본 운임 계산 함수 (폴백용)
export function calculateShippingCostFallback(formData: OrderFormData): number {
  let baseCost = 0
  
  // 배송수단별 기본 요금
  const basePrices: { [key: string]: number } = {
    '1': 5000,    // 오토바이
    '2': 15000,   // 다마스
    '3': 25000,   // 트럭
    '5': 20000,   // 라보
  }
  
  baseCost = basePrices[formData.deliveryType] || 5000
  
  // 물품 종류별 추가 요금
  const itemSurcharges: { [key: string]: number } = {
    '1': 0,    // 서류
    '2': 2000, // 소박스
    '3': 3000, // 중박스
    '4': 5000, // 대박스
    '5': 3000  // 기타
  }
  
  baseCost += itemSurcharges[formData.itemType] || 0
  
  // 배송선택별 추가 요금
  if (formData.speedType === '3') {
    baseCost += 3000 // 급송
  }
  
  // 왕복 배송 추가 요금
  if (formData.deliveryMethod === '2') {
    baseCost += 5000
  }
  
  // 경유 배송 추가 요금
  if (formData.deliveryMethod === '3') {
    baseCost += 5000
  }
  
  // 짐받이 추가 요금 (오토바이일 때만)
  if (formData.deliveryType === '1' && formData.deliveryOption === 'carrier') {
    baseCost += 2000
  }
  
  // 취급주의 추가 요금
  if (formData.handleWithCare) {
    baseCost += 1000
  }
  
  return Math.round(baseCost)
}

// 시간 문자열을 시/분으로 파싱
export function parseReservationTime(timeInput: string) {
  let hour = '09'
  let minute = '00'
  
  if (!timeInput) {
    return { hour, minute, second: '00' }
  }
  
  // 입력값 정리
  const cleanInput = timeInput.replace(/\s+/g, ' ').trim()
  
  // 1. 기본 HH:MM 형식
  const timeMatch = cleanInput.match(/(\d{1,2}):(\d{2})/)
  if (timeMatch) {
    const hourNum = parseInt(timeMatch[1])
    const minuteNum = parseInt(timeMatch[2])
    if (hourNum >= 0 && hourNum <= 23 && minuteNum >= 0 && minuteNum <= 59) {
      hour = hourNum.toString().padStart(2, '0')
      minute = minuteNum.toString().padStart(2, '0')
    }
  }
  // 2. 오전/오후 HH시MM분 형식
  else {
    const koreanTimeMatch = cleanInput.match(/(오전|오후)?\s*(\d{1,2})시\s*(\d{1,2})?분?/)
    if (koreanTimeMatch) {
      const meridiem = koreanTimeMatch[1]
      let hourNum = parseInt(koreanTimeMatch[2])
      const minuteNum = koreanTimeMatch[3] ? parseInt(koreanTimeMatch[3]) : 0
      
      // 오전/오후 처리
      if (meridiem === '오후' && hourNum !== 12) {
        hourNum += 12
      } else if (meridiem === '오전' && hourNum === 12) {
        hourNum = 0
      }
      
      if (hourNum >= 0 && hourNum <= 23 && minuteNum >= 0 && minuteNum <= 59) {
        hour = hourNum.toString().padStart(2, '0')
        minute = minuteNum.toString().padStart(2, '0')
      }
    }
    // 3. 시간만 입력된 경우 (9시, 14시 등)
    else {
      const hourOnlyMatch = cleanInput.match(/(\d{1,2})시?/)
      if (hourOnlyMatch) {
        const hourNum = parseInt(hourOnlyMatch[1])
        if (hourNum >= 0 && hourNum <= 23) {
          hour = hourNum.toString().padStart(2, '0')
          minute = '00'
        }
      }
    }
  }
  
  return { 
    hour, 
    minute, 
    second: '00' 
  }
}

// 폼 데이터를 API 형식으로 변환 (토큰 검증 제거)
export async function mapFormDataToApi(
  formData: OrderFormData,
  token: string,
  senderAddressParsed: ParsedAddress,
  receiverAddressParsed: ParsedAddress,
  calculatedPrice: number,
  distance: number = 0
) {
  console.log('📝 API 데이터 매핑 시작')
  
  // 예약 시간 파싱
  let timeData = { hour: '09', minute: '00', second: '00' }
  if (formData.isReservation && formData.reservationTime) {
    timeData = parseReservationTime(formData.reservationTime)
  }
  
  // 예약 날짜
  let pickupDate = new Date().toISOString().split('T')[0].replace(/-/g, '')
  if (formData.isReservation && formData.reservationDate) {
    pickupDate = formData.reservationDate.replace(/-/g, '')
  }
  
  // 🎯 간소화된 주소 조합 로직 (API 지번 정보 활용)
  const generateLocationString = (
    parsedAddress: ParsedAddress,
    originalAddress: string,
    detailAddress: string
  ): string => {
    // 파싱된 주소 조합 (시도 구군 동)
    const parsedParts = [
      parsedAddress.sido,
      parsedAddress.gugun,
      parsedAddress.dong.replace('바로/', '') // 급송 표시 제거
    ].filter(part => part && part.trim()).join(' ')
    
    // 원본 주소에서 우편번호 제거
    const cleanOriginalAddress = originalAddress.replace(/^\[\d{5}\]\s*/, '').trim()
    
    // 🎯 API에서 제공하는 지번 정보 사용
    const jibun = parsedAddress.jibun || ''
    
    // 최종 조합: "파싱된주소 지번 (원본주소) 상세주소"
    let locationString = parsedParts
    
    // API에서 제공한 지번이 있으면 추가
    if (jibun) {
      locationString += ` ${jibun}`
    }
    
    // 원본 주소를 괄호 안에 추가
    if (cleanOriginalAddress) {
      locationString += ` (${cleanOriginalAddress})`
    }
    
    // 상세주소 추가
    if (detailAddress && detailAddress.trim()) {
      locationString += ` ${detailAddress.trim()}`
    }
    
    return locationString
  }
  
  // 출발지 위치 정보 생성
  const senderLocationString = generateLocationString(
    senderAddressParsed,
    formData.senderAddress,
    formData.senderDetailAddress
  )
  
  // 도착지 위치 정보 생성
  const receiverLocationString = generateLocationString(
    receiverAddressParsed,
    formData.receiverAddress,
    formData.receiverDetailAddress
  )
  
  console.log('🎯 주소 조합 결과 (API 지번 정보 활용):', {
    sender: {
      parsed: senderAddressParsed,
      jibun: senderAddressParsed.jibun,
      original: formData.senderAddress,
      detail: formData.senderDetailAddress,
      final: senderLocationString
    },
    receiver: {
      parsed: receiverAddressParsed,
      jibun: receiverAddressParsed.jibun,
      original: formData.receiverAddress,
      detail: formData.receiverDetailAddress,
      final: receiverLocationString
    }
  })
  
  // 🎯 최종 메모 생성 (물품명 + 추가 요청사항)
  const finalMemo = generateFinalMemo(formData.itemName, formData.additionalMemo || formData.memo)
  console.log('📝 최종 메모 생성:', {
    itemName: formData.itemName,
    additionalMemo: formData.additionalMemo || formData.memo,
    finalMemo: finalMemo
  })
  
  console.log('💰 API 전송 운임:', calculatedPrice)
  
  // 기본 API 데이터
  const apiData = {
    // 기본 인증 정보
    m_code: process.env.NEXT_PUBLIC_INSUNG_M_CODE || "1119",
    cc_code: process.env.NEXT_PUBLIC_INSUNG_CC_CODE || "2076",
    token: token,
    type: 'json',
    
    // 사용자 ID
    user_id: '새한',
    
    // 의뢰자 정보
    c_name: formData.clientName,
    c_mobile: formData.clientPhone,
    c_dept_name: formData.clientDeptName || '',
    c_charge_name: formData.clientChargeName || formData.clientName,
    
    // 배송사유
    reason_desc: finalMemo || formData.itemName || '일반배송',
    
    // 출발지 정보
    s_start: formData.senderName,
    start_telno: formData.senderPhone,
    dept_name: formData.senderDeptName || '',
    charge_name: formData.senderChargeName || formData.senderName,
    start_sido: senderAddressParsed.sido,
    start_gugun: senderAddressParsed.gugun,
    start_dong: senderAddressParsed.dong,
    start_ri: senderAddressParsed.ri || '',
    // 🎯 API 지번 정보가 포함된 출발지 위치 정보
    start_location: senderLocationString,
    
    // 도착지 정보
    s_dest: formData.receiverName,
    dest_telno: formData.receiverPhone,
    dest_dept: formData.receiverDeptName || '',
    dest_charge: formData.receiverChargeName || formData.receiverName,
    dest_sido: receiverAddressParsed.sido,
    dest_gugun: receiverAddressParsed.gugun,
    dest_dong: receiverAddressParsed.dong,
    dest_ri: receiverAddressParsed.ri || '',
    // 🎯 API 지번 정보가 포함된 도착지 위치 정보
    dest_location: receiverLocationString,
    
    // 물품 및 배송 옵션
    kind: formData.deliveryType,
    kind_etc: formData.deliveryOption || '',
    pay_gbn: formData.paymentMethod,
    doc: formData.deliveryMethod,
    sfast: formData.speedType,
    item_type: formData.itemType,
    
    // 외부에서 계산된 운임 사용
    price: calculatedPrice.toString(),
    
    // 🎯 메모 필드에 물품명 + 추가 요청사항 포함
    memo: finalMemo || formData.itemName || '',
    
    // SMS 발송
    sms_telno: formData.clientPhone,
    use_check: formData.isReservation ? '3' : '1',
    
    // 예약일시
    pickup_date: pickupDate,
    pick_hour: timeData.hour,
    pick_min: timeData.minute,
    pick_sec: timeData.second,
    
    // 기타 필수 필드
    state: '10',
    distance: distance.toString(),
    cash_surtax_gbn: 'N',
    
    // 타임스탬프
    timestamp: Date.now().toString()
  }
  
  // ✅ 트럭일 때 차종 구분 코드 추가
  if (isTruckType(formData.deliveryType) && formData.carKind) {
    return {
      ...apiData,
      car_kind: formData.carKind
    }
  }
  
  return apiData
}