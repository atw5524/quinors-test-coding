import React from 'react'
import { Package, List, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import OrderItemCard from './OrderItemCard'
import { OrderItem, AddressInfo } from '../types/bulkOrderTypes'

interface OrdersStepProps {
  orderItems: OrderItem[]
  senderList: AddressInfo[]
  receiverList: AddressInfo[]
  expandedOrders: Set<string>
  selectedOrders: Set<string>
  selectAll: boolean
  editingOrder: string | null
  editingField: string | null
  actions: any
}

export default function OrdersStep({
  orderItems,
  senderList,
  receiverList,
  expandedOrders,
  selectedOrders,
  selectAll,
  editingOrder,
  editingField,
  actions
}: OrdersStepProps) {
  return (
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
                  onChange={actions.toggleSelectAll}
                  className="rounded border-gray-300 text-[#ff7b6b] focus:ring-[#ff7b6b] w-4 h-4 mr-2"
                />
                전체 선택 ({selectedOrders.size})
              </label>
              
              {/* 일괄 적용 버튼들 */}
              {selectedOrders.size > 0 && orderItems.length > 0 && (
                <>
                  <Button
                    type="button"
                    onClick={() => actions.applyBasicInfoToSelected(orderItems[0].id)}
                    variant="outline"
                    size="sm"
                    className="text-xs"
                  >
                    <Copy className="h-3 w-3 mr-1" />
                    기본정보 적용
                  </Button>
                  <Button
                    type="button"
                    onClick={() => actions.applyDeliveryInfoToSelected(orderItems[0].id)}
                    variant="outline"
                    size="sm"
                    className="text-xs"
                  >
                    <Copy className="h-3 w-3 mr-1" />
                    배송정보 적용
                  </Button>
                  <Button
                    type="button"
                    onClick={() => actions.applyReservationInfoToSelected(orderItems[0].id)}
                    variant="outline"
                    size="sm"
                    className="text-xs"
                  >
                    <Copy className="h-3 w-3 mr-1" />
                    예약정보 적용
                  </Button>
                  <Button
                    type="button"
                    onClick={() => actions.applyMemoToSelected(orderItems[0].id)}
                    variant="outline"
                    size="sm"
                    className="text-xs"
                  >
                    <Copy className="h-3 w-3 mr-1" />
                    요청사항 적용
                  </Button>
                  <Button
                    type="button"
                    onClick={() => actions.applyAllToSelected(orderItems[0].id)}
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
                onClick={() => actions.toggleAllOrders(true)}
                variant="outline"
                size="sm"
                className="text-xs"
              >
                모두 펼치기
              </Button>
              <Button
                type="button"
                onClick={() => actions.toggleAllOrders(false)}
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
          {orderItems.map((order, index) => (
            <OrderItemCard
              key={order.id}
              order={order}
              index={index}
              senderList={senderList}
              receiverList={receiverList}
              expanded={expandedOrders.has(order.id)}
              selected={selectedOrders.has(order.id)}
              editingOrder={editingOrder}
              editingField={editingField}
              onToggleExpanded={() => actions.toggleOrderExpanded(order.id)}
              onToggleSelected={() => actions.toggleOrderSelection(order.id)}
              onUpdateItem={actions.updateOrderItem}
              onStartEdit={actions.startInlineEdit}
              onSaveEdit={actions.saveInlineEdit}
              onCancelEdit={actions.cancelInlineEdit}
              onKeyDown={actions.handleKeyDown}
              onApplyToSelected={actions.applyAllToSelected}
              onApplyBasicInfo={actions.applyBasicInfoToSelected}
              onApplyDeliveryInfo={actions.applyDeliveryInfoToSelected}
              onApplyReservationInfo={actions.applyReservationInfoToSelected}
              onApplyMemo={actions.applyMemoToSelected}
              selectedOrdersCount={selectedOrders.size}
            />
          ))}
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
  )
}