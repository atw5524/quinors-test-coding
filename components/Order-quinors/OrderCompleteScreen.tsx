'use client'

import { Check, FileText, List, Package, Plus, RotateCcw } from 'lucide-react'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { OrderResult, BulkOrderResult } from './OrderReceptionModal'

interface OrderCompleteScreenProps {
  orderMode: 'single' | 'bulk'
  orderResult: OrderResult | null
  bulkOrderResult: BulkOrderResult | null
  onStartNewOrder: () => void
  onStartAdditionalOrder?: (type: 'sender' | 'receiver' | 'new') => void
  onClose: () => void
}

export default function OrderCompleteScreen({
  orderMode,
  orderResult,
  bulkOrderResult,
  onStartNewOrder,
  onStartAdditionalOrder,
  onClose
}: OrderCompleteScreenProps) {
  return (
    <div className="p-6 text-center">
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 300 }}
        className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 bg-green-100"
      >
        <Check className="h-8 w-8 text-green-600" />
      </motion.div>
      
      <h3 className="text-xl font-bold text-gray-900 mb-3">
        {orderMode === 'single' ? '접수가 완료되었습니다!' : '대량 접수가 완료되었습니다!'}
      </h3>
      
      {orderMode === 'single' && orderResult?.serialNumber && (
        <div className="bg-gradient-to-r from-[#ff7b6b] to-[#ff9a8b] text-white rounded-xl p-6 mb-6 max-w-md mx-auto">
          <div className="flex items-center justify-center mb-3">
            <FileText className="h-6 w-6 mr-2" />
            <h4 className="text-lg font-bold">접수번호</h4>
          </div>
          
          <div className="bg-white/20 rounded-lg p-3 mb-3">
            <div className="text-2xl font-bold tracking-wider font-mono break-all">
              {orderResult.serialNumber}
            </div>
          </div>
        </div>
      )}
      
      {orderMode === 'bulk' && bulkOrderResult && (
        <div className="bg-gradient-to-r from-[#ff7b6b] to-[#ff9a8b] text-white rounded-xl p-6 mb-6 max-w-2xl mx-auto">
          <div className="flex items-center justify-center mb-3">
            <List className="h-6 w-6 mr-2" />
            <h4 className="text-lg font-bold">대량 접수 결과</h4>
          </div>
          
          <div className="grid grid-cols-3 gap-4 mb-4">
            <div className="bg-white/20 rounded-lg p-3">
              <div className="text-2xl font-bold">{bulkOrderResult.totalCount}</div>
              <div className="text-sm opacity-90">총 주문</div>
            </div>
            <div className="bg-white/20 rounded-lg p-3">
              <div className="text-2xl font-bold text-green-300">{bulkOrderResult.successCount}</div>
              <div className="text-sm opacity-90">성공</div>
            </div>
            <div className="bg-white/20 rounded-lg p-3">
              <div className="text-2xl font-bold text-red-300">{bulkOrderResult.failCount}</div>
              <div className="text-sm opacity-90">실패</div>
            </div>
          </div>
          
          {bulkOrderResult.results.length > 0 && (
            <div className="bg-white/10 rounded-lg p-3 max-h-40 overflow-y-auto">
              <div className="text-sm font-medium mb-2">접수번호 목록:</div>
              <div className="space-y-1 text-xs">
                {bulkOrderResult.results.map((result, index) => (
                  <div key={index} className={`p-2 rounded ${result.success ? 'bg-green-500/20' : 'bg-red-500/20'}`}>
                    {result.success ? `성공: ${result.serialNumber}` : `실패: 접수 실패`}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      
      {/* 추가 접수 옵션 */}
      <div className="space-y-4 mb-6">
        {orderMode === 'single' ? (
          // 단일 접수 완료 후 옵션
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              onClick={onStartNewOrder}
              className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white"
            >
              <Plus className="h-4 w-4 mr-2" />
              추가 접수
            </Button>
            <Button
              onClick={onClose}
              variant="outline"
              className="border-[#ff7b6b] text-[#ff7b6b] hover:bg-[#ff7b6b] hover:text-white"
            >
              닫기
            </Button>
          </div>
        ) : (
          // 대량 접수 완료 후 옵션
          <div className="space-y-4">
            {/* 추가 접수 옵션 설명 */}
            <div className="bg-blue-50 rounded-lg p-4 mb-4">
              <h4 className="font-medium text-blue-900 mb-2">추가 접수 옵션</h4>
              <p className="text-sm text-blue-700">
                기존 정보를 활용하여 빠르게 추가 접수를 진행할 수 있습니다.
              </p>
            </div>
            
            {/* 추가 접수 버튼들 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {bulkOrderResult?.senderList && bulkOrderResult.senderList.length > 0 && onStartAdditionalOrder && (
                <Button
                  onClick={() => onStartAdditionalOrder('sender')}
                  variant="outline"
                  className="border-blue-300 text-blue-700 hover:bg-blue-50 p-4 h-auto flex flex-col items-center"
                >
                  <Package className="h-6 w-6 mb-2" />
                  <span className="font-medium">출발지 정보로 추가 접수</span>
                  <span className="text-xs text-gray-500 mt-1">
                    기존 출발지 {bulkOrderResult.senderList.length}개 유지
                  </span>
                </Button>
              )}
              
              {bulkOrderResult?.receiverList && bulkOrderResult.receiverList.length > 0 && onStartAdditionalOrder && (
                <Button
                  onClick={() => onStartAdditionalOrder('receiver')}
                  variant="outline"
                  className="border-green-300 text-green-700 hover:bg-green-50 p-4 h-auto flex flex-col items-center"
                >
                  <Package className="h-6 w-6 mb-2" />
                  <span className="font-medium">도착지 정보로 추가 접수</span>
                  <span className="text-xs text-gray-500 mt-1">
                    기존 도착지 {bulkOrderResult.receiverList.length}개 유지
                  </span>
                </Button>
              )}
              
              <Button
                onClick={() => onStartAdditionalOrder ? onStartAdditionalOrder('new') : onStartNewOrder()}
                variant="outline"
                className="border-purple-300 text-purple-700 hover:bg-purple-50 p-4 h-auto flex flex-col items-center"
              >
                <Plus className="h-6 w-6 mb-2" />
                <span className="font-medium">새로운 대량 접수</span>
                <span className="text-xs text-gray-500 mt-1">
                  처음부터 새로 시작
                </span>
              </Button>
            </div>
            
            {/* 하단 버튼들 */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4 border-t">
              <Button
                onClick={onStartNewOrder}
                className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white"
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                단일 접수로 전환
              </Button>
              <Button
                onClick={onClose}
                variant="outline"
                className="border-[#ff7b6b] text-[#ff7b6b] hover:bg-[#ff7b6b] hover:text-white"
              >
                닫기
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}