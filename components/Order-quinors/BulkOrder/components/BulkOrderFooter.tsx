import React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BulkStep, OrderItem, ClientInfo, AddressInfo } from '../types/bulkOrderTypes'

interface BulkOrderFooterProps {
  bulkStep: BulkStep
  currentUserId: string
  orderItems: OrderItem[]
  clientInfo: ClientInfo
  senderList: AddressInfo[]
  receiverList: AddressInfo[]
  isSubmitting: boolean
  onPrevStep: () => void
  onNextStep: () => void
  onSubmit: () => void
  onClose: () => void
}

export default function BulkOrderFooter({
  bulkStep,
  currentUserId,
  orderItems,
  clientInfo,
  senderList,
  receiverList,
  isSubmitting,
  onPrevStep,
  onNextStep,
  onSubmit,
  onClose
}: BulkOrderFooterProps) {
  const getNextButtonDisabled = () => {
    switch (bulkStep) {
      case 'client':
        return !clientInfo.name || !clientInfo.phone
      case 'sender':
        return senderList.length === 0
      case 'receiver':
        return receiverList.length === 0
      default:
        return false
    }
  }

  const getValidOrdersCount = () => {
    return orderItems.filter(o => o.isValid).length
  }

  return (
    <div className="border-t bg-gray-50 p-6 flex-shrink-0">
      <div className="flex justify-between items-center">
        <div className="text-sm text-gray-600">
          <span className="font-medium">🔍 '{currentUserId}'</span> 계정으로 
          {bulkStep === 'orders' 
            ? ` API 검증 후 대량 접수됩니다 (총 ${getValidOrdersCount()}건)` 
            : ' 대량 접수 진행 중'
          }
        </div>
        <div className="flex gap-3">
          {bulkStep !== 'client' && (
            <Button
              onClick={onPrevStep}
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
              onClick={onSubmit}
              disabled={isSubmitting || getValidOrdersCount() === 0}
              className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white px-8"
            >
              {isSubmitting ? (
                <div className="flex items-center">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                  🔍 API 검증 후 대량 접수 중...
                </div>
              ) : (
                `🚀 API 검증 후 대량 접수 (${getValidOrdersCount()}건)`
              )}
            </Button>
          ) : (
            <Button
              onClick={onNextStep}
              className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white px-8"
              disabled={getNextButtonDisabled()}
            >
              다음
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}