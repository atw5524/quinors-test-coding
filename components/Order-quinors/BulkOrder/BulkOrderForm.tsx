'use client'

import { useState, useEffect } from 'react'
import { useToast } from '@/components/ui/use-toast'
import { useCustomers } from '@/components/Order-quinors/hook/use-customers'

// 분리된 컴포넌트들 import
import BulkOrderProgress from './components/BulkOrderProgress'
import ClientInfoStep from './components/ClientInfoStep'
import SenderStep from './components/SenderStep'
import ReceiverStep from './components/ReceiverStep'
import OrdersStep from './components/OrdersStep'
import BulkOrderFooter from './components/BulkOrderFooter'
import { CustomerSelector } from '@/components/Order-quinors/ui/customer-selector'
import InputModal from '@/components/Order-quinors/input-modal'
import ExcelBulkUpload from '@/components/Order-quinors/ExcelBulkUpload'

// 타입들과 상수들 import
import { useBulkOrderState } from './hooks/useBulkOrderState'
import { useBulkOrderActions } from './hooks/useBulkOrderActions'
import { BulkOrderFormProps } from './types/bulkOrderTypes'

export default function BulkOrderForm(props: BulkOrderFormProps) {
  const { toast } = useToast()
  const { customers, isLoading: customersLoading } = useCustomers()
  
  // 상태 관리 훅 사용
  const state = useBulkOrderState(props)
  const actions = useBulkOrderActions(state, toast, props)

  // 사용자 ID 가져오기 effect
  useEffect(() => {
    if (props.selectedInternetId) {
      state.setCurrentUserId(props.selectedInternetId)
      return
    }
    
    const getUserId = () => {
      try {
        const userFromStorage = localStorage.getItem('user')
        if (userFromStorage) {
          const userData = JSON.parse(userFromStorage)
          if (userData.id || userData.userId || userData.username) {
            const userId = userData.id || userData.userId || userData.username
            state.setCurrentUserId(userId)
            console.log('✅ localStorage에서 사용자 ID 획득:', userId)
            return
          }
        }

        const sessionUser = sessionStorage.getItem('user')
        if (sessionUser) {
          const userData = JSON.parse(sessionUser)
          if (userData.id || userData.userId || userData.username) {
            const userId = userData.id || userData.userId || userData.username
            state.setCurrentUserId(userId)
            console.log('✅ sessionStorage에서 사용자 ID 획득:', userId)
            return
          }
        }

        const cookies = document.cookie.split(';')
        for (const cookie of Array.from(cookies)) {
          const [name, value] = cookie.trim().split('=')
          if (name === 'userId' || name === 'user_id' || name === 'username') {
            state.setCurrentUserId(decodeURIComponent(value))
            console.log('✅ 쿠키에서 사용자 ID 획득:', decodeURIComponent(value))
            return
          }
        }

        const urlParams = new URLSearchParams(window.location.search)
        const userIdFromUrl = urlParams.get('userId') || urlParams.get('user_id')
        if (userIdFromUrl) {
          state.setCurrentUserId(userIdFromUrl)
          console.log('✅ URL 파라미터에서 사용자 ID 획득:', userIdFromUrl)
          return
        }

        console.log('⚠️ 사용자 ID를 찾을 수 없음, 기본값 사용')
        state.setCurrentUserId('guest')
        
      } catch (error) {
        console.error('❌ 사용자 ID 가져오기 실패:', error)
        state.setCurrentUserId('guest')
      }
    }

    getUserId()
  }, [props.selectedInternetId, state])

  // 선택된 주문 수 업데이트
  useEffect(() => {
    state.setSelectAll(state.selectedOrders.size === state.orderItems.length && state.orderItems.length > 0)
  }, [state.selectedOrders.size, state.orderItems.length, state])

  const getBulkStepTitle = () => {
    switch (state.bulkStep) {
      case 'client': return '의뢰자 정보를 기재해주세요'
      case 'sender': return '출발지 정보를 기재해주세요'
      case 'receiver': return '도착지 정보를 기재해주세요'
      case 'orders': return '주문 정보를 확인해주세요 (API 검증됨)'
      default: return '대량 접수'
    }
  }

  return (
    <>
      <BulkOrderProgress 
        isProcessingBulk={state.isProcessingBulk}
        bulkProgress={state.bulkProgress}
      />

      <div className="p-6">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">{getBulkStepTitle()}</h2>
          <p className="text-gray-600 mb-6">🔍 모든 주소는 강화된 API를 통해 검증된 후 접수됩니다.</p>
        </div>

        {state.bulkStep === 'client' && (
          <ClientInfoStep
            clientInfo={state.clientInfo}
            currentUserId={state.currentUserId}
            onOpenExcelUpload={() => state.setShowExcelUpload(true)}
            onOpenCustomerSelector={() => actions.openCustomerSelector('client')}
            onOpenManualInput={() => actions.openManualInput('client')}
          />
        )}

        {state.bulkStep === 'sender' && (
          <SenderStep
            senderList={state.senderList}
            clientInfo={state.clientInfo}
            expandedSenders={state.expandedSenders}
            actions={actions}
          />
        )}

        {state.bulkStep === 'receiver' && (
          <ReceiverStep
            receiverList={state.receiverList}
            clientInfo={state.clientInfo}
            expandedReceivers={state.expandedReceivers}
            actions={actions}
          />
        )}

        {state.bulkStep === 'orders' && (
          <OrdersStep
            orderItems={state.orderItems}
            senderList={state.senderList}
            receiverList={state.receiverList}
            expandedOrders={state.expandedOrders}
            selectedOrders={state.selectedOrders}
            selectAll={state.selectAll}
            editingOrder={state.editingOrder}
            editingField={state.editingField}
            actions={actions}
          />
        )}
      </div>

      <BulkOrderFooter
        bulkStep={state.bulkStep}
        currentUserId={state.currentUserId}
        orderItems={state.orderItems}
        clientInfo={state.clientInfo}
        senderList={state.senderList}
        receiverList={state.receiverList}
        isSubmitting={state.isSubmitting}
        onPrevStep={actions.prevBulkStep}
        onNextStep={actions.nextBulkStep}
        onSubmit={actions.submitBulkOrder}
        onClose={props.onClose}
      />

      {/* 모달들 */}
      <CustomerSelector
        isOpen={state.isCustomerSelectorOpen}
        onClose={() => state.setIsCustomerSelectorOpen(false)}
        onSelect={actions.handleCustomerSelect}
        multiSelect={state.customerSelectorType !== 'client' && !state.customerSelectorTargetId}
        selectorType={state.customerSelectorType}
        title={
          state.customerSelectorType === 'client' ? '의뢰자 거래처 선택' :
          state.customerSelectorType === 'sender' ? '출발지 거래처 선택' :
          '도착지 거래처 선택'
        }
        description={
          state.customerSelectorType === 'client' ? '의뢰자 정보로 사용할 거래처를 선택하세요' :
          state.customerSelectorType === 'sender' ? '출발지 정보로 사용할 거래처를 선택하세요' :
          '도착지 정보로 사용할 거래처를 선택하세요'
        }
      />

      <InputModal
        manualInputState={state.manualInputState}
        customers={customers}
        onClose={actions.closeManualInput}
        onSave={actions.handleInputModalSave}
      />

      {state.showExcelUpload && (
        <ExcelBulkUpload
          onDataParsed={actions.handleExcelDataParsed}
          onClose={() => state.setShowExcelUpload(false)}
        />
      )}
    </>
  )
}