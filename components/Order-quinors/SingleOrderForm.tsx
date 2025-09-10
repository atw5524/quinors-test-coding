'use client'

import { useState, useEffect, useCallback } from 'react'
import { User, MapPin, Package, Search, AlertCircle, Copy, Tag } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/components/ui/use-toast'
import { openDaumPostcode } from '@/utils/daum-Postcode'
import { getInsungToken, searchAddress } from '@/lib/insung-api'
import { 
  mapFormDataToApi, 
  type OrderFormData, 
  type ParsedAddress,
  getAutoItemType,
  calculateShippingCostFallback,
  getRecommendedDeliveryType,
  isTruckType,
  needsDeliveryOption,
  ITEM_TYPES,
  DELIVERY_TYPES,
  DELIVERY_CATEGORIES,
  TRUCK_TONNAGE_OPTIONS,
  TRUCK_CAR_KINDS,
  PAYMENT_METHODS,
  DELIVERY_METHODS,
  SPEED_TYPES
} from '@/utils/orderApiMapper'
import { OrderResult } from './OrderReceptionModal'

// TRIP_TYPES 상수 정의
const TRIP_TYPES = {
  '1': { name: '편도', description: '편도 배송' },
  '2': { name: '왕복', description: '왕복 배송' },
  '3': { name: '경유', description: '경유 배송' }
} as const

// OrderFormData 타입 확장
interface ExtendedOrderFormData extends OrderFormData {
  tripType: string
}

interface SingleOrderFormProps {
  selectedInternetId: string
  onSuccess: (result: OrderResult) => void
  onClose: () => void
}

export default function SingleOrderForm({ 
  selectedInternetId, 
  onSuccess, 
  onClose 
}: SingleOrderFormProps) {
  const { toast } = useToast()
  
  const [formData, setFormData] = useState<ExtendedOrderFormData>({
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
  })
  
  const [errors, setErrors] = useState<{[key: string]: string}>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [calculatedCost, setCalculatedCost] = useState(0)
  const [selectedCategory, setSelectedCategory] = useState<string>('1')
  const [showTruckOptions, setShowTruckOptions] = useState(false)
  const [selectedTonnage, setSelectedTonnage] = useState<string>('')
  const [additionalMemo, setAdditionalMemo] = useState('')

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

  // 복사 기능들
  const copyClientToSender = useCallback(() => {
    setFormData(prev => ({
      ...prev,
      senderName: prev.clientName,
      senderPhone: prev.clientPhone,
      senderDeptName: prev.clientDeptName,
      senderChargeName: prev.clientChargeName
    }))
    toast({
      title: "정보 복사 완료",
      description: "의뢰자 정보가 출발지 정보로 복사되었습니다."
    })
  }, [toast])

  const copyClientToReceiver = useCallback(() => {
    setFormData(prev => ({
      ...prev,
      receiverName: prev.clientName,
      receiverPhone: prev.clientPhone,
      receiverDeptName: prev.clientDeptName,
      receiverChargeName: prev.clientChargeName
    }))
    toast({
      title: "정보 복사 완료",
      description: "의뢰자 정보가 도착지 정보로 복사되었습니다."
    })
  }, [toast])

  const copySenderToReceiver = useCallback(() => {
    setFormData(prev => ({
      ...prev,
      receiverName: prev.senderName,
      receiverPhone: prev.senderPhone,
      receiverPostcode: prev.senderPostcode,
      receiverAddress: prev.senderAddress,
      receiverDetailAddress: prev.senderDetailAddress,
      receiverDeptName: prev.senderDeptName,
      receiverChargeName: prev.senderChargeName
    }))
    toast({
      title: "정보 복사 완료",
      description: "출발지 정보가 도착지 정보로 복사되었습니다."
    })
  }, [toast])

  const copyReceiverToSender = useCallback(() => {
    setFormData(prev => ({
      ...prev,
      senderName: prev.receiverName,
      senderPhone: prev.receiverPhone,
      senderPostcode: prev.receiverPostcode,
      senderAddress: prev.receiverAddress,
      senderDetailAddress: prev.receiverDetailAddress,
      senderDeptName: prev.receiverDeptName,
      senderChargeName: prev.receiverChargeName
    }))
    toast({
      title: "정보 복사 완료",
      description: "도착지 정보가 출발지 정보로 복사되었습니다."
    })
  }, [toast])

  const copySenderToClient = useCallback(() => {
    setFormData(prev => ({
      ...prev,
      clientName: prev.senderName,
      clientPhone: prev.senderPhone,
      clientDeptName: prev.senderDeptName,
      clientChargeName: prev.senderChargeName
    }))
    toast({
      title: "정보 복사 완료",
      description: "출발지 정보가 의뢰자 정보로 복사되었습니다."
    })
  }, [toast])

  const copyReceiverToClient = useCallback(() => {
    setFormData(prev => ({
      ...prev,
      clientName: prev.receiverName,
      clientPhone: prev.receiverPhone,
      clientDeptName: prev.receiverDeptName,
      clientChargeName: prev.receiverChargeName
    }))
    toast({
      title: "정보 복사 완료",
      description: "도착지 정보가 의뢰자 정보로 복사되었습니다."
    })
  }, [toast])

  const copySenderAddressToReceiver = useCallback(() => {
    setFormData(prev => ({
      ...prev,
      receiverPostcode: prev.senderPostcode,
      receiverAddress: prev.senderAddress,
      receiverDetailAddress: prev.senderDetailAddress
    }))
    toast({
      title: "주소 복사 완료",
      description: "출발지 주소가 도착지 주소로 복사되었습니다."
    })
  }, [toast])

  const copyReceiverAddressToSender = useCallback(() => {
    setFormData(prev => ({
      ...prev,
      senderPostcode: prev.receiverPostcode,
      senderAddress: prev.receiverAddress,
      senderDetailAddress: prev.receiverDetailAddress
    }))
    toast({
      title: "주소 복사 완료",
      description: "도착지 주소가 출발지 주소로 복사되었습니다."
    })
  }, [toast])

  // 주소 검색 함수
  const handleAddressSearch = useCallback(async (type: 'sender' | 'receiver') => {
    try {
      await openDaumPostcode((data) => {
        if (type === 'sender') {
          setFormData(prev => ({
            ...prev,
            senderPostcode: data.zonecode,
            senderAddress: data.address,
            senderDetailAddress: ''
          }))
          setErrors(prev => ({ ...prev, senderAddress: '' }))
        } else {
          setFormData(prev => ({
            ...prev,
            receiverPostcode: data.zonecode,
            receiverAddress: data.address,
            receiverDetailAddress: ''
          }))
          setErrors(prev => ({ ...prev, receiverAddress: '' }))
        }
      })
    } catch (error) {
      console.error('주소 검색 실패:', error)
    }
  }, [])

  // 폼 데이터 업데이트
  const updateFormData = useCallback((field: keyof ExtendedOrderFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }))
    }
  }, [errors])

  // 물품명 변경 시 자동 분류
  const handleItemNameChange = useCallback((value: string) => {
    updateFormData('itemName', value)
    
    if (value.trim()) {
      const autoType = getAutoItemType(value)
      updateFormData('itemType', autoType)
    }
  }, [updateFormData])

  // 카테고리 변경 시 처리
  const handleCategoryChange = useCallback((category: string) => {
    setSelectedCategory(category)
    
    if (category === '3') {
      setShowTruckOptions(true)
      updateFormData('deliveryType', '3')
      updateFormData('deliveryOption', '1t')
      updateFormData('carKind', '')
      setSelectedTonnage('1t')
    } else {
      setShowTruckOptions(false)
      setSelectedTonnage('')
      const categoryValue = DELIVERY_CATEGORIES[category as keyof typeof DELIVERY_CATEGORIES].value
      updateFormData('deliveryType', categoryValue)
      updateFormData('deliveryOption', '')
      updateFormData('carKind', '')
    }
  }, [updateFormData])

  // 톤수 변경 시 처리
  const handleTonnageChange = useCallback((tonnage: string) => {
    setSelectedTonnage(tonnage)
    updateFormData('deliveryOption', tonnage)
    updateFormData('carKind', '')
  }, [updateFormData])

  // 차종 구분 코드 변경 시 처리
  const handleCarKindChange = useCallback((carKind: string) => {
    updateFormData('carKind', carKind)
  }, [updateFormData])

  // 배송 옵션 변경 시 처리
  const handleDeliveryOptionChange = useCallback((option: string) => {
    updateFormData('deliveryOption', option)
  }, [updateFormData])

  // 폼이 완성되었는지 확인
  const isFormComplete = useCallback(() => {
    return formData.itemName && 
           formData.deliveryType && 
           formData.paymentMethod && 
           formData.deliveryMethod && 
           formData.speedType &&
           formData.tripType &&
           (!formData.isReservation || (formData.reservationDate && formData.reservationTime))
  }, [formData])

  // useEffect들
  useEffect(() => {
    if (formData.deliveryType) {
      if (isTruckType(formData.deliveryType)) {
        setSelectedCategory('3')
        setShowTruckOptions(true)
        setSelectedTonnage(formData.deliveryOption)
      } else {
        const categoryKey = Object.keys(DELIVERY_CATEGORIES).find(key => 
          DELIVERY_CATEGORIES[key as keyof typeof DELIVERY_CATEGORIES].value === formData.deliveryType
        )
        if (categoryKey) {
          setSelectedCategory(categoryKey)
        }
        setShowTruckOptions(false)
        setSelectedTonnage('')
      }
    }
  }, [formData.deliveryType])

  useEffect(() => {
    const finalMemo = generateFinalMemo(formData.itemName, additionalMemo)
    setFormData(prev => ({ ...prev, memo: finalMemo }))
  }, [formData.itemName, additionalMemo, generateFinalMemo])

  useEffect(() => {
    if (isFormComplete()) {
      const cost = calculateShippingCostFallback(formData)
      setCalculatedCost(cost)
    }
  }, [formData, isFormComplete])

  // 유효성 검사
  const validateForm = useCallback(() => {
    const newErrors: {[key: string]: string} = {}
    
    if (!formData.clientName) newErrors.clientName = '의뢰자명을 입력해주세요'
    if (!formData.clientPhone) newErrors.clientPhone = '연락처를 입력해주세요'
    if (!formData.senderName) newErrors.senderName = '보내는 분 이름을 입력해주세요'
    if (!formData.senderPhone) newErrors.senderPhone = '보내는 분 연락처를 입력해주세요'
    if (!formData.senderAddress) newErrors.senderAddress = '출발지 주소를 입력해주세요'
    if (!formData.receiverName) newErrors.receiverName = '받는 분 이름을 입력해주세요'
    if (!formData.receiverPhone) newErrors.receiverPhone = '받는 분 연락처를 입력해주세요'
    if (!formData.receiverAddress) newErrors.receiverAddress = '도착지 주소를 입력해주세요'
    if (!formData.itemName) newErrors.itemName = '물품명을 입력해주세요'
    
    if (isTruckType(formData.deliveryType)) {
      if (!formData.deliveryOption) newErrors.deliveryOption = '톤수를 선택해주세요'
      if (!formData.carKind) newErrors.carKind = '차종을 선택해주세요'
    }
    
    if (formData.isReservation) {
      if (!formData.reservationDate) newErrors.reservationDate = '예약 날짜를 선택해주세요'
      if (!formData.reservationTime) newErrors.reservationTime = '예약 시간을 입력해주세요'
    }
    
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }, [formData])

  // 접수 완료 함수
  const submitOrder = useCallback(async () => {
    if (!validateForm()) return
    
    setIsSubmitting(true)
    
    try {
      const token = await getInsungToken()
      const senderAddressParsed = await parseAddressForApi(formData.senderAddress, formData.speedType)
      const receiverAddressParsed = await parseAddressForApi(formData.receiverAddress, formData.speedType)
      
      const apiData = await mapFormDataToApi(
        formData, 
        token, 
        senderAddressParsed, 
        receiverAddressParsed, 
        calculatedCost,
        0
      )
      
      apiData.user_id = selectedInternetId
      
      const { callInsungOrderSubmitApi } = await import('@/lib/insung-api')
      const result = await callInsungOrderSubmitApi(apiData)
      
      if (result.success) {
        let serialNumber = null
        
        if (result.data) {
          if (Array.isArray(result.data)) {
            const serialData = result.data.find((item: any) => item.serial_number || item.serialNumber)
            if (serialData) {
              serialNumber = serialData.serial_number || serialData.serialNumber
            }
          } else {
            serialNumber = result.data.serial_number || result.data.serialNumber
          }
        }
        
        if (!serialNumber && result.serialNumber) {
          serialNumber = result.serialNumber
        }
        
        if (!serialNumber && result.serial_number) {
          serialNumber = result.serial_number
        }
        
        const possibleFields = ['orderNumber', 'order_number', 'receiptNumber', 'receipt_number', 'id', 'order_id']
        for (const field of possibleFields) {
          if (!serialNumber && result[field]) {
            serialNumber = result[field]
            break
          }
          if (!serialNumber && result.data && result.data[field]) {
            serialNumber = result.data[field]
            break
          }
        }
        
        if (!serialNumber) {
          serialNumber = `TEMP-${Date.now()}`
        }
        
        const orderData: OrderResult = {
          success: true,
          serialNumber: serialNumber,
          data: result.data,
          rawResponse: result
        }
        
        onSuccess(orderData)
        
        toast({
          title: "접수 완료",
          description: `주문이 성공적으로 접수되었습니다. (접수번호: ${orderData.serialNumber})`
        })
        
      } else {
        throw new Error(result.error || result.message || '주문 접수에 실패했습니다.')
      }
      
    } catch (error) {
      toast({
        title: "접수 실패",
        description: error instanceof Error ? error.message : '주문 접수 중 오류가 발생했습니다.',
        variant: "destructive"
      })
    } finally {
      setIsSubmitting(false)
    }
  }, [validateForm, formData, calculatedCost, selectedInternetId, onSuccess, toast, parseAddressForApi])

  return (
    <>
      <div className="p-6 space-y-6">
        {/* 의뢰자 정보 */}
        <div className="bg-gray-50 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center">
              <User className="h-5 w-5 text-[#ff7b6b] mr-2" />
              <h3 className="text-lg font-semibold text-gray-900">의뢰자 정보</h3>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={copySenderToClient}
                className="text-xs"
                disabled={!formData.senderName}
              >
                <Copy className="h-3 w-3 mr-1" />
                출발지에서 복사
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={copyReceiverToClient}
                className="text-xs"
                disabled={!formData.receiverName}
              >
                <Copy className="h-3 w-3 mr-1" />
                도착지에서 복사
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                의뢰자명 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.clientName}
                onChange={(e) => updateFormData('clientName', e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors ${
                  errors.clientName ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="의뢰자 이름"
              />
              {errors.clientName && (
                <p className="mt-1 text-sm text-red-600 flex items-center">
                  <AlertCircle className="h-4 w-4 mr-1" />
                  {errors.clientName}
                </p>
              )}
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                연락처 <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                value={formData.clientPhone}
                onChange={(e) => updateFormData('clientPhone', e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors ${
                  errors.clientPhone ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="연락처"
              />
              {errors.clientPhone && (
                <p className="mt-1 text-sm text-red-600 flex items-center">
                  <AlertCircle className="h-4 w-4 mr-1" />
                  {errors.clientPhone}
                </p>
              )}
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">부서명</label>
              <input
                type="text"
                value={formData.clientDeptName}
                onChange={(e) => updateFormData('clientDeptName', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors"
                placeholder="부서명"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">담당자명</label>
              <input
                type="text"
                value={formData.clientChargeName}
                onChange={(e) => updateFormData('clientChargeName', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors"
                placeholder="담당자명"
              />
            </div>
          </div>
        </div>

        {/* 출발지 정보 */}
        <div className="bg-gray-50 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center">
              <MapPin className="h-5 w-5 text-[#ff7b6b] mr-2" />
              <h3 className="text-lg font-semibold text-gray-900">출발지 정보</h3>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={copyClientToSender}
                className="text-xs"
                disabled={!formData.clientName}
              >
                <Copy className="h-3 w-3 mr-1" />
                의뢰자에서 복사
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={copyReceiverToSender}
                className="text-xs"
                disabled={!formData.receiverName}
              >
                <Copy className="h-3 w-3 mr-1" />
                도착지에서 복사
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                보내는 분 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.senderName}
                onChange={(e) => updateFormData('senderName', e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors ${
                  errors.senderName ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="보내는 분 이름"
              />
              {errors.senderName && (
                <p className="mt-1 text-sm text-red-600 flex items-center">
                  <AlertCircle className="h-4 w-4 mr-1" />
                  {errors.senderName}
                </p>
              )}
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                연락처 <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                value={formData.senderPhone}
                onChange={(e) => updateFormData('senderPhone', e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors ${
                  errors.senderPhone ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="연락처"
              />
              {errors.senderPhone && (
                <p className="mt-1 text-sm text-red-600 flex items-center">
                  <AlertCircle className="h-4 w-4 mr-1" />
                  {errors.senderPhone}
                </p>
              )}
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">부서/회사명</label>
              <input
                type="text"
                value={formData.senderDeptName}
                onChange={(e) => updateFormData('senderDeptName', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors"
                placeholder="부서/회사명"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">담당자명</label>
              <input
                type="text"
                value={formData.senderChargeName}
                onChange={(e) => updateFormData('senderChargeName', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors"
                placeholder="담당자명"
              />
            </div>
            
            <div className="md:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-gray-700">
                  주소 <span className="text-red-500">*</span>
                </label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={copyReceiverAddressToSender}
                  className="text-xs"
                  disabled={!formData.receiverAddress}
                >
                  <Copy className="h-3 w-3 mr-1" />
                  도착지 주소 복사
                </Button>
              </div>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={formData.senderPostcode}
                  readOnly
                  className="w-24 px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-sm"
                  placeholder="우편번호"
                />
                <Button
                  type="button"
                  onClick={() => handleAddressSearch('sender')}
                  size="sm"
                  className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white"
                >
                  <Search className="h-4 w-4 mr-1" />
                  주소검색
                </Button>
              </div>
              <input
                type="text"
                value={formData.senderAddress}
                readOnly
                className={`w-full px-3 py-2 border rounded-lg bg-gray-50 mb-2 ${
                  errors.senderAddress ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="주소를 검색해주세요"
              />
              <input
                type="text"
                value={formData.senderDetailAddress}
                onChange={(e) => updateFormData('senderDetailAddress', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors"
                placeholder="상세주소"
              />
              {errors.senderAddress && (
                <p className="mt-1 text-sm text-red-600 flex items-center">
                  <AlertCircle className="h-4 w-4 mr-1" />
                  {errors.senderAddress}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 도착지 정보 */}
        <div className="bg-gray-50 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center">
              <MapPin className="h-5 w-5 text-[#ff7b6b] mr-2" />
              <h3 className="text-lg font-semibold text-gray-900">도착지 정보</h3>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={copyClientToReceiver}
                className="text-xs"
                disabled={!formData.clientName}
              >
                <Copy className="h-3 w-3 mr-1" />
                의뢰자에서 복사
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={copySenderToReceiver}
                className="text-xs"
                disabled={!formData.senderName}
              >
                <Copy className="h-3 w-3 mr-1" />
                출발지에서 복사
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                받는 분 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.receiverName}
                onChange={(e) => updateFormData('receiverName', e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors ${
                  errors.receiverName ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="받는 분 이름"
              />
              {errors.receiverName && (
                <p className="mt-1 text-sm text-red-600 flex items-center">
                  <AlertCircle className="h-4 w-4 mr-1" />
                  {errors.receiverName}
                </p>
              )}
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                연락처 <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                value={formData.receiverPhone}
                onChange={(e) => updateFormData('receiverPhone', e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors ${
                  errors.receiverPhone ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="연락처"
              />
              {errors.receiverPhone && (
                <p className="mt-1 text-sm text-red-600 flex items-center">
                  <AlertCircle className="h-4 w-4 mr-1" />
                  {errors.receiverPhone}
                </p>
              )}
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">부서/회사명</label>
              <input
                type="text"
                value={formData.receiverDeptName}
                onChange={(e) => updateFormData('receiverDeptName', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors"
                placeholder="부서/회사명"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">담당자명</label>
              <input
                type="text"
                value={formData.receiverChargeName}
                onChange={(e) => updateFormData('receiverChargeName', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors"
                placeholder="담당자명"
              />
            </div>
            
            <div className="md:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-gray-700">
                  주소 <span className="text-red-500">*</span>
                </label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={copySenderAddressToReceiver}
                  className="text-xs"
                  disabled={!formData.senderAddress}
                >
                  <Copy className="h-3 w-3 mr-1" />
                  출발지 주소 복사
                </Button>
              </div>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={formData.receiverPostcode}
                  readOnly
                  className="w-24 px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-sm"
                  placeholder="우편번호"
                />
                <Button
                  type="button"
                  onClick={() => handleAddressSearch('receiver')}
                  size="sm"
                  className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white"
                >
                  <Search className="h-4 w-4 mr-1" />
                  주소검색
                </Button>
              </div>
              <input
                type="text"
                value={formData.receiverAddress}
                readOnly
                className={`w-full px-3 py-2 border rounded-lg bg-gray-50 mb-2 ${
                  errors.receiverAddress ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="주소를 검색해주세요"
              />
              <input
                type="text"
                value={formData.receiverDetailAddress}
                onChange={(e) => updateFormData('receiverDetailAddress', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors"
                placeholder="상세주소"
              />
              {errors.receiverAddress && (
                <p className="mt-1 text-sm text-red-600 flex items-center">
                  <AlertCircle className="h-4 w-4 mr-1" />
                  {errors.receiverAddress}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 물품 정보 및 배송 옵션 */}
        <div className="bg-gray-50 rounded-xl p-6">
          <div className="flex items-center mb-4">
            <Package className="h-5 w-5 text-[#ff7b6b] mr-2" />
            <h3 className="text-lg font-semibold text-gray-900">물품 정보 및 배송 옵션</h3>
          </div>
          
          <div className="space-y-6">
            {/* 물품 기본 정보 */}
            <div>
              <h4 className="text-md font-medium text-gray-900 mb-3">물품 정보</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    물품명 <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.itemName}
                    onChange={(e) => handleItemNameChange(e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors ${
                      errors.itemName ? 'border-red-300' : 'border-gray-300'
                    }`}
                    placeholder="배송할 물품명"
                  />
                  {errors.itemName && (
                    <p className="mt-1 text-sm text-red-600 flex items-center">
                      <AlertCircle className="h-4 w-4 mr-1" />
                      {errors.itemName}
                    </p>
                  )}
                </div>
                
                {/* 물품 종류 선택 */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">물품 종류 *</label>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                    {Object.entries(ITEM_TYPES).map(([value, info]) => (
                      <label key={value} className="relative cursor-pointer">
                        <input
                          type="radio"
                          name="itemType"
                          value={value}
                          checked={formData.itemType === value}
                          onChange={(e) => updateFormData('itemType', e.target.value)}
                          className="sr-only"
                        />
                        <div className={`p-2 border-2 rounded-lg transition-all hover:bg-gray-50 text-center ${
                          formData.itemType === value 
                            ? 'border-[#ff7b6b] bg-[#ff7b6b]/5' 
                            : 'border-gray-200'
                        }`}>
                          <div className="text-lg mb-1">{info.icon}</div>
                          <div className="font-medium text-gray-900 text-sm">{info.name}</div>
                          <div className="text-xs text-gray-600">{info.description}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                  {formData.itemName && (
                    <p className="mt-2 text-sm text-blue-600">
                      TIP: "{formData.itemName}"에 따라 {ITEM_TYPES[formData.itemType as keyof typeof ITEM_TYPES]?.name}로 자동 분류
                    </p>
                  )}
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">무게</label>
                  <input
                    type="text"
                    value={formData.itemWeight}
                    onChange={(e) => updateFormData('itemWeight', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors"
                    placeholder="예: 1kg, 500g"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">크기</label>
                  <input
                    type="text"
                    value={formData.itemSize}
                    onChange={(e) => updateFormData('itemSize', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors"
                    placeholder="예: 30x20x10cm"
                  />
                </div>
              </div>
            </div>

            {/* 배송 옵션 */}
            <div>
              <h4 className="text-md font-medium text-gray-900 mb-3">배송 옵션</h4>
              
              {/* 배송수단 선택 */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">배송수단 *</label>
                
                {/* 추천 차량 표시 */}
                {formData.itemWeight && (
                  <div className="mb-3 p-2 bg-green-50 border border-green-200 rounded-lg">
                    <p className="text-sm text-green-800">
                      <span className="font-medium">추천 차량:</span> 
                      {getRecommendedDeliveryType(formData.itemWeight, formData.itemType)
                        .map(type => DELIVERY_TYPES[type as keyof typeof DELIVERY_TYPES]?.name)
                        .join(', ')}
                    </p>
                  </div>
                )}
                
                {/* 카테고리 선택 */}
                <div className="mb-3">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {Object.entries(DELIVERY_CATEGORIES).map(([key, info]) => {
                      const isSelected = selectedCategory === key
                      const isRecommended = formData.itemWeight && 
                        getRecommendedDeliveryType(formData.itemWeight, formData.itemType).includes(info.value)
                      
                      return (
                        <label key={key} className="relative cursor-pointer">
                          <input
                            type="radio"
                            name="deliveryCategory"
                            value={key}
                            checked={isSelected}
                            onChange={(e) => handleCategoryChange(e.target.value)}
                            className="sr-only"
                          />
                          <div className={`p-2 border-2 rounded-lg transition-all hover:bg-gray-50 text-center relative ${
                            isSelected
                              ? 'border-[#ff7b6b] bg-[#ff7b6b]/5' 
                              : isRecommended && key !== '3'
                                ? 'border-green-300 bg-green-50'
                                : 'border-gray-200'
                          }`}>
                            {isRecommended && key !== '3' && (
                              <div className="absolute -top-1 -right-1 w-4 h-4 bg-green-500 text-white rounded-full flex items-center justify-center text-xs font-bold">
                                ✓
                              </div>
                            )}
                            <div className="text-sm mb-1">{info.icon}</div>
                            <div className="font-medium text-gray-900 text-xs">{info.name}</div>
                            <div className="text-xs text-gray-600 leading-tight">{info.description}</div>
                          </div>
                        </label>
                      )
                    })}
                  </div>
                </div>
                
                {/* 트럭 옵션 선택 */}
                {showTruckOptions && (
                  <div className="mb-3 p-3 bg-gray-100 rounded-lg border">
                    <h5 className="text-sm font-medium text-gray-700 mb-2">트럭 톤수 선택</h5>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-3">
                      {Object.entries(TRUCK_TONNAGE_OPTIONS).map(([value, info]) => {
                        const isSelected = selectedTonnage === value
                        
                        return (
                          <label key={value} className="relative cursor-pointer">
                            <input
                              type="radio"
                              name="tonnage"
                              value={value}
                              checked={isSelected}
                              onChange={(e) => handleTonnageChange(e.target.value)}
                              className="sr-only"
                            />
                            <div className={`p-2 border-2 rounded-lg transition-all hover:bg-gray-50 text-center ${
                              isSelected
                                ? 'border-[#ff7b6b] bg-[#ff7b6b]/5' 
                                : 'border-gray-200'
                            }`}>
                              <div className="text-sm mb-1">{info.icon}</div>
                              <div className="font-medium text-gray-900 text-xs">{info.name}</div>
                              <div className="text-xs text-gray-600">{info.description}</div>
                            </div>
                          </label>
                        )
                      })}
                    </div>
                    
                    {/* 트럭 차종 구분 코드 선택 */}
                    {selectedTonnage && (
                      <div className="p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                        <h5 className="text-sm font-medium text-gray-700 mb-2 flex items-center">
                          트럭 차종 구분 선택 <span className="text-red-500 ml-1">*</span>
                        </h5>
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-1 max-h-32 overflow-y-auto">
                          {Object.entries(TRUCK_CAR_KINDS).map(([code, info]) => {
                            const isSelected = formData.carKind === code
                            
                            return (
                              <label key={code} className="relative cursor-pointer">
                                <input
                                  type="radio"
                                  name="carKind"
                                  value={code}
                                  checked={isSelected}
                                  onChange={(e) => handleCarKindChange(e.target.value)}
                                  className="sr-only"
                                />
                                <div className={`p-1 border-2 rounded-lg transition-all hover:bg-gray-50 text-center ${
                                  isSelected
                                    ? 'border-[#ff7b6b] bg-[#ff7b6b]/5' 
                                    : 'border-gray-200'
                                }`}>
                                  <div className="font-medium text-gray-900 text-xs">{info.name}</div>
                                  <div className="text-xs text-gray-600">{code}</div>
                                </div>
                              </label>
                            )
                          })}
                        </div>
                        {errors.carKind && (
                          <p className="mt-1 text-sm text-red-600 flex items-center">
                            <AlertCircle className="h-4 w-4 mr-1" />
                            {errors.carKind}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
                
                {/* 배송 옵션 선택 (오토바이일 때만) */}
                {needsDeliveryOption(formData.deliveryType) && !isTruckType(formData.deliveryType) && (
                  <div className="mb-3">
                    <label className="block text-sm font-medium text-gray-700 mb-2">배송 옵션</label>
                    
                    {formData.deliveryType === '1' && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        <label className="relative cursor-pointer">
                          <input
                            type="radio"
                            name="deliveryOption"
                            value=""
                            checked={formData.deliveryOption === ''}
                            onChange={(e) => handleDeliveryOptionChange(e.target.value)}
                            className="sr-only"
                          />
                          <div className={`p-2 border-2 rounded-lg transition-all hover:bg-gray-50 text-center ${
                            formData.deliveryOption === '' 
                              ? 'border-[#ff7b6b] bg-[#ff7b6b]/5' 
                              : 'border-gray-200'
                          }`}>
                            <div className="font-medium text-gray-900 text-sm">기본</div>
                            <div className="text-xs text-gray-600">기본 배송</div>
                          </div>
                        </label>
                        <label className="relative cursor-pointer">
                          <input
                            type="radio"
                            name="deliveryOption"
                            value="carrier"
                            checked={formData.deliveryOption === 'carrier'}
                            onChange={(e) => handleDeliveryOptionChange(e.target.value)}
                            className="sr-only"
                          />
                          <div className={`p-2 border-2 rounded-lg transition-all hover:bg-gray-50 text-center ${
                            formData.deliveryOption === 'carrier' 
                              ? 'border-[#ff7b6b] bg-[#ff7b6b]/5' 
                              : 'border-gray-200'
                          }`}>
                            <div className="font-medium text-gray-900 text-sm">짐받이</div>
                            <div className="text-xs text-gray-600">짐받이 이용</div>
                          </div>
                        </label>
                      </div>
                    )}
                  </div>
                )}
                
                {/* 선택된 차량 정보 표시 */}
                <div className="p-2 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-sm text-blue-800">
                    <span className="font-medium">선택된 차량:</span> 
                    <span className="text-blue-900 font-semibold">
                      {DELIVERY_TYPES[formData.deliveryType as keyof typeof DELIVERY_TYPES]?.name}
                    </span>
                    {isTruckType(formData.deliveryType) && selectedTonnage && (
                      <span className="text-blue-700 ml-2">
                        ({TRUCK_TONNAGE_OPTIONS[selectedTonnage as keyof typeof TRUCK_TONNAGE_OPTIONS]?.name})
                      </span>
                    )}
                    {isTruckType(formData.deliveryType) && formData.carKind && (
                      <span className="text-blue-700 ml-2">
                        - {TRUCK_CAR_KINDS[formData.carKind as keyof typeof TRUCK_CAR_KINDS]?.name}
                      </span>
                    )}
                    {needsDeliveryOption(formData.deliveryType) && !isTruckType(formData.deliveryType) && formData.deliveryOption && (
                      <span className="text-blue-700 ml-2">
                        - {formData.deliveryOption === 'carrier' ? '짐받이' : '기본'}
                      </span>
                    )}
                  </p>
                </div>
              </div>
              
              {/* 지급방법, 배송방법, 일반/급송, 배송선택 */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">지급방법</label>
                  <select
                    value={formData.paymentMethod}
                    onChange={(e) => updateFormData('paymentMethod', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                  >
                    {Object.entries(PAYMENT_METHODS).map(([value, info]) => (
                      <option key={value} value={value}>{info.name} - {info.description}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">배송방법</label>
                  <select
                    value={formData.deliveryMethod}
                    onChange={(e) => updateFormData('deliveryMethod', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                  >
                    {Object.entries(DELIVERY_METHODS).map(([value, info]) => (
                      <option key={value} value={value}>{info.name} - {info.description}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">일반/급송</label>
                  <select
                    value={formData.speedType}
                    onChange={(e) => updateFormData('speedType', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                  >
                    {Object.entries(SPEED_TYPES).map(([value, info]) => (
                      <option key={value} value={value}>{info.name} - {info.description}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* 예약 접수 */}
            <div>
              <h4 className="text-md font-medium text-gray-900 mb-3">예약 접수</h4>
              <div className="space-y-3">
                <label className="flex items-center p-2 border rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isReservation}
                    onChange={(e) => updateFormData('isReservation', e.target.checked)}
                    className="rounded border-gray-300 text-[#ff7b6b] focus:ring-[#ff7b6b] w-4 h-4"
                  />
                  <span className="ml-2 text-gray-700 font-medium text-sm">예약 접수</span>
                </label>
                
                {formData.isReservation && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 ml-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">예약 날짜 *</label>
                      <input
                        type="date"
                        value={formData.reservationDate}
                        onChange={(e) => updateFormData('reservationDate', e.target.value)}
                        min={new Date().toISOString().split('T')[0]}
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors ${
                          errors.reservationDate ? 'border-red-300' : 'border-gray-300'
                        }`}
                      />
                      {errors.reservationDate && (
                        <p className="mt-1 text-sm text-red-600 flex items-center">
                          <AlertCircle className="h-4 w-4 mr-1" />
                          {errors.reservationDate}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">예약 시간 *</label>
                      <input
                        type="text"
                        value={formData.reservationTime}
                        onChange={(e) => updateFormData('reservationTime', e.target.value)}
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors ${
                          errors.reservationTime ? 'border-red-300' : 'border-gray-300'
                        }`}
                        placeholder="예: 14:30, 오후 2시 30분"
                      />
                      {errors.reservationTime && (
                        <p className="mt-1 text-sm text-red-600 flex items-center">
                          <AlertCircle className="h-4 w-4 mr-1" />
                          {errors.reservationTime}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-gray-500">
                        TIP: 다양한 형식으로 입력 가능: 14:30, 오후 2시 30분, 14시30분 등
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 추가 옵션 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">추가 옵션</label>
              <div className="space-y-2">
                <label className="flex items-center p-2 border rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.handleWithCare}
                    onChange={(e) => updateFormData('handleWithCare', e.target.checked)}
                    className="rounded border-gray-300 text-[#ff7b6b] focus:ring-[#ff7b6b] w-4 h-4"
                  />
                  <span className="ml-2 text-gray-700 text-sm">취급주의</span>
                </label>
                <label className="flex items-center p-2 border rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.directReceipt}
                    onChange={(e) => updateFormData('directReceipt', e.target.checked)}
                    className="rounded border-gray-300 text-[#ff7b6b] focus:ring-[#ff7b6b] w-4 h-4"
                  />
                  <span className="ml-2 text-gray-700 text-sm">수령인 직접수령</span>
                </label>
              </div>
            </div>

            {/* 요청사항 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                요청사항
              </label>
              
              {/* 물품명 태그 표시 */}
              {formData.itemName && (
                <div className="mb-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Tag className="h-4 w-4 text-[#ff7b6b]" />
                    <span className="text-sm font-medium text-gray-700">물품명 (고정)</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge 
                      variant="secondary" 
                      className="bg-[#ff7b6b] text-white hover:bg-[#ff7b6b] px-3 py-1 text-sm"
                    >
                      {formData.itemName}
                    </Badge>
                  </div>
                </div>
              )}
              
              {/* 추가 요청사항 입력 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  추가 요청사항
                </label>
                <textarea
                  value={additionalMemo}
                  onChange={(e) => setAdditionalMemo(e.target.value)}
                  rows={3}
                  maxLength={500}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors"
                  placeholder="추가로 전달하고 싶은 내용을 입력하세요"
                />
                <div className="text-right text-sm text-gray-500 mt-1">
                  {additionalMemo.length}/500자
                </div>
              </div>
              
              {/* 최종 요청사항 미리보기 */}
              {(formData.itemName || additionalMemo) && (
                <div className="mt-3 p-3 bg-gray-50 rounded-lg border">
                  <div className="text-sm font-medium text-gray-700 mb-1">최종 요청사항 미리보기:</div>
                  <div className="text-sm text-gray-600 whitespace-pre-line">
                    {generateFinalMemo(formData.itemName, additionalMemo)}
                  </div>
                </div>
              )}
            </div>

            {/* 운임 표시 */}
            {isFormComplete() && (
              <div className="border rounded-xl p-4 bg-[#ff7b6b]/10 border-[#ff7b6b]/30">
                <div className="flex items-center justify-between">
                  <div>
                    <h5 className="text-md font-semibold text-gray-900">예상 운임</h5>
                    <p className="text-sm text-gray-600">
                      선택하신 옵션에 따른 예상 배송비입니다
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-bold text-[#ff7b6b]">
                      {calculatedCost.toLocaleString()}원
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 하단 여백 */}
        <div className="h-20"></div>
      </div>

      {/* 하단 버튼 */}
      <div className="border-t bg-gray-50 p-6 flex-shrink-0">
        <div className="flex justify-between items-center">
          <div className="text-sm text-gray-600">
            <span className="font-medium">'{selectedInternetId}'</span> 계정으로 단일 접수됩니다
          </div>
          <div className="flex gap-3">
            <Button
              onClick={onClose}
              variant="outline"
              className="border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              취소
            </Button>
            
            <Button
              onClick={submitOrder}
              disabled={isSubmitting}
              className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white px-8"
            >
              {isSubmitting ? (
                <div className="flex items-center">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                  접수 중...
                </div>
              ) : (
                '접수 완료'
              )}
            </Button>
          </div>
        </div>
      </div>
    </>
  )
}