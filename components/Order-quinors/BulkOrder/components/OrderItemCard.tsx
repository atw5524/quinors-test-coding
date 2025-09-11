import React from 'react'
import { ChevronUp, ChevronDown, Copy, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { OrderItem, AddressInfo, SFAST_TYPES, TRIP_TYPES } from '../types/bulkOrderTypes'
import { 
  ITEM_TYPES,
  DELIVERY_TYPES,
  TRUCK_TONNAGE_OPTIONS,
  TRUCK_CAR_KINDS,
  SPEED_TYPES,
  isTruckType,
  needsDeliveryOption
} from '@/utils/orderApiMapper'
import InlineEditField from './InlineEditField'
import OrderSummary from './OrderSummary'

interface OrderItemCardProps {
  order: OrderItem
  index: number
  senderList: AddressInfo[]
  receiverList: AddressInfo[]
  expanded: boolean
  selected: boolean
  editingOrder: string | null
  editingField: string | null
  onToggleExpanded: () => void
  onToggleSelected: () => void
  onUpdateItem: (orderId: string, field: string, value: string | boolean) => void
  onStartEdit: (orderId: string, field: string) => void
  onSaveEdit: () => void
  onCancelEdit: () => void
  onKeyDown: (e: React.KeyboardEvent, orderId: string, field: string) => void
  onApplyToSelected: (sourceOrderId: string) => void
  onApplyBasicInfo: (sourceOrderId: string) => void
  onApplyDeliveryInfo: (sourceOrderId: string) => void
  onApplyReservationInfo: (sourceOrderId: string) => void
  onApplyMemo: (sourceOrderId: string) => void
  selectedOrdersCount: number
}

export default function OrderItemCard({
  order,
  index,
  senderList,
  receiverList,
  expanded,
  selected,
  editingOrder,
  editingField,
  onToggleExpanded,
  onToggleSelected,
  onUpdateItem,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  onKeyDown,
  onApplyToSelected,
  onApplyBasicInfo,
  onApplyDeliveryInfo,
  onApplyReservationInfo,
  onApplyMemo,
  selectedOrdersCount
}: OrderItemCardProps) {
  const sender = senderList.find(s => s.id === order.senderId)
  const receiver = receiverList.find(r => r.id === order.receiverId)

  return (
    <div data-id={order.id} className={`border rounded-lg bg-white ${!order.isValid ? 'border-red-300' : 'border-gray-200'}`}>
      {/* 요약 정보 헤더 */}
      <div className="p-4 border-b">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {/* 선택 체크박스 */}
            <input
              type="checkbox"
              checked={selected}
              onChange={onToggleSelected}
              className="rounded border-gray-300 text-[#ff7b6b] focus:ring-[#ff7b6b] w-4 h-4"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onToggleExpanded}
              className="p-1"
            >
              {expanded ? 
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
            {selectedOrdersCount > 0 && (
              <div className="flex gap-1">
                <Button
                  type="button"
                  onClick={() => onApplyBasicInfo(order.id)}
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
                  onClick={() => onApplyDeliveryInfo(order.id)}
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
                  onClick={() => onApplyReservationInfo(order.id)}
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
                  onClick={() => onApplyMemo(order.id)}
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
                  onClick={() => onApplyToSelected(order.id)}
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
        {!expanded && (
          <div className="mt-3">
            <OrderSummary order={order} index={index} senderList={senderList} receiverList={receiverList} />
          </div>
        )}
      </div>
      
      {/* 상세 정보 (펼쳐졌을 때만 표시) */}
      {expanded && (
        <div className="p-4">
          {/* 주문 경로 표시 */}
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
          
          {/* 물품 정보 입력 */}
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">물품명 *</label>
                <input
                  type="text"
                  value={order.itemDelivery.itemName}
                  onChange={(e) => onUpdateItem(order.id, 'itemName', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                  placeholder="물품명"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">물품 종류</label>
                <select
                  value={order.itemDelivery.itemType}
                  onChange={(e) => onUpdateItem(order.id, 'itemType', e.target.value)}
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
                  onChange={(e) => onUpdateItem(order.id, 'deliveryType', e.target.value)}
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
                  onChange={(e) => onUpdateItem(order.id, 'speedType', e.target.value)}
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
                  onChange={(e) => onUpdateItem(order.id, 'tripType', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                >
                  {Object.entries(TRIP_TYPES).map(([value, info]) => (
                    <option key={value} value={value}>{info.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">할증정보</label>
                <select
                  value={order.itemDelivery.sfast}
                  onChange={(e) => onUpdateItem(order.id, 'sfast', e.target.value)}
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
                      onChange={(e) => onUpdateItem(order.id, 'tonnage', e.target.value)}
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
                      onChange={(e) => onUpdateItem(order.id, 'carKind', e.target.value)}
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
                    onChange={(e) => onUpdateItem(order.id, 'deliveryOption', e.target.value)}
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
                  onChange={(e) => onUpdateItem(order.id, 'isReservation', e.target.checked)}
                  className="rounded border-gray-300 text-[#ff7b6b] focus:ring-[#ff7b6b] w-4 h-4"
                />
                <span className="ml-2 text-sm text-gray-700">예약 접수</span>
              </label>
              
              {order.itemDelivery.isReservation && (
                <>
                  <input
                    type="date"
                    value={order.itemDelivery.reservationDate}
                    onChange={(e) => onUpdateItem(order.id, 'reservationDate', e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                  />
                  <input
                    type="text"
                    value={order.itemDelivery.reservationTime}
                    onChange={(e) => onUpdateItem(order.id, 'reservationTime', e.target.value)}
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
                  onChange={(e) => onUpdateItem(order.id, 'handleWithCare', e.target.checked)}
                  className="rounded border-gray-300 text-[#ff7b6b] focus:ring-[#ff7b6b] w-4 h-4"
                />
                <span className="ml-2 text-sm text-gray-700">취급주의</span>
              </label>
              
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={order.itemDelivery.directReceipt}
                  onChange={(e) => onUpdateItem(order.id, 'directReceipt', e.target.checked)}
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
                onChange={(e) => onUpdateItem(order.id, 'additionalMemo', e.target.value)}
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#ff7b6b] focus:border-[#ff7b6b] transition-colors text-sm"
                placeholder="추가로 전달하고 싶은 내용을 입력하세요"
              />
            </div>
          </div>

          {/* 실시간 검증 오류 표시 */}
          {!order.isValid && order.errors.length > 0 && (
            <div className="mt-4 p-2 bg-red-50 border border-red-200 rounded text-xs">
              <div className="font-medium text-red-800 mb-1">오류:</div>
              <ul className="text-red-700 space-y-1">
                {order.errors.map((error, i) => (
                  <li key={i}>• {error}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}