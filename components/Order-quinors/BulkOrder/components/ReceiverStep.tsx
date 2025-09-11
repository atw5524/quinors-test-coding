import React from 'react'
import { MapPin, Users, Hash, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import AddressItemCard from './AddressItemCard'
import { AddressInfo, ClientInfo } from '../types/bulkOrderTypes'

interface ReceiverStepProps {
  receiverList: AddressInfo[]
  clientInfo: ClientInfo
  expandedReceivers: Set<string>
  actions: any
}

export default function ReceiverStep({
  receiverList,
  clientInfo,
  expandedReceivers,
  actions
}: ReceiverStepProps) {
  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center">
          <MapPin className="h-6 w-6 text-[#ff7b6b] mr-3" />
          <h3 className="text-xl font-semibold text-gray-900">도착지 정보 선택</h3>
          <Badge variant="secondary" className="ml-2">
            {receiverList.length}개 추가됨
          </Badge>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            onClick={() => actions.openCustomerSelector('receiver')}
            variant="outline"
            size="sm"
            className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white border-[#ff7b6b]"
          >
            <Users className="h-4 w-4 mr-2" />
            거래처 선택
          </Button>
          <Button
            type="button"
            onClick={() => actions.openManualInput('receiver')}
            variant="outline"
            size="sm"
            className="bg-green-600 hover:bg-green-700 text-white border-green-600"
          >
            <Hash className="h-4 w-4 mr-2" />
            슬래시 검색
          </Button>
          <Button
            variant="outline"
            onClick={() => actions.addAddressFromClient('receiver')}
            disabled={!clientInfo.name}
          >
            <Copy className="h-4 w-4 mr-2" />
            의뢰자 복사
          </Button>
        </div>
      </div>

      {receiverList.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-lg font-semibold text-green-600">✓ 추가된 도착지 ({receiverList.length}개)</h4>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => actions.toggleAllReceivers(true)}>
                모두 펼치기
              </Button>
              <Button variant="outline" size="sm" onClick={() => actions.toggleAllReceivers(false)}>
                모두 접기
              </Button>
            </div>
          </div>
          <div className="space-y-3">
            {receiverList.map((receiver, index) => (
              <AddressItemCard
                key={receiver.id}
                address={receiver}
                type="receiver"
                index={index}
                expanded={expandedReceivers.has(receiver.id)}
                onToggleExpanded={() => actions.toggleReceiverExpanded(receiver.id)}
                onEdit={() => actions.openManualInput('receiver', receiver.id)}
                onDelete={() => actions.removeAddress('receiver', receiver.id)}
                onCopy={() => actions.copyReceiverToSender && actions.copyReceiverToSender(receiver.id)}
              />
            ))}
          </div>
        </div>
      )}

      {receiverList.length === 0 && (
        <div className="text-center py-12">
          <MapPin className="h-16 w-16 mx-auto mb-4 text-gray-300" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">도착지 정보를 추가해주세요</h3>
          <p className="text-gray-600 mb-6">거래처에서 선택하거나 슬래시 검색을 사용할 수 있습니다.</p>
          <div className="flex justify-center gap-4">
            <Button
              onClick={() => actions.openCustomerSelector('receiver')}
              className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white"
            >
              <Users className="h-4 w-4 mr-2" />
              거래처에서 선택
            </Button>
            <Button
              onClick={() => actions.openManualInput('receiver')}
              variant="outline"
              className="border-green-300 text-green-700 hover:bg-green-50"
            >
              <Hash className="h-4 w-4 mr-2" />
              슬래시 검색
            </Button>
            {clientInfo.name && (
              <Button
                onClick={() => actions.addAddressFromClient('receiver')}
                variant="outline"
              >
                <Copy className="h-4 w-4 mr-2" />
                의뢰자 복사
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}