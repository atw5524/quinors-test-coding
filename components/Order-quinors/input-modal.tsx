'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { Hash, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/use-toast'
import { openDaumPostcode } from '@/utils/daum-Postcode'
import { Customer } from '@/components/Order-quinors/hook/use-customers'
import { AddressInfo, ClientInfo } from './OrderReceptionModal'
import SlashSearchModal from './slash-search-modal'

// 수기 입력 모달 상태 타입
interface ManualInputState {
  isOpen: boolean
  type: 'client' | 'sender' | 'receiver'
  editingId?: string
  data: AddressInfo | ClientInfo
}

interface InputModalProps {
  manualInputState: ManualInputState
  customers: Customer[]
  onClose: () => void
  onSave: (data: AddressInfo | ClientInfo, type: 'client' | 'sender' | 'receiver', editingId?: string) => void
}

export default function InputModal({
  manualInputState,
  customers,
  onClose,
  onSave
}: InputModalProps) {
  const { toast } = useToast()
  
  // 슬래시 검색 모달 상태
  const [showSlashSearchModal, setShowSlashSearchModal] = useState(false)
  const [slashSearchQuery, setSlashSearchQuery] = useState('')
  
  const nameInputRef = useRef<HTMLInputElement>(null)

  // 상태로 입력 값 관리
  const [inputValues, setInputValues] = useState({
    name: '',
    phone: '',
    deptName: '',
    chargeName: '',
    detailAddress: ''
  })

  // 초기값 설정 - 모달이 열릴 때마다 실행
  useEffect(() => {
    if (manualInputState.isOpen) {
      const { type, data } = manualInputState
      const isClient = type === 'client'
      
      setInputValues({
        name: data.name || '',
        phone: data.phone || '',
        deptName: data.deptName || '',
        chargeName: data.chargeName || '',
        detailAddress: !isClient ? (data as AddressInfo).detailAddress || '' : ''
      })
      
      // 슬래시 검색 상태 초기화
      setShowSlashSearchModal(false)
      setSlashSearchQuery('')
    }
  }, [manualInputState.isOpen, manualInputState.data, manualInputState.type])

  // 입력 값 업데이트
  const updateInputValue = useCallback((field: string, value: string) => {
    setInputValues(prev => ({ ...prev, [field]: value }))
  }, [])

  // 슬래시 검색 실행
  const handleSlashSearch = useCallback(() => {
    const query = inputValues.name.trim()
    if (query.startsWith('/') && query.length > 2) {
      setSlashSearchQuery(query)
      setShowSlashSearchModal(true)
    } else {
      toast({
        title: "검색 형식 오류",
        description: "슬래시 검색은 '/회사명' 또는 '/회사명/담당자명' 형식으로 입력해주세요.",
        variant: "destructive"
      })
    }
  }, [inputValues.name, toast])

  // 키보드 이벤트 처리
  const handleNameKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && inputValues.name.startsWith('/')) {
      e.preventDefault()
      handleSlashSearch()
    }
  }, [inputValues.name, handleSlashSearch])

  // 슬래시 검색에서 고객 선택
  const handleSlashSearchSelect = useCallback((customer: Customer) => {
    const updatedInputValues = {
      name: customer.company_name,
      phone: customer.tel_no1 || '',
      deptName: customer.dept_name || '',
      chargeName: customer.charge_name || '',
      detailAddress: inputValues.detailAddress
    }
    
    setInputValues(updatedInputValues)
    setShowSlashSearchModal(false)
    setSlashSearchQuery('')
    
    toast({
      title: "정보 자동 입력 완료",
      description: `${customer.company_name}의 정보가 자동으로 입력되었습니다.`
    })
    
    // 포커스를 다음 필드로 이동
    setTimeout(() => {
      const phoneInput = document.querySelector('input[type="tel"]') as HTMLInputElement
      if (phoneInput) {
        phoneInput.focus()
      }
    }, 100)
  }, [inputValues.detailAddress, toast])

  // 저장 시 값 수집
  const handleSave = useCallback(() => {
    if (!inputValues.name || !inputValues.phone) {
      toast({
        title: "입력 오류",
        description: "이름과 연락처는 필수 입력 항목입니다.",
        variant: "destructive"
      })
      return
    }
    
    const { type, data, editingId } = manualInputState
    const isClient = type === 'client'
    
    const updatedData = {
      ...data,
      name: inputValues.name,
      phone: inputValues.phone,
      deptName: inputValues.deptName,
      chargeName: inputValues.chargeName,
      ...(isClient ? {} : {
        detailAddress: inputValues.detailAddress
      })
    }
    
    onSave(updatedData, type, editingId)
  }, [inputValues, manualInputState, onSave, toast])

  // 주소 검색 핸들러
  const handleAddressSearch = useCallback(async () => {
    try {
      await openDaumPostcode((addressData) => {
        const { type, data } = manualInputState
        const updatedData = {
          ...data,
          postcode: addressData.zonecode,
          address: addressData.address,
          detailAddress: ''
        }
        
        updateInputValue('detailAddress', '')
      })
    } catch (error) {
      console.error('주소 검색 실패:', error)
    }
  }, [manualInputState, updateInputValue])

  // 모달이 닫혀있으면 렌더링하지 않음
  if (!manualInputState.isOpen) return null

  const { type, data } = manualInputState
  const isClient = type === 'client'

  return (
    <>
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4" style={{ zIndex: 10000 }}>
        <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl">
          <div className="bg-[#ff7b6b] text-white p-4 flex justify-between items-center">
            <h3 className="text-lg font-semibold">
              {isClient ? '의뢰자 정보 입력' : 
               type === 'sender' ? '출발지 정보 입력' : '도착지 정보 입력'}
            </h3>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="text-white hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
          
          <div className="p-6 space-y-4 max-h-[calc(90vh-8rem)] overflow-y-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="relative">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {isClient ? '의뢰자명' : '이름/상호'} <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-2">
                  <input
                    ref={nameInputRef}
                    type="text"
                    value={inputValues.name}
                    onChange={(e) => updateInputValue('name', e.target.value)}
                    onKeyDown={handleNameKeyDown}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b]"
                    placeholder={isClient ? '의뢰자명 또는 /회사명/담당자명' : '이름/상호 또는 /회사명/담당자명'}
                    autoComplete="off"
                    autoFocus
                  />
                  {inputValues.name.startsWith('/') && (
                    <Button
                      type="button"
                      onClick={handleSlashSearch}
                      size="sm"
                      className="bg-green-600 hover:bg-green-700 text-white px-3"
                      title="슬래시 검색"
                    >
                      <Hash className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                
                {/* 슬래시 검색 안내 */}
                {inputValues.name.startsWith('/') && (
                  <div className="mt-1 text-xs text-green-600 flex items-center">
                    <Hash className="h-3 w-3 mr-1" />
                    Enter 키를 누르거나 검색 버튼을 클릭하세요
                  </div>
                )}
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  연락처 <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  value={inputValues.phone}
                  onChange={(e) => updateInputValue('phone', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b]"
                  placeholder="연락처"
                  autoComplete="off"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">부서명</label>
                <input
                  type="text"
                  value={inputValues.deptName}
                  onChange={(e) => updateInputValue('deptName', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b]"
                  placeholder="부서명"
                  autoComplete="off"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">담당자명</label>
                <input
                  type="text"
                  value={inputValues.chargeName}
                  onChange={(e) => updateInputValue('chargeName', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b]"
                  placeholder="담당자명"
                  autoComplete="off"
                />
              </div>
            </div>
            
            {!isClient && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">주소</label>
                  <div className="flex gap-2 mb-2">
                    <input
                      type="text"
                      value={(data as AddressInfo).postcode || ''}
                      readOnly
                      className="w-24 px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-sm"
                      placeholder="우편번호"
                    />
                    <Button
                      type="button"
                      onClick={handleAddressSearch}
                      size="sm"
                      className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white"
                    >
                      <Search className="h-4 w-4 mr-1" />
                      주소검색
                    </Button>
                  </div>
                  <input
                    type="text"
                    value={(data as AddressInfo).address || ''}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 mb-2"
                    placeholder="주소를 검색해주세요"
                  />
                  <input
                    type="text"
                    value={inputValues.detailAddress}
                    onChange={(e) => updateInputValue('detailAddress', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b]"
                    placeholder="상세주소"
                    autoComplete="off"
                  />
                </div>
              </div>
            )}
            
            <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-center mb-2">
                <Hash className="h-4 w-4 text-green-600 mr-2" />
                <span className="text-sm font-medium text-green-800">슬래시 검색 사용법</span>
              </div>
              <div className="text-xs text-green-700 space-y-1">
                <p>• <strong>/퀴노스</strong> - 퀴노스 회사 검색</p>
                <p>• <strong>/퀴노스/안태욱</strong> - 퀴노스 회사의 안태욱 담당자 검색</p>
                <p>• 입력 후 Enter 키를 누르거나 검색 버튼을 클릭하세요</p>
                <p>• 검색 결과에서 원하는 거래처를 선택할 수 있습니다</p>
              </div>
            </div>
          </div>
          
          <div className="border-t p-4 flex justify-end gap-3">
            <Button
              variant="outline"
              onClick={onClose}
            >
              취소
            </Button>
            <Button
              onClick={handleSave}
              className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white"
            >
              저장
            </Button>
          </div>
        </div>
      </div>

      {/* 슬래시 검색 모달 */}
      <SlashSearchModal
        isOpen={showSlashSearchModal}
        searchQuery={slashSearchQuery}
        customers={customers}
        onClose={() => setShowSlashSearchModal(false)}
        onSelect={handleSlashSearchSelect}
      />
    </>
  )
}