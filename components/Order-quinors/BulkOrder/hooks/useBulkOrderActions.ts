import { useCallback, useMemo } from 'react'
import { getInsungToken, searchAddress, callInsungBulkOrderSubmitApi } from '@/lib/insung-api'
import { 
  mapFormDataToApi, 
  type OrderFormData, 
  type ParsedAddress,
  getAutoItemType,
  calculateShippingCostFallback,
  isTruckType,
  needsDeliveryOption
} from '@/utils/orderApiMapper'
import { openDaumPostcode } from '@/utils/daum-Postcode'
import { customerToAddressInfo, customerToClientInfo } from '@/components/Order-quinors/utils/customer-utils'
import { Customer } from '@/components/Order-quinors/hook/use-customers'
import { BulkOrderResult, AddressInfo, ClientInfo } from '../OrderReceptionModal'

export function useBulkOrderActions(state: any, toast: any, props: any) {
  
  // 🎯 lib/insung-api.ts의 searchAddress를 활용한 강화된 주소 파싱 함수
  const parseAddressForApi = useCallback(async (fullAddress: string, speedType: string = '1', isReceiver: boolean = false): Promise<ParsedAddress> => {
    try {
      console.log(`[API 주소 파싱] 🚀 시작: ${fullAddress} (속도: ${speedType}, 도착지: ${isReceiver})`)
      
      // 🎯 캐시 확인 (성능 최적화)
      const cacheKey = `${fullAddress}-${speedType}-${isReceiver}`
      if (state.addressParseCache.has(cacheKey)) {
        const cachedResult = state.addressParseCache.get(cacheKey)!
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
        state.setAddressParseCache(prev => new Map(prev).set(cacheKey, result))
        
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
  }, [state])

  // 🎯 강화된 수동 주소 파싱 함수
  const parseAddressManually = useCallback((address: string, speedType: string = '1', isReceiver: boolean = false): ParsedAddress => {
    console.log(`[수동 주소 파싱] 🚀 주소: ${address}`)
    
    const result = {
      sido: "",
      gugun: "",
      dong: "",
      ri: "",
      jibun: ""
    }

    if (!address) {
      console.log(`[수동 주소 파싱] ⚠️ 빈 주소 - 기본값 반환`)
      return result
    }

    // 주소를 공백으로 분할하되, 연속된 공백은 하나로 처리
    const addressParts = address.trim().split(/\s+/).filter(part => part.length > 0)
    console.log(`[수동 주소 파싱] 📋 주소 분할:`, addressParts)

    // 🎯 시도 패턴 정의
    const sidoPattern = /(서울특별시|서울|부산광역시|부산|대구광역시|대구|인천광역시|인천|광주광역시|광주|대전광역시|대전|울산광역시|울산|세종특별자치시|세종|경기도|경기|강원특별자치도|강원도|강원|충청북도|충북|충청남도|충남|전라북도|전북|전라남도|전남|경상북도|경북|경상남도|경남|제주특별자치도|제주도|제주)/

    // 🎯 시도 파싱
    if (addressParts.length > 0) {
      const sidoMatch = addressParts[0].match(sidoPattern)
      if (sidoMatch) {
        result.sido = sidoMatch[0]
        console.log(`[수동 주소 파싱] ✅ 시도 매칭: ${result.sido}`)
      } else {
        for (const part of addressParts) {
          const match = part.match(sidoPattern)
          if (match) {
            result.sido = match[0]
            console.log(`[수동 주소 파싱] ✅ 시도 후방 매칭: ${result.sido}`)
            break
          }
        }
      }
    }

    // 🎯 구군 파싱
    if (addressParts.length > 1) {
      const gugunPattern = /(.+[시군구])/
      let gugunFound = false
      
      for (let i = 0; i < addressParts.length; i++) {
        const part = addressParts[i]
        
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
      
      if (!result.gugun && addressParts.length > 1) {
        const candidateGugun = addressParts[1]
        if (!candidateGugun.match(sidoPattern)) {
          result.gugun = candidateGugun
          console.log(`[수동 주소 파싱] 🔧 구군 기본: ${result.gugun}`)
        }
      }
    }

    // 🎯 동/읍/면 파싱
    if (addressParts.length > 2) {
      const dongPattern = /(.+[동읍면])/
      const roadPattern = /(.+[로길])/
      let dongFound = false
      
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
      
      for (let i = 0; i < addressParts.length; i++) {
        if (usedParts.has(i)) continue
        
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
      
      if (!result.dong) {
        for (let i = 0; i < addressParts.length; i++) {
          if (usedParts.has(i)) continue
          
          const part = addressParts[i]
          const roadMatch = part.match(roadPattern)
          
          if (roadMatch) {
            const roadParts = roadMatch[0].split(/\s+/)
            const uniqueRoads = Array.from(new Set(roadParts))
            result.dong = uniqueRoads.join(' ')
            dongFound = true
            usedParts.add(i)
            console.log(`[수동 주소 파싱] ✅ 도로명 매칭 (중복제거): ${result.dong}`)
            break
          }
        }
      }
      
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

    if (!result.dong || result.dong === result.gugun) {
      result.dong = '동'
      console.log(`[수동 주소 파싱] 🔧 동 기본값 사용: ${result.dong}`)
    }

    // 급송/긴급일 때 도착지만 바로/ 표시
    if ((speedType === '2' || speedType === '3') && isReceiver) {
      result.dong = `바로/${result.dong}`
      console.log(`[수동 주소 파싱] 🚀 급송/긴급 도착지 처리: ${result.dong}`)
    }

    console.log(`[수동 주소 파싱] ✅ 최종 결과:`, result)
    return result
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

  // 기본 물품 배송 정보
  const getDefaultItemDelivery = useCallback(() => ({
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
  }), [])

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

  // 단계 이동
  const nextBulkStep = useCallback(() => {
    if (state.bulkStep === 'client') {
      if (!state.clientInfo.name || !state.clientInfo.phone) {
        toast({
          title: "입력 오류",
          description: "의뢰자 정보를 입력해주세요.",
          variant: "destructive"
        })
        return
      }
      state.setBulkStep('sender')
    } else if (state.bulkStep === 'sender') {
      if (state.senderList.length === 0) {
        toast({
          title: "입력 오류",
          description: "출발지 정보를 입력해주세요.",
          variant: "destructive"
        })
        return
      }
      state.setBulkStep('receiver')
    } else if (state.bulkStep === 'receiver') {
      if (state.receiverList.length === 0) {
        toast({
          title: "입력 오류",
          description: "도착지 정보를 입력해주세요.",
          variant: "destructive"
        })
        return
      }
      // 주문 생성
      const orders = generateOrders()
      state.setOrderItems(orders)
      // 모든 주문을 펼친 상태로 시작
      state.setExpandedOrders(new Set(orders.map(o => o.id)))
      state.setBulkStep('orders')
    }
  }, [state, toast])

  const prevBulkStep = useCallback(() => {
    if (state.bulkStep === 'sender') {
      state.setBulkStep('client')
    } else if (state.bulkStep === 'receiver') {
      state.setBulkStep('sender')
    } else if (state.bulkStep === 'orders') {
      state.setBulkStep('receiver')
    }
  }, [state])

  // 주문 생성 함수
  const generateOrders = useCallback(() => {
    if (state.senderList.length === 0 || state.receiverList.length === 0) return []

    const orders: any[] = []
    
    // 1:N 또는 N:1 매칭
    if (state.senderList.length === 1) {
      // 출발지 1개, 도착지 N개
      state.receiverList.forEach(receiver => {
        orders.push({
          id: `${state.senderList[0].id}-${receiver.id}`,
          senderId: state.senderList[0].id,
          receiverId: receiver.id,
          itemDelivery: getDefaultItemDelivery(),
          calculatedCost: 0,
          isValid: false,
          errors: []
        })
      })
    } else if (state.receiverList.length === 1) {
      // 출발지 N개, 도착지 1개
      state.senderList.forEach(sender => {
        orders.push({
          id: `${sender.id}-${state.receiverList[0].id}`,
          senderId: sender.id,
          receiverId: state.receiverList[0].id,
          itemDelivery: getDefaultItemDelivery(),
          calculatedCost: 0,
          isValid: false,
          errors: []
        })
      })
    } else {
      // N:N 매칭 (최소값 기준)
      const minLength = Math.min(state.senderList.length, state.receiverList.length)
      for (let i = 0; i < minLength; i++) {
        orders.push({
          id: `${state.senderList[i].id}-${state.receiverList[i].id}`,
          senderId: state.senderList[i].id,
          receiverId: state.receiverList[i].id,
          itemDelivery: getDefaultItemDelivery(),
          calculatedCost: 0,
          isValid: false,
          errors: []
        })
      }
    }

    return orders
  }, [state, getDefaultItemDelivery])

  // 주소 관련 액션들
  const addAddress = useCallback((type: 'sender' | 'receiver') => {
    const newAddress = createNewAddress()
    if (type === 'sender') {
      state.setSenderList(prev => [...prev, newAddress])
      state.setExpandedSenders(prev => new Set(prev).add(newAddress.id))
    } else {
      state.setReceiverList(prev => [...prev, newAddress])
      state.setExpandedReceivers(prev => new Set(prev).add(newAddress.id))
    }
    scrollToElement(newAddress.id)
  }, [state, createNewAddress, scrollToElement])

  const addAddressFromClient = useCallback((type: 'sender' | 'receiver') => {
    const newAddress = createNewAddress(clientInfoToAddressInfo(state.clientInfo))
    if (type === 'sender') {
      state.setSenderList(prev => [...prev, newAddress])
      state.setExpandedSenders(prev => new Set(prev).add(newAddress.id))
    } else {
      state.setReceiverList(prev => [...prev, newAddress])
      state.setExpandedReceivers(prev => new Set(prev).add(newAddress.id))
    }
    
    scrollToElement(newAddress.id)
    toast({
      title: "정보 복사 완료",
      description: `의뢰자 정보로 ${type === 'sender' ? '출발지' : '도착지'}가 추가되었습니다.`
    })
  }, [state, createNewAddress, clientInfoToAddressInfo, scrollToElement, toast])

  const removeAddress = useCallback((type: 'sender' | 'receiver', id: string) => {
    if (type === 'sender') {
      state.setSenderList(prev => prev.filter(item => item.id !== id))
      state.setExpandedSenders(prev => {
        const newSet = new Set(prev)
        newSet.delete(id)
        return newSet
      })
    } else {
      state.setReceiverList(prev => prev.filter(item => item.id !== id))
      state.setExpandedReceivers(prev => {
        const newSet = new Set(prev)
        newSet.delete(id)
        return newSet
      })
    }
  }, [state])

  // 접기/펼치기 토글 함수들
  const toggleSenderExpanded = useCallback((id: string) => {
    state.setExpandedSenders(prev => {
      const newSet = new Set(prev)
      if (newSet.has(id)) {
        newSet.delete(id)
      } else {
        newSet.add(id)
      }
      return newSet
    })
  }, [state])

  const toggleReceiverExpanded = useCallback((id: string) => {
    state.setExpandedReceivers(prev => {
      const newSet = new Set(prev)
      if (newSet.has(id)) {
        newSet.delete(id)
      } else {
        newSet.add(id)
      }
      return newSet
    })
  }, [state])

  const toggleOrderExpanded = useCallback((id: string) => {
    state.setExpandedOrders(prev => {
      const newSet = new Set(prev)
      if (newSet.has(id)) {
        newSet.delete(id)
      } else {
        newSet.add(id)
      }
      return newSet
    })
  }, [state])

  // 모든 항목 펼치기/접기
  const toggleAllSenders = useCallback((expand: boolean) => {
    if (expand) {
      state.setExpandedSenders(new Set(state.senderList.map(s => s.id)))
    } else {
      state.setExpandedSenders(new Set())
    }
  }, [state])

  const toggleAllReceivers = useCallback((expand: boolean) => {
    if (expand) {
      state.setExpandedReceivers(new Set(state.receiverList.map(r => r.id)))
    } else {
      state.setExpandedReceivers(new Set())
    }
  }, [state])

  const toggleAllOrders = useCallback((expand: boolean) => {
    if (expand) {
      state.setExpandedOrders(new Set(state.orderItems.map(o => o.id)))
    } else {
      state.setExpandedOrders(new Set())
    }
  }, [state])

  // 거래처 선택 관련
  const openCustomerSelector = useCallback((type: 'client' | 'sender' | 'receiver', targetId?: string) => {
    state.setCustomerSelectorType(type)
    state.setCustomerSelectorTargetId(targetId || null)
    state.setIsCustomerSelectorOpen(true)
  }, [state])

  const handleCustomerSelect = useCallback((customers: Customer[]) => {
    if (state.customerSelectorType === 'client') {
      if (customers.length > 0) {
        const selectedCustomer = customers[0]
        
        if (selectedCustomer.user_id) {
          state.setCurrentUserId(selectedCustomer.user_id)
          console.log('✅ 거래처에서 사용자 ID 설정:', selectedCustomer.user_id)
        }
        
        state.setClientInfo(customerToClientInfo(selectedCustomer))
        toast({
          title: "의뢰자 정보 설정 완료",
          description: `${selectedCustomer.company_name}의 정보가 의뢰자 정보로 설정되었습니다.${selectedCustomer.user_id ? ` (사용자 ID: ${selectedCustomer.user_id})` : ''}`
        })
      }
    } else if (state.customerSelectorType === 'sender') {
      if (state.customerSelectorTargetId) {
        if (customers.length > 0) {
          const newAddress = customerToAddressInfo(customers[0])
          state.setSenderList(prev => prev.map(sender => 
            sender.id === state.customerSelectorTargetId ? { ...sender, ...newAddress, id: sender.id } : sender
          ))
          toast({
            title: "출발지 정보 설정 완료",
            description: `${customers[0].company_name}의 정보가 출발지로 설정되었습니다.`
          })
        }
      } else {
        const newAddresses = customers.map(customer => customerToAddressInfo(customer))
        state.setSenderList(prev => [...prev, ...newAddresses])
        
        const newIds = newAddresses.map(addr => addr.id)
        state.setExpandedSenders(prev => {
          const newSet = new Set(prev)
          newIds.forEach(id => newSet.add(id))
          return newSet
        })
        
        if (newAddresses.length > 0) {
          scrollToElement(newAddresses[0].id)
        }
        
        toast({
          title: "출발지 정보 추가 완료",
          description: `${customers.length}개의 거래처가 출발지로 추가되었습니다.`
        })
      }
    } else if (state.customerSelectorType === 'receiver') {
      if (state.customerSelectorTargetId) {
        if (customers.length > 0) {
          const newAddress = customerToAddressInfo(customers[0])
          state.setReceiverList(prev => prev.map(receiver => 
            receiver.id === state.customerSelectorTargetId ? { ...receiver, ...newAddress, id: receiver.id } : receiver
          ))
          toast({
            title: "도착지 정보 설정 완료",
            description: `${customers[0].company_name}의 정보가 도착지로 설정되었습니다.`
          })
        }
      } else {
        const newAddresses = customers.map(customer => customerToAddressInfo(customer))
        state.setReceiverList(prev => [...prev, ...newAddresses])
        
        const newIds = newAddresses.map(addr => addr.id)
        state.setExpandedReceivers(prev => {
          const newSet = new Set(prev)
          newIds.forEach(id => newSet.add(id))
          return newSet
        })
        
        if (newAddresses.length > 0) {
          scrollToElement(newAddresses[0].id)
        }
        
        toast({
          title: "도착지 정보 추가 완료",
          description: `${customers.length}개의 거래처가 도착지로 추가되었습니다.`
        })
      }
    }
  }, [state, toast, scrollToElement])

  // 수기 입력 관련
  const openManualInput = useCallback((type: 'client' | 'sender' | 'receiver', editingId?: string) => {
    let initialData: AddressInfo | ClientInfo

    if (type === 'client') {
      initialData = state.clientInfo
    } else if (editingId) {
      const existingData = type === 'sender' 
        ? state.senderList.find(s => s.id === editingId)
        : state.receiverList.find(r => r.id === editingId)
      initialData = existingData || createNewAddress()
    } else {
      initialData = createNewAddress()
    }

    state.setManualInputState({
      isOpen: true,
      type,
      editingId,
      data: initialData
    })
  }, [state, createNewAddress])

  const closeManualInput = useCallback(() => {
    state.setManualInputState({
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
  }, [state])

  const handleInputModalSave = useCallback((data: AddressInfo | ClientInfo, type: 'client' | 'sender' | 'receiver', editingId?: string) => {
    if (type === 'client') {
      state.setClientInfo(data as ClientInfo)
      toast({
        title: "의뢰자 정보 저장 완료",
        description: "의뢰자 정보가 저장되었습니다."
      })
    } else if (type === 'sender') {
      if (editingId) {
        state.setSenderList(prev => prev.map(sender => 
          sender.id === editingId ? { ...data as AddressInfo, id: editingId } : sender
        ))
        toast({
          title: "출발지 정보 수정 완료",
          description: "출발지 정보가 수정되었습니다."
        })
      } else {
        const newAddress = { ...data as AddressInfo, id: createNewAddress().id }
        state.setSenderList(prev => [...prev, newAddress])
        state.setExpandedSenders(prev => new Set(prev).add(newAddress.id))
        scrollToElement(newAddress.id)
        toast({
          title: "출발지 정보 추가 완료",
          description: "새로운 출발지가 추가되었습니다."
        })
      }
    } else if (type === 'receiver') {
      if (editingId) {
        state.setReceiverList(prev => prev.map(receiver => 
          receiver.id === editingId ? { ...data as AddressInfo, id: editingId } : receiver
        ))
        toast({
          title: "도착지 정보 수정 완료",
          description: "도착지 정보가 수정되었습니다."
        })
      } else {
        const newAddress = { ...data as AddressInfo, id: createNewAddress().id }
        state.setReceiverList(prev => [...prev, newAddress])
        state.setExpandedReceivers(prev => new Set(prev).add(newAddress.id))
        scrollToElement(newAddress.id)
        toast({
          title: "도착지 정보 추가 완료",
          description: "새로운 도착지가 추가되었습니다."
        })
      }
    }
    
    closeManualInput()
  }, [state, toast, createNewAddress, scrollToElement, closeManualInput])

  // 엑셀 관련
  const handleExcelDataParsed = useCallback((data: any) => {
    if (data.userId && data.userId !== state.currentUserId) {
      state.setCurrentUserId(data.userId)
      console.log('✅ 엑셀에서 사용자 ID 업데이트:', data.userId)
    }

    state.setClientInfo(data.clientInfo)
    state.setSenderList(data.senderList)
    state.setReceiverList(data.receiverList)

    const orders = data.orderDetails.map((detail, index) => ({
      id: `excel-order-${index}`,
      senderId: detail.senderId,
      receiverId: detail.receiverId,
      itemDelivery: detail.itemDelivery,
      calculatedCost: 0,
      isValid: false,
      errors: []
    }))

    state.setOrderItems(orders)
    state.setExpandedOrders(new Set(orders.map(o => o.id)))
    state.setBulkStep('orders')
    state.setShowExcelUpload(false)

    toast({
      title: "엑셀 데이터 적용 완료",
      description: `${orders.length}건의 주문이 생성되었습니다.`
    })
  }, [state, toast])

  // 주문 관련
  const updateOrderItem = useCallback((orderId: string, field: string, value: string | boolean) => {
    state.setOrderItems(prev => prev.map(order => {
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

        if (field === 'itemName' && typeof value === 'string' && value.trim()) {
          updatedOrder.itemDelivery.itemType = getAutoItemType(value)
        }

        return updatedOrder
      }
      return order
    }))
  }, [state, generateFinalMemo])

  const toggleOrderSelection = useCallback((orderId: string) => {
    state.setSelectedOrders(prev => {
      const newSet = new Set(prev)
      if (newSet.has(orderId)) {
        newSet.delete(orderId)
      } else {
        newSet.add(orderId)
      }
      return newSet
    })
  }, [state])

  const toggleSelectAll = useCallback(() => {
    if (state.selectAll) {
      state.setSelectedOrders(new Set())
    } else {
      state.setSelectedOrders(new Set(state.orderItems.map(o => o.id)))
    }
    state.setSelectAll(!state.selectAll)
  }, [state])

  // 인라인 편집 함수들
  const startInlineEdit = useCallback((orderId: string, field: string) => {
    state.setEditingOrder(orderId)
    state.setEditingField(field)
  }, [state])

  const cancelInlineEdit = useCallback(() => {
    state.setEditingOrder(null)
    state.setEditingField(null)
  }, [state])

  const saveInlineEdit = useCallback(() => {
    state.setEditingOrder(null)
    state.setEditingField(null)
  }, [state])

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

  // 일괄 적용 함수들
  const applyToSelected = useCallback((sourceOrderId: string, fields: string[]) => {
    const sourceOrder = state.orderItems.find(o => o.id === sourceOrderId)
    if (!sourceOrder) return

    const selectedOrderIds = Array.from(state.selectedOrders)
    if (selectedOrderIds.length === 0) {
      toast({
        title: "선택된 주문이 없습니다",
        description: "일괄 적용할 주문을 선택해주세요.",
        variant: "destructive"
      })
      return
    }

    state.setOrderItems(prev => prev.map(order => {
      if (selectedOrderIds.includes(order.id) && order.id !== sourceOrderId) {
        const updatedItemDelivery = { ...order.itemDelivery }
        fields.forEach(field => {
          (updatedItemDelivery as any)[field] = (sourceOrder.itemDelivery as any)[field]
        })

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
  }, [state, generateFinalMemo, toast])

  const applyAllToSelected = useCallback((sourceOrderId: string) => {
    const allFields = [
      'itemName', 'itemType', 'itemWeight', 'itemSize',
      'deliveryType', 'deliveryOption', 'tonnage', 'carKind',
      'paymentMethod', 'deliveryMethod', 'speedType', 'tripType',
      'sfast',
      'isReservation', 'reservationDate', 'reservationTime',
      'handleWithCare', 'directReceipt', 'additionalMemo'
    ]
    applyToSelected(sourceOrderId, allFields)
  }, [applyToSelected])

  const applyBasicInfoToSelected = useCallback((sourceOrderId: string) => {
    const basicFields = [
      'itemName', 'itemType', 'itemWeight', 'itemSize'
    ]
    applyToSelected(sourceOrderId, basicFields)
  }, [applyToSelected])

  const applyDeliveryInfoToSelected = useCallback((sourceOrderId: string) => {
    const deliveryFields = [
      'deliveryType', 'deliveryOption', 'tonnage', 'carKind',
      'paymentMethod', 'deliveryMethod', 'speedType', 'tripType',
      'sfast'
    ]
    applyToSelected(sourceOrderId, deliveryFields)
  }, [applyToSelected])

  const applyReservationInfoToSelected = useCallback((sourceOrderId: string) => {
    const reservationFields = [
      'isReservation', 'reservationDate', 'reservationTime'
    ]
    applyToSelected(sourceOrderId, reservationFields)
  }, [applyToSelected])

  const applyMemoToSelected = useCallback((sourceOrderId: string) => {
    const memoFields = [
      'additionalMemo', 'handleWithCare', 'directReceipt'
    ]
    applyToSelected(sourceOrderId, memoFields)
  }, [applyToSelected])

  // 주문 항목 유효성 검사
  const validateOrderItem = useCallback((order: any) => {
    const errors: string[] = []

    const sender = state.senderList.find(s => s.id === order.senderId)
    const receiver = state.receiverList.find(r => r.id === order.receiverId)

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
  }, [state])

  // 대량접수 유효성 검사
  const validateBulkOrder = useCallback(() => {
    if (!state.clientInfo.name || !state.clientInfo.phone) {
      toast({
        title: "접수 실패",
        description: "의뢰자 정보를 입력해주세요.",
        variant: "destructive"
      })
      return false
    }
    if (state.orderItems.length === 0) {
      toast({
        title: "접수 실패",
        description: "주문 항목을 추가해주세요.",
        variant: "destructive"
      })
      return false
    }
    const invalidOrders = state.orderItems.filter(order => !order.isValid)
    if (invalidOrders.length > 0) {
      toast({
        title: "접수 실패",
        description: `${invalidOrders.length}개의 주문에 오류가 있습니다.`,
        variant: "destructive"
      })
      return false
    }
    return true
  }, [state, toast])

  // 대량 접수
  const submitBulkOrder = useCallback(async () => {
    if (!validateBulkOrder()) return

    state.setIsSubmitting(true)
    state.setIsProcessingBulk(true)

    state.setBulkProgress({
      current: 0,
      total: state.orderItems.length,
      successCount: 0,
      failCount: 0
    })

    try {
      console.log(`[대량접수] 🚀 시작 - 총 ${state.orderItems.length}건, 사용자 ID: ${state.currentUserId}`)

      const token = await getInsungToken(true)

      console.log('[대량접수] 🔄 모든 주소 API 파싱 시작...')
      const orderDataList = await Promise.all(
        state.orderItems.map(async (order, index) => {
          const sender = state.senderList.find(s => s.id === order.senderId)!
          const receiver = state.receiverList.find(r => r.id === order.receiverId)!

          console.log(`[대량접수 주소 파싱] 주문 ${index + 1}/${state.orderItems.length} 시작`)

          const senderAddressParsed = await parseAddressForApi(sender.address, order.itemDelivery.speedType, false)
          const receiverAddressParsed = await parseAddressForApi(receiver.address, order.itemDelivery.speedType, true)

          console.log(`[대량접수 주소 파싱] 주문 ${index + 1} 출발지 ✅:`, senderAddressParsed)
          console.log(`[대량접수 주소 파싱] 주문 ${index + 1} 도착지 ✅:`, receiverAddressParsed)

          const orderFormData = {
            clientName: state.clientInfo.name,
            clientPhone: state.clientInfo.phone,
            clientDeptName: state.clientInfo.deptName,
            clientChargeName: state.clientInfo.chargeName,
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

          apiData.user_id = state.currentUserId

          console.log(`[대량접수 주소 파싱] 주문 ${index + 1} 완료 ✅`)
          return apiData
        })
      )

      console.log('[대량접수] ✅ 모든 주소 API 파싱 완료, 접수 시작...')

      const results = await callInsungBulkOrderSubmitApi(
        orderDataList,
        (current, total, result) => {
          const currentProgress = state.bulkProgress || { current: 0, total: 0, successCount: 0, failCount: 0 }
          const newSuccessCount = currentProgress.successCount + (result.success ? 1 : 0)
          const newFailCount = currentProgress.failCount + (result.success ? 0 : 1)

          state.setBulkProgress({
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
        totalCount: state.orderItems.length,
        successCount: successCount,
        failCount: failCount,
        clientInfo: state.clientInfo,
        senderList: state.senderList,
        receiverList: state.receiverList
      }

      props.onSuccess(bulkResult)

      toast({
        title: "대량 접수 완료 (API 검증됨)",
        description: `총 ${state.orderItems.length}건 중 ${successCount}건 성공, ${failCount}건 실패 (모든 주소 API 검증 완료)`,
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
      state.setIsSubmitting(false)
      state.setIsProcessingBulk(false)
      state.setBulkProgress(null)
    }
  }, [state, props, toast, parseAddressForApi, validateBulkOrder])

  // 주문 항목 유효성 검사 및 운임 계산 (실시간)
  const orderItemsValidation = useMemo(() => {
    if (state.bulkStep !== 'orders') return []

    return state.orderItems.map(order => {
      const validation = validateOrderItem(order)

      const tempFormData = {
        clientName: state.clientInfo.name,
        clientPhone: state.clientInfo.phone,
        clientDeptName: state.clientInfo.deptName,
        clientChargeName: state.clientInfo.chargeName,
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
        sfast: order.itemDelivery.sfast,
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
  }, [state, validateOrderItem])

  return {
    // 단계 이동
    nextBulkStep,
    prevBulkStep,
    
    // 주소 관련
    addAddress,
    addAddressFromClient,
    removeAddress,
    toggleSenderExpanded,
    toggleReceiverExpanded,
    toggleOrderExpanded,
    toggleAllSenders,
    toggleAllReceivers,
    toggleAllOrders,
    
    // 거래처 선택
    openCustomerSelector,
    handleCustomerSelect,
    
    // 수기 입력
    openManualInput,
    closeManualInput,
    handleInputModalSave,
    
    // 엑셀 관련
    handleExcelDataParsed,
    
    // 주문 관련
    updateOrderItem,
    toggleOrderSelection,
    toggleSelectAll,
    
    // 인라인 편집
    startInlineEdit,
    cancelInlineEdit,
    saveInlineEdit,
    handleKeyDown,
    
    // 일괄 적용
    applyToSelected,
    applyAllToSelected,
    applyBasicInfoToSelected,
    applyDeliveryInfoToSelected,
    applyReservationInfoToSelected,
    applyMemoToSelected,
    
    // 대량 접수
    submitBulkOrder,
    
    // 유효성 검사
    validateOrderItem,
    orderItemsValidation
  }
}