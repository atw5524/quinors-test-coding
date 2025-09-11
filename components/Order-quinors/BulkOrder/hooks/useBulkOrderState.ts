import { useState } from 'react'
import { BulkOrderFormProps, BulkStep, BulkProgress, ManualInputState, OrderItem, AddressInfo, ClientInfo } from '../types/bulkOrderTypes'

export function useBulkOrderState(props: BulkOrderFormProps) {
  const [bulkStep, setBulkStep] = useState<BulkStep>(props.initialStep || 'client')
  const [bulkProgress, setBulkProgress] = useState<BulkProgress | null>(null)
  const [isProcessingBulk, setIsProcessingBulk] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  
  // 사용자 ID 상태
  const [currentUserId, setCurrentUserId] = useState<string>(props.selectedInternetId || '')
  
  // 엑셀 업로드 관련 상태
  const [showExcelUpload, setShowExcelUpload] = useState(false)
  
  // 접기/펼치기 상태 관리
  const [expandedSenders, setExpandedSenders] = useState<Set<string>>(new Set())
  const [expandedReceivers, setExpandedReceivers] = useState<Set<string>>(new Set())
  const [expandedOrders, setExpandedOrders] = useState<Set<string>>(new Set())
  
  // 선택 상태 관리
  const [selectedOrders, setSelectedOrders] = useState<Set<string>>(new Set())
  const [selectAll, setSelectAll] = useState(false)
  
  // 인라인 편집 상태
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
  
  // 데이터 상태
  const [clientInfo, setClientInfo] = useState<ClientInfo>(props.initialClientInfo || {
    name: '',
    phone: '',
    deptName: '',
    chargeName: ''
  })
  
  const [senderList, setSenderList] = useState<AddressInfo[]>(props.initialSenderList || [])
  const [receiverList, setReceiverList] = useState<AddressInfo[]>(props.initialReceiverList || [])
  const [orderItems, setOrderItems] = useState<OrderItem[]>([])
  
  // 주소 파싱 캐시
  const [addressParseCache, setAddressParseCache] = useState<Map<string, any>>(new Map())

  return {
    // 상태들
    bulkStep, setBulkStep,
    bulkProgress, setBulkProgress,
    isProcessingBulk, setIsProcessingBulk,
    isSubmitting, setIsSubmitting,
    currentUserId, setCurrentUserId,
    showExcelUpload, setShowExcelUpload,
    expandedSenders, setExpandedSenders,
    expandedReceivers, setExpandedReceivers,
    expandedOrders, setExpandedOrders,
    selectedOrders, setSelectedOrders,
    selectAll, setSelectAll,
    editingOrder, setEditingOrder,
    editingField, setEditingField,
    isCustomerSelectorOpen, setIsCustomerSelectorOpen,
    customerSelectorType, setCustomerSelectorType,
    customerSelectorTargetId, setCustomerSelectorTargetId,
    manualInputState, setManualInputState,
    clientInfo, setClientInfo,
    senderList, setSenderList,
    receiverList, setReceiverList,
    orderItems, setOrderItems,
    addressParseCache, setAddressParseCache
  }
}