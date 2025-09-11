import React from 'react'
import { User, FileSpreadsheet, Users, Hash } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import ClientInfoCard from './ClientInfoCard'
import { ClientInfo } from '../types/bulkOrderTypes'

interface ClientInfoStepProps {
  clientInfo: ClientInfo
  currentUserId: string
  onOpenExcelUpload: () => void
  onOpenCustomerSelector: () => void
  onOpenManualInput: () => void
}

export default function ClientInfoStep({
  clientInfo,
  currentUserId,
  onOpenExcelUpload,
  onOpenCustomerSelector,
  onOpenManualInput
}: ClientInfoStepProps) {
  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center">
          <User className="h-6 w-6 text-[#ff7b6b] mr-3" />
          <h3 className="text-xl font-semibold text-gray-900">의뢰자 정보 선택</h3>
          {currentUserId && (
            <Badge variant="outline" className="ml-3 text-xs">
              사용자: {currentUserId}
            </Badge>
          )}
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            onClick={onOpenExcelUpload}
            variant="outline"
            size="sm"
            className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white border-[#ff7b6b]"
          >
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            엑셀 업로드
          </Button>
          <Button
            type="button"
            onClick={onOpenCustomerSelector}
            variant="outline"
            size="sm"
            className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white border-[#ff7b6b]"
          >
            <Users className="h-4 w-4 mr-2" />
            거래처 선택
          </Button>
          <Button
            type="button"
            onClick={onOpenManualInput}
            variant="outline"
            size="sm"
            className="bg-green-600 hover:bg-green-700 text-white border-green-600"
          >
            <Hash className="h-4 w-4 mr-2" />
            슬래시 검색
          </Button>
        </div>
      </div>

      {clientInfo.name && (
        <div className="mb-6">
          <h4 className="text-lg font-semibold mb-3 text-green-600">✓ 설정된 의뢰자 정보</h4>
          <ClientInfoCard clientInfo={clientInfo} onEdit={onOpenManualInput} />
        </div>
      )}

      {!clientInfo.name && (
        <div className="text-center py-12">
          <User className="h-16 w-16 mx-auto mb-4 text-gray-300" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">의뢰자 정보를 선택해주세요</h3>
          <p className="text-gray-600 mb-6">엑셀 업로드, 거래처 선택 또는 슬래시 검색을 사용할 수 있습니다.</p>
          <div className="flex justify-center gap-4">
            <Button
              onClick={onOpenExcelUpload}
              className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white"
            >
              <FileSpreadsheet className="h-4 w-4 mr-2" />
              엑셀로 일괄 업로드
            </Button>
            <Button
              onClick={onOpenCustomerSelector}
              className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white"
            >
              <Users className="h-4 w-4 mr-2" />
              거래처에서 선택
            </Button>
            <Button
              onClick={onOpenManualInput}
              variant="outline"
              className="border-green-300 text-green-700 hover:bg-green-50"
            >
              <Hash className="h-4 w-4 mr-2" />
              슬래시 검색
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}