import { useState, useCallback } from 'react'
import { useToast } from '@/components/ui/use-toast'
import { openDaumPostcode } from '@/utils/daum-Postcode'
import { searchAddress } from '@/lib/insung-api'
import { type ParsedAddress } from '@/utils/orderApiMapper'

// 주소 정보 타입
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

// 의뢰자 정보 타입
export interface ClientInfo {
  name: string
  phone: string
  deptName: string
  chargeName: string
}

// 복사 타입 정의
export type CopyType = 'client' | 'sender' | 'receiver'
export type CopyField = 'info' | 'address'

export const useOrderForm = () => {
  const { toast } = useToast()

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

  // 주소 파싱 함수
  const parseAddressForApi = useCallback(async (fullAddress: string, speedType: string = '1'): Promise<ParsedAddress> => {
    try {
      const addressData = await searchAddress(fullAddress)
      if (addressData && addressData.length > 0) {
        const parsed = addressData[0]
        let dong = parsed.dong || parsed.gugun || '동'
        
        if (speedType === '2' || speedType === '3') {
          dong = `바로/${dong}`
        }
        
        return {
          sido: parsed.sido || '',
          gugun: parsed.gugun || '',
          dong: dong,
          ri: parsed.ri || ''
        }
      }
    } catch (error) {
      console.error('API 주소 파싱 실패:', error)
    }
    
    const parts = fullAddress.split(' ')
    const sido = parts[0] || ''
    const gugun = parts[1] || ''
    
    let dong = ''
    if (parts.length > 2) {
      const dongPattern = /(.+[동읍면])/
      for (let i = 2; i < parts.length; i++) {
        if (dongPattern.test(parts[i])) {
          dong = parts[i]
          break
        }
      }
    }
    
    if (!dong) {
      dong = gugun || '동'
    }
    
    if (speedType === '2' || speedType === '3') {
      dong = `바로/${dong}`
    }
    
    return {
      sido,
      gugun,
      dong,
      ri: ''
    }
  }, [])

  // 주소 검색 함수
  const handleAddressSearch = useCallback(async (
    type: 'sender' | 'receiver',
    onSuccess: (data: { zonecode: string; address: string }) => void
  ) => {
    try {
      await openDaumPostcode((data) => {
        onSuccess({
          zonecode: data.zonecode,
          address: data.address
        })
      })
    } catch (error) {
      console.error('주소 검색 실패:', error)
      toast({
        title: "주소 검색 실패",
        description: "주소 검색 중 오류가 발생했습니다.",
        variant: "destructive"
      })
    }
  }, [toast])

  // 대량 접수용 주소 검색 함수
  const handleBulkAddressSearch = useCallback(async (
    type: 'sender' | 'receiver',
    id: string,
    onSuccess: (type: 'sender' | 'receiver', id: string, data: { zonecode: string; address: string }) => void
  ) => {
    try {
      await openDaumPostcode((data) => {
        onSuccess(type, id, {
          zonecode: data.zonecode,
          address: data.address
        })
      })
    } catch (error) {
      console.error('주소 검색 실패:', error)
      toast({
        title: "주소 검색 실패",
        description: "주소 검색 중 오류가 발생했습니다.",
        variant: "destructive"
      })
    }
  }, [toast])

  // 새 주소 정보 생성
  const createNewAddress = useCallback((): AddressInfo => ({
    id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
    name: '',
    phone: '',
    postcode: '',
    address: '',
    detailAddress: '',
    deptName: '',
    chargeName: ''
  }), [])

  // 폼 데이터 유효성 검사
  const validateFormData = useCallback((formData: any): { isValid: boolean; errors: {[key: string]: string} } => {
    const errors: {[key: string]: string} = {}
    
    // 기본 필수 필드 검사
    if (!formData.clientName) errors.clientName = '의뢰자명을 입력해주세요'
    if (!formData.clientPhone) errors.clientPhone = '연락처를 입력해주세요'
    if (!formData.senderName) errors.senderName = '보내는 분 이름을 입력해주세요'
    if (!formData.senderPhone) errors.senderPhone = '보내는 분 연락처를 입력해주세요'
    if (!formData.senderAddress) errors.senderAddress = '출발지 주소를 입력해주세요'
    if (!formData.receiverName) errors.receiverName = '받는 분 이름을 입력해주세요'
    if (!formData.receiverPhone) errors.receiverPhone = '받는 분 연락처를 입력해주세요'
    if (!formData.receiverAddress) errors.receiverAddress = '도착지 주소를 입력해주세요'
    if (!formData.itemName) errors.itemName = '물품명을 입력해주세요'
    
    // 트럭 타입 검사
    if (formData.deliveryType === '3') {
      if (!formData.deliveryOption) errors.deliveryOption = '톤수를 선택해주세요'
      if (!formData.carKind) errors.carKind = '차종을 선택해주세요'
    }
    
    // 예약 접수 검사
    if (formData.isReservation) {
      if (!formData.reservationDate) errors.reservationDate = '예약 날짜를 선택해주세요'
      if (!formData.reservationTime) errors.reservationTime = '예약 시간을 입력해주세요'
    }
    
    return { isValid: Object.keys(errors).length === 0, errors }
  }, [])

  // 주소 정보 유효성 검사
  const validateAddressInfo = useCallback((address: AddressInfo): { isValid: boolean; errors: string[] } => {
    const errors: string[] = []
    
    if (!address.name) errors.push('이름을 입력해주세요')
    if (!address.phone) errors.push('연락처를 입력해주세요')
    if (!address.address) errors.push('주소를 입력해주세요')
    
    return { isValid: errors.length === 0, errors }
  }, [])

  // 의뢰자 정보 유효성 검사
  const validateClientInfo = useCallback((clientInfo: ClientInfo): { isValid: boolean; errors: string[] } => {
    const errors: string[] = []
    
    if (!clientInfo.name) errors.push('의뢰자명을 입력해주세요')
    if (!clientInfo.phone) errors.push('연락처를 입력해주세요')
    
    return { isValid: errors.length === 0, errors }
  }, [])

  // 전화번호 형식 검사
  const validatePhoneNumber = useCallback((phone: string): boolean => {
    const phoneRegex = /^[0-9-+().\s]+$/
    return phoneRegex.test(phone) && phone.length >= 10
  }, [])

  // 이메일 형식 검사
  const validateEmail = useCallback((email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }, [])

  // 복사 기능 생성 함수
  const createCopyFunction = useCallback((
    fromType: CopyType,
    toType: CopyType,
    copyField: CopyField,
    fromData: any,
    onUpdate: (updates: any) => void
  ) => {
    return () => {
      let updates: any = {}
      
      if (copyField === 'info') {
        // 정보 복사 (이름, 연락처, 부서명, 담당자명)
        updates = {
          [`${toType}Name`]: fromData[`${fromType}Name`] || fromData.name,
          [`${toType}Phone`]: fromData[`${fromType}Phone`] || fromData.phone,
          [`${toType}DeptName`]: fromData[`${fromType}DeptName`] || fromData.deptName,
          [`${toType}ChargeName`]: fromData[`${fromType}ChargeName`] || fromData.chargeName
        }
      } else if (copyField === 'address') {
        // 주소 복사 (우편번호, 주소, 상세주소)
        updates = {
          [`${toType}Postcode`]: fromData[`${fromType}Postcode`] || fromData.postcode,
          [`${toType}Address`]: fromData[`${fromType}Address`] || fromData.address,
          [`${toType}DetailAddress`]: fromData[`${fromType}DetailAddress`] || fromData.detailAddress
        }
      }
      
      onUpdate(updates)
      
      const fromLabel = fromType === 'client' ? '의뢰자' : fromType === 'sender' ? '출발지' : '도착지'
      const toLabel = toType === 'client' ? '의뢰자' : toType === 'sender' ? '출발지' : '도착지'
      const fieldLabel = copyField === 'info' ? '정보' : '주소'
      
      toast({
        title: `${fieldLabel} 복사 완료`,
        description: `${fromLabel} ${fieldLabel}가 ${toLabel} ${fieldLabel}로 복사되었습니다.`
      })
    }
  }, [toast])

  // 에러 메시지 표시
  const showError = useCallback((title: string, description: string) => {
    toast({
      title,
      description,
      variant: "destructive"
    })
  }, [toast])

  // 성공 메시지 표시
  const showSuccess = useCallback((title: string, description: string) => {
    toast({
      title,
      description
    })
  }, [toast])

  // 정보 메시지 표시
  const showInfo = useCallback((title: string, description: string) => {
    toast({
      title,
      description,
      variant: "default"
    })
  }, [toast])

  // 폼 초기화
  const resetForm = useCallback(() => {
    return {
      clientName: '',
      clientPhone: '',
      clientDeptName: '',
      clientChargeName: '',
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
      itemName: '',
      itemType: '3',
      itemWeight: '',
      itemSize: '',
      deliveryType: '1',
      deliveryOption: '',
      carKind: '',
      paymentMethod: '1',
      deliveryMethod: '1',
      speedType: '1',
      tripType: '1',
      isReservation: false,
      reservationDate: '',
      reservationTime: '',
      handleWithCare: false,
      directReceipt: false,
      memo: ''
    }
  }, [])

  // 주소 초기화
  const resetAddress = useCallback((): AddressInfo => ({
    id: '',
    name: '',
    phone: '',
    postcode: '',
    address: '',
    detailAddress: '',
    deptName: '',
    chargeName: ''
  }), [])

  // 의뢰자 정보 초기화
  const resetClientInfo = useCallback((): ClientInfo => ({
    name: '',
    phone: '',
    deptName: '',
    chargeName: ''
  }), [])

  // 문자열 유틸리티 함수들
  const formatPhoneNumber = useCallback((phone: string): string => {
    // 전화번호 포맷팅 (예: 010-1234-5678)
    const cleaned = phone.replace(/\D/g, '')
    const match = cleaned.match(/^(\d{3})(\d{4})(\d{4})$/)
    if (match) {
      return `${match[1]}-${match[2]}-${match[3]}`
    }
    return phone
  }, [])

  const formatPostcode = useCallback((postcode: string): string => {
    // 우편번호 포맷팅 (예: 12345)
    return postcode.replace(/\D/g, '').slice(0, 5)
  }, [])

  const truncateText = useCallback((text: string, maxLength: number): string => {
    if (text.length <= maxLength) return text
    return text.slice(0, maxLength) + '...'
  }, [])

  // 배열 유틸리티 함수들
  const moveArrayItem = useCallback(<T>(array: T[], fromIndex: number, toIndex: number): T[] => {
    const result = [...array]
    const [removed] = result.splice(fromIndex, 1)
    result.splice(toIndex, 0, removed)
    return result
  }, [])

  const removeArrayItem = useCallback(<T>(array: T[], index: number): T[] => {
    return array.filter((_, i) => i !== index)
  }, [])

  const addArrayItem = useCallback(<T>(array: T[], item: T, index?: number): T[] => {
    const result = [...array]
    if (index !== undefined) {
      result.splice(index, 0, item)
    } else {
      result.push(item)
    }
    return result
  }, [])

  // 날짜 유틸리티 함수들
  const formatDate = useCallback((date: Date): string => {
    return date.toISOString().split('T')[0]
  }, [])

  const parseDate = useCallback((dateString: string): Date | null => {
    try {
      const date = new Date(dateString)
      return isNaN(date.getTime()) ? null : date
    } catch {
      return null
    }
  }, [])

  const isValidDate = useCallback((dateString: string): boolean => {
    const date = parseDate(dateString)
    return date !== null && date >= new Date()
  }, [parseDate])

  // 시간 유틸리티 함수들
  const formatTime = useCallback((time: string): string => {
    // 다양한 시간 형식을 HH:MM 형식으로 변환
    const timeRegex = /(\d{1,2}):?(\d{2})?/
    const match = time.match(timeRegex)
    if (match) {
      const hours = parseInt(match[1])
      const minutes = match[2] ? parseInt(match[2]) : 0
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
    }
    return time
  }, [])

  const isValidTime = useCallback((time: string): boolean => {
    const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/
    return timeRegex.test(time)
  }, [])

  // 로컬 스토리지 유틸리티 함수들
  const saveToLocalStorage = useCallback((key: string, data: any): void => {
    try {
      localStorage.setItem(key, JSON.stringify(data))
    } catch (error) {
      console.error('로컬 스토리지 저장 실패:', error)
    }
  }, [])

  const loadFromLocalStorage = useCallback((key: string): any => {
    try {
      const item = localStorage.getItem(key)
      return item ? JSON.parse(item) : null
    } catch (error) {
      console.error('로컬 스토리지 로드 실패:', error)
      return null
    }
  }, [])

  const removeFromLocalStorage = useCallback((key: string): void => {
    try {
      localStorage.removeItem(key)
    } catch (error) {
      console.error('로컬 스토리지 삭제 실패:', error)
    }
  }, [])

  // 디바운스 함수
  const debounce = useCallback((func: Function, delay: number) => {
    let timeoutId: NodeJS.Timeout
    return (...args: any[]) => {
      clearTimeout(timeoutId)
      timeoutId = setTimeout(() => func.apply(null, args), delay)
    }
  }, [])

  // 쓰로틀 함수
  const throttle = useCallback((func: Function, delay: number) => {
    let inThrottle = false
    return (...args: any[]) => {
      if (!inThrottle) {
        func.apply(null, args)
        inThrottle = true
        setTimeout(() => inThrottle = false, delay)
      }
    }
  }, [])

  return {
    // 메모 관련
    generateFinalMemo,
    
    // 주소 관련
    parseAddressForApi,
    handleAddressSearch,
    handleBulkAddressSearch,
    createNewAddress,
    resetAddress,
    
    // 유효성 검사
    validateFormData,
    validateAddressInfo,
    validateClientInfo,
    validatePhoneNumber,
    validateEmail,
    isValidDate,
    isValidTime,
    
    // 복사 기능
    createCopyFunction,
    
    // 메시지 표시
    showError,
    showSuccess,
    showInfo,
    toast,
    
    // 초기화
    resetForm,
    resetClientInfo,
    
    // 문자열 유틸리티
    formatPhoneNumber,
    formatPostcode,
    truncateText,
    
    // 배열 유틸리티
    moveArrayItem,
    removeArrayItem,
    addArrayItem,
    
    // 날짜/시간 유틸리티
    formatDate,
    parseDate,
    formatTime,
    
    // 로컬 스토리지
    saveToLocalStorage,
    loadFromLocalStorage,
    removeFromLocalStorage,
    
    // 성능 최적화
    debounce,
    throttle
  }
}

// 커스텀 훅 타입 정의
export type UseOrderFormReturn = ReturnType<typeof useOrderForm>