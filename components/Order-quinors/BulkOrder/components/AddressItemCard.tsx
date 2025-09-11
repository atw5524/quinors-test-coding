import React from 'react'
import { ChevronUp, ChevronDown, Copy, Edit2, Trash2, Phone, Building, MapPin } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { AddressInfo } from '../types/bulkOrderTypes'

interface AddressItemCardProps {
  address: AddressInfo
  type: 'sender' | 'receiver'
  index: number
  expanded: boolean
  onToggleExpanded: () => void
  onEdit: () => void
  onDelete: () => void
  onCopy: () => void
}

export default function AddressItemCard({
  address,
  type,
  index,
  expanded,
  onToggleExpanded,
  onEdit,
  onDelete,
  onCopy
}: AddressItemCardProps) {
  return (
    <div data-id={address.id} className="border rounded-lg bg-white shadow-sm">
      <div className="p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleExpanded}
              className="p-1"
            >
              {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </Button>
            <Badge variant="outline" className={`${type === 'sender' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
              {type === 'sender' ? '출발지' : '도착지'} #{index + 1}
            </Badge>
            <div className="flex items-center space-x-2">
              <div className={`w-3 h-3 rounded-full ${type === 'sender' ? 'bg-green-500' : 'bg-red-500'}`} />
              <div className="font-medium text-gray-900">{address.name || '이름 없음'}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={onCopy}
              className="h-8 w-8 text-blue-600 hover:text-blue-700"
              title="복사"
            >
              <Copy className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={onEdit}
              className="h-8 w-8 text-gray-600 hover:text-gray-700"
              title="수정"
            >
              <Edit2 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={onDelete}
              className="h-8 w-8 text-red-600 hover:text-red-700"
              title="삭제"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
        
        {/* 요약 정보 (항상 표시) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
          <div className="flex items-center text-gray-600">
            <Phone className="h-4 w-4 mr-2" />
            <span>{address.phone || '연락처 없음'}</span>
          </div>
          <div className="flex items-center text-gray-600">
            <Building className="h-4 w-4 mr-2" />
            <span>{address.deptName || '부서 없음'}</span>
          </div>
          <div className="md:col-span-2 flex items-center text-gray-600">
            <MapPin className="h-4 w-4 mr-2" />
            <span className="truncate">{address.address || '주소 없음'}</span>
          </div>
        </div>
        
        {/* 상세 정보 (펼쳤을 때만 표시) */}
        {expanded && (
          <div className="mt-4 pt-4 border-t space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">이름/상호</label>
                <div className="text-sm text-gray-900">{address.name || '정보 없음'}</div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">연락처</label>
                <div className="text-sm text-gray-900">{address.phone || '정보 없음'}</div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">부서명</label>
                <div className="text-sm text-gray-900">{address.deptName || '정보 없음'}</div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">담당자명</label>
                <div className="text-sm text-gray-900">{address.chargeName || '정보 없음'}</div>
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">주소</label>
                <div className="text-sm text-gray-900">
                  {address.postcode && <span className="text-gray-500">[{address.postcode}] </span>}
                  {address.address || '주소 없음'}
                  {address.detailAddress && <span className="block mt-1">{address.detailAddress}</span>}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}