import React from 'react'
import { User, Edit2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ClientInfo } from '../types/bulkOrderTypes'

interface ClientInfoCardProps {
  clientInfo: ClientInfo
  onEdit: () => void
}

export default function ClientInfoCard({ clientInfo, onEdit }: ClientInfoCardProps) {
  return (
    <div className="border rounded-lg bg-white shadow-sm p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-[#ff7b6b] text-white rounded-full flex items-center justify-center">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-medium text-gray-900">의뢰자 정보</h3>
            <p className="text-sm text-gray-600">
              {clientInfo.name ? `${clientInfo.name} (${clientInfo.phone})` : '정보 없음'}
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onEdit}
          className="h-8 w-8 text-gray-600 hover:text-gray-700"
          title="수정"
        >
          <Edit2 className="h-4 w-4" />
        </Button>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
        <div>
          <span className="font-medium text-gray-700">이름:</span>
          <span className="ml-2 text-gray-900">{clientInfo.name || '정보 없음'}</span>
        </div>
        <div>
          <span className="font-medium text-gray-700">연락처:</span>
          <span className="ml-2 text-gray-900">{clientInfo.phone || '정보 없음'}</span>
        </div>
        <div>
          <span className="font-medium text-gray-700">부서:</span>
          <span className="ml-2 text-gray-900">{clientInfo.deptName || '정보 없음'}</span>
        </div>
        <div>
          <span className="font-medium text-gray-700">담당자:</span>
          <span className="ml-2 text-gray-900">{clientInfo.chargeName || '정보 없음'}</span>
        </div>
      </div>
    </div>
  )
}