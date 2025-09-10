'use client'

import { useState, useEffect } from 'react'
import { X, FileText, List } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/use-toast'
import SingleOrderForm from '@/components/Order-quinors/SingleOrderForm'
import BulkOrderForm from '@/components/Order-quinors/BulkOrderForm'
import OrderCompleteScreen from '@/components/Order-quinors/OrderCompleteScreen'

interface OrderReceptionModalProps {
  isOpen: boolean
  onClose: () => void
  selectedInternetId: string
  onOrderSuccess?: (orderData: any) => void
}

// 주소 정보 타입
export interface AddressInfo {
  id: string
  name: string
  phone: string
  postcode: string
  address: string
  detailAddress: string
  deptName: string
  chargeName: string
}

// 의뢰자 정보 타입
export interface ClientInfo {
  name: string
  phone: string
  deptName: string
  chargeName: string
}

// 주문 결과 타입 정의
export interface OrderResult {
  success: boolean
  serialNumber?: string
  data?: any
  rawResponse?: any
}

// 대량 주문 결과 타입 (확장)
export interface BulkOrderResult {
  success: boolean
  results: OrderResult[]
  totalCount: number
  successCount: number
  failCount: number
  clientInfo?: ClientInfo
  senderList?: AddressInfo[]
  receiverList?: AddressInfo[]
}

export default function OrderReceptionModal({ 
  isOpen, 
  onClose, 
  selectedInternetId,
  onOrderSuccess 
}: OrderReceptionModalProps) {
  const { toast } = useToast()
  
  const [step, setStep] = useState(1) // 1: 접수, 2: 완료
  const [orderMode, setOrderMode] = useState<'single' | 'bulk'>('single')
  const [orderResult, setOrderResult] = useState<OrderResult | null>(null)
  const [bulkOrderResult, setBulkOrderResult] = useState<BulkOrderResult | null>(null)
  
  // 대량 접수 추가 접수용 상태
  const [additionalOrderType, setAdditionalOrderType] = useState<'sender' | 'receiver' | 'new' | null>(null)

  // 모달 초기화
  useEffect(() => {
    if (isOpen) {
      setStep(1)
      setOrderMode('single')
      setOrderResult(null)
      setBulkOrderResult(null)
      setAdditionalOrderType(null)
    }
  }, [isOpen])

  // 단일 접수 완료 핸들러
  const handleSingleOrderSuccess = (result: OrderResult) => {
    setOrderResult(result)
    setStep(2)
    if (onOrderSuccess) {
      onOrderSuccess(result)
    }
  }

  // 대량 접수 완료 핸들러
  const handleBulkOrderSuccess = (result: BulkOrderResult) => {
    setBulkOrderResult(result)
    setStep(2)
    if (onOrderSuccess) {
      onOrderSuccess(result)
    }
  }

  // 새로운 접수 시작 (단일 접수로)
  const startNewOrder = () => {
    setStep(1)
    setOrderMode('single')
    setOrderResult(null)
    setBulkOrderResult(null)
    setAdditionalOrderType(null)
  }

  // 추가 접수 시작 (대량 접수)
  const startAdditionalOrder = (type: 'sender' | 'receiver' | 'new') => {
    setAdditionalOrderType(type)
    setStep(1)
    setOrderMode('bulk')
    setOrderResult(null)
    // bulkOrderResult는 유지 (기존 정보 활용)
  }

  // 대량 접수 초기 데이터 준비
  const getBulkOrderInitialData = () => {
    if (!bulkOrderResult || !additionalOrderType) {
      return {
        initialClientInfo: undefined,
        initialSenderList: undefined,
        initialReceiverList: undefined,
        initialStep: 'client' as const
      }
    }

    const clientInfo = bulkOrderResult.clientInfo

    switch (additionalOrderType) {
      case 'sender':
        // 출발지 정보로 추가 접수: 기존 출발지 유지, 도착지 새로 입력
        return {
          initialClientInfo: clientInfo,
          initialSenderList: bulkOrderResult.senderList,
          initialReceiverList: [],
          initialStep: 'receiver' as const
        }
      
      case 'receiver':
        // 도착지 정보로 추가 접수: 기존 도착지 유지, 출발지 새로 입력
        return {
          initialClientInfo: clientInfo,
          initialSenderList: [],
          initialReceiverList: bulkOrderResult.receiverList,
          initialStep: 'sender' as const
        }
      
      case 'new':
      default:
        // 새로운 대량 접수: 의뢰자 정보만 유지
        return {
          initialClientInfo: clientInfo,
          initialSenderList: undefined,
          initialReceiverList: undefined,
          initialStep: 'client' as const
        }
    }
  }

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.2 }}
          className="bg-white rounded-2xl w-full max-w-7xl max-h-[95vh] overflow-hidden shadow-2xl flex flex-col"
        >
          {/* 헤더 */}
          <div className="bg-gradient-to-r from-[#ff7b6b] to-[#ff9a8b] text-white p-6 flex justify-between items-center flex-shrink-0">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                <FileText className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold">주문 접수</h2>
                <p className="text-sm opacity-90">
                  {step === 1 ? (
                    orderMode === 'single' 
                      ? `'${selectedInternetId}' 계정으로 단일 접수`
                      : additionalOrderType === 'sender'
                        ? `'${selectedInternetId}' 계정으로 출발지 정보 활용 추가 접수`
                        : additionalOrderType === 'receiver'
                          ? `'${selectedInternetId}' 계정으로 도착지 정보 활용 추가 접수`
                          : `'${selectedInternetId}' 계정으로 대량 접수`
                  ) : '접수 완료'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              {step === 1 && !additionalOrderType && (
                <div className="flex bg-white/20 rounded-lg p-1">
                  <Button
                    variant={orderMode === 'single' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setOrderMode('single')}
                    className={`text-xs ${orderMode === 'single' ? 'bg-white text-[#ff7b6b]' : 'text-white hover:bg-white/20'}`}
                  >
                    <FileText className="h-3 w-3 mr-1" />
                    단일 접수
                  </Button>
                  <Button
                    variant={orderMode === 'bulk' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setOrderMode('bulk')}
                    className={`text-xs ${orderMode === 'bulk' ? 'bg-white text-[#ff7b6b]' : 'text-white hover:bg-white/20'}`}
                  >
                    <List className="h-3 w-3 mr-1" />
                    대량 접수
                  </Button>
                </div>
              )}
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                className="text-white hover:bg-white/20 rounded-full"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
          </div>

          {/* 컨텐츠 */}
          <div className="flex-1 overflow-y-auto">
            {step === 1 ? (
              orderMode === 'single' ? (
                <SingleOrderForm
                  selectedInternetId={selectedInternetId}
                  onSuccess={handleSingleOrderSuccess}
                  onClose={onClose}
                />
              ) : (
                <BulkOrderForm
                  selectedInternetId={selectedInternetId}
                  onSuccess={handleBulkOrderSuccess}
                  onClose={onClose}
                  {...getBulkOrderInitialData()}
                />
              )
            ) : (
              <OrderCompleteScreen
                orderMode={orderMode}
                orderResult={orderResult}
                bulkOrderResult={bulkOrderResult}
                onStartNewOrder={startNewOrder}
                onStartAdditionalOrder={startAdditionalOrder}
                onClose={onClose}
              />
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}