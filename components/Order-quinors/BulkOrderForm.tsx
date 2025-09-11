'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { User, MapPin, Package, Plus, Trash2, ArrowRight, List, ChevronRight, ChevronLeft, Copy, ChevronUp, ChevronDown, Phone, Building, Check, X, Edit2, Save, RotateCcw, Users, Star, Heart, PlusCircle, Edit, Zap, Target, ArrowUp, ArrowDown, CornerDownLeft, Hash, FileSpreadsheet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/components/ui/use-toast'
import { Input } from '@/components/ui/input'
import { openDaumPostcode } from '@/utils/daum-Postcode'
import { getInsungToken, searchAddress, callInsungBulkOrderSubmitApi } from '@/lib/insung-api'
import { 
  mapFormDataToApi, 
  type OrderFormData, 
  type ParsedAddress,
  getAutoItemType,
  calculateShippingCostFallback,
  isTruckType,
  needsDeliveryOption,
  ITEM_TYPES,
  DELIVERY_TYPES,
  TRUCK_TONNAGE_OPTIONS,
  TRUCK_CAR_KINDS,
  SPEED_TYPES
} from '@/utils/orderApiMapper'
import { BulkOrderResult, AddressInfo, ClientInfo } from './OrderReceptionModal'
import { CustomerSelector } from '@/components/Order-quinors/ui/customer-selector'
import { customerToAddressInfo, customerToClientInfo } from '@/components/Order-quinors/utils/customer-utils'
import { Customer } from '@/components/Order-quinors/hook/use-customers'
import { useCustomers } from '@/components/Order-quinors/hook/use-customers'
import InputModal from '@/components/Order-quinors/input-modal'
import ExcelBulkUpload from './ExcelBulkUpload'

// TRIP_TYPES 상수 정의
const TRIP_TYPES = {
  '1': { name: '편도', description: '편도 배송' },
  '2': { name: '왕복', description: '왕복 배송' },
  '3': { name: '경유', description: '경유 배송' }
} as const

// 🎯 할증정보(sfast) 상수 정의 추가
const SFAST_TYPES = {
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

// OrderFormData 타입 확장
interface ExtendedOrderFormData extends OrderFormData {
  tripType: string
  sfast: string  // 🎯 할증정보 필드 추가
}

// 물품 배송 정보 타입
interface ItemDeliveryInfo {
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
  sfast: string  // 🎯 할증정보 필드 추가
  isReservation: boolean
  reservationDate: string
  reservationTime: string
  handleWithCare: boolean
  directReceipt: boolean
  memo: string
  additionalMemo: string
}

interface OrderItem {
  id: string
  senderId: string
  receiverId: string
  itemDelivery: ItemDeliveryInfo
  calculatedCost: number
  isValid: boolean
  errors: string[]
  senderAddressParsed?: ParsedAddress  // 🎯 파싱된 출발지 주소 캐시
  receiverAddressParsed?: ParsedAddress  // 🎯 파싱된 도착지 주소 캐시
}

interface BulkProgress {
  current: number
  total: number
  successCount: number
  failCount: number
  currentOrderInfo?: string
}

type BulkStep = 'client' | 'sender' | 'receiver' | 'orders'

interface BulkOrderFormProps {
  selectedInternetId?: string  // 🎯 optional로 변경
  onSuccess: (result: BulkOrderResult) => void
  onClose: () => void
  initialClientInfo?: ClientInfo
  initialSenderList?: AddressInfo[]
  initialReceiverList?: AddressInfo[]
  initialStep?: BulkStep
}

// 수기 입력 모달 상태 타입
interface ManualInputState {
  isOpen: boolean
  type: 'client' | 'sender' | 'receiver'
  editingId?: string
  data: AddressInfo | ClientInfo
}

// 엑셀 데이터 타입 (ExcelBulkUpload에서 사용)
interface ExcelParsedData {
  userId?: string  // 🎯 사용자 ID 추가
  clientInfo: ClientInfo
  senderList: AddressInfo[]
  receiverList: AddressInfo[]
  orderDetails: Array<{
    senderId: string
    receiverId: string
    itemDelivery: ItemDeliveryInfo
  }>
}

export default function BulkOrderForm({ 
  selectedInternetId, 
  onSuccess, 
  onClose,
  initialClientInfo,
  initialSenderList,
  initialReceiverList,
  initialStep = 'client'
}: BulkOrderFormProps) {
  const { toast } = useToast()
  const { customers, isLoading: customersLoading } = useCustomers()
  
  const [bulkStep, setBulkStep] = useState<BulkStep>(initialStep)
  const [bulkProgress, setBulkProgress] = useState<BulkProgress | null>(null)
  const [isProcessingBulk, setIsProcessingBulk] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  
  // 🎯 현재 사용자 ID 상태 추가
  const [currentUserId, setCurrentUserId] = useState<string>(selectedInternetId || '')
  
  // 엑셀 업로드 관련 상태
  const [showExcelUpload, setShowExcelUpload] = useState(false)
  
  // 접기/펼치기 상태 관리
  const [expandedSenders, setExpandedSenders] = useState<Set<string>>(new Set())
  const [expandedReceivers, setExpandedReceivers] = useState<Set<string>>(new Set())
  const [expandedOrders, setExpandedOrders] = useState<Set<string>>(new Set())
  
  // 선택 상태 관리 (일괄 적용용)
  const [selectedOrders, setSelectedOrders] = useState<Set<string>>(new Set())
  const [selectAll, setSelectAll] = useState(false)
  
  // 인라인 편집 상태 관리
  const [editingOrder, setEditingOrder] = useState<string | null>(null)
  const [editingField, setEditingField] = useState<string | null>(null)
  
  // 거래처 선택 모달 상태
  const [isCustomerSelectorOpen, setIsCustomerSelectorOpen] = useState(false)
  const [customerSelectorType, setCustomerSelectorType] = useState<'client' | 'sender' | 'receiver'>('client')
  const [customerSelectorTargetId, setCustomerSelectorTargetId] = useState<string | null>(null)
  
  // 수기 입력 모달 상태
  const [manualInputState, setManualInputState] = useState<ManualInputState>({
    isOpen: false,
    type: 'client',
    data: {
      id: '',
      name: '',
      phone: '',
      postcode: '',
      address: '',
      detailAddress: '',
      deptName: '',
      chargeName: ''
    }
  })
  
  // 공통 의뢰자 정보
  const [clientInfo, setClientInfo] = useState<ClientInfo>(initialClientInfo || {
    name: '',
    phone: '',
    deptName: '',
    chargeName: ''
  })
  
  // 대량접수용 데이터
  const [senderList, setSenderList] = useState<AddressInfo[]>(initialSenderList || [])
  const [receiverList, setReceiverList] = useState<AddressInfo[]>(initialReceiverList || [])
  const [orderItems, setOrderItems] = useState<OrderItem[]>([])

  // 🎯 주소 파싱 캐시 (성능 최적화)
  const [addressParseCache, setAddressParseCache] = useState<Map<string, ParsedAddress>>(new Map())

  // 🎯 사용자 ID 가져오기
  useEffect(() => {
    // props로 받은 selectedInternetId가 있으면 우선 사용
    if (selectedInternetId) {
      setCurrentUserId(selectedInternetId)
      return
    }

    const getUserId = () => {
      // 여러 방법으로 사용자 ID를 가져오기 시도
      try {
        // 1. localStorage에서 가져오기
        const userFromStorage = localStorage.getItem('user')
        if (userFromStorage) {
          const userData = JSON.parse(userFromStorage)
          if (userData.id || userData.userId || userData.username) {
            const userId = userData.id || userData.userId || userData.username
            setCurrentUserId(userId)
            console.log('✅ localStorage에서 사용자 ID 획득:', userId)
            return
          }
        }

        // 2. sessionStorage에서 가져오기
        const sessionUser = sessionStorage.getItem('user')
        if (sessionUser) {
          const userData = JSON.parse(sessionUser)
          if (userData.id || userData.userId || userData.username) {
            const userId = userData.id || userData.userId || userData.username
            setCurrentUserId(userId)
            console.log('✅ sessionStorage에서 사용자 ID 획득:', userId)
            return
          }
        }

        // 3. 쿠키에서 가져오기
        const cookies = document.cookie.split(';')
        for (const cookie of Array.from(cookies)) {
          const [name, value] = cookie.trim().split('=')
          if (name === 'userId' || name === 'user_id' || name === 'username') {
            setCurrentUserId(decodeURIComponent(value))
            console.log('✅ 쿠키에서 사용자 ID 획득:', decodeURIComponent(value))
            return
          }
        }

        // 4. URL 파라미터에서 가져오기
        const urlParams = new URLSearchParams(window.location.search)
        const userIdFromUrl = urlParams.get('userId') || urlParams.get('user_id')
        if (userIdFromUrl) {
          setCurrentUserId(userIdFromUrl)
          console.log('✅ URL 파라미터에서 사용자 ID 획득:', userIdFromUrl)
          return
        }

        console.log('⚠️ 사용자 ID를 찾을 수 없음, 기본값 사용')
        setCurrentUserId('guest') // 기본값
        
      } catch (error) {
        console.error('❌ 사용자 ID 가져오기 실패:', error)
        setCurrentUserId('guest')
      }
    }

    getUserId()
  }, [selectedInternetId])

  // 엑셀 데이터 적용 핸들러 (🎯 사용자 ID 처리 추가)
  const handleExcelDataParsed = useCallback((data: ExcelParsedData) => {
    // 🎯 엑셀에서 사용자 ID가 있으면 업데이트
    if (data.userId && data.userId !== currentUserId) {
      setCurrentUserId(data.userId)
      console.log('✅ 엑셀에서 사용자 ID 업데이트:', data.userId)
    }

    // 의뢰자 정보 설정
    setClientInfo(data.clientInfo)
    
    // 출발지/도착지 정보 설정
    setSenderList(data.senderList)
    setReceiverList(data.receiverList)
    
    // 주문 생성 및 설정
    const orders = data.orderDetails.map((detail, index) => ({
      id: `excel-order-${index}`,
      senderId: detail.senderId,
      receiverId: detail.receiverId,
      itemDelivery: detail.itemDelivery,
      calculatedCost: 0,
      isValid: false,
      errors: []
    }))
    
    setOrderItems(orders)
    setExpandedOrders(new Set(orders.map(o => o.id)))
    
    // 바로 주문 단계로 이동
    setBulkStep('orders')
    setShowExcelUpload(false)
    
    toast({
      title: "엑셀 데이터 적용 완료",
      description: `${orders.length}건의 주문이 생성되었습니다.`
    })
  }, [toast, currentUserId])

  // 자동 스크롤 함수
  const scrollToElement = useCallback((elementId: string) => {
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
  }, [])

  // 접기/펼치기 토글 함수들
  const toggleSenderExpanded = useCallback((id: string) => {
    setExpandedSenders(prev => {
      const newSet = new Set(prev)
      if (newSet.has(id)) {
        newSet.delete(id)
      } else {
        newSet.add(id)
      }
      return newSet
    })
  }, [])

  const toggleReceiverExpanded = useCallback((id: string) => {
    setExpandedReceivers(prev => {
      const newSet = new Set(prev)
      if (newSet.has(id)) {
        newSet.delete(id)
      } else {
        newSet.add(id)
      }
      return newSet
    })
  }, [])

  const toggleOrderExpanded = useCallback((id: string) => {
    setExpandedOrders(prev => {
      const newSet = new Set(prev)
      if (newSet.has(id)) {
        newSet.delete(id)
      } else {
        newSet.add(id)
      }
      return newSet
    })
  }, [])

  // 최종 메모 생성 함수
  const generateFinalMemo = useCallback((itemName: string, additionalMemo: string = ''): string => {
    const parts = []
    if (itemName.trim()) {
      parts.push(itemName.trim())
    }
    if (additionalMemo.trim()) {
      parts.push(additionalMemo.trim())
    }
    return parts.join('\n')
  }, [])

  // 🎯 lib/insung-api.ts의 searchAddress를 활용한 강화된 주소 파싱 함수
  const parseAddressForApi = useCallback(async (fullAddress: string, speedType: string = '1', isReceiver: boolean = false): Promise<ParsedAddress> => {
    try {
      console.log(`[API 주소 파싱] 🚀 시작: ${fullAddress} (속도: ${speedType}, 도착지: ${isReceiver})`)
      
      // 🎯 캐시 확인 (성능 최적화)
      const cacheKey = `${fullAddress}-${speedType}-${isReceiver}`
      if (addressParseCache.has(cacheKey)) {
        const cachedResult = addressParseCache.get(cacheKey)!
        console.log('[API 주소 파싱] ✅ 캐시에서 반환:', cachedResult)
        return cachedResult
      }
      
      // 🎯 lib/insung-api.ts의 searchAddress 함수 활용
      console.log('[API 주소 파싱] 🔄 searchAddress API 호출 중...')
      const addressData = await searchAddress(fullAddress)
      console.log('[API 주소 파싱] 📥 searchAddress API 응답:', addressData)
      
      if (addressData && Array.isArray(addressData) && addressData.length > 0) {
        const parsed = addressData[0]
        console.log('[API 주소 파싱] 📋 파싱된 원본 데이터:', parsed)
        
        // 🎯 API 응답에서 직접 데이터 추출
        const sido = parsed?.sido || ''
        const gugun = parsed?.gugun || ''
        let dong = parsed?.dong || ''
        const ri = parsed?.ri || ''
        // 🎯 API에서 제공하는 지번 정보 (address 필드)
        const jibun = parsed?.address || ''
        
        // 급송/긴급일 때 도착지만 바로/ 표시
        if ((speedType === '2' || speedType === '3') && isReceiver) {
          dong = `바로/${dong}`
          console.log('[API 주소 파싱] 🚀 급송/긴급 도착지 처리:', dong)
        }
        
        // 🎯 확장된 ParsedAddress 타입으로 반환
        const result = { 
          sido, 
          gugun, 
          dong, 
          ri,
          jibun // 🎯 지번 정보 추가
        }
        console.log('[API 주소 파싱] ✅ 최종 파싱 결과:', result)
        
        // 🎯 캐시에 저장
        setAddressParseCache(prev => new Map(prev).set(cacheKey, result))
        
        return result
      } else {
        console.log('[API 주소 파싱] ⚠️ API 응답이 비어있거나 유효하지 않음')
        throw new Error('API 응답이 비어있음')
      }
    } catch (error) {
      console.error('[API 주소 파싱] ❌ 오류 발생:', error)
      
      // 🎯 API 실패 시 강화된 수동 파싱으로 대체
      console.log('[API 주소 파싱] 🔄 강화된 수동 파싱으로 대체')
      const fallbackResult = parseAddressManually(fullAddress, speedType, isReceiver)
      console.log('[API 주소 파싱] 🛠️ 수동 파싱 결과:', fallbackResult)
      return fallbackResult
    }
  }, [addressParseCache, setAddressParseCache])

  // 🎯 강화된 수동 주소 파싱 함수 (중복 제거 및 정확도 대폭 향상)
 const parseAddressManually = useCallback((address: string, speedType: string = '1', isReceiver: boolean = false): ParsedAddress => {
    console.log(`[수동 주소 파싱] 🚀 주소: ${address}`)
    
    const result = {
      sido: "",
      gugun: "",
      dong: "",
      ri: "",
    }

    if (!address) {
      console.log(`[수동 주소 파싱] ⚠️ 빈 주소 - 기본값 반환`)
      return result
    }

    // 주소를 공백으로 분할하되, 연속된 공백은 하나로 처리
    const addressParts = address.trim().split(/\s+/).filter(part => part.length > 0)
    console.log(`[수동 주소 파싱] 📋 주소 분할:`, addressParts)

    // 🎯 시도 패턴 정의 (함수 내부로 이동)
    const sidoPattern = /(서울특별시|서울|부산광역시|부산|대구광역시|대구|인천광역시|인천|광주광역시|광주|대전광역시|대전|울산광역시|울산|세종특별자치시|세종|경기도|경기|강원특별자치도|강원도|강원|충청북도|충북|충청남도|충남|전라북도|전북|전라남도|전남|경상북도|경북|경상남도|경남|제주특별자치도|제주도|제주)/

    // 🎯 시도 파싱 (첫 번째 부분에서)
    if (addressParts.length > 0) {
      const sidoMatch = addressParts[0].match(sidoPattern)
      if (sidoMatch) {
        result.sido = sidoMatch[0]
        console.log(`[수동 주소 파싱] ✅ 시도 매칭: ${result.sido}`)
      } else {
        // 첫 번째 부분이 시도가 아닌 경우, 전체에서 시도 찾기
        for (const part of Array.from(addressParts)) {
          const match = part.match(sidoPattern)
          if (match) {
            result.sido = match[0]
            console.log(`[수동 주소 파싱] ✅ 시도 후방 매칭: ${result.sido}`)
            break
          }
        }
      }
    }

    // 🎯 구군 파싱 (시도 다음 부분 또는 시군구 패턴 매칭)
    if (addressParts.length > 1) {
      const gugunPattern = /(.+[시군구])/
      let gugunFound = false
      
      for (let i = 0; i < addressParts.length; i++) {
        const part = addressParts[i]
        
        // 시도를 건너뛰고 구군 찾기
        if (result.sido && part.includes(result.sido.replace('도', '').replace('특별시', '').replace('광역시', '').replace('특별자치시', '').replace('특별자치도', ''))) {
          continue
        }
        
        const gugunMatch = part.match(gugunPattern)
        if (gugunMatch && !gugunFound) {
          result.gugun = gugunMatch[0]
          gugunFound = true
          console.log(`[수동 주소 파싱] ✅ 구군 매칭: ${result.gugun}`)
          break
        }
      }
      
      // 패턴 매칭이 안 된 경우, 두 번째 부분을 구군으로 사용 (시도가 아닌 경우)
      if (!result.gugun && addressParts.length > 1) {
        const candidateGugun = addressParts[1]
        if (!candidateGugun.match(sidoPattern)) {
          result.gugun = candidateGugun
          console.log(`[수동 주소 파싱] 🔧 구군 기본: ${result.gugun}`)
        }
      }
    }

    // 🎯 동/읍/면 파싱 (강화된 중복 제거 로직)
    if (addressParts.length > 2) {
      const dongPattern = /(.+[동읍면])/
      const roadPattern = /(.+[로길])/
      let dongFound = false
      
      // 이미 사용된 부분들을 추적
      const usedParts = new Set<number>()
      if (result.sido) {
        addressParts.forEach((part, index) => {
          if (part.includes(result.sido.replace('도', '').replace('특별시', '').replace('광역시', '').replace('특별자치시', '').replace('특별자치도', ''))) {
            usedParts.add(index)
          }
        })
      }
      if (result.gugun) {
        addressParts.forEach((part, index) => {
          if (part === result.gugun) {
            usedParts.add(index)
          }
        })
      }
      
      // 🎯 동/읍/면 우선 검색 (중복 제거)
      for (let i = 0; i < addressParts.length; i++) {
        if (usedParts.has(i)) continue // 이미 사용된 부분 건너뛰기
        
        const part = addressParts[i]
        const dongMatch = part.match(dongPattern)
        
        if (dongMatch && !dongFound) {
          result.dong = dongMatch[0]
          dongFound = true
          usedParts.add(i)
          console.log(`[수동 주소 파싱] ✅ 동 매칭: ${result.dong}`)
          break
        }
      }
      
      // 🎯 동을 찾지 못한 경우 도로명 검색 (중복 제거)
      if (!result.dong) {
        for (let i = 0; i < addressParts.length; i++) {
          if (usedParts.has(i)) continue // 이미 사용된 부분 건너뛰기
          
          const part = addressParts[i]
          const roadMatch = part.match(roadPattern)
          
          if (roadMatch) {
            // 🎯 "판교로 경기 성남시 판교로" 같은 중복 처리
            const roadParts = roadMatch[0].split(/\s+/)
            const uniqueRoads = Array.from(new Set(roadParts))  // 수정된 부분
            result.dong = uniqueRoads.join(' ')
            dongFound = true
            usedParts.add(i)
            console.log(`[수동 주소 파싱] ✅ 도로명 매칭 (중복제거): ${result.dong}`)
            break
          }
        }
      }
      
      // 🎯 여전히 찾지 못한 경우, 사용되지 않은 세 번째 부분 사용
      if (!result.dong && addressParts.length > 2) {
        for (let i = 2; i < addressParts.length; i++) {
          if (!usedParts.has(i)) {
            result.dong = addressParts[i]
            console.log(`[수동 주소 파싱] 🔧 동 기본: ${result.dong}`)
            break
          }
        }
      }
    }

    // 🎯 동이 없는 경우 기본값 설정 (구군과 중복되지 않도록)
    if (!result.dong || result.dong === result.gugun) {
      result.dong = '동' // 기본값
      console.log(`[수동 주소 파싱] 🔧 동 기본값 사용: ${result.dong}`)
    }

    // 급송/긴급일 때 도착지만 바로/ 표시
    if ((speedType === '2' || speedType === '3') && isReceiver) {
    result.dong = `바로/${result.dong}`
    console.log(`[수동 주소 파싱] 🚀 급송/긴급 도착지 처리: ${result.dong}`)
    }

    console.log(`[수동 주소 파싱] ✅ 최종 결과:`, result)
    return {
    ...result,
    jibun: '' 
  }
}, [])

  // 새 주소 정보 생성
  const createNewAddress = useCallback((baseAddress?: Partial<AddressInfo>): AddressInfo => ({
    id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
    name: baseAddress?.name || '',
    phone: baseAddress?.phone || '',
    postcode: baseAddress?.postcode || '',
    address: baseAddress?.address || '',
    detailAddress: baseAddress?.detailAddress || '',
    deptName: baseAddress?.deptName || '',
    chargeName: baseAddress?.chargeName || ''
  }), [])

  // 기본 물품 배송 정보 (🎯 sfast 필드 추가)
  const getDefaultItemDelivery = useCallback((): ItemDeliveryInfo => ({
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
    sfast: '1',  // 🎯 기본값 일반으로 설정
    isReservation: false,
    reservationDate: '',
    reservationTime: '',
    handleWithCare: false,
    directReceipt: false,
    memo: '',
    additionalMemo: ''
  }), [])

  // 의뢰자 정보를 주소 정보로 변환
  const clientInfoToAddressInfo = useCallback((clientInfo: ClientInfo): Partial<AddressInfo> => ({
    name: clientInfo.name,
    phone: clientInfo.phone,
    deptName: clientInfo.deptName,
    chargeName: clientInfo.chargeName
  }), [])

  // 주소 정보를 의뢰자 정보로 변환
  const addressInfoToClientInfo = useCallback((addressInfo: AddressInfo): ClientInfo => ({
    name: addressInfo.name,
    phone: addressInfo.phone,
    deptName: addressInfo.deptName,
    chargeName: addressInfo.chargeName
  }), [])

  // 수기 입력 모달 열기
  const openManualInput = useCallback((type: 'client' | 'sender' | 'receiver', editingId?: string) => {
    let initialData: AddressInfo | ClientInfo
    
    if (type === 'client') {
      initialData = clientInfo
    } else if (editingId) {
      const existingData = type === 'sender' 
        ? senderList.find(s => s.id === editingId)
        : receiverList.find(r => r.id === editingId)
      initialData = existingData || createNewAddress()
    } else {
      initialData = createNewAddress()
    }
    
    setManualInputState({
      isOpen: true,
      type,
      editingId,
      data: initialData
    })
  }, [clientInfo, senderList, receiverList, createNewAddress])

  // 수기 입력 모달 닫기
  const closeManualInput = useCallback(() => {
    setManualInputState({
      isOpen: false,
      type: 'client',
      data: {
        id: '',
        name: '',
        phone: '',
        postcode: '',
        address: '',
        detailAddress: '',
        deptName: '',
        chargeName: ''
      }
    })
  }, [])

  // InputModal에서 저장 시 처리하는 핸들러
  const handleInputModalSave = useCallback((data: AddressInfo | ClientInfo, type: 'client' | 'sender' | 'receiver', editingId?: string) => {
    if (type === 'client') {
      setClientInfo(data as ClientInfo)
      toast({
        title: "의뢰자 정보 저장 완료",
        description: "의뢰자 정보가 저장되었습니다."
      })
    } else if (type === 'sender') {
      if (editingId) {
        setSenderList(prev => prev.map(sender => 
          sender.id === editingId ? { ...data as AddressInfo, id: editingId } : sender
        ))
        toast({
          title: "출발지 정보 수정 완료",
          description: "출발지 정보가 수정되었습니다."
        })
      } else {
        const newAddress = { ...data as AddressInfo, id: createNewAddress().id }
        setSenderList(prev => [...prev, newAddress])
        setExpandedSenders(prev => new Set(prev).add(newAddress.id))
        scrollToElement(newAddress.id)
        toast({
          title: "출발지 정보 추가 완료",
          description: "새로운 출발지가 추가되었습니다."
        })
      }
    } else if (type === 'receiver') {
      if (editingId) {
        setReceiverList(prev => prev.map(receiver => 
          receiver.id === editingId ? { ...data as AddressInfo, id: editingId } : receiver
        ))
        toast({
          title: "도착지 정보 수정 완료",
          description: "도착지 정보가 수정되었습니다."
        })
      } else {
        const newAddress = { ...data as AddressInfo, id: createNewAddress().id }
        setReceiverList(prev => [...prev, newAddress])
        setExpandedReceivers(prev => new Set(prev).add(newAddress.id))
        scrollToElement(newAddress.id)
        toast({
          title: "도착지 정보 추가 완료",
          description: "새로운 도착지가 추가되었습니다."
        })
      }
    }
    
    closeManualInput()
  }, [toast, createNewAddress, scrollToElement, closeManualInput])

  // 개선된 항목 카드 컴포넌트
  const AddressItemCard = useCallback(({ 
    address, 
    type, 
    index, 
    onEdit, 
    onDelete, 
    onCopy 
  }: { 
    address: AddressInfo; 
    type: 'sender' | 'receiver';
    index: number;
    onEdit: () => void;
    onDelete: () => void;
    onCopy: () => void;
  }) => {
    const isExpanded = type === 'sender' ? expandedSenders.has(address.id) : expandedReceivers.has(address.id)
    const toggleExpanded = type === 'sender' ? toggleSenderExpanded : toggleReceiverExpanded
    
    return (
      <div key={address.id} data-id={address.id} className="border rounded-lg bg-white shadow-sm">
        <div className="p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => toggleExpanded(address.id)}
                className="p-1"
              >
                {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </Button>
              <Badge variant="outline" className={`${type === 'sender' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                {type === 'sender' ? '출발지' : '도착지'} #{index + 1}
              </Badge>
              <div className="flex items-center space-x-2">
                <div className={`w-3 h-3 rounded-full ${type === 'sender' ? 'bg-green-500' : 'bg-red-500'}`} />
                <div className="font-medium text-gray-900">{address.name || '이름 없음'}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={onCopy}
                className="h-8 w-8 text-blue-600 hover:text-blue-700"
                title="복사"
              >
                <Copy className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={onEdit}
                className="h-8 w-8 text-gray-600 hover:text-gray-700"
                title="수정"
              >
                <Edit2 className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={onDelete}
                className="h-8 w-8 text-red-600 hover:text-red-700"
                title="삭제"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
          
          {/* 요약 정보 (항상 표시) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div className="flex items-center text-gray-600">
              <Phone className="h-4 w-4 mr-2" />
              <span>{address.phone || '연락처 없음'}</span>
            </div>
            <div className="flex items-center text-gray-600">
              <Building className="h-4 w-4 mr-2" />
              <span>{address.deptName || '부서 없음'}</span>
            </div>
            <div className="md:col-span-2 flex items-center text-gray-600">
              <MapPin className="h-4 w-4 mr-2" />
              <span className="truncate">{address.address || '주소 없음'}</span>
            </div>
          </div>
          
          {/* 상세 정보 (펼쳤을 때만 표시) */}
          {isExpanded && (
            <div className="mt-4 pt-4 border-t space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">이름/상호</label>
                  <div className="text-sm text-gray-900">{address.name || '정보 없음'}</div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">연락처</label>
                  <div className="text-sm text-gray-900">{address.phone || '정보 없음'}</div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">부서명</label>
                  <div className="text-sm text-gray-900">{address.deptName || '정보 없음'}</div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">담당자명</label>
                  <div className="text-sm text-gray-900">{address.chargeName || '정보 없음'}</div>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">주소</label>
                  <div className="text-sm text-gray-900">
                    {address.postcode && <span className="text-gray-500">[{address.postcode}] </span>}
                    {address.address || '주소 없음'}
                    {address.detailAddress && <span className="block mt-1">{address.detailAddress}</span>}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }, [expandedSenders, expandedReceivers, toggleSenderExpanded, toggleReceiverExpanded])

  // 의뢰자 정보 카드 컴포넌트
  const ClientInfoCard = useCallback(() => (
    <div className="border rounded-lg bg-white shadow-sm p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-[#ff7b6b] text-white rounded-full flex items-center justify-center">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-medium text-gray-900">의뢰자 정보</h3>
            <p className="text-sm text-gray-600">
              {clientInfo.name ? `${clientInfo.name} (${clientInfo.phone})` : '정보 없음'}
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => openManualInput('client')}
          className="h-8 w-8 text-gray-600 hover:text-gray-700"
          title="수정"
        >
          <Edit2 className="h-4 w-4" />
        </Button>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
        <div>
          <span className="font-medium text-gray-700">이름:</span>
          <span className="ml-2 text-gray-900">{clientInfo.name || '정보 없음'}</span>
        </div>
        <div>
          <span className="font-medium text-gray-700">연락처:</span>
          <span className="ml-2 text-gray-900">{clientInfo.phone || '정보 없음'}</span>
        </div>
        <div>
          <span className="font-medium text-gray-700">부서:</span>
          <span className="ml-2 text-gray-900">{clientInfo.deptName || '정보 없음'}</span>
        </div>
        <div>
          <span className="font-medium text-gray-700">담당자:</span>
          <span className="ml-2 text-gray-900">{clientInfo.chargeName || '정보 없음'}</span>
        </div>
      </div>
    </div>
  ), [clientInfo, openManualInput])

  // 🎯 거래처 선택 핸들러 (user_id 처리 추가)
  const handleCustomerSelect = useCallback((customers: Customer[]) => {
    if (customerSelectorType === 'client') {
      // 의뢰자는 단일 선택만 가능
      if (customers.length > 0) {
        const selectedCustomer = customers[0]
        
        // 🎯 거래처의 user_id를 현재 사용자 ID로 설정
        if (selectedCustomer.user_id) {
          setCurrentUserId(selectedCustomer.user_id)
          console.log('✅ 거래처에서 사용자 ID 설정:', selectedCustomer.user_id)
        }
        
        setClientInfo(customerToClientInfo(selectedCustomer))
        toast({
          title: "의뢰자 정보 설정 완료",
          description: `${selectedCustomer.company_name}의 정보가 의뢰자 정보로 설정되었습니다.${selectedCustomer.user_id ? ` (사용자 ID: ${selectedCustomer.user_id})` : ''}`
        })
      }
    } else if (customerSelectorType === 'sender') {
      if (customerSelectorTargetId) {
        // 기존 출발지 수정 (단일 선택만 가능)
        if (customers.length > 0) {
          const newAddress = customerToAddressInfo(customers[0])
          setSenderList(prev => prev.map(sender => 
            sender.id === customerSelectorTargetId ? { ...sender, ...newAddress, id: sender.id } : sender
          ))
          toast({
            title: "출발지 정보 설정 완료",
            description: `${customers[0].company_name}의 정보가 출발지로 설정되었습니다.`
          })
        }
      } else {
        // 새 출발지 추가 (다중 선택 가능)
        const newAddresses = customers.map(customer => customerToAddressInfo(customer))
        setSenderList(prev => [...prev, ...newAddresses])
        
        // 새로 추가된 항목들을 펼친 상태로 설정
        const newIds = newAddresses.map(addr => addr.id)
        setExpandedSenders(prev => {
          const newSet = new Set(prev)
          newIds.forEach(id => newSet.add(id))
          return newSet
        })
        
        // 첫 번째 항목으로 스크롤
        if (newAddresses.length > 0) {
          scrollToElement(newAddresses[0].id)
        }
        
        toast({
          title: "출발지 정보 추가 완료",
          description: `${customers.length}개의 거래처가 출발지로 추가되었습니다.`
        })
      }
    } else if (customerSelectorType === 'receiver') {
      if (customerSelectorTargetId) {
        // 기존 도착지 수정 (단일 선택만 가능)
        if (customers.length > 0) {
          const newAddress = customerToAddressInfo(customers[0])
          setReceiverList(prev => prev.map(receiver => 
            receiver.id === customerSelectorTargetId ? { ...receiver, ...newAddress, id: receiver.id } : receiver
          ))
          toast({
            title: "도착지 정보 설정 완료",
            description: `${customers[0].company_name}의 정보가 도착지로 설정되었습니다.`
          })
        }
      } else {
        // 새 도착지 추가 (다중 선택 가능)
        const newAddresses = customers.map(customer => customerToAddressInfo(customer))
        setReceiverList(prev => [...prev, ...newAddresses])
        
        // 새로 추가된 항목들을 펼친 상태로 설정
        const newIds = newAddresses.map(addr => addr.id)
        setExpandedReceivers(prev => {
          const newSet = new Set(prev)
          newIds.forEach(id => newSet.add(id))
          return newSet
        })
        
        // 첫 번째 항목으로 스크롤
        if (newAddresses.length > 0) {
          scrollToElement(newAddresses[0].id)
        }
        
        toast({
          title: "도착지 정보 추가 완료",
          description: `${customers.length}개의 거래처가 도착지로 추가되었습니다.`
        })
      }
    }
  }, [customerSelectorType, customerSelectorTargetId, toast, scrollToElement])

  // 거래처 선택 모달 열기
  const openCustomerSelector = useCallback((type: 'client' | 'sender' | 'receiver', targetId?: string) => {
    setCustomerSelectorType(type)
    setCustomerSelectorTargetId(targetId || null)
    setIsCustomerSelectorOpen(true)
  }, [])

  // 모든 항목 펼치기/접기
  const toggleAllSenders = useCallback((expand: boolean) => {
    if (expand) {
      setExpandedSenders(new Set(senderList.map(s => s.id)))
    } else {
      setExpandedSenders(new Set())
    }
  }, [senderList])

  const toggleAllReceivers = useCallback((expand: boolean) => {
    if (expand) {
      setExpandedReceivers(new Set(receiverList.map(r => r.id)))
    } else {
      setExpandedReceivers(new Set())
    }
  }, [receiverList])

  const toggleAllOrders = useCallback((expand: boolean) => {
    if (expand) {
      setExpandedOrders(new Set(orderItems.map(o => o.id)))
    } else {
      setExpandedOrders(new Set())
    }
  }, [orderItems])

  // 주문 선택 관리 (일괄 적용용)
  const toggleOrderSelection = useCallback((orderId: string) => {
    setSelectedOrders(prev => {
      const newSet = new Set(prev)
      if (newSet.has(orderId)) {
        newSet.delete(orderId)
      } else {
        newSet.add(orderId)
      }
      return newSet
    })
  }, [])

  const toggleSelectAll = useCallback(() => {
    if (selectAll) {
      setSelectedOrders(new Set())
    } else {
      setSelectedOrders(new Set(orderItems.map(o => o.id)))
    }
    setSelectAll(!selectAll)
  }, [selectAll, orderItems])

  // 일괄 적용 함수들
  const applyToSelected = useCallback((sourceOrderId: string, fields: (keyof ItemDeliveryInfo)[]) => {
    const sourceOrder = orderItems.find(o => o.id === sourceOrderId)
    if (!sourceOrder) return

    const selectedOrderIds = Array.from(selectedOrders)
    if (selectedOrderIds.length === 0) {
      toast({
        title: "선택된 주문이 없습니다",
        description: "일괄 적용할 주문을 선택해주세요.",
        variant: "destructive"
      })
      return
    }

    setOrderItems(prev => prev.map(order => {
      if (selectedOrderIds.includes(order.id) && order.id !== sourceOrderId) {
        const updatedItemDelivery = { ...order.itemDelivery }
        fields.forEach(field => {
          (updatedItemDelivery as any)[field] = (sourceOrder.itemDelivery as any)[field]
        })
        
        // 메모 재생성
        if (fields.includes('itemName') || fields.includes('additionalMemo')) {
          updatedItemDelivery.memo = generateFinalMemo(updatedItemDelivery.itemName, updatedItemDelivery.additionalMemo)
        }
        
        return { ...order, itemDelivery: updatedItemDelivery }
      }
      return order
    }))

    toast({
      title: "일괄 적용 완료",
      description: `${selectedOrderIds.length}개 주문에 적용되었습니다.`
    })
  }, [selectedOrders, orderItems, generateFinalMemo, toast])

  // 전체 주문 정보 일괄 적용 함수 (🎯 sfast 필드 추가)
  const applyAllToSelected = useCallback((sourceOrderId: string) => {
    const allFields: (keyof ItemDeliveryInfo)[] = [
      'itemName', 'itemType', 'itemWeight', 'itemSize',
      'deliveryType', 'deliveryOption', 'tonnage', 'carKind',
      'paymentMethod', 'deliveryMethod', 'speedType', 'tripType',
      'sfast',  // 🎯 할증정보 필드 추가
      'isReservation', 'reservationDate', 'reservationTime',
      'handleWithCare', 'directReceipt', 'additionalMemo'
    ]
    applyToSelected(sourceOrderId, allFields)
  }, [applyToSelected])

  // 기본 정보만 일괄 적용 함수
  const applyBasicInfoToSelected = useCallback((sourceOrderId: string) => {
    const basicFields: (keyof ItemDeliveryInfo)[] = [
      'itemName', 'itemType', 'itemWeight', 'itemSize'
    ]
    applyToSelected(sourceOrderId, basicFields)
  }, [applyToSelected])

  // 배송 정보만 일괄 적용 함수 (🎯 sfast 필드 추가)
  const applyDeliveryInfoToSelected = useCallback((sourceOrderId: string) => {
    const deliveryFields: (keyof ItemDeliveryInfo)[] = [
      'deliveryType', 'deliveryOption', 'tonnage', 'carKind',
      'paymentMethod', 'deliveryMethod', 'speedType', 'tripType',
      'sfast'  // 🎯 할증정보 필드 추가
    ]
    applyToSelected(sourceOrderId, deliveryFields)
  }, [applyToSelected])

  // 예약 정보만 일괄 적용 함수
  const applyReservationInfoToSelected = useCallback((sourceOrderId: string) => {
    const reservationFields: (keyof ItemDeliveryInfo)[] = [
      'isReservation', 'reservationDate', 'reservationTime'
    ]
    applyToSelected(sourceOrderId, reservationFields)
  }, [applyToSelected])

  // 요청사항만 일괄 적용 함수
  const applyMemoToSelected = useCallback((sourceOrderId: string) => {
    const memoFields: (keyof ItemDeliveryInfo)[] = [
      'additionalMemo', 'handleWithCare', 'directReceipt'
    ]
    applyToSelected(sourceOrderId, memoFields)
  }, [applyToSelected])

  // 인라인 편집 함수들
  const startInlineEdit = useCallback((orderId: string, field: string) => {
    setEditingOrder(orderId)
    setEditingField(field)
  }, [])

  const cancelInlineEdit = useCallback(() => {
    setEditingOrder(null)
    setEditingField(null)
  }, [])

  const saveInlineEdit = useCallback(() => {
    setEditingOrder(null)
    setEditingField(null)
  }, [])

  // 키보드 단축키 처리
  const handleKeyDown = useCallback((e: React.KeyboardEvent, orderId: string, field: string) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      saveInlineEdit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      cancelInlineEdit()
    } else if (e.key === 'Tab') {
      saveInlineEdit()
    }
  }, [saveInlineEdit, cancelInlineEdit])

  // 주소 정보 업데이트
  const updateAddress = useCallback((type: 'sender' | 'receiver', id: string, field: keyof AddressInfo, value: string) => {
    if (type === 'sender') {
      setSenderList(prev => prev.map(item => 
        item.id === id ? { ...item, [field]: value } : item
      ))
    } else {
      setReceiverList(prev => prev.map(item => 
        item.id === id ? { ...item, [field]: value } : item
      ))
    }
  }, [])

  // 주소 검색 함수
  const handleBulkAddressSearch = useCallback(async (type: 'sender' | 'receiver', id: string) => {
    try {
      await openDaumPostcode((data) => {
        updateAddress(type, id, 'postcode', data.zonecode)
        updateAddress(type, id, 'address', data.address)
        updateAddress(type, id, 'detailAddress', '')
      })
    } catch (error) {
      console.error('주소 검색 실패:', error)
    }
  }, [updateAddress])

  // 출발지/도착지 추가 (빈 정보)
  const addAddress = useCallback((type: 'sender' | 'receiver') => {
    const newAddress = createNewAddress()
    if (type === 'sender') {
      setSenderList(prev => [...prev, newAddress])
      setExpandedSenders(prev => new Set(prev).add(newAddress.id))
    } else {
      setReceiverList(prev => [...prev, newAddress])
      setExpandedReceivers(prev => new Set(prev).add(newAddress.id))
    }
    scrollToElement(newAddress.id)
  }, [createNewAddress, scrollToElement])

  // 출발지/도착지 추가 (의뢰자 정보로)
  const addAddressFromClient = useCallback((type: 'sender' | 'receiver') => {
    const newAddress = createNewAddress(clientInfoToAddressInfo(clientInfo))
    if (type === 'sender') {
      setSenderList(prev => [...prev, newAddress])
      setExpandedSenders(prev => new Set(prev).add(newAddress.id))
    } else {
      setReceiverList(prev => [...prev, newAddress])
      setExpandedReceivers(prev => new Set(prev).add(newAddress.id))
    }
    
    scrollToElement(newAddress.id)
    toast({
      title: "정보 복사 완료",
      description: `의뢰자 정보로 ${type === 'sender' ? '출발지' : '도착지'}가 추가되었습니다.`
    })
  }, [createNewAddress, clientInfoToAddressInfo, clientInfo, scrollToElement, toast])

  // 출발지/도착지 추가 (기존 정보로)
  const addAddressFromExisting = useCallback((type: 'sender' | 'receiver', sourceAddress: AddressInfo) => {
    const newAddress = createNewAddress({
      name: sourceAddress.name,
      phone: sourceAddress.phone,
      postcode: sourceAddress.postcode,
      address: sourceAddress.address,
      detailAddress: sourceAddress.detailAddress,
      deptName: sourceAddress.deptName,
      chargeName: sourceAddress.chargeName
    })
    
    if (type === 'sender') {
      setSenderList(prev => [...prev, newAddress])
      setExpandedSenders(prev => new Set(prev).add(newAddress.id))
    } else {
      setReceiverList(prev => [...prev, newAddress])
      setExpandedReceivers(prev => new Set(prev).add(newAddress.id))
    }
    
    scrollToElement(newAddress.id)
    toast({
      title: "정보 복사 완료",
      description: `기존 정보로 ${type === 'sender' ? '출발지' : '도착지'}가 추가되었습니다.`
    })
  }, [createNewAddress, scrollToElement, toast])

  // 주소 삭제
  const removeAddress = useCallback((type: 'sender' | 'receiver', id: string) => {
    if (type === 'sender') {
      setSenderList(prev => prev.filter(item => item.id !== id))
      setExpandedSenders(prev => {
        const newSet = new Set(prev)
        newSet.delete(id)
        return newSet
      })
    } else {
      setReceiverList(prev => prev.filter(item => item.id !== id))
      setExpandedReceivers(prev => {
        const newSet = new Set(prev)
        newSet.delete(id)
        return newSet
      })
    }
  }, [])

  // 의뢰자 정보 복사 함수들
  const copyClientToSender = useCallback((senderId?: string) => {
    if (senderId) {
      setSenderList(prev => prev.map(sender => 
        sender.id === senderId ? {
          ...sender,
          name: clientInfo.name,
          phone: clientInfo.phone,
          deptName: clientInfo.deptName,
          chargeName: clientInfo.chargeName
        } : sender
      ))
      toast({
        title: "정보 복사 완료",
        description: "의뢰자 정보가 출발지 정보로 복사되었습니다."
      })
    } else {
      addAddressFromClient('sender')
    }
  }, [clientInfo, addAddressFromClient, toast])

  const copyClientToReceiver = useCallback((receiverId?: string) => {
    if (receiverId) {
      setReceiverList(prev => prev.map(receiver => 
        receiver.id === receiverId ? {
          ...receiver,
          name: clientInfo.name,
          phone: clientInfo.phone,
          deptName: clientInfo.deptName,
          chargeName: clientInfo.chargeName
        } : receiver
      ))
      toast({
        title: "정보 복사 완료",
        description: "의뢰자 정보가 도착지 정보로 복사되었습니다."
      })
    } else {
      addAddressFromClient('receiver')
    }
  }, [clientInfo, addAddressFromClient, toast])

  // 출발지/도착지 간 복사 함수들
  const copySenderToReceiver = useCallback((senderId: string, receiverId?: string) => {
    const sender = senderList.find(s => s.id === senderId)
    if (!sender) return
    
    if (receiverId) {
      setReceiverList(prev => prev.map(receiver => 
        receiver.id === receiverId ? {
          ...receiver,
          name: sender.name,
          phone: sender.phone,
          postcode: sender.postcode,
          address: sender.address,
          detailAddress: sender.detailAddress,
          deptName: sender.deptName,
          chargeName: sender.chargeName
        } : receiver
      ))
      toast({
        title: "정보 복사 완료",
        description: "출발지 정보가 도착지 정보로 복사되었습니다."
      })
    } else {
      addAddressFromExisting('receiver', sender)
    }
  }, [senderList, addAddressFromExisting, toast])

  const copyReceiverToSender = useCallback((receiverId: string, senderId?: string) => {
    const receiver = receiverList.find(r => r.id === receiverId)
    if (!receiver) return
    
    if (senderId) {
      setSenderList(prev => prev.map(sender => 
        sender.id === senderId ? {
          ...sender,
          name: receiver.name,
          phone: receiver.phone,
          postcode: receiver.postcode,
          address: receiver.address,
          detailAddress: receiver.detailAddress,
          deptName: receiver.deptName,
          chargeName: receiver.chargeName
        } : sender
      ))
      toast({
        title: "정보 복사 완료",
        description: "도착지 정보가 출발지 정보로 복사되었습니다."
      })
    } else {
      addAddressFromExisting('sender', receiver)
    }
  }, [receiverList, addAddressFromExisting, toast])

  // 출발지/도착지에서 의뢰자 정보로 복사
  const copySenderToClient = useCallback((senderId: string) => {
    const sender = senderList.find(s => s.id === senderId)
    if (!sender) return
    
    setClientInfo(addressInfoToClientInfo(sender))
    toast({
      title: "정보 복사 완료",
      description: "출발지 정보가 의뢰자 정보로 복사되었습니다."
    })
  }, [senderList, addressInfoToClientInfo, toast])

  const copyReceiverToClient = useCallback((receiverId: string) => {
    const receiver = receiverList.find(r => r.id === receiverId)
    if (!receiver) return
    
    setClientInfo(addressInfoToClientInfo(receiver))
    toast({
      title: "정보 복사 완료",
      description: "도착지 정보가 의뢰자 정보로 복사되었습니다."
    })
  }, [receiverList, addressInfoToClientInfo, toast])

  // 주문 생성 함수
  const generateOrders = useCallback(() => {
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
  }, [senderList, receiverList, getDefaultItemDelivery])

  // 주문 항목 업데이트 함수들
  const updateOrderItemDelivery = useCallback((
    orderId: string, 
    field: keyof ItemDeliveryInfo, 
    value: string | boolean
  ) => {
    setOrderItems(prev => prev.map(order => {
      if (order.id === orderId) {
        const updatedOrder = {
          ...order,
          itemDelivery: { ...order.itemDelivery, [field]: value }
        }
        
        if (field === 'itemName' || field === 'additionalMemo') {
          const itemName = field === 'itemName' ? value as string : order.itemDelivery.itemName
          const additionalMemo = field === 'additionalMemo' ? value as string : order.itemDelivery.additionalMemo
          updatedOrder.itemDelivery.memo = generateFinalMemo(itemName, additionalMemo)
        }
        
        // 물품명 변경 시 자동 물품 타입 설정
        if (field === 'itemName' && typeof value === 'string' && value.trim()) {
          updatedOrder.itemDelivery.itemType = getAutoItemType(value)
        }
        
        return updatedOrder
      }
      return order
    }))
  }, [generateFinalMemo])

  const updateOrderItemBasic = useCallback((
    orderId: string, 
    field: 'senderId' | 'receiverId', 
    value: string
  ) => {
    setOrderItems(prev => prev.map(order => 
      order.id === orderId ? { ...order, [field]: value } : order
    ))
  }, [])

  // 통합 업데이트 함수
  const updateOrderItem = useCallback((orderId: string, field: string, value: string | boolean) => {
    if (field === 'senderId' || field === 'receiverId') {
      updateOrderItemBasic(orderId, field, value as string)
    } else {
      updateOrderItemDelivery(orderId, field as keyof ItemDeliveryInfo, value)
    }
  }, [updateOrderItemBasic, updateOrderItemDelivery])

  // 주문 항목 유효성 검사
  const validateOrderItem = useCallback((order: OrderItem): { isValid: boolean; errors: string[] } => {
    const errors: string[] = []
    
    const sender = senderList.find(s => s.id === order.senderId)
    const receiver = receiverList.find(r => r.id === order.receiverId)
    
    if (!sender || !sender.name) errors.push('출발지 정보가 없습니다')
    if (!receiver || !receiver.name) errors.push('도착지 정보가 없습니다')
    if (!order.itemDelivery.itemName) errors.push('물품명이 없습니다')
    
    if (isTruckType(order.itemDelivery.deliveryType)) {
      if (!order.itemDelivery.tonnage) errors.push('톤수를 선택해주세요')
      if (!order.itemDelivery.carKind) errors.push('트럭 차종을 선택해주세요')
    }
    
    if (order.itemDelivery.isReservation) {
      if (!order.itemDelivery.reservationDate) errors.push('예약 날짜를 선택해주세요')
      if (!order.itemDelivery.reservationTime) errors.push('예약 시간을 입력해주세요')
    }
    
    return { isValid: errors.length === 0, errors }
  }, [senderList, receiverList])

  // 요약 정보 컴포넌트
  const AddressSummary = useCallback(({ address, type }: { address: AddressInfo; type: 'sender' | 'receiver' }) => (
    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
      <div className="flex items-center space-x-3">
        <div className={`w-3 h-3 rounded-full ${type === 'sender' ? 'bg-green-500' : 'bg-red-500'}`} />
        <div>
          <div className="font-medium text-gray-900">{address.name || '이름 없음'}</div>
          <div className="text-sm text-gray-600 flex items-center">
            <Phone className="h-3 w-3 mr-1" />
            {address.phone || '연락처 없음'}
            {address.deptName && (
              <>
                <Building className="h-3 w-3 ml-2 mr-1" />
                {address.deptName}
              </>
            )}
          </div>
        </div>
      </div>
      <div className="text-sm text-gray-500 max-w-xs truncate">
        {address.address || '주소 없음'}
      </div>
    </div>
  ), [])

  // 인라인 편집 가능한 필드 컴포넌트
  const InlineEditField = useCallback(({ 
    orderId, 
    field, 
    value, 
    type = 'text',
    options = [],
    placeholder = ''
  }: {
    orderId: string
    field: string
    value: string | boolean
    type?: 'text' | 'select' | 'checkbox'
    options?: { value: string; label: string }[]
    placeholder?: string
  }) => {
    const isEditing = editingOrder === orderId && editingField === field
    
    if (isEditing) {
      if (type === 'select') {
        return (
          <select
            value={value as string}
            onChange={(e) => updateOrderItem(orderId, field, e.target.value)}
            onKeyDown={(e) => handleKeyDown(e, orderId, field)}
            onBlur={saveInlineEdit}
            autoFocus
            className="w-full px-2 py-1 border border-[#ff7b6b] rounded text-sm focus:outline-none"
          >
            {options.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        )
      } else if (type === 'checkbox') {
        return (
          <input
            type="checkbox"
            checked={value as boolean}
            onChange={(e) => updateOrderItem(orderId, field, e.target.checked)}
            onKeyDown={(e) => handleKeyDown(e, orderId, field)}
            onBlur={saveInlineEdit}
            autoFocus
            className="w-4 h-4 text-[#ff7b6b] focus:ring-[#ff7b6b] border-gray-300 rounded"
          />
        )
      } else {
        return (
          <input
            type={type}
            value={value as string}
            onChange={(e) => updateOrderItem(orderId, field, e.target.value)}
            onKeyDown={(e) => handleKeyDown(e, orderId, field)}
            onBlur={saveInlineEdit}
            autoFocus
            placeholder={placeholder}
            className="w-full px-2 py-1 border border-[#ff7b6b] rounded text-sm focus:outline-none"
          />
        )
      }
    }
    
    return (
      <div 
        className="cursor-pointer hover:bg-gray-100 px-2 py-1 rounded text-sm flex items-center justify-between group"
        onClick={() => startInlineEdit(orderId, field)}
      >
        <span className={value ? 'text-gray-900' : 'text-gray-400'}>
          {type === 'checkbox' ? (value ? '예' : '아니오') : (value || placeholder)}
        </span>
        <Edit2 className="h-3 w-3 text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
    )
  }, [editingOrder, editingField, updateOrderItem, handleKeyDown, saveInlineEdit, startInlineEdit])

  const OrderSummary = useCallback(({ order, index }: { order: OrderItem; index: number }) => {
    const sender = senderList.find(s => s.id === order.senderId)
    const receiver = receiverList.find(r => r.id === order.receiverId)
    
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center space-x-3">
            <div className="font-medium text-gray-900">주문 #{index + 1}</div>
            <div className="text-sm text-gray-600">
              {sender?.name} → {receiver?.name}
            </div>
            {order.itemDelivery.itemName && (
              <Badge variant="outline" className="text-xs">
                {order.itemDelivery.itemName}
              </Badge>
            )}
            {order.itemDelivery.isReservation && (
              <Badge variant="secondary" className="text-xs bg-blue-100 text-blue-800">
                예약
              </Badge>
            )}
            {/* 🎯 할증정보 배지 추가 */}
            {order.itemDelivery.sfast && order.itemDelivery.sfast !== '1' && (
              <Badge variant="secondary" className="text-xs bg-orange-100 text-orange-800">
                {SFAST_TYPES[order.itemDelivery.sfast as keyof typeof SFAST_TYPES]?.name || '할증'}
              </Badge>
            )}
            {order.itemDelivery.additionalMemo && (
              <Badge variant="secondary" className="text-xs bg-green-100 text-green-800">
                요청사항
              </Badge>
            )}
            {!order.isValid && (
              <Badge variant="destructive" className="text-xs">
                오류 {order.errors.length}개
              </Badge>
            )}
          </div>
          <div className="text-sm font-medium text-[#ff7b6b]">
            {order.calculatedCost.toLocaleString()}원
          </div>
        </div>
        
        {/* 빠른 편집 영역 (🎯 할증정보 필드 추가) */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs">
          <div>
            <label className="block text-gray-600 mb-1">물품명</label>
            <InlineEditField
              orderId={order.id}
              field="itemName"
              value={order.itemDelivery.itemName}
              placeholder="물품명 입력"
            />
          </div>
          <div>
            <label className="block text-gray-600 mb-1">배송수단</label>
            <InlineEditField
              orderId={order.id}
              field="deliveryType"
              value={order.itemDelivery.deliveryType}
              type="select"
              options={Object.entries(DELIVERY_TYPES).map(([value, info]) => ({
                value,
                label: info.name
              }))}
            />
          </div>
          <div>
            <label className="block text-gray-600 mb-1">일반/급송</label>
            <InlineEditField
              orderId={order.id}
              field="speedType"
              value={order.itemDelivery.speedType}
              type="select"
              options={Object.entries(SPEED_TYPES).map(([value, info]) => ({
                value,
                label: info.name
              }))}
            />
          </div>
          {/* 🎯 할증정보 필드 추가 */}
          <div>
            <label className="block text-gray-600 mb-1">할증정보</label>
            <InlineEditField
              orderId={order.id}
              field="sfast"
              value={order.itemDelivery.sfast}
              type="select"
              options={Object.entries(SFAST_TYPES).map(([value, info]) => ({
                value,
                label: info.name
              }))}
            />
          </div>
          <div>
            <label className="block text-gray-600 mb-1">예약접수</label>
            <InlineEditField
              orderId={order.id}
              field="isReservation"
              value={order.itemDelivery.isReservation}
              type="checkbox"
            />
          </div>
        </div>
        
        {/* 실시간 검증 오류 표시 */}
        {!order.isValid && order.errors.length > 0 && (
          <div className="p-2 bg-red-50 border border-red-200 rounded text-xs">
            <div className="font-medium text-red-800 mb-1">오류:</div>
            <ul className="text-red-700 space-y-1">
              {order.errors.map((error, i) => (
                <li key={i}>• {error}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    )
  }, [senderList, receiverList, InlineEditField])

  // 대량접수 단계 진행
  const nextBulkStep = useCallback(() => {
    if (bulkStep === 'client') {
      if (!clientInfo.name || !clientInfo.phone) {
        toast({
          title: "입력 오류",
          description: "의뢰자 정보를 입력해주세요.",
          variant: "destructive"
        })
        return
      }
      setBulkStep('sender')
    } else if (bulkStep === 'sender') {
      if (senderList.length === 0) {
        toast({
          title: "입력 오류",
          description: "출발지 정보를 입력해주세요.",
          variant: "destructive"
        })
        return
      }
      setBulkStep('receiver')
    } else if (bulkStep === 'receiver') {
      if (receiverList.length === 0) {
        toast({
          title: "입력 오류",
          description: "도착지 정보를 입력해주세요.",
          variant: "destructive"
        })
        return
      }
      // 주문 생성
      const orders = generateOrders()
      setOrderItems(orders)
      // 모든 주문을 펼친 상태로 시작
      setExpandedOrders(new Set(orders.map(o => o.id)))
      setBulkStep('orders')
    }
  }, [bulkStep, clientInfo, senderList, receiverList, generateOrders, toast])

  // 대량접수 단계 이전
  const prevBulkStep = useCallback(() => {
    if (bulkStep === 'sender') {
      setBulkStep('client')
    } else if (bulkStep === 'receiver') {
      setBulkStep('sender')
    } else if (bulkStep === 'orders') {
      setBulkStep('receiver')
    }
  }, [bulkStep])

  // 🎯 주문 항목 유효성 검사 및 운임 계산 (실시간) - API 주소 파싱 포함
  const orderItemsValidation = useMemo(() => {
    if (bulkStep !== 'orders') return []
    
    return orderItems.map(order => {
      const validation = validateOrderItem(order)
      
      // 임시 폼 데이터 생성 (운임 계산용) - 🎯 sfast 필드 추가
      const tempFormData: ExtendedOrderFormData = {
        clientName: clientInfo.name,
        clientPhone: clientInfo.phone,
        clientDeptName: clientInfo.deptName,
        clientChargeName: clientInfo.chargeName,
        senderName: '',
        senderPhone: '',
        senderPostcode: '',
        senderAddress: '',
        senderDetailAddress: '',
        senderDeptName: '',
        senderChargeName: '',
        receiverName: '',
        receiverPhone: '',
        receiverPostcode: '',
        receiverAddress: '',
        receiverDetailAddress: '',
        receiverDeptName: '',
        receiverChargeName: '',
        itemName: order.itemDelivery.itemName,
        itemType: order.itemDelivery.itemType,
        itemWeight: order.itemDelivery.itemWeight,
        itemSize: order.itemDelivery.itemSize,
        deliveryType: order.itemDelivery.deliveryType,
        deliveryOption: isTruckType(order.itemDelivery.deliveryType) ? order.itemDelivery.tonnage : order.itemDelivery.deliveryOption,
        carKind: order.itemDelivery.carKind,
        paymentMethod: order.itemDelivery.paymentMethod,
        deliveryMethod: order.itemDelivery.deliveryMethod,
        speedType: order.itemDelivery.speedType,
        tripType: order.itemDelivery.tripType,
        sfast: order.itemDelivery.sfast,  // 🎯 할증정보 필드 추가
        isReservation: order.itemDelivery.isReservation,
        reservationDate: order.itemDelivery.reservationDate,
        reservationTime: order.itemDelivery.reservationTime,
        handleWithCare: order.itemDelivery.handleWithCare,
        directReceipt: order.itemDelivery.directReceipt,
        memo: order.itemDelivery.memo
      }
      
      const cost = validation.isValid ? calculateShippingCostFallback(tempFormData) : 0
      return {
        ...order,
        calculatedCost: cost,
        isValid: validation.isValid,
        errors: validation.errors
      }
    })
  }, [bulkStep, orderItems, validateOrderItem, clientInfo])

  // 주문 항목 상태 업데이트 (실시간)
  useEffect(() => {
    if (bulkStep === 'orders') {
      setOrderItems(orderItemsValidation)
    }
  }, [bulkStep, orderItemsValidation])

  // 선택된 주문 수 업데이트
  useEffect(() => {
    setSelectAll(selectedOrders.size === orderItems.length && orderItems.length > 0)
  }, [selectedOrders.size, orderItems.length])

  // 대량 접수 유효성 검사
  const validateBulkOrder = useCallback(() => {
    if (!clientInfo.name || !clientInfo.phone) {
      toast({
        title: "접수 실패",
        description: "의뢰자 정보를 입력해주세요.",
        variant: "destructive"
      })
      return false
    }
    if (orderItems.length === 0) {
      toast({
        title: "접수 실패",
        description: "주문 항목을 추가해주세요.",
        variant: "destructive"
      })
      return false
    }
    const invalidOrders = orderItems.filter(order => !order.isValid)
    if (invalidOrders.length > 0) {
      toast({
        title: "접수 실패",
        description: `${invalidOrders.length}개의 주문에 오류가 있습니다.`,
        variant: "destructive"
      })
      return false
    }
    return true
  }, [clientInfo, orderItems, toast])

  // 🎯 대량 접수 완료 함수 (API 주소 파싱 완전 적용)
  const submitBulkOrder = useCallback(async () => {
    if (!validateBulkOrder()) return
    
    setIsSubmitting(true)
    setIsProcessingBulk(true)
    
    setBulkProgress({
      current: 0,
      total: orderItems.length,
      successCount: 0,
      failCount: 0
    })
    
    try {
      console.log(`[대량접수] 🚀 시작 - 총 ${orderItems.length}건, 사용자 ID: ${currentUserId}`)
      
      const token = await getInsungToken(true)
      
      // 🎯 모든 주문에 대해 API 주소 파싱을 먼저 수행
      console.log('[대량접수] 🔄 모든 주소 API 파싱 시작...')
      const orderDataList = await Promise.all(
        orderItems.map(async (order, index) => {
          const sender = senderList.find(s => s.id === order.senderId)!
          const receiver = receiverList.find(r => r.id === order.receiverId)!
          
          console.log(`[대량접수 주소 파싱] 주문 ${index + 1}/${orderItems.length} 시작`)
          
          // 🎯 강화된 API를 통한 주소 파싱 (출발지는 isReceiver: false, 도착지는 isReceiver: true)
          const senderAddressParsed = await parseAddressForApi(sender.address, order.itemDelivery.speedType, false)
          const receiverAddressParsed = await parseAddressForApi(receiver.address, order.itemDelivery.speedType, true)
          
          console.log(`[대량접수 주소 파싱] 주문 ${index + 1} 출발지 ✅:`, senderAddressParsed)
          console.log(`[대량접수 주소 파싱] 주문 ${index + 1} 도착지 ✅:`, receiverAddressParsed)
          
          const orderFormData: ExtendedOrderFormData = {
            clientName: clientInfo.name,
            clientPhone: clientInfo.phone,
            clientDeptName: clientInfo.deptName,
            clientChargeName: clientInfo.chargeName,
            senderName: sender.name,
            senderPhone: sender.phone,
            senderPostcode: sender.postcode,
            senderAddress: sender.address,
            senderDetailAddress: sender.detailAddress,
            senderDeptName: sender.deptName,
            senderChargeName: sender.chargeName,
            receiverName: receiver.name,
            receiverPhone: receiver.phone,
            receiverPostcode: receiver.postcode,
            receiverAddress: receiver.address,
            receiverDetailAddress: receiver.detailAddress,
            receiverDeptName: receiver.deptName,
            receiverChargeName: receiver.chargeName,
            ...order.itemDelivery,
            deliveryOption: isTruckType(order.itemDelivery.deliveryType) ? order.itemDelivery.tonnage : order.itemDelivery.deliveryOption
          }
          
          const apiData = await mapFormDataToApi(
            orderFormData,
            token,
            senderAddressParsed,
            receiverAddressParsed,
            order.calculatedCost,
            0
          )
          
          // 🎯 동적으로 가져온 사용자 ID 사용
          apiData.user_id = currentUserId
          
          console.log(`[대량접수 주소 파싱] 주문 ${index + 1} 완료 ✅`)
          return apiData
        })
      )
      
      console.log('[대량접수] ✅ 모든 주소 API 파싱 완료, 접수 시작...')
      
      const results = await callInsungBulkOrderSubmitApi(
        orderDataList,
        (current, total, result) => {
          const currentProgress = bulkProgress || { current: 0, total: 0, successCount: 0, failCount: 0 }
          const newSuccessCount = currentProgress.successCount + (result.success ? 1 : 0)
          const newFailCount = currentProgress.failCount + (result.success ? 0 : 1)
          
          setBulkProgress({
            current,
            total,
            successCount: newSuccessCount,
            failCount: newFailCount,
            currentOrderInfo: result.success 
              ? `주문 ${current} 성공 (API 검증 완료)` 
              : `주문 ${current} 실패: ${result.error || '알 수 없는 오류'}`
          })
          
          console.log(`[대량접수 진행] ${current}/${total} - ${result.success ? '성공' : '실패'} (API 검증됨)`)
        }
      )
      
      const successCount = results.filter(r => r.success).length
      const failCount = results.filter(r => !r.success).length
      
      const bulkResult: BulkOrderResult = {
        success: successCount > 0,
        results: results.map((result, index) => ({
          success: result.success,
          serialNumber: result.success ? result.serialNumber || result.data?.serial_number || result.data?.serialNumber || `TEMP-${Date.now()}-${index}` : undefined,
          data: result.data,
          rawResponse: result.rawResponse || result
        })),
        totalCount: orderItems.length,
        successCount: successCount,
        failCount: failCount,
        clientInfo: clientInfo,
        senderList: senderList,
        receiverList: receiverList
      }
      
      onSuccess(bulkResult)
      
      toast({
        title: "대량 접수 완료 (API 검증됨)",
        description: `총 ${orderItems.length}건 중 ${successCount}건 성공, ${failCount}건 실패 (모든 주소 API 검증 완료)`,
        variant: failCount > 0 ? "destructive" : "default"
      })
      
    } catch (error) {
      console.error('[대량접수] ❌ 전체 실패:', error)
      toast({
        title: "대량 접수 실패",
        description: error instanceof Error ? error.message : '대량 접수 중 오류가 발생했습니다.',
        variant: "destructive"
      })
    } finally {
      setIsSubmitting(false)
      setIsProcessingBulk(false)
      setBulkProgress(null)
    }
  }, [validateBulkOrder, orderItems, clientInfo, senderList, receiverList, currentUserId, onSuccess, toast, parseAddressForApi, bulkProgress])

  // 대량접수 단계별 제목
  const getBulkStepTitle = useCallback(() => {
    switch (bulkStep) {
      case 'client': return '의뢰자 정보를 기재해주세요'
      case 'sender': return '출발지 정보를 기재해주세요'
      case 'receiver': return '도착지 정보를 기재해주세요'
      case 'orders': return '주문 정보를 확인해주세요 (API 검증됨)'
      default: return '대량 접수'
    }
  }, [bulkStep])

  return (
    <>
      {/* 대량접수 진행상황 표시 */}
      {isProcessingBulk && bulkProgress && (
        <div className="bg-blue-50 border-b border-blue-200 p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-medium text-blue-900">🚀 대량접수 진행중... (API 검증됨)</h3>
            <span className="text-sm text-blue-700">
              {bulkProgress.current}/{bulkProgress.total} 
              (성공: {bulkProgress.successCount}, 실패: {bulkProgress.failCount})
            </span>
          </div>
          <div className="w-full bg-blue-200 rounded-full h-2 mb-2">
            <div 
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(bulkProgress.current / bulkProgress.total) * 100}%` }}
            />
          </div>
          {bulkProgress.currentOrderInfo && (
            <p className="text-sm text-blue-700">✅ {bulkProgress.currentOrderInfo}</p>
          )}
        </div>
      )}

      {/* 대량 접수 단계별 폼 */}
      <div className="p-6">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">{getBulkStepTitle()}</h2>
          <p className="text-gray-600 mb-6">🔍 모든 주소는 강화된 API를 통해 검증된 후 접수됩니다.</p>
        </div>

        {bulkStep === 'client' && (
          <div className="max-w-6xl mx-auto">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center">
                <User className="h-6 w-6 text-[#ff7b6b] mr-3" />
                <h3 className="text-xl font-semibold text-gray-900">의뢰자 정보 선택</h3>
                {/* 🎯 현재 사용자 ID 표시 */}
                {currentUserId && (
                  <Badge variant="outline" className="ml-3 text-xs">
                    사용자: {currentUserId}
                  </Badge>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  onClick={() => setShowExcelUpload(true)}
                  variant="outline"
                  size="sm"
                  className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white border-[#ff7b6b]"
                >
                  <FileSpreadsheet className="h-4 w-4 mr-2" />
                  엑셀 업로드
                </Button>
                <Button
                  type="button"
                  onClick={() => openCustomerSelector('client')}
                  variant="outline"
                  size="sm"
                  className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white border-[#ff7b6b]"
                >
                  <Users className="h-4 w-4 mr-2" />
                  거래처 선택
                </Button>
                <Button
                  type="button"
                  onClick={() => openManualInput('client')}
                  variant="outline"
                  size="sm"
                  className="bg-green-600 hover:bg-green-700 text-white border-green-600"
                >
                  <Hash className="h-4 w-4 mr-2" />
                  슬래시 검색
                </Button>
              </div>
            </div>

            {/* 의뢰자 정보 카드 (현재 설정된 정보) */}
            {clientInfo.name && (
              <div className="mb-6">
                <h4 className="text-lg font-semibold mb-3 text-green-600">✓ 설정된 의뢰자 정보</h4>
                <ClientInfoCard />
              </div>
            )}

            {/* 안내 메시지 */}
            {!clientInfo.name && (
              <div className="text-center py-12">
                <User className="h-16 w-16 mx-auto mb-4 text-gray-300" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">의뢰자 정보를 선택해주세요</h3>
                <p className="text-gray-600 mb-6">엑셀 업로드, 거래처 선택 또는 슬래시 검색을 사용할 수 있습니다.</p>
                <div className="flex justify-center gap-4">
                  <Button
                    onClick={() => setShowExcelUpload(true)}
                    className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white"
                  >
                    <FileSpreadsheet className="h-4 w-4 mr-2" />
                    엑셀로 일괄 업로드
                  </Button>
                  <Button
                    onClick={() => openCustomerSelector('client')}
                    className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white"
                  >
                    <Users className="h-4 w-4 mr-2" />
                    거래처에서 선택
                  </Button>
                  <Button
                    onClick={() => openManualInput('client')}
                    variant="outline"
                    className="border-green-300 text-green-700 hover:bg-green-50"
                  >
                    <Hash className="h-4 w-4 mr-2" />
                    슬래시 검색
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {bulkStep === 'sender' && (
          <div className="max-w-6xl mx-auto">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center">
                <MapPin className="h-6 w-6 text-[#ff7b6b] mr-3" />
                <h3 className="text-xl font-semibold text-gray-900">출발지 정보 선택</h3>
                <Badge variant="secondary" className="ml-2">
                  {senderList.length}개 추가됨
                </Badge>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  onClick={() => openCustomerSelector('sender')}
                  variant="outline"
                  size="sm"
                  className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white border-[#ff7b6b]"
                >
                  <Users className="h-4 w-4 mr-2" />
                  거래처 선택
                </Button>
                <Button
                  type="button"
                  onClick={() => openManualInput('sender')}
                  variant="outline"
                  size="sm"
                  className="bg-green-600 hover:bg-green-700 text-white border-green-600"
                >
                  <Hash className="h-4 w-4 mr-2" />
                  슬래시 검색
                </Button>
                <Button
                  variant="outline"
                  onClick={() => addAddressFromClient('sender')}
                  disabled={!clientInfo.name}
                >
                  <Copy className="h-4 w-4 mr-2" />
                  의뢰자 복사
                </Button>
              </div>
            </div>

            {/* 추가된 출발지 목록 */}
            {senderList.length > 0 && (
              <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-lg font-semibold text-green-600">✓ 추가된 출발지 ({senderList.length}개)</h4>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleAllSenders(true)}
                    >
                      모두 펼치기
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleAllSenders(false)}
                    >
                      모두 접기
                    </Button>
                  </div>
                </div>
                <div className="space-y-3">
                  {senderList.map((sender, index) => (
                    <AddressItemCard
                      key={sender.id}
                      address={sender}
                      type="sender"
                      index={index}
                      onEdit={() => openManualInput('sender', sender.id)}
                      onDelete={() => removeAddress('sender', sender.id)}
                      onCopy={() => copySenderToReceiver(sender.id)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* 안내 메시지 */}
            {senderList.length === 0 && (
              <div className="text-center py-12">
                <MapPin className="h-16 w-16 mx-auto mb-4 text-gray-300" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">출발지 정보를 추가해주세요</h3>
                <p className="text-gray-600 mb-6">거래처에서 선택하거나 슬래시 검색을 사용할 수 있습니다.</p>
                <div className="flex justify-center gap-4">
                  <Button
                    onClick={() => openCustomerSelector('sender')}
                    className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white"
                  >
                    <Users className="h-4 w-4 mr-2" />
                    거래처에서 선택
                  </Button>
                  <Button
                    onClick={() => openManualInput('sender')}
                    variant="outline"
                    className="border-green-300 text-green-700 hover:bg-green-50"
                  >
                    <Hash className="h-4 w-4 mr-2" />
                    슬래시 검색
                  </Button>
                  {clientInfo.name && (
                    <Button
                      onClick={() => addAddressFromClient('sender')}
                      variant="outline"
                    >
                      <Copy className="h-4 w-4 mr-2" />
                      의뢰자 복사
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {bulkStep === 'receiver' && (
          <div className="max-w-6xl mx-auto">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center">
                <MapPin className="h-6 w-6 text-[#ff7b6b] mr-3" />
                <h3 className="text-xl font-semibold text-gray-900">도착지 정보 선택</h3>
                <Badge variant="secondary" className="ml-2">
                  {receiverList.length}개 추가됨
                </Badge>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  onClick={() => openCustomerSelector('receiver')}
                  variant="outline"
                  size="sm"
                  className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white border-[#ff7b6b]"
                >
                  <Users className="h-4 w-4 mr-2" />
                  거래처 선택
                </Button>
                <Button
                  type="button"
                  onClick={() => openManualInput('receiver')}
                  variant="outline"
                  size="sm"
                  className="bg-green-600 hover:bg-green-700 text-white border-green-600"
                >
                  <Hash className="h-4 w-4 mr-2" />
                  슬래시 검색
                </Button>
                <Button
                  variant="outline"
                  onClick={() => addAddressFromClient('receiver')}
                  disabled={!clientInfo.name}
                >
                  <Copy className="h-4 w-4 mr-2" />
                  의뢰자 복사
                </Button>
              </div>
            </div>

            {/* 추가된 도착지 목록 */}
            {receiverList.length > 0 && (
              <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-lg font-semibold text-green-600">✓ 추가된 도착지 ({receiverList.length}개)</h4>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleAllReceivers(true)}
                    >
                      모두 펼치기
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleAllReceivers(false)}
                    >
                      모두 접기
                    </Button>
                  </div>
                </div>
                <div className="space-y-3">
                  {receiverList.map((receiver, index) => (
                    <AddressItemCard
                      key={receiver.id}
                      address={receiver}
                      type="receiver"
                      index={index}
                      onEdit={() => openManualInput('receiver', receiver.id)}
                      onDelete={() => removeAddress('receiver', receiver.id)}
                      onCopy={() => copyReceiverToSender(receiver.id)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* 안내 메시지 */}
            {receiverList.length === 0 && (
              <div className="text-center py-12">
                <MapPin className="h-16 w-16 mx-auto mb-4 text-gray-300" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">도착지 정보를 추가해주세요</h3>
                <p className="text-gray-600 mb-6">거래처에서 선택하거나 슬래시 검색을 사용할 수 있습니다.</p>
                <div className="flex justify-center gap-4">
                  <Button
                    onClick={() => openCustomerSelector('receiver')}
                    className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white"
                  >
                    <Users className="h-4 w-4 mr-2" />
                    거래처에서 선택
                  </Button>
                  <Button
                    onClick={() => openManualInput('receiver')}
                    variant="outline"
                    className="border-green-300 text-green-700 hover:bg-green-50"
                  >
                    <Hash className="h-4 w-4 mr-2" />
                    슬래시 검색
                  </Button>
                  {clientInfo.name && (
                    <Button
                      onClick={() => addAddressFromClient('receiver')}
                      variant="outline"
                    >
                      <Copy className="h-4 w-4 mr-2" />
                      의뢰자 복사
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {bulkStep === 'orders' && (
          // 주문 확인 및 설정
          <div className="space-y-6">
            {/* 주문 매칭 정보 */}
            <div className="bg-blue-50 rounded-xl p-6">
              <div className="flex items-center mb-4">
                <Package className="h-5 w-5 text-blue-600 mr-2" />
                <h3 className="text-lg font-semibold text-blue-900">주문 매칭 정보 (API 검증됨)</h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div className="bg-white rounded-lg p-4">
                  <div className="text-blue-700 font-medium">출발지</div>
                  <div className="text-2xl font-bold text-blue-900">{senderList.length}개</div>
                </div>
                <div className="bg-white rounded-lg p-4">
                  <div className="text-blue-700 font-medium">도착지</div>
                  <div className="text-2xl font-bold text-blue-900">{receiverList.length}개</div>
                </div>
                <div className="bg-white rounded-lg p-4">
                  <div className="text-blue-700 font-medium">생성된 주문</div>
                  <div className="text-2xl font-bold text-blue-900">{orderItems.length}건</div>
                </div>
              </div>
              
              <div className="mt-4 p-3 bg-white rounded-lg">
                <h4 className="font-medium text-blue-900 mb-2">🔍 매칭 방식 (API 검증)</h4>
                <p className="text-sm text-blue-700">
                  {senderList.length === 1 && receiverList.length > 1 && 
                    `출발지 1개 → 도착지 ${receiverList.length}개 (1:N 매칭)`}
                  {senderList.length > 1 && receiverList.length === 1 && 
                    `출발지 ${senderList.length}개 → 도착지 1개 (N:1 매칭)`}
                  {senderList.length > 1 && receiverList.length > 1 && 
                    `출발지 ${senderList.length}개 ↔ 도착지 ${receiverList.length}개 (순서대로 매칭)`}
                  <span className="block mt-1 text-xs">✅ 모든 주소는 강화된 API를 통해 검증됩니다</span>
                </p>
              </div>
            </div>

            {/* 주문 목록 */}
            <div className="bg-gray-50 rounded-xl p-6">
              {/* 상단 고정 버튼 영역 */}
              <div className="sticky top-0 z-10 bg-white border-b border-gray-200 p-4 mb-6 rounded-lg shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <List className="h-5 w-5 text-[#ff7b6b] mr-2" />
                    <h3 className="text-lg font-semibold text-gray-900">주문 목록 (API 검증됨)</h3>
                    <Badge variant="secondary" className="ml-2">
                      {orderItems.length}건
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    {/* 전체 선택 체크박스 */}
                    <label className="flex items-center text-sm">
                      <input
                        type="checkbox"
                        checked={selectAll}
                        onChange={toggleSelectAll}
                        className="rounded border-gray-300 text-[#ff7b6b] focus:ring-[#ff7b6b] w-4 h-4 mr-2"
                      />
                      전체 선택 ({selectedOrders.size})
                    </label>
                    
                    {/* 일괄 적용 버튼들 */}
                    {selectedOrders.size > 0 && orderItems.length > 0 && (
                      <>
                        <Button
                          type="button"
                          onClick={() => applyBasicInfoToSelected(orderItems[0].id)}
                          variant="outline"
                          size="sm"
                          className="text-xs"
                        >
                          <Copy className="h-3 w-3 mr-1" />
                          기본정보 적용
                        </Button>
                        <Button
                          type="button"
                          onClick={() => applyDeliveryInfoToSelected(orderItems[0].id)}
                          variant="outline"
                          size="sm"
                          className="text-xs"
                        >
                          <Copy className="h-3 w-3 mr-1" />
                          배송정보 적용
                        </Button>
                        <Button
                          type="button"
                          onClick={() => applyReservationInfoToSelected(orderItems[0].id)}
                          variant="outline"
                          size="sm"
                          className="text-xs"
                        >
                          <Copy className="h-3 w-3 mr-1" />
                          예약정보 적용
                        </Button>
                        <Button
                          type="button"
                          onClick={() => applyMemoToSelected(orderItems[0].id)}
                          variant="outline"
                          size="sm"
                          className="text-xs"
                        >
                          <Copy className="h-3 w-3 mr-1" />
                          요청사항 적용
                        </Button>
                        <Button
                          type="button"
                          onClick={() => applyAllToSelected(orderItems[0].id)}
                          variant="outline"
                          size="sm"
                          className="text-xs bg-blue-50 border-blue-300 text-blue-700"
                        >
                          <Copy className="h-3 w-3 mr-1" />
                          전체정보 적용
                        </Button>
                      </>
                    )}
                    
                    <Button
                      type="button"
                      onClick={() => toggleAllOrders(true)}
                      variant="outline"
                      size="sm"
                      className="text-xs"
                    >
                      모두 펼치기
                    </Button>
                    <Button
                      type="button"
                      onClick={() => toggleAllOrders(false)}
                      variant="outline"
                      size="sm"
                      className="text-xs"
                    >
                      모두 접기
                    </Button>
                  </div>
                </div>
              </div>
              
              <div className="space-y-4">
                {orderItems.map((order, index) => {
                  const sender = senderList.find(s => s.id === order.senderId)
                  const receiver = receiverList.find(r => r.id === order.receiverId)
                  
                  return (
                    <div key={order.id} data-id={order.id} className={`border rounded-lg bg-white ${!order.isValid ? 'border-red-300' : 'border-gray-200'}`}>
                      {/* 요약 정보 헤더 */}
                      <div className="p-4 border-b">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            {/* 선택 체크박스 */}
                            <input
                              type="checkbox"
                              checked={selectedOrders.has(order.id)}
                              onChange={() => toggleOrderSelection(order.id)}
                              className="rounded border-gray-300 text-[#ff7b6b] focus:ring-[#ff7b6b] w-4 h-4"
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleOrderExpanded(order.id)}
                              className="p-1"
                            >
                              {expandedOrders.has(order.id) ? 
                                <ChevronUp className="h-4 w-4" /> : 
                                <ChevronDown className="h-4 w-4" />
                              }
                            </Button>
                            <h4 className="font-medium text-gray-900">주문 #{index + 1}</h4>
                            {!order.isValid && (
                              <Badge variant="destructive" className="text-xs">
                                오류 {order.errors.length}개
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-3">
                            {/* 개별 일괄 적용 버튼들 */}
                            {selectedOrders.size > 0 && (
                              <div className="flex gap-1">
                                <Button
                                  type="button"
                                  onClick={() => applyBasicInfoToSelected(order.id)}
                                  variant="outline"
                                  size="sm"
                                  className="text-xs"
                                  title="기본정보 적용"
                                >
                                  <Copy className="h-3 w-3 mr-1" />
                                  기본
                                </Button>
                                <Button
                                  type="button"
                                  onClick={() => applyDeliveryInfoToSelected(order.id)}
                                  variant="outline"
                                  size="sm"
                                  className="text-xs"
                                  title="배송정보 적용"
                                >
                                  <Copy className="h-3 w-3 mr-1" />
                                  배송
                                </Button>
                                <Button
                                  type="button"
                                  onClick={() => applyReservationInfoToSelected(order.id)}
                                  variant="outline"
                                  size="sm"
                                  className="text-xs"
                                  title="예약정보 적용"
                                >
                                  <Copy className="h-3 w-3 mr-1" />
                                  예약
                                </Button>
                                <Button
                                  type="button"
                                  onClick={() => applyMemoToSelected(order.id)}
                                  variant="outline"
                                  size="sm"
                                  className="text-xs"
                                  title="요청사항 적용"
                                >
                                  <Copy className="h-3 w-3 mr-1" />
                                  요청
                                </Button>
                                <Button
                                  type="button"
                                  onClick={() => applyAllToSelected(order.id)}
                                  variant="outline"
                                  size="sm"
                                  className="text-xs bg-blue-50 border-blue-300 text-blue-700"
                                  title="전체정보 적용"
                                >
                                  <Copy className="h-3 w-3 mr-1" />
                                  전체
                                </Button>
                              </div>
                            )}
                            <div className="text-right">
                              <div className="text-lg font-bold text-[#ff7b6b]">
                                {order.calculatedCost.toLocaleString()}원
                              </div>
                              <div className="text-xs text-gray-500">예상 운임</div>
                            </div>
                          </div>
                        </div>
                        
                        {/* 접혀있을 때 요약 정보 표시 */}
                        {!expandedOrders.has(order.id) && (
                          <div className="mt-3">
                            <OrderSummary order={order} index={index} />
                          </div>
                        )}
                      </div>
                      
                      {/* 상세 정보 (펼쳐졌을 때만 표시) */}
                      {expandedOrders.has(order.id) && (
                        <div className="p-4">
                          {/* 주문 경로 표시 (수정됨) */}
                          <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                            <div className="flex items-center justify-center text-sm">
                              <div className="flex items-center flex-1 justify-end pr-4">
                                <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                                <div className="text-right">
                                  <div className="font-medium">
                                    {sender?.name}{sender?.chargeName && `/${sender.chargeName}`}
                                    {sender?.phone && ` (${sender.phone})`}
                                  </div>
                                  <div className="text-gray-500 text-xs mt-1">{sender?.address}</div>
                                </div>
                              </div>
                              <div className="flex-shrink-0 px-4">
                                <ArrowRight className="h-4 w-4 text-gray-400" />
                              </div>
                              <div className="flex items-center flex-1 justify-start pl-4">
                                <div className="w-2 h-2 bg-red-500 rounded-full mr-2"></div>
                                <div className="text-left">
                                  <div className="font-medium">
                                    {receiver?.name}{receiver?.chargeName && `/${receiver.chargeName}`}
                                    {receiver?.phone && ` (${receiver.phone})`}
                                  </div>
                                  <div className="text-gray-500 text-xs mt-1">{receiver?.address}</div>
                                </div>
                              </div>
                            </div>
                          </div>
                          
                          {/* 물품 정보 입력 (🎯 할증정보 필드 추가) */}
                          <div className="space-y-3">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">물품명 *</label>
                                <input
                                  type="text"
                                  value={order.itemDelivery.itemName}
                                  onChange={(e) => updateOrderItem(order.id, 'itemName', e.target.value)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                                  placeholder="물품명"
                                />
                              </div>
                              
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">물품 종류</label>
                                <select
                                  value={order.itemDelivery.itemType}
                                  onChange={(e) => updateOrderItem(order.id, 'itemType', e.target.value)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                                >
                                  {Object.entries(ITEM_TYPES).map(([value, info]) => (
                                    <option key={value} value={value}>{info.name}</option>
                                  ))}
                                </select>
                              </div>
                              
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">배송수단</label>
                                <select
                                  value={order.itemDelivery.deliveryType}
                                  onChange={(e) => updateOrderItem(order.id, 'deliveryType', e.target.value)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                                >
                                  {Object.entries(DELIVERY_TYPES).map(([value, info]) => (
                                    <option key={value} value={value}>{info.name}</option>
                                  ))}
                                </select>
                              </div>
                              
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">일반/급송</label>
                                <select
                                  value={order.itemDelivery.speedType}
                                  onChange={(e) => updateOrderItem(order.id, 'speedType', e.target.value)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                                >
                                  {Object.entries(SPEED_TYPES).map(([value, info]) => (
                                    <option key={value} value={value}>{info.name}</option>
                                  ))}
                                </select>
                              </div>
                              
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">배송선택</label>
                                <select
                                  value={order.itemDelivery.tripType}
                                  onChange={(e) => updateOrderItem(order.id, 'tripType', e.target.value)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                                >
                                  {Object.entries(TRIP_TYPES).map(([value, info]) => (
                                    <option key={value} value={value}>{info.name}</option>
                                  ))}
                                </select>
                              </div>

                              {/* 🎯 할증정보 필드 추가 */}
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">할증정보</label>
                                <select
                                  value={order.itemDelivery.sfast}
                                  onChange={(e) => updateOrderItem(order.id, 'sfast', e.target.value)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                                >
                                  {Object.entries(SFAST_TYPES).map(([value, info]) => (
                                    <option key={value} value={value}>{info.name}</option>
                                  ))}
                                </select>
                              </div>
                              
                              {/* 트럭 선택 시 톤수 및 차종 */}
                              {isTruckType(order.itemDelivery.deliveryType) && (
                                <>
                                  <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">톤수 *</label>
                                    <select
                                      value={order.itemDelivery.tonnage}
                                      onChange={(e) => updateOrderItem(order.id, 'tonnage', e.target.value)}
                                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                                    >
                                      <option value="">톤수 선택</option>
                                      {Object.entries(TRUCK_TONNAGE_OPTIONS).map(([value, info]) => (
                                        <option key={value} value={value}>{info.name}</option>
                                      ))}
                                    </select>
                                  </div>
                                  
                                  <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">차종 *</label>
                                    <select
                                      value={order.itemDelivery.carKind}
                                      onChange={(e) => updateOrderItem(order.id, 'carKind', e.target.value)}
                                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                                    >
                                      <option value="">차종 선택</option>
                                      {Object.entries(TRUCK_CAR_KINDS).map(([code, info]) => (
                                        <option key={code} value={code}>{info.name}</option>
                                      ))}
                                    </select>
                                  </div>
                                </>
                              )}
                              
                              {/* 오토바이 선택 시 짐받이 옵션 */}
                              {needsDeliveryOption(order.itemDelivery.deliveryType) && !isTruckType(order.itemDelivery.deliveryType) && (
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">배송 옵션</label>
                                  <select
                                    value={order.itemDelivery.deliveryOption}
                                    onChange={(e) => updateOrderItem(order.id, 'deliveryOption', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                                  >
                                    <option value="">기본</option>
                                    <option value="carrier">짐받이</option>
                                  </select>
                                </div>
                              )}
                            </div>
                            
                            {/* 예약 접수 옵션 */}
                            <div className="flex items-center space-x-4">
                              <label className="flex items-center">
                                <input
                                  type="checkbox"
                                  checked={order.itemDelivery.isReservation}
                                  onChange={(e) => updateOrderItem(order.id, 'isReservation', e.target.checked)}
                                  className="rounded border-gray-300 text-[#ff7b6b] focus:ring-[#ff7b6b] w-4 h-4"
                                />
                                <span className="ml-2 text-sm text-gray-700">예약 접수</span>
                              </label>
                              
                              {order.itemDelivery.isReservation && (
                                <>
                                  <input
                                    type="date"
                                    value={order.itemDelivery.reservationDate}
                                    onChange={(e) => updateOrderItem(order.id, 'reservationDate', e.target.value)}
                                    min={new Date().toISOString().split('T')[0]}
                                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                                  />
                                  <input
                                    type="text"
                                    value={order.itemDelivery.reservationTime}
                                    onChange={(e) => updateOrderItem(order.id, 'reservationTime', e.target.value)}
                                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                                    placeholder="예: 14:30"
                                  />
                                </>
                              )}
                            </div>
                            
                            {/* 추가 옵션 */}
                            <div className="flex items-center space-x-4">
                              <label className="flex items-center">
                                <input
                                  type="checkbox"
                                  checked={order.itemDelivery.handleWithCare}
                                  onChange={(e) => updateOrderItem(order.id, 'handleWithCare', e.target.checked)}
                                  className="rounded border-gray-300 text-[#ff7b6b] focus:ring-[#ff7b6b] w-4 h-4"
                                />
                                <span className="ml-2 text-sm text-gray-700">취급주의</span>
                              </label>
                              
                              <label className="flex items-center">
                                <input
                                  type="checkbox"
                                  checked={order.itemDelivery.directReceipt}
                                  onChange={(e) => updateOrderItem(order.id, 'directReceipt', e.target.checked)}
                                  className="rounded border-gray-300 text-[#ff7b6b] focus:ring-[#ff7b6b] w-4 h-4"
                                />
                                <span className="ml-2 text-sm text-gray-700">수령인 직접수령</span>
                              </label>
                            </div>
                            
                            {/* 추가 요청사항 */}
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">추가 요청사항</label>
                              <textarea
                                value={order.itemDelivery.additionalMemo}
                                onChange={(e) => updateOrderItem(order.id, 'additionalMemo', e.target.value)}
                                rows={2}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                                placeholder="추가로 전달하고 싶은 내용을 입력하세요"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
              
              {/* 주문 요약 */}
              {orderItems.length > 0 && (
                <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <h4 className="font-medium text-blue-900 mb-2">📊 주문 요약 (API 검증됨)</h4>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                      <span className="text-blue-700">총 주문:</span>
                      <span className="ml-2 font-semibold text-blue-900">{orderItems.length}건</span>
                    </div>
                    <div>
                      <span className="text-blue-700">유효한 주문:</span>
                      <span className="ml-2 font-semibold text-green-600">{orderItems.filter(o => o.isValid).length}건</span>
                    </div>
                    <div>
                      <span className="text-blue-700">오류 주문:</span>
                      <span className="ml-2 font-semibold text-red-600">{orderItems.filter(o => !o.isValid).length}건</span>
                    </div>
                    <div>
                      <span className="text-blue-700">총 예상 운임:</span>
                      <span className="ml-2 font-semibold text-blue-900">
                        {orderItems.filter(o => o.isValid).reduce((sum, order) => sum + order.calculatedCost, 0).toLocaleString()}원
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 하단 버튼 */}
      <div className="border-t bg-gray-50 p-6 flex-shrink-0">
        <div className="flex justify-between items-center">
          <div className="text-sm text-gray-600">
            <span className="font-medium">🔍 '{currentUserId}'</span> 계정으로 
            {bulkStep === 'orders' ? ` API 검증 후 대량 접수됩니다 (총 ${orderItems.filter(o => o.isValid).length}건)` : ' 대량 접수 진행 중'}
          </div>
          <div className="flex gap-3">
            {bulkStep !== 'client' && (
              <Button
                onClick={prevBulkStep}
                variant="outline"
                className="border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                이전
              </Button>
            )}
            
            <Button
              onClick={onClose}
              variant="outline"
              className="border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              취소
            </Button>
            
            {bulkStep === 'orders' ? (
              <Button
                onClick={submitBulkOrder}
                disabled={isSubmitting || orderItems.filter(o => o.isValid).length === 0}
                className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white px-8"
              >
                {isSubmitting ? (
                  <div className="flex items-center">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                    🔍 API 검증 후 대량 접수 중...
                  </div>
                ) : (
                  `🚀 API 검증 후 대량 접수 (${orderItems.filter(o => o.isValid).length}건)`
                )}
              </Button>
            ) : (
              <Button
                onClick={nextBulkStep}
                className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white px-8"
                disabled={
                  (bulkStep === 'client' && (!clientInfo.name || !clientInfo.phone)) ||
                  (bulkStep === 'sender' && senderList.length === 0) ||
                  (bulkStep === 'receiver' && receiverList.length === 0)
                }
              >
                다음
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* 거래처 선택 모달 */}
      <CustomerSelector
        isOpen={isCustomerSelectorOpen}
        onClose={() => setIsCustomerSelectorOpen(false)}
        onSelect={handleCustomerSelect}
        multiSelect={customerSelectorType !== 'client' && !customerSelectorTargetId}
        selectorType={customerSelectorType}
        title={
          customerSelectorType === 'client' ? '의뢰자 거래처 선택' :
          customerSelectorType === 'sender' ? '출발지 거래처 선택' :
          '도착지 거래처 선택'
        }
        description={
          customerSelectorType === 'client' ? '의뢰자 정보로 사용할 거래처를 선택하세요' :
          customerSelectorType === 'sender' ? '출발지 정보로 사용할 거래처를 선택하세요' :
          '도착지 정보로 사용할 거래처를 선택하세요'
        }
      />

      {/* InputModal 컴포넌트 사용 */}
      <InputModal
        manualInputState={manualInputState}
        customers={customers}
        onClose={closeManualInput}
        onSave={handleInputModalSave}
      />

      {/* 엑셀 업로드 모달 */}
      {showExcelUpload && (
        <ExcelBulkUpload
          onDataParsed={handleExcelDataParsed}
          onClose={() => setShowExcelUpload(false)}
        />
      )}
    </>
  )
}