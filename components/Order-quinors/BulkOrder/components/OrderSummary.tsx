import React from 'react'
import { Badge } from '@/components/ui/badge'
import { OrderItem, AddressInfo, SFAST_TYPES } from '../types/bulkOrderTypes'

interface OrderSummaryProps {
  order: OrderItem
  index: number
  senderList: AddressInfo[]
  receiverList: AddressInfo[]
}

export default function OrderSummary({
  order,
  index,
  senderList,
  receiverList
}: OrderSummaryProps) {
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
      
      {/* 빠른 편집 영역 */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs">
        <div>
          <label className="block text-gray-600 mb-1">물품명</label>
          <div className="text-gray-900 p-1 bg-white rounded border text-xs">
            {order.itemDelivery.itemName || '물품명 입력'}
          </div>
        </div>
        <div>
          <label className="block text-gray-600 mb-1">배송수단</label>
          <div className="text-gray-900 p-1 bg-white rounded border text-xs">
            {/* DELIVERY_TYPES에서 이름 가져오기 */}
            배송수단
          </div>
        </div>
        <div>
          <label className="block text-gray-600 mb-1">일반/급송</label>
          <div className="text-gray-900 p-1 bg-white rounded border text-xs">
            {/* SPEED_TYPES에서 이름 가져오기 */}
            일반/급송
          </div>
        </div>
        <div>
          <label className="block text-gray-600 mb-1">할증정보</label>
          <div className="text-gray-900 p-1 bg-white rounded border text-xs">
            {SFAST_TYPES[order.itemDelivery.sfast as keyof typeof SFAST_TYPES]?.name || '일반'}
          </div>
        </div>
        <div>
          <label className="block text-gray-600 mb-1">예약접수</label>
          <div className="text-gray-900 p-1 bg-white rounded border text-xs">
            {order.itemDelivery.isReservation ? '예' : '아니오'}
          </div>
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
}