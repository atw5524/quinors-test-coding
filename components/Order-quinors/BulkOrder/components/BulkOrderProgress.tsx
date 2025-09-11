import React from 'react'
import { BulkProgress } from '../types/bulkOrderTypes'

interface BulkOrderProgressProps {
  isProcessingBulk: boolean
  bulkProgress: BulkProgress | null
}

export default function BulkOrderProgress({ isProcessingBulk, bulkProgress }: BulkOrderProgressProps) {
  if (!isProcessingBulk || !bulkProgress) return null

  return (
    <div className="bg-blue-50 border-b border-blue-200 p-4">
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-medium text-blue-900">🚀 대량접수 진행중... (API 검증됨)</h3>
        <span className="text-sm text-blue-700">
          {bulkProgress.current}/{bulkProgress.total} 
          (성공: {bulkProgress.successCount}, 실패: {bulkProgress.failCount})
        </span>
      </div>
      <div className="w-full bg-blue-200 rounded-full h-2 mb-2">
        <div 
          className="bg-blue-600 h-2 rounded-full transition-all duration-300"
          style={{ width: `${(bulkProgress.current / bulkProgress.total) * 100}%` }}
        />
      </div>
      {bulkProgress.currentOrderInfo && (
        <p className="text-sm text-blue-700">✅ {bulkProgress.currentOrderInfo}</p>
      )}
    </div>
  )
}