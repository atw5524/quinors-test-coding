'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import { Upload, Download, FileSpreadsheet, AlertCircle, CheckCircle, X, Eye, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/components/ui/use-toast'
import * as XLSX from 'xlsx'
import { AddressInfo, ClientInfo } from './OrderReceptionModal'

// 데이터 검증 타입 정의
interface DataValidation {
  sqref: string
  type: string
  allowBlank: boolean
  showInputMessage: boolean
  showErrorMessage: boolean
  errorTitle: string
  error: string
  promptTitle: string
  prompt: string
  formula1: string
}

// 엑셀 데이터 타입 정의 - 🎯 인터넷아이디 필드 추가 및 순서 변경
interface ExcelRowData {
  인터넷아이디: string  // 🎯 맨 앞으로 이동
  의뢰자명: string
  의뢰자연락처: string
  의뢰자부서: string
  의뢰자담당자: string
  출발지명: string
  출발지연락처: string
  출발지우편번호: string
  출발지주소: string
  출발지상세주소: string
  출발지부서: string
  출발지담당자: string
  도착지명: string
  도착지연락처: string
  도착지우편번호: string
  도착지주소: string
  도착지상세주소: string
  도착지부서: string
  도착지담당자: string
  물품명: string
  물품종류: string
  물품중량: string
  물품크기: string
  배송수단: string
  배송옵션: string
  톤수: string
  차종: string
  결제방법: string
  배송방법: string
  일반급송: string
  배송선택: string
  예약여부: string
  예약날짜: string
  예약시간: string
  취급주의: string
  직접수령: string
  추가요청사항: string
}

// 파싱된 데이터 타입 - 🎯 userId 필드 추가
interface ParsedExcelData {
  userId?: string  // 🎯 사용자 ID 추가
  clientInfo: ClientInfo
  senderList: AddressInfo[]
  receiverList: AddressInfo[]
  orderDetails: Array<{
    senderId: string
    receiverId: string
    itemDelivery: {
      itemName: string
      itemType: string
      itemWeight: string
      itemSize: string
      deliveryType: string
      deliveryOption: string
      tonnage: string
      carKind: string
      paymentMethod: string
      deliveryMethod: string
      speedType: string
      tripType: string
      sfast: string
      isReservation: boolean
      reservationDate: string
      reservationTime: string
      handleWithCare: boolean
      directReceipt: boolean
      memo: string
      additionalMemo: string
    }
  }>
}

// 검증 오류 타입
interface ValidationError {
  row: number
  field: string
  message: string
}

interface ExcelBulkUploadProps {
  onDataParsed: (data: ParsedExcelData) => void
  onClose: () => void
}

export default function ExcelBulkUpload({ onDataParsed, onClose }: ExcelBulkUploadProps) {
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const [isDragging, setIsDragging] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [parsedData, setParsedData] = useState<ParsedExcelData | null>(null)
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([])
  const [showPreview, setShowPreview] = useState(false)
  
  // 🔥 텍스트 입력 관련 상태 추가
  const [activeTab, setActiveTab] = useState<'excel' | 'text'>('excel')
  const [textInput, setTextInput] = useState('')
  const [textParsedData, setTextParsedData] = useState<ParsedExcelData | null>(null)
  
  // 🎯 현재 사용자 ID 상태 추가
  const [currentUserId, setCurrentUserId] = useState<string>('')

  // 🎯 사용자 ID 가져오기
  useEffect(() => {
    const getUserId = () => {
      // 여러 방법으로 사용자 ID를 가져오기 시도
      try {
        // 1. localStorage에서 가져오기
        const userFromStorage = localStorage.getItem('user')
        if (userFromStorage) {
          const userData = JSON.parse(userFromStorage)
          if (userData.id || userData.userId || userData.username) {
            const userId = userData.id || userData.userId || userData.username
            setCurrentUserId(userId)
            console.log('✅ localStorage에서 사용자 ID 획득:', userId)
            return
          }
        }

        // 2. sessionStorage에서 가져오기
        const sessionUser = sessionStorage.getItem('user')
        if (sessionUser) {
          const userData = JSON.parse(sessionUser)
          if (userData.id || userData.userId || userData.username) {
            const userId = userData.id || userData.userId || userData.username
            setCurrentUserId(userId)
            console.log('✅ sessionStorage에서 사용자 ID 획득:', userId)
            return
          }
        }

        // 3. 쿠키에서 가져오기
        const cookies = document.cookie.split(';')
        for (let cookie of cookies) {
          const [name, value] = cookie.trim().split('=')
          if (name === 'userId' || name === 'user_id' || name === 'username') {
            setCurrentUserId(decodeURIComponent(value))
            console.log('✅ 쿠키에서 사용자 ID 획득:', decodeURIComponent(value))
            return
          }
        }

        // 4. 전역 상태나 컨텍스트에서 가져오기 (예시)
        // const user = useAuth() // 만약 인증 컨텍스트가 있다면
        // if (user?.id) {
        //   setCurrentUserId(user.id)
        //   return
        // }

        console.log('⚠️ 사용자 ID를 찾을 수 없음, 기본값 사용')
        setCurrentUserId('guest') // 기본값
        
      } catch (error) {
        console.error('❌ 사용자 ID 가져오기 실패:', error)
        setCurrentUserId('guest')
      }
    }

    getUserId()
  }, [])

  // 안전한 문자열 변환 함수
  const toString = useCallback((value: any): string => {
    if (value === null || value === undefined) return ''
    if (typeof value === 'string') return value.trim()
    if (value instanceof Date) {
      // 날짜 객체인 경우 YYYY-MM-DD 형식으로 변환
      return value.toISOString().split('T')[0]
    }
    return String(value).trim()
  }, [])

  // 시간 변환 함수
  const toTimeString = useCallback((value: any): string => {
    if (value === null || value === undefined) return ''
    if (typeof value === 'string') return value.trim()
    if (typeof value === 'number') {
      // 엑셀에서 시간이 소수로 올 경우 (0.5 = 12:00)
      const hours = Math.floor(value * 24)
      const minutes = Math.floor((value * 24 - hours) * 60)
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
    }
    if (value instanceof Date) {
      return `${value.getHours().toString().padStart(2, '0')}:${value.getMinutes().toString().padStart(2, '0')}`
    }
    return String(value).trim()
  }, [])

  // 🔥 CSV/TSV 텍스트 파싱 함수 - 🎯 인터넷아이디 필드 순서 변경
  const parseTextData = useCallback((text: string): ExcelRowData[] => {
    if (!text.trim()) return []
    
    const lines = text.trim().split('\n')
    console.log('🔍 텍스트 파싱 - 총 라인 수:', lines.length)
    
    // 첫 번째 라인이 헤더인지 확인 (한글 필드명 포함 여부)
    const firstLine = lines[0]
    const hasHeader = firstLine.includes('인터넷아이디') || firstLine.includes('의뢰자명') || firstLine.includes('출발지명')
    
    const dataLines = hasHeader ? lines.slice(1) : lines
    console.log('헤더 존재:', hasHeader, '데이터 라인:', dataLines.length)
    
    // 🎯 필드 순서 정의 (인터넷아이디를 맨 앞으로)
    const fieldOrder = [
      '인터넷아이디',  // 🎯 맨 앞으로 이동
      '의뢰자명', '의뢰자연락처', '의뢰자부서', '의뢰자담당자',
      '출발지명', '출발지연락처', '출발지우편번호', '출발지주소', '출발지상세주소', '출발지부서', '출발지담당자',
      '도착지명', '도착지연락처', '도착지우편번호', '도착지주소', '도착지상세주소', '도착지부서', '도착지담당자',
      '물품명', '물품종류', '물품중량', '물품크기',
      '배송수단', '배송옵션', '톤수', '차종', '결제방법', '배송방법', '일반급송', '배송선택',
      '예약여부', '예약날짜', '예약시간', '취급주의', '직접수령', '추가요청사항'
    ]
    
    const parsedData: ExcelRowData[] = []
    
    dataLines.forEach((line, index) => {
      if (!line.trim()) return // 빈 라인 스킵
      
      // 탭 또는 쉼표로 구분 (엑셀 복사시 탭, 직접 입력시 쉼표)
      const values = line.includes('\t') ? line.split('\t') : line.split(',')
      
      console.log(`${index + 1}행 파싱:`, values.length, '개 필드')
      
      const rowData: any = {}
      
      // 필드 순서대로 값 매핑
      fieldOrder.forEach((field, fieldIndex) => {
        const value = values[fieldIndex] || ''
        rowData[field] = value.trim().replace(/^["']|["']$/g, '') // 따옴표 제거
      })
      
      // 🎯 인터넷아이디가 비어있으면 현재 사용자 ID 사용
      if (!rowData.인터넷아이디 && currentUserId) {
        rowData.인터넷아이디 = currentUserId
      }
      
      // 필수 필드가 있는지 확인
      const hasEssentialData = rowData.의뢰자명 || rowData.물품명
      if (hasEssentialData) {
        parsedData.push(rowData as ExcelRowData)
      }
    })
    
    console.log('파싱 완료:', parsedData.length, '행')
    return parsedData
  }, [currentUserId])

  // 🔥 텍스트 템플릿 생성 - 🎯 인터넷아이디 추가
  const getTextTemplate = useCallback((): string => {
    // 🎯 인터넷아이디를 맨 앞으로 이동
    const headers = [
      '인터넷아이디',  // 🎯 맨 앞으로 추가
      '의뢰자명', '의뢰자연락처', '의뢰자부서', '의뢰자담당자',
      '출발지명', '출발지연락처', '출발지우편번호', '출발지주소', '출발지상세주소', '출발지부서', '출발지담당자',
      '도착지명', '도착지연락처', '도착지우편번호', '도착지주소', '도착지상세주소', '도착지부서', '도착지담당자',
      '물품명', '물품종류', '물품중량', '물품크기',
      '배송수단', '배송옵션', '톤수', '차종', '결제방법', '배송방법', '일반급송', '배송선택',
      '예약여부', '예약날짜', '예약시간', '취급주의', '직접수령', '추가요청사항'
    ]
    
    const sampleData = [
      [
        currentUserId || 'user123',  // 🎯 현재 사용자 ID 사용
        '홍길동', '010-1234-5678', '영업부', '홍길동',
        '출발지회사명', '02-1234-5678', '12345', '서울시 강남구 테헤란로 123', '1층', '물류팀', '김출발',
        '도착지회사명', '031-1234-5678', '54321', '경기도 성남시 분당구 판교로 456', '2층', '수령팀', '박도착',
        '서류', '일반', '1kg', '30x20x10cm',
        '오토바이', '기본', '1t', '카고', '선불', '직배', '일반', '편도',
        '예', '2025-01-15', '14:30', '아니오', '아니오', '조심히 배송해주세요'
      ],
      [
        currentUserId || 'user123',  // 🎯 현재 사용자 ID 사용
        '홍길동', '010-1234-5678', '영업부', '홍길동',
        '다른출발지', '02-9876-5432', '54321', '서울시 서초구 서초대로 789', '3층', '배송팀', '이출발',
        '다른도착지', '031-9876-5432', '12345', '인천시 연수구 송도대로 321', '4층', '접수팀', '최도착',
        '상품', '포장', '5kg', '50x30x20cm',
        '오토바이', '짐받이', '2.5t', '탑차', '선불', '직배', '급송', '편도',
        '아니오', '', '', '예', '아니오', '급송으로 처리해주세요'
      ]
    ]
    
    const template = [
      headers.join('\t'), // 헤더 (탭으로 구분)
      ...sampleData.map(row => row.join('\t')) // 데이터 (탭으로 구분)
    ].join('\n')
    
    return template
  }, [currentUserId])

  // 🔥 텍스트 데이터 처리
  const processTextData = useCallback(() => {
    if (!textInput.trim()) {
      toast({
        title: "입력 오류",
        description: "텍스트 데이터를 입력해주세요.",
        variant: "destructive"
      })
      return
    }
    
    setIsProcessing(true)
    
    try {
      console.log('🔍 === 텍스트 데이터 처리 시작 ===')
      
      // 텍스트 파싱
      const parsedRows = parseTextData(textInput)
      
      if (parsedRows.length === 0) {
        throw new Error('유효한 데이터가 없습니다. 형식을 확인해주세요.')
      }
      
      // 검증 실행
      const errors: ValidationError[] = []
      parsedRows.forEach((_, index) => {
        const rowErrors = validateRowData(parsedRows, index)
        errors.push(...rowErrors)
      })
      
      setValidationErrors(errors)
      
      if (errors.length === 0) {
        // 데이터 파싱
        const parsed = parseExcelData(parsedRows)
        setTextParsedData(parsed)
        setParsedData(parsed)
        setShowPreview(true)
        
        toast({
          title: "텍스트 처리 성공",
          description: `${parsedRows.length}건의 주문 데이터를 성공적으로 읽었습니다.`
        })
      } else {
        toast({
          title: "데이터 검증 실패",
          description: `${errors.length}개의 오류가 발견되었습니다.`,
          variant: "destructive"
        })
      }
      
    } catch (error) {
      console.error('텍스트 처리 오류:', error)
      toast({
        title: "텍스트 처리 실패",
        description: error instanceof Error ? error.message : '텍스트를 처리하는 중 오류가 발생했습니다.',
        variant: "destructive"
      })
    } finally {
      setIsProcessing(false)
    }
  }, [textInput, parseTextData, toast])

  // 🔥 서식 무시하고 실제 데이터만 추출하는 함수
  const extractRealData = useCallback((worksheet: any): ExcelRowData[] => {
    // 실제 사용된 범위 확인
    const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1')
    console.log('🔍 엑셀 시트 범위:', range)
    
    // 헤더 행 추출 (첫 번째 행)
    const headers: string[] = []
    for (let col = range.s.c; col <= range.e.c; col++) {
      const cellAddress = XLSX.utils.encode_cell({ r: 0, c: col })
      const cell = worksheet[cellAddress]
      if (cell && cell.v) {
        headers.push(String(cell.v).trim())
      } else {
        headers.push('')
      }
    }
    
    console.log('📋 헤더:', headers)
    
    // 데이터 행들 추출 (두 번째 행부터)
    const dataRows: ExcelRowData[] = []
    
    for (let row = 1; row <= range.e.r; row++) {
      const rowData: any = {}
      let hasAnyData = false
      
      // 각 컬럼별로 데이터 추출
      for (let col = range.s.c; col <= range.e.c; col++) {
        const cellAddress = XLSX.utils.encode_cell({ r: row, c: col })
        const cell = worksheet[cellAddress]
        const header = headers[col - range.s.c]
        
        if (header) {
          if (cell && cell.v !== undefined && cell.v !== null) {
            // 실제 값이 있는 경우
            let value = String(cell.v).trim()
            rowData[header] = value
            if (value !== '') {
              hasAnyData = true
            }
          } else {
            // 빈 셀
            rowData[header] = ''
          }
        }
      }
      
      // 🎯 인터넷아이디가 비어있으면 현재 사용자 ID 사용
      if (!rowData.인터넷아이디 && currentUserId) {
        rowData.인터넷아이디 = currentUserId
        hasAnyData = true
      }
      
      console.log(`📝 ${row + 1}행 데이터:`, rowData, `유효 데이터 존재: ${hasAnyData}`)
      
      // 실제 데이터가 있는 행만 추가
      if (hasAnyData) {
        dataRows.push(rowData as ExcelRowData)
      }
    }
    
    return dataRows
  }, [currentUserId])

  // 🔥 더 정확한 빈 행 검증
  const isReallyEmptyRow = useCallback((row: ExcelRowData): boolean => {
    const allValues = Object.values(row)
    const hasRealData = allValues.some(value => {
      if (typeof value === 'string') {
        const trimmed = value.trim()
        // 실제 의미있는 데이터가 있는지 확인
        return trimmed !== '' && trimmed !== 'undefined' && trimmed !== 'null'
      }
      return value !== null && value !== undefined
    })
    
    return !hasRealData
  }, [])

  // 🔥 핵심 데이터 존재 여부 확인
  const hasEssentialData = useCallback((row: ExcelRowData): boolean => {
    // 가장 중요한 필드들만 체크
    const essentialFields = [
      toString(row.의뢰자명),
      toString(row.물품명)
    ]
    
    const validCount = essentialFields.filter(field => 
      field && field.trim() !== '' && field.trim() !== 'undefined'
    ).length
    
    return validCount >= 1 // 최소 1개 이상의 핵심 데이터가 있어야 함
  }, [toString])

  // 🔥 날짜 형식 검증 개선
  const validateDateFormat = useCallback((dateString: string): boolean => {
    if (!dateString || dateString.trim() === '') return true // 빈 값은 허용
    
    const cleanDate = dateString.trim()
    console.log('🔍 날짜 검증:', cleanDate)
    
    // 다양한 날짜 형식 허용: YYYY-MM-DD, YYYY/MM/DD, YYYY.MM.DD
    const dateFormats = [
      /^\d{4}-\d{1,2}-\d{1,2}$/, // YYYY-MM-DD
      /^\d{4}\/\d{1,2}\/\d{1,2}$/, // YYYY/MM/DD  
      /^\d{4}\.\d{1,2}\.\d{1,2}$/ // YYYY.MM.DD
    ]
    
    const hasValidFormat = dateFormats.some(regex => regex.test(cleanDate))
    
    if (!hasValidFormat) {
      console.log('❌ 날짜 형식 불일치:', cleanDate)
      return false
    }
    
    // 실제 날짜 유효성 검증
    try {
      const normalizedDate = cleanDate.replace(/[/.]/g, '-')
      const [year, month, day] = normalizedDate.split('-').map(Number)
      
      // 연도, 월, 일 범위 체크
      if (year < 1900 || year > 2100) return false
      if (month < 1 || month > 12) return false
      if (day < 1 || day > 31) return false
      
      const dateObj = new Date(year, month - 1, day)
      const isValidDate = dateObj.getFullYear() === year && 
                         dateObj.getMonth() === month - 1 && 
                         dateObj.getDate() === day
      
      console.log('✅ 날짜 검증 결과:', cleanDate, '→', isValidDate)
      return isValidDate
    } catch (error) {
      console.log('❌ 날짜 파싱 오류:', cleanDate, error)
      return false
    }
  }, [])

  // 🔥 연락처 검증 더 유연하게 수정
  const validatePhoneNumber = useCallback((phone: string): boolean => {
    if (!phone || phone.trim() === '') return true // 빈 값은 허용
    
    const cleanPhone = phone.replace(/[\s\-\(\)\+]/g, '') // 모든 특수문자 제거
    
    console.log('🔍 연락처 검증:', phone, '→', cleanPhone)
    
    // 숫자만 남았는지 확인하고, 9-12자리 허용 (더 유연하게)
    const phoneRegex = /^\d{9,12}$/
    const isValid = phoneRegex.test(cleanPhone)
    
    console.log('📞 연락처 검증 결과:', isValid)
    return isValid
  }, [])

  // 🔥 엑셀 데이터 파싱 함수 - 🎯 userId 추가
  const parseExcelData = useCallback((data: ExcelRowData[]): ParsedExcelData => {
    // 한글 값을 코드로 변환하는 매핑
    const valueMapping = {
      물품종류: { '일반': '1', '포장': '2', '서류': '3', '기타': '4' },
      배송수단: { '오토바이': '1', '다마스': '2', '라보': '3', '1톤': '4', '2.5톤': '5' },
      배송옵션: { '기본': '', '짐받이': 'carrier' },
      결제방법: { '선불': '1', '착불': '2' },
      배송방법: { '직배': '1', '혼재': '2' },
      일반급송: { '일반': '1', '급송': '2', '긴급': '3' },
      배송선택: { '편도': '1', '왕복': '2', '경유': '3' },
      예약여부: { '예': 'Y', '아니오': 'N' },
      취급주의: { '예': 'Y', '아니오': 'N' },
      직접수령: { '예': 'Y', '아니오': 'N' }
    }

    // 값 변환 함수
    const convertValue = (value: any, fieldType: keyof typeof valueMapping): string => {
      const strValue = toString(value)
      const mapping = valueMapping[fieldType]
      return mapping[strValue as keyof typeof mapping] || strValue
    }

    // 중복 제거를 위한 Map 사용
    const senderMap = new Map<string, AddressInfo>()
    const receiverMap = new Map<string, AddressInfo>()

    let clientInfo: ClientInfo = {
      name: '',
      phone: '',
      deptName: '',
      chargeName: ''
    }

    // 🎯 사용자 ID 추출 (첫 번째 행에서)
    let userId = currentUserId
    if (data.length > 0 && data[0].인터넷아이디) {
      userId = toString(data[0].인터넷아이디)
    }

    const orderDetails: ParsedExcelData['orderDetails'] = []

    data.forEach((row, index) => {
      // 의뢰자 정보 (첫 번째 행의 정보 사용)
      if (index === 0) {
        clientInfo = {
          name: toString(row.의뢰자명),
          phone: toString(row.의뢰자연락처),
          deptName: toString(row.의뢰자부서),
          chargeName: toString(row.의뢰자담당자)
        }
      }

      // 출발지 정보
      const senderKey = `${toString(row.출발지명)}-${toString(row.출발지주소)}`
      if (!senderMap.has(senderKey)) {
        senderMap.set(senderKey, {
          id: `sender-${senderMap.size + 1}`,
          name: toString(row.출발지명),
          phone: toString(row.출발지연락처),
          postcode: toString(row.출발지우편번호),
          address: toString(row.출발지주소),
          detailAddress: toString(row.출발지상세주소),
          deptName: toString(row.출발지부서),
          chargeName: toString(row.출발지담당자)
        })
      }

      // 도착지 정보
      const receiverKey = `${toString(row.도착지명)}-${toString(row.도착지주소)}`
      if (!receiverMap.has(receiverKey)) {
        receiverMap.set(receiverKey, {
          id: `receiver-${receiverMap.size + 1}`,
          name: toString(row.도착지명),
          phone: toString(row.도착지연락처),
          postcode: toString(row.도착지우편번호),
          address: toString(row.도착지주소),
          detailAddress: toString(row.도착지상세주소),
          deptName: toString(row.도착지부서),
          chargeName: toString(row.도착지담당자)
        })
      }

      // 주문 상세 정보 (한글 값을 코드로 변환)
      const senderId = senderMap.get(senderKey)?.id || ''
      const receiverId = receiverMap.get(receiverKey)?.id || ''

      orderDetails.push({
        senderId,
        receiverId,
        itemDelivery: {
          itemName: toString(row.물품명),
          itemType: convertValue(row.물품종류, '물품종류') || '3',
          itemWeight: toString(row.물품중량),
          itemSize: toString(row.물품크기),
          deliveryType: convertValue(row.배송수단, '배송수단') || '1',
          deliveryOption: convertValue(row.배송옵션, '배송옵션'),
          tonnage: toString(row.톤수) || '1t',
          carKind: toString(row.차종),
          paymentMethod: convertValue(row.결제방법, '결제방법') || '1',
          deliveryMethod: convertValue(row.배송방법, '배송방법') || '1',
          speedType: convertValue(row.일반급송, '일반급송') || '1',
          tripType: convertValue(row.배송선택, '배송선택') || '1',
          sfast: '1', // 기본값: '1' - 일반
          isReservation: convertValue(row.예약여부, '예약여부') === 'Y',
          reservationDate: toString(row.예약날짜),
          reservationTime: toTimeString(row.예약시간),
          handleWithCare: convertValue(row.취급주의, '취급주의') === 'Y',
          directReceipt: convertValue(row.직접수령, '직접수령') === 'Y',
          memo: toString(row.물품명),
          additionalMemo: toString(row.추가요청사항)
        }
      })
    })

    return {
      userId, // 🎯 사용자 ID 포함
      clientInfo,
      senderList: Array.from(senderMap.values()),
      receiverList: Array.from(receiverMap.values()),
      orderDetails
    }
  }, [toString, toTimeString, currentUserId])

  // 🎯 엑셀 템플릿 다운로드 (인터넷아이디 필드 추가)
  const downloadTemplate = useCallback(() => {
    const templateData = [
      {
        인터넷아이디: currentUserId || 'user123', // 🎯 맨 앞에 추가
        의뢰자명: '홍길동',
        의뢰자연락처: '010-1234-5678',
        의뢰자부서: '영업부',
        의뢰자담당자: '홍길동',
        출발지명: '출발지회사명',
        출발지연락처: '02-1234-5678',
        출발지우편번호: '12345',
        출발지주소: '서울시 강남구 테헤란로 123',
        출발지상세주소: '1층',
        출발지부서: '물류팀',
        출발지담당자: '김출발',
        도착지명: '도착지회사명',
        도착지연락처: '031-1234-5678',
        도착지우편번호: '54321',
        도착지주소: '경기도 성남시 분당구 판교로 456',
        도착지상세주소: '2층',
        도착지부서: '수령팀',
        도착지담당자: '박도착',
        물품명: '서류',
        물품종류: '일반',
        물품중량: '1kg',
        물품크기: '30x20x10cm',
        배송수단: '오토바이',
        배송옵션: '기본',
        톤수: '1t',
        차종: '카고',
        결제방법: '선불',
        배송방법: '직배',
        일반급송: '일반',
        배송선택: '편도',
        예약여부: '예',
        예약날짜: '2025-01-15',
        예약시간: '14:30',
        취급주의: '아니오',
        직접수령: '아니오',
        추가요청사항: '조심히 배송해주세요'
      },
      {
        인터넷아이디: currentUserId || 'user123', // 🎯 맨 앞에 추가
        의뢰자명: '홍길동',
        의뢰자연락처: '010-1234-5678',
        의뢰자부서: '영업부',
        의뢰자담당자: '홍길동',
        출발지명: '다른출발지',
        출발지연락처: '02-9876-5432',
        출발지우편번호: '54321',
        출발지주소: '서울시 서초구 서초대로 789',
        출발지상세주소: '3층',
        출발지부서: '배송팀',
        출발지담당자: '이출발',
        도착지명: '다른도착지',
        도착지연락처: '031-9876-5432',
        도착지우편번호: '12345',
        도착지주소: '인천시 연수구 송도대로 321',
        도착지상세주소: '4층',
        도착지부서: '접수팀',
        도착지담당자: '최도착',
        물품명: '상품',
        물품종류: '포장',
        물품중량: '5kg',
        물품크기: '50x30x20cm',
        배송수단: '오토바이',
        배송옵션: '짐받이',
        톤수: '2.5t',
        차종: '탑차',
        결제방법: '선불',
        배송방법: '직배',
        일반급송: '급송',
        배송선택: '편도',
        예약여부: '아니오',
        예약날짜: '',
        예약시간: '',
        취급주의: '예',
        직접수령: '아니오',
        추가요청사항: '급송으로 처리해주세요'
      }
    ]

    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.json_to_sheet(templateData)

    // 🎯 컬럼 너비 설정 (인터넷아이디 컬럼 추가)
    const colWidths = [
      { wch: 12 }, // 인터넷아이디
      { wch: 12 }, { wch: 15 }, { wch: 10 }, { wch: 10 }, // 의뢰자 정보
      { wch: 15 }, { wch: 15 }, { wch: 10 }, { wch: 30 },
      { wch: 15 }, { wch: 10 }, { wch: 10 }, // 출발지 정보
      { wch: 15 }, { wch: 15 }, { wch: 10 }, { wch: 30 },
      { wch: 15 }, { wch: 10 }, { wch: 10 }, // 도착지 정보
      { wch: 15 }, { wch: 8 }, { wch: 10 }, { wch: 15 }, // 물품 정보
      { wch: 8 }, { wch: 10 }, { wch: 8 }, { wch: 10 }, // 배송 정보
      { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, // 기타 정보
      { wch: 8 }, { wch: 12 }, { wch: 12 }, { wch: 8 }, { wch: 8 }, { wch: 20 } // 예약 및 기타
    ]
    ws['!cols'] = colWidths

    // 드롭다운 옵션을 같은 시트 하단에 배치 (숨김 처리)
    const dropdownOptions = {
      물품종류: ['일반', '포장', '서류', '기타'],
      배송수단: ['오토바이', '다마스', '라보', '1톤', '2.5톤'],
      배송옵션: ['기본', '짐받이'],
      톤수: ['1t', '1.4t', '2.5t', '3.5t', '5t', '8t', '11t', '15t', '18t', '25t'],
      차종: ['카고', '탑차', '윙바디', '리프트', '크레인', '냉동', '냉장'],
      결제방법: ['선불', '착불'],
      배송방법: ['직배', '혼재'],
      일반급송: ['일반', '급송', '긴급'],
      배송선택: ['편도', '왕복', '경유'],
      예약여부: ['예', '아니오'],
      취급주의: ['예', '아니오'],
      직접수령: ['예', '아니오']
    }

    // 드롭다운 옵션을 시트 하단(50행부터)에 배치
    const startRow = 50
    Object.entries(dropdownOptions).forEach(([key, values], colIndex) => {
      // 헤더 행
      const headerCell = XLSX.utils.encode_cell({ r: startRow, c: colIndex })
      ws[headerCell] = { t: 's', v: key }
      
      // 옵션 값들
      values.forEach((value, rowIndex) => {
        const cell = XLSX.utils.encode_cell({ r: startRow + 1 + rowIndex, c: colIndex })
        ws[cell] = { t: 's', v: value }
      })
    })

    // 데이터 검증 설정
    const dataValidations: DataValidation[] = []
    
    // 컬럼 매핑 (헤더 기준으로 찾기)
    const headers = Object.keys(templateData[0])
    const validationFields = {
      '물품종류': dropdownOptions.물품종류,
      '배송수단': dropdownOptions.배송수단,
      '배송옵션': dropdownOptions.배송옵션,
      '톤수': dropdownOptions.톤수,
      '차종': dropdownOptions.차종,
      '결제방법': dropdownOptions.결제방법,
      '배송방법': dropdownOptions.배송방법,
      '일반급송': dropdownOptions.일반급송,
      '배송선택': dropdownOptions.배송선택,
      '예약여부': dropdownOptions.예약여부,
      '취급주의': dropdownOptions.취급주의,
      '직접수령': dropdownOptions.직접수령
    }

    Object.entries(validationFields).forEach(([fieldName, options]) => {
      const colIndex = headers.indexOf(fieldName)
      if (colIndex !== -1) {
        const optionsColIndex = Object.keys(dropdownOptions).indexOf(fieldName)
        const range = `${XLSX.utils.encode_col(colIndex)}2:${XLSX.utils.encode_col(colIndex)}1000`
        const optionRange = `$${XLSX.utils.encode_col(optionsColIndex)}$${startRow + 2}:$${XLSX.utils.encode_col(optionsColIndex)}$${startRow + 1 + options.length}`
        
        dataValidations.push({
          sqref: range,
          type: 'list',
          allowBlank: true,
          showInputMessage: true,
          showErrorMessage: true,
          errorTitle: '입력 오류',
          error: `${fieldName}은(는) 목록에서 선택해야 합니다.`,
          promptTitle: `${fieldName} 선택`,
          prompt: `드롭다운에서 ${fieldName}을(를) 선택하세요.`,
          formula1: optionRange
        })
      }
    })

    // 워크시트에 데이터 검증 적용
    if (dataValidations.length > 0) {
      ws['!dataValidation'] = dataValidations
    }

    // 시트 범위 확장 (드롭다운 옵션 포함)
    const maxRow = Math.max(startRow + Math.max(...Object.values(dropdownOptions).map(arr => arr.length)) + 1, 2)
    const maxCol = Math.max(headers.length - 1, Object.keys(dropdownOptions).length - 1)
    ws['!ref'] = `A1:${XLSX.utils.encode_col(maxCol)}${maxRow}`

    // 드롭다운 옵션 행 숨김 처리
    ws['!rows'] = []
    for (let i = 0; i <= maxRow; i++) {
      if (i >= startRow) {
        ws['!rows'][i] = { hidden: true }
      }
    }

    XLSX.utils.book_append_sheet(wb, ws, '대량접수템플릿')
    XLSX.writeFile(wb, '대량접수_템플릿_드롭다운.xlsx')

    toast({
      title: "템플릿 다운로드 완료",
      description: "인터넷아이디가 포함된 템플릿이 다운로드되었습니다."
    })
  }, [toast, currentUserId])

  // 파일 검증
  const validateFile = useCallback((file: File): boolean => {
    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel'
    ]
    
    if (!validTypes.includes(file.type)) {
      toast({
        title: "파일 형식 오류",
        description: "Excel 파일(.xlsx, .xls)만 업로드 가능합니다.",
        variant: "destructive"
      })
      return false
    }
    
    if (file.size > 10 * 1024 * 1024) { // 10MB 제한
      toast({
        title: "파일 크기 오류",
        description: "파일 크기는 10MB를 초과할 수 없습니다.",
        variant: "destructive"
      })
      return false
    }
    
    return true
  }, [toast])

  // 🔥 데이터 검증 함수 - 🎯 인터넷아이디 검증 추가
  const validateRowData = useCallback((data: ExcelRowData[], rowIndex: number): ValidationError[] => {
    const errors: ValidationError[] = []
    const row = data[rowIndex]
    
    console.log(`\n🔍 ${rowIndex + 1}행 검증 시작:`, {
      인터넷아이디: `"${toString(row.인터넷아이디)}"`, // 🎯 추가
      의뢰자명: `"${toString(row.의뢰자명)}"`,
      출발지명: `"${toString(row.출발지명)}"`,
      도착지명: `"${toString(row.도착지명)}"`, 
      물품명: `"${toString(row.물품명)}"`,
      예약날짜: `"${toString(row.예약날짜)}"`
    })
    
    // 🔥 빈 행 체크 - 이미 필터링되었지만 재확인
    if (isReallyEmptyRow(row) || !hasEssentialData(row)) {
      console.log(`⚠️ ${rowIndex + 1}행: 빈 행이거나 유효하지 않은 데이터로 판단됨`)
      return errors
    }

    // 🎯 인터넷아이디 검증 추가
    if (!toString(row.인터넷아이디)) {
      errors.push({ row: rowIndex + 2, field: '인터넷아이디', message: '인터넷아이디는 필수입니다' })
    }

    // 필수 필드 검증
    if (!toString(row.의뢰자명)) {
      errors.push({ row: rowIndex + 2, field: '의뢰자명', message: '의뢰자명은 필수입니다' })
    }
    if (!toString(row.의뢰자연락처)) {
      errors.push({ row: rowIndex + 2, field: '의뢰자연락처', message: '의뢰자 연락처는 필수입니다' })
    }
    if (!toString(row.출발지명)) {
      errors.push({ row: rowIndex + 2, field: '출발지명', message: '출발지명은 필수입니다' })
    }
    if (!toString(row.출발지주소)) {
      errors.push({ row: rowIndex + 2, field: '출발지주소', message: '출발지 주소는 필수입니다' })
    }
    if (!toString(row.도착지명)) {
      errors.push({ row: rowIndex + 2, field: '도착지명', message: '도착지명은 필수입니다' })
    }
    if (!toString(row.도착지주소)) {
      errors.push({ row: rowIndex + 2, field: '도착지주소', message: '도착지 주소는 필수입니다' })
    }
    if (!toString(row.물품명)) {
      errors.push({ row: rowIndex + 2, field: '물품명', message: '물품명은 필수입니다' })
    }

    // 🔥 연락처 형식 검증 개선
    const clientPhone = toString(row.의뢰자연락처)
    const senderPhone = toString(row.출발지연락처)
    const receiverPhone = toString(row.도착지연락처)

    if (clientPhone && !validatePhoneNumber(clientPhone)) {
      console.log('❌ 의뢰자 연락처 오류:', clientPhone)
      errors.push({ row: rowIndex + 2, field: '의뢰자연락처', message: '올바른 연락처 형식이 아닙니다 (9-12자리 숫자)' })
    }
    if (senderPhone && !validatePhoneNumber(senderPhone)) {
      console.log('❌ 출발지 연락처 오류:', senderPhone)
      errors.push({ row: rowIndex + 2, field: '출발지연락처', message: '올바른 연락처 형식이 아닙니다 (9-12자리 숫자)' })
    }
    if (receiverPhone && !validatePhoneNumber(receiverPhone)) {
      console.log('❌ 도착지 연락처 오류:', receiverPhone)
      errors.push({ row: rowIndex + 2, field: '도착지연락처', message: '올바른 연락처 형식이 아닙니다 (9-12자리 숫자)' })
    }

    // 배송수단 검증
    const deliveryTypes = ['1', '2', '3', '4', '5', '오토바이', '다마스', '라보', '1톤', '2.5톤']
    const deliveryType = toString(row.배송수단)
    if (deliveryType && !deliveryTypes.includes(deliveryType)) {
      errors.push({ row: rowIndex + 2, field: '배송수단', message: '올바른 배송수단을 선택해주세요' })
    }

    // 트럭 배송 시 톤수, 차종 검증
    const isTruck = ['4', '5', '1톤', '2.5톤'].includes(deliveryType)
    if (isTruck) {
      if (!toString(row.톤수)) {
        errors.push({ row: rowIndex + 2, field: '톤수', message: '트럭 배송 시 톤수는 필수입니다' })
      }
      if (!toString(row.차종)) {
        errors.push({ row: rowIndex + 2, field: '차종', message: '트럭 배송 시 차종은 필수입니다' })
      }
    }

    // 🔥 예약 관련 검증 개선
    const reservationFlag = toString(row.예약여부).toUpperCase()
    if (reservationFlag === 'Y' || reservationFlag === '예') {
      const reservationDate = toString(row.예약날짜)
      const reservationTime = toTimeString(row.예약시간)

      console.log('🔍 예약 검증:', { reservationFlag, reservationDate, reservationTime })

      if (!reservationDate) {
        errors.push({ row: rowIndex + 2, field: '예약날짜', message: '예약 접수 시 예약날짜는 필수입니다' })
      } else {
        // 🔥 날짜 형식 검증 개선
        if (!validateDateFormat(reservationDate)) {
          errors.push({ row: rowIndex + 2, field: '예약날짜', message: '올바른 날짜 형식이 아닙니다 (YYYY-MM-DD)' })
        } else {
          // 미래 날짜 검증
          const today = new Date()
          today.setHours(0, 0, 0, 0)
          
          const normalizedDate = reservationDate.replace(/[/.]/g, '-')
          const inputDate = new Date(normalizedDate)
          inputDate.setHours(0, 0, 0, 0)
          
          if (inputDate < today) {
            errors.push({ row: rowIndex + 2, field: '예약날짜', message: '예약날짜는 오늘 이후여야 합니다' })
          }
        }
      }

      if (!reservationTime) {
        errors.push({ row: rowIndex + 2, field: '예약시간', message: '예약 접수 시 예약시간은 필수입니다' })
      } else {
        // 시간 형식 검증 (HH:MM)
        const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/
        if (!timeRegex.test(reservationTime)) {
          errors.push({ row: rowIndex + 2, field: '예약시간', message: '올바른 시간 형식이 아닙니다 (HH:MM)' })
        }
      }
    }

    console.log(`✅ ${rowIndex + 1}행 검증 완료: ${errors.length}개 오류`)
    return errors
  }, [toString, toTimeString, isReallyEmptyRow, hasEssentialData, validatePhoneNumber, validateDateFormat])

  // 🔥 서식 무시하고 데이터 처리하는 파일 함수
  const processFile = useCallback(async (file: File) => {
    if (!validateFile(file)) return

    setIsProcessing(true)
    setUploadedFile(file)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const workbook = XLSX.read(arrayBuffer, { 
        type: 'array',
        cellStyles: false, // 스타일 무시
        cellNF: false,     // 숫자 포맷 무시
        cellHTML: false,   // HTML 무시
        cellDates: false,  // 날짜 자동 변환 무시
        raw: false         // 모든 값을 문자열로
      })
      
      const worksheet = workbook.Sheets[workbook.SheetNames[0]]
      
      console.log('🔍 === 서식 무시하고 순수 데이터 추출 ===')
      
      // 🔥 서식 무시하고 실제 데이터만 추출
      const rawData = extractRealData(worksheet)
      
      console.log('📊 추출된 원본 데이터:', rawData.length, '행')
      rawData.forEach((row, index) => {
        console.log(`${index + 1}행:`, {
          인터넷아이디: `"${row.인터넷아이디}"`, // 🎯 추가
          의뢰자명: `"${row.의뢰자명}"`,
          출발지명: `"${row.출발지명}"`,
          도착지명: `"${row.도착지명}"`,
          물품명: `"${row.물품명}"`,
          예약날짜: `"${row.예약날짜}"`
        })
      })

      if (rawData.length === 0) {
        throw new Error('엑셀 파일에서 유효한 데이터를 찾을 수 없습니다.')
      }

      // 🔥 실제 데이터가 있는 행만 필터링
      const validData = rawData.filter((row, index) => {
        const isEmpty = isReallyEmptyRow(row)
        const hasData = hasEssentialData(row)
        
        console.log(`\n🔄 ${index + 1}행 필터링 검사:`)
        console.log(`  완전 빈 행: ${isEmpty}`)
        console.log(`  핵심 데이터 존재: ${hasData}`)
        console.log(`  최종 판정: ${!isEmpty && hasData ? '유지' : '제거'}`)
        
        return !isEmpty && hasData
      })

      console.log(`\n📈 최종 결과: ${rawData.length}행 → ${validData.length}행`)

      if (validData.length === 0) {
        throw new Error('유효한 주문 데이터가 없습니다. 의뢰자명과 물품명을 확인해주세요.')
      }

      // 검증 실행
      console.log('\n🔍 === 데이터 검증 시작 ===')
      const errors: ValidationError[] = []
      
      validData.forEach((row, index) => {
        console.log(`\n검증 대상: ${index + 1}행`)
        console.log('데이터:', {
          인터넷아이디: `"${toString(row.인터넷아이디)}"`, // 🎯 추가
          의뢰자명: `"${toString(row.의뢰자명)}"`,
          의뢰자연락처: `"${toString(row.의뢰자연락처)}"`,
          출발지명: `"${toString(row.출발지명)}"`,
          도착지명: `"${toString(row.도착지명)}"`,
          물품명: `"${toString(row.물품명)}"`
        })
        
        const rowErrors = validateRowData(validData, index)
        if (rowErrors.length > 0) {
          console.log(`❌ 오류 ${rowErrors.length}개:`, rowErrors.map(e => `${e.field}: ${e.message}`))
        } else {
          console.log(`✅ 검증 통과`)
        }
        errors.push(...rowErrors)
      })

      setValidationErrors(errors)

      if (errors.length === 0) {
        const parsed = parseExcelData(validData)
        setParsedData(parsed)
        setShowPreview(true)

        toast({
          title: "파일 업로드 성공",
          description: `${validData.length}건의 주문 데이터를 성공적으로 읽었습니다.`
        })
      } else {
        console.log('\n❌ 최종 검증 오류:', errors)
        toast({
          title: "데이터 검증 실패",
          description: `${errors.length}개의 오류가 발견되었습니다. 콘솔에서 상세 내용을 확인하세요.`,
          variant: "destructive"
        })
      }

    } catch (error) {
      console.error('🚨 파일 처리 오류:', error)
      toast({
        title: "파일 처리 실패",
        description: error instanceof Error ? error.message : '파일을 처리하는 중 오류가 발생했습니다.',
        variant: "destructive"
      })
    } finally {
      setIsProcessing(false)
    }
  }, [validateFile, validateRowData, parseExcelData, toast, extractRealData, isReallyEmptyRow, hasEssentialData, toString])

  // 드래그 앤 드롭 핸들러
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    
    const files = Array.from(e.dataTransfer.files)
    if (files.length > 0) {
      processFile(files[0])
    }
  }, [processFile])

  // 파일 선택 핸들러
  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      processFile(files[0])
    }
  }, [processFile])

  // 데이터 적용
  const applyData = useCallback(() => {
    if (parsedData) {
      onDataParsed(parsedData)
      toast({
        title: "데이터 적용 완료",
        description: "대량 데이터가 접수 폼에 적용되었습니다."
      })
    }
  }, [parsedData, onDataParsed, toast])

  // 🔥 초기화 함수 수정 (텍스트 입력 포함)
  const resetUpload = useCallback(() => {
    setUploadedFile(null)
    setParsedData(null)
    setTextParsedData(null)
    setValidationErrors([])
    setShowPreview(false)
    setTextInput('') // 텍스트 입력 초기화
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [])

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-hidden flex flex-col">
        {/* 헤더 */}
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex items-center">
            <FileSpreadsheet className="h-6 w-6 text-[#ff7b6b] mr-3" />
            <h2 className="text-xl font-semibold text-gray-900">대량 업로드</h2>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* 내용 */}
        <div className="flex-1 overflow-y-auto p-6">
          {!showPreview ? (
            <div className="space-y-6">
              {/* 🔥 탭 네비게이션 */}
              <div className="border-b border-gray-200">
                <nav className="-mb-px flex space-x-8">
                  <button
                    onClick={() => setActiveTab('excel')}
                    className={`py-2 px-1 border-b-2 font-medium text-sm ${
                      activeTab === 'excel'
                        ? 'border-[#ff7b6b] text-[#ff7b6b]'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    <FileSpreadsheet className="h-4 w-4 inline mr-2" />
                    엑셀 양식
                  </button>
                  <button
                    onClick={() => setActiveTab('text')}
                    className={`py-2 px-1 border-b-2 font-medium text-sm ${
                      activeTab === 'text'
                        ? 'border-[#ff7b6b] text-[#ff7b6b]'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    <Upload className="h-4 w-4 inline mr-2" />
                    텍스트 직접 입력
                  </button>
                </nav>
              </div>

              {/* 🔥 엑셀 업로드 탭 */}
              {activeTab === 'excel' && (
                <>
                  {/* 템플릿 다운로드 */}
                  <div className="bg-blue-50 rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-medium text-blue-900">엑셀 템플릿 다운로드</h3>
                        <p className="text-sm text-blue-700 mt-1">
                          인터넷아이디가 포함된 템플릿을 다운로드하세요
                        </p>
                      </div>
                      <Button
                        onClick={downloadTemplate}
                        variant="outline"
                        className="bg-white border-blue-300 text-blue-700 hover:bg-blue-50"
                      >
                        <Download className="h-4 w-4 mr-2" />
                        템플릿 다운로드
                      </Button>
                    </div>
                  </div>

                  {/* 파일 업로드 영역 */}
                  <div
                    className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors
                      ${isDragging 
                        ? 'border-[#ff7b6b] bg-red-50' 
                        : 'border-gray-300 hover:border-gray-400'
                      }`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                  >
                    <FileSpreadsheet className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">
                      엑셀 파일을 업로드하세요
                    </h3>
                    <p className="text-gray-600 mb-4">
                      파일을 드래그 앤 드롭하거나 클릭하여 선택하세요
                    </p>
                    <Button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isProcessing}
                      className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white"
                    >
                      {isProcessing ? (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                          처리 중...
                        </>
                      ) : (
                        <>
                          <Upload className="h-4 w-4 mr-2" />
                          파일 선택
                        </>
                      )}
                    </Button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                  </div>
                </>
              )}

              {/* 🔥 텍스트 입력 탭 */}
              {activeTab === 'text' && (
                <>
                  {/* 텍스트 템플릿 */}
                  <div className="bg-green-50 rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-green-700 mt-1">
                          엑셀템플릿을 다운로드 받으시고, 내용 수정 후 붙여넣어 주세요.
                          <br />
                          <strong>인터넷아이디가 맨 앞 컬럼에 포함되어야 합니다.</strong>
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 텍스트 입력 영역 */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-gray-900">
                        대량 데이터 입력
                      </label>
                      <div className="text-xs text-gray-500">
                        탭으로 구분하거나 쉼표로 구분 (CSV 형식)
                      </div>
                    </div>
                    
                    <textarea
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder={`데이터만 입력하세요. 인터넷아이디가 첫 번째 컬럼이어야 합니다.

예시 (탭으로 구분):
${currentUserId || 'user123'}	홍길동	010-1234-5678	영업부	홍길동	출발지회사명	02-1234-5678	12345	서울시 강남구 테헤란로 123	1층	물류팀	김출발	도착지회사명	031-1234-5678	54321	경기도 성남시 분당구 판교로 456	2층	수령팀	박도착	서류	일반	1kg	30x20x10cm	오토바이	기본	1t	카고	선불	직배	일반	편도	예	2025-01-15	14:30	아니오	아니오	조심히 배송해주세요

양식으로 엑셀에서 복사해서 붙여넣기 하세요!`}
                      className="w-full h-64 p-3 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-[#ff7b6b] focus:border-transparent"
                    />
                    
                    <div className="flex justify-between items-center text-xs text-gray-500">
                      <div>
                        💡 엑셀에서 데이터를 선택하고 Ctrl+C → 여기에 Ctrl+V로 붙여넣기 가능
                      </div>
                      <div>
                        {textInput.split('\n').filter(line => line.trim()).length}행 입력됨
                      </div>
                    </div>
                    
                    <Button
                      onClick={processTextData}
                      disabled={!textInput.trim() || isProcessing}
                      className="w-full bg-[#ff7b6b] hover:bg-[#e56a5a] text-white"
                    >
                      {isProcessing ? (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                          처리 중...
                        </>
                      ) : (
                        <>
                          <CheckCircle className="h-4 w-4 mr-2" />
                          텍스트 데이터 처리
                        </>
                      )}
                    </Button>
                  </div>
                </>
              )}

              {/* 업로드된 파일 정보 (엑셀 탭에서만) */}
              {activeTab === 'excel' && uploadedFile && (
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <FileSpreadsheet className="h-5 w-5 text-green-600 mr-2" />
                      <div>
                        <div className="font-medium text-gray-900">{uploadedFile.name}</div>
                        <div className="text-sm text-gray-600">
                          {(uploadedFile.size / 1024 / 1024).toFixed(2)} MB
                        </div>
                      </div>
                    </div>
                    <Button
                      onClick={resetUpload}
                      variant="ghost"
                      size="sm"
                      className="text-gray-500 hover:text-gray-700"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}

              {/* 검증 오류 표시 */}
              {validationErrors.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <div className="flex items-center mb-3">
                    <AlertCircle className="h-5 w-5 text-red-600 mr-2" />
                    <h4 className="font-medium text-red-900">
                      데이터 검증 오류 ({validationErrors.length}개)
                    </h4>
                  </div>
                  <div className="max-h-40 overflow-y-auto">
                    <div className="space-y-1">
                      {validationErrors.map((error, index) => (
                        <div key={index} className="text-sm text-red-700">
                          <strong>{error.row}행 {error.field}:</strong> {error.message}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* 데이터 미리보기 */
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">데이터 미리보기</h3>
                <Button
                  onClick={() => setShowPreview(false)}
                  variant="outline"
                  size="sm"
                >
                  <Eye className="h-4 w-4 mr-2" />
                  다시 업로드
                </Button>
              </div>

              {parsedData && (
                <div className="space-y-4">
                  {/* 🎯 사용자 ID 표시 */}
                  {parsedData.userId && (
                    <div className="bg-purple-50 rounded-lg p-4">
                      <h4 className="font-medium text-purple-900 mb-2">사용자 정보</h4>
                      <div className="text-sm">
                        <span className="text-purple-600">인터넷아이디:</span>
                        <span className="ml-2 font-medium text-purple-900">{parsedData.userId}</span>
                      </div>
                    </div>
                  )}

                  {/* 요약 정보 */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="bg-blue-50 rounded-lg p-4 text-center">
                      <div className="text-2xl font-bold text-blue-900">1</div>
                      <div className="text-sm text-blue-700">의뢰자</div>
                    </div>
                    <div className="bg-green-50 rounded-lg p-4 text-center">
                      <div className="text-2xl font-bold text-green-900">
                        {parsedData.senderList.length}
                      </div>
                      <div className="text-sm text-green-700">출발지</div>
                    </div>
                    <div className="bg-red-50 rounded-lg p-4 text-center">
                      <div className="text-2xl font-bold text-red-900">
                        {parsedData.receiverList.length}
                      </div>
                      <div className="text-sm text-red-700">도착지</div>
                    </div>
                    <div className="bg-orange-50 rounded-lg p-4 text-center">
                      <div className="text-2xl font-bold text-orange-900">
                        {parsedData.orderDetails.length}
                      </div>
                      <div className="text-sm text-orange-700">주문</div>
                    </div>
                  </div>

                  {/* 의뢰자 정보 */}
                  <div className="bg-gray-50 rounded-lg p-4">
                    <h4 className="font-medium text-gray-900 mb-2">의뢰자 정보</h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                      <div>
                        <span className="text-gray-600">이름:</span>
                        <span className="ml-2 font-medium">{parsedData.clientInfo.name}</span>
                      </div>
                      <div>
                        <span className="text-gray-600">연락처:</span>
                        <span className="ml-2 font-medium">{parsedData.clientInfo.phone}</span>
                      </div>
                      <div>
                        <span className="text-gray-600">부서:</span>
                        <span className="ml-2 font-medium">{parsedData.clientInfo.deptName}</span>
                      </div>
                      <div>
                        <span className="text-gray-600">담당자:</span>
                        <span className="ml-2 font-medium">{parsedData.clientInfo.chargeName}</span>
                      </div>
                    </div>
                  </div>

                  {/* 주문 목록 미리보기 (처음 3개만) */}
                  <div className="bg-gray-50 rounded-lg p-4">
                    <h4 className="font-medium text-gray-900 mb-3">
                      주문 목록 미리보기 
                      <Badge variant="secondary" className="ml-2">
                        총 {parsedData.orderDetails.length}건
                      </Badge>
                    </h4>
                    <div className="space-y-2">
                      {parsedData.orderDetails.slice(0, 3).map((order, index) => {
                        const sender = parsedData.senderList.find(s => s.id === order.senderId)
                        const receiver = parsedData.receiverList.find(r => r.id === order.receiverId)
                        
                        return (
                          <div key={index} className="bg-white rounded p-3 text-sm">
                            <div className="flex items-center justify-between">
                              <div className="font-medium">
                                {sender?.name} → {receiver?.name}
                              </div>
                              <div className="flex gap-2">
                                <Badge variant="outline">
                                  {order.itemDelivery.itemName}
                                </Badge>
                                {order.itemDelivery.isReservation && (
                                  <Badge variant="secondary" className="bg-blue-100 text-blue-800 text-xs">
                                    예약: {order.itemDelivery.reservationDate} {order.itemDelivery.reservationTime}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        )
                      })}
                      {parsedData.orderDetails.length > 3 && (
                        <div className="text-center text-sm text-gray-500 py-2">
                          ... 및 {parsedData.orderDetails.length - 3}건 더
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 하단 버튼 */}
        <div className="border-t p-6 flex justify-end gap-3">
          <Button
            onClick={onClose}
            variant="outline"
            className="border-gray-300 text-gray-700 hover:bg-gray-50"
          >
            취소
          </Button>
          {showPreview && parsedData && validationErrors.length === 0 && (
            <Button
              onClick={applyData}
              className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white"
            >
              <CheckCircle className="h-4 w-4 mr-2" />
              데이터 적용
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}