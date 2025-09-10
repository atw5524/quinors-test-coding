import { useState, useCallback, useMemo } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useCustomers, Customer } from '@/components/Order-quinors/hook/use-customers'
import { Search, Star, Building, Phone, MapPin, X, Heart, Users, Check, ChevronRight, ChevronDown, ArrowLeft, User, Grid, List, Package } from 'lucide-react'

// 담당자 정보 타입
interface ContactPerson {
  id: string
  name: string
  phone: string
  deptName: string
  isMain: boolean
  customer: Customer
}

// 회사 그룹 타입
interface CompanyGroup {
  companyName: string
  contacts: ContactPerson[]
  isFavorite: boolean
  location?: string
}

interface CustomerSelectorProps {
  isOpen: boolean
  onClose: () => void
  onSelect: (customers: Customer[]) => void
  title?: string
  description?: string
  multiSelect?: boolean
  selectorType?: 'client' | 'sender' | 'receiver' | 'bulk'
  showBulkOption?: boolean // 대량접수 탭 표시 여부
}

type ViewMode = 'grid' | 'list'
type SelectionStep = 'company' | 'contact' | 'bulk'
type SelectionMode = 'normal' | 'bulk' // 선택 모드 타입 추가

export function CustomerSelector({ 
  isOpen, 
  onClose, 
  onSelect, 
  title = "거래처 선택", 
  description = "사용할 거래처를 선택하세요",
  multiSelect = false,
  selectorType = 'client',
  showBulkOption = true // 기본값으로 대량접수 옵션 표시
}: CustomerSelectorProps) {
  const {
    filteredCustomers,
    isLoading,
    searchTerm,
    setSearchTerm,
    showFavoritesOnly,
    setShowFavoritesOnly,
    toggleFavorite
  } = useCustomers()

  // 상태 관리
  const [selectionMode, setSelectionMode] = useState<SelectionMode>(selectorType === 'bulk' ? 'bulk' : 'normal') // 선택 모드 상태 추가
  const [selectionStep, setSelectionStep] = useState<SelectionStep>(selectorType === 'bulk' ? 'bulk' : 'company')
  const [selectedCompanies, setSelectedCompanies] = useState<Set<string>>(new Set())
  const [selectedContacts, setSelectedContacts] = useState<Map<string, ContactPerson>>(new Map())
  const [selectedContactsInCurrentCompany, setSelectedContactsInCurrentCompany] = useState<Set<string>>(new Set()) // 현재 회사 내 선택된 담당자들
  const [currentCompany, setCurrentCompany] = useState<CompanyGroup | null>(null)
  const [contactSearchTerm, setContactSearchTerm] = useState('')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  
  // 대량접수 전용 상태
  const [bulkSelectedContacts, setBulkSelectedContacts] = useState<Set<string>>(new Set())
  const [expandedCompanies, setExpandedCompanies] = useState<Set<string>>(new Set())

  // 선택 모드 변경 함수
  const handleModeChange = useCallback((mode: SelectionMode) => {
    setSelectionMode(mode)
    setSelectionStep(mode === 'bulk' ? 'bulk' : 'company')
    // 상태 초기화
    setSelectedCompanies(new Set())
    setSelectedContacts(new Map())
    setSelectedContactsInCurrentCompany(new Set())
    setCurrentCompany(null)
    setBulkSelectedContacts(new Set())
    setExpandedCompanies(new Set())
    setSearchTerm('')
    setContactSearchTerm('')
  }, [setSearchTerm])

  // 담당자 정보 생성
  const generateContactPersons = useCallback((customer: Customer): ContactPerson[] => {
    const contacts: ContactPerson[] = []
    
    // 기본 담당자
    if (customer.charge_name && customer.tel_no1) {
      contacts.push({
        id: `${customer.id}-main`,
        name: customer.charge_name,
        phone: customer.tel_no1,
        deptName: customer.dept_name || '',
        isMain: true,
        customer
      })
    }
    return contacts
  }, [])

  // 회사별 그룹화
  const companyGroups = useMemo(() => {
    const groups = new Map<string, CompanyGroup>()
    
    filteredCustomers.forEach(customer => {
      const companyName = customer.company_name
      
      if (!groups.has(companyName)) {
        groups.set(companyName, {
          companyName,
          contacts: [],
          isFavorite: customer.isFavorite || false,
          location: customer.location
        })
      }
      
      const group = groups.get(companyName)!
      const contacts = generateContactPersons(customer)
      group.contacts.push(...contacts)
      
      // 즐겨찾기 상태 업데이트 (하나라도 즐겨찾기면 회사도 즐겨찾기)
      if (customer.isFavorite) {
        group.isFavorite = true
      }
    })
    
    return Array.from(groups.values()).sort((a, b) => {
      // 즐겨찾기 우선 정렬
      if (a.isFavorite && !b.isFavorite) return -1
      if (!a.isFavorite && b.isFavorite) return 1
      return a.companyName.localeCompare(b.companyName)
    })
  }, [filteredCustomers, generateContactPersons])

  // 검색된 회사 그룹
  const searchedCompanyGroups = useMemo(() => {
    if (!searchTerm) return companyGroups
    
    return companyGroups.filter(group => 
      group.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      group.contacts.some(contact => 
        contact.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        contact.phone.includes(searchTerm) ||
        contact.deptName.toLowerCase().includes(searchTerm.toLowerCase())
      )
    )
  }, [companyGroups, searchTerm])

  // 담당자 검색 필터링
  const getFilteredContacts = useCallback((companyGroup: CompanyGroup) => {
    if (!contactSearchTerm) return companyGroup.contacts
    
    return companyGroup.contacts.filter(contact => 
      contact.name.toLowerCase().includes(contactSearchTerm.toLowerCase()) ||
      contact.phone.includes(contactSearchTerm) ||
      contact.deptName.toLowerCase().includes(contactSearchTerm.toLowerCase())
    )
  }, [contactSearchTerm])

  // 대량접수 회사 펼침/접기 토글
  const toggleCompanyExpanded = useCallback((companyName: string) => {
    setExpandedCompanies(prev => {
      const newSet = new Set(prev)
      if (newSet.has(companyName)) {
        newSet.delete(companyName)
      } else {
        newSet.add(companyName)
      }
      return newSet
    })
  }, [])

  // 대량접수 담당자 선택 토글
  const toggleBulkContactSelection = useCallback((contact: ContactPerson) => {
    setBulkSelectedContacts(prev => {
      const newSet = new Set(prev)
      if (newSet.has(contact.id)) {
        newSet.delete(contact.id)
      } else {
        newSet.add(contact.id)
      }
      return newSet
    })
  }, [])

  // 대량접수 회사별 전체 선택/해제
  const toggleCompanyAllContacts = useCallback((companyGroup: CompanyGroup) => {
    const companyContactIds = companyGroup.contacts.map(c => c.id)
    const allSelected = companyContactIds.every(id => bulkSelectedContacts.has(id))
    
    setBulkSelectedContacts(prev => {
      const newSet = new Set(prev)
      if (allSelected) {
        // 전체 해제
        companyContactIds.forEach(id => newSet.delete(id))
      } else {
        // 전체 선택
        companyContactIds.forEach(id => newSet.add(id))
      }
      return newSet
    })
  }, [bulkSelectedContacts])

  // 대량접수 전체 선택/해제
  const toggleBulkSelectAll = useCallback(() => {
    const allContactIds = searchedCompanyGroups.flatMap(group => group.contacts.map(c => c.id))
    const allSelected = allContactIds.length > 0 && allContactIds.every(id => bulkSelectedContacts.has(id))
    
    setBulkSelectedContacts(prev => {
      if (allSelected) {
        return new Set()
      } else {
        return new Set(allContactIds)
      }
    })
  }, [searchedCompanyGroups, bulkSelectedContacts])

  // 대량접수 모든 회사 펼치기/접기
  const toggleAllCompaniesExpanded = useCallback((expand: boolean) => {
    if (expand) {
      setExpandedCompanies(new Set(searchedCompanyGroups.map(g => g.companyName)))
    } else {
      setExpandedCompanies(new Set())
    }
  }, [searchedCompanyGroups])

  // 회사 선택 처리
  const handleCompanySelect = useCallback((companyGroup: CompanyGroup) => {
    // 다중선택이고 출발지/도착지인 경우 체크박스 토글
    if (multiSelect && selectorType !== 'client') {
      const isSelected = selectedCompanies.has(companyGroup.companyName)
      
      if (isSelected) {
        // 선택 해제
        setSelectedCompanies(prev => {
          const newSet = new Set(prev)
          newSet.delete(companyGroup.companyName)
          return newSet
        })
        setSelectedContacts(prev => {
          const newMap = new Map(prev)
          newMap.delete(companyGroup.companyName)
          return newMap
        })
      } else {
        // 담당자 선택 화면으로 이동
        setCurrentCompany(companyGroup)
        setSelectedContactsInCurrentCompany(new Set())
        setSelectionStep('contact')
      }
    } else {
      // 단일 선택이거나 의뢰자인 경우 담당자 선택 화면으로 이동
      setCurrentCompany(companyGroup)
      setSelectedContactsInCurrentCompany(new Set())
      setSelectionStep('contact')
    }
  }, [multiSelect, selectorType, selectedCompanies])

  // 담당자 선택 토글 (새로 추가)
  const toggleContactSelection = useCallback((contact: ContactPerson) => {
    if (!currentCompany) return
    
    setSelectedContactsInCurrentCompany(prev => {
      const newSet = new Set(prev)
      if (newSet.has(contact.id)) {
        newSet.delete(contact.id)
      } else {
        // 의뢰자는 단일 선택, 출발지/도착지는 다중 선택
        if (selectorType === 'client') {
          newSet.clear()
          newSet.add(contact.id)
        } else {
          newSet.add(contact.id)
        }
      }
      return newSet
    })
  }, [currentCompany, selectorType])

  // 담당자 선택 완료 (수정됨)
  const handleContactSelectionComplete = useCallback(() => {
    if (!currentCompany || selectedContactsInCurrentCompany.size === 0) return
    
    const selectedContactsList = currentCompany.contacts.filter(contact => 
      selectedContactsInCurrentCompany.has(contact.id)
    )
    
    if (selectedContactsList.length === 0) return
    
    // 단일 선택이거나 의뢰자인 경우 바로 완료
    if (!multiSelect || selectorType === 'client') {
      onSelect(selectedContactsList.map(contact => contact.customer))
      handleClose()
    } else {
      // 다중 선택인 경우 선택된 담당자들을 저장하고 회사 선택 화면으로 돌아가기
      selectedContactsList.forEach(contact => {
        setSelectedContacts(prev => {
          const newMap = new Map(prev)
          newMap.set(`${currentCompany.companyName}-${contact.id}`, contact)
          return newMap
        })
      })
      
      setSelectedCompanies(prev => {
        const newSet = new Set(prev)
        newSet.add(currentCompany.companyName)
        return newSet
      })
      
      setSelectionStep('company')
      setCurrentCompany(null)
      setSelectedContactsInCurrentCompany(new Set())
      setContactSearchTerm('')
    }
  }, [currentCompany, selectedContactsInCurrentCompany, multiSelect, selectorType, onSelect])

  // 담당자 전체 선택/해제
  const toggleSelectAllContacts = useCallback(() => {
    if (!currentCompany) return
    
    const contacts = getFilteredContacts(currentCompany)
    
    if (selectedContactsInCurrentCompany.size === contacts.length) {
      setSelectedContactsInCurrentCompany(new Set())
    } else {
      setSelectedContactsInCurrentCompany(new Set(contacts.map(c => c.id)))
    }
  }, [currentCompany, getFilteredContacts, selectedContactsInCurrentCompany])

  // 전체 선택/해제 (회사 목록)
  const toggleSelectAll = useCallback(() => {
    if (selectedCompanies.size === searchedCompanyGroups.length && searchedCompanyGroups.length > 0) {
      // 전체 해제
      setSelectedCompanies(new Set())
      setSelectedContacts(new Map())
    } else {
      // 전체 선택 - 각 회사의 첫 번째 담당자 자동 선택
      const newSelectedCompanies = new Set<string>()
      const newSelectedContacts = new Map<string, ContactPerson>()
      
      searchedCompanyGroups.forEach(group => {
        if (group.contacts.length > 0) {
          newSelectedCompanies.add(group.companyName)
          newSelectedContacts.set(`${group.companyName}-${group.contacts[0].id}`, group.contacts[0])
        }
      })
      
      setSelectedCompanies(newSelectedCompanies)
      setSelectedContacts(newSelectedContacts)
    }
  }, [selectedCompanies.size, searchedCompanyGroups])

  // 최종 선택 처리 (수정됨)
  const handleFinalSelect = useCallback(() => {
    if (selectionMode === 'bulk') {
      // 대량접수의 경우
      const allContacts = searchedCompanyGroups.flatMap(group => group.contacts)
      const selectedContactsList = allContacts.filter(contact => bulkSelectedContacts.has(contact.id))
      const selectedCustomers = selectedContactsList.map(contact => contact.customer)
      onSelect(selectedCustomers)
    } else {
      // 기존 로직
      const selectedCustomers = Array.from(selectedContacts.values()).map(contact => contact.customer)
      onSelect(selectedCustomers)
    }
    handleClose()
  }, [selectionMode, searchedCompanyGroups, bulkSelectedContacts, selectedContacts, onSelect])

  // 모달 닫기
  const handleClose = useCallback(() => {
    onClose()
    setSelectionMode(selectorType === 'bulk' ? 'bulk' : 'normal')
    setSelectionStep(selectorType === 'bulk' ? 'bulk' : 'company')
    setSelectedCompanies(new Set())
    setSelectedContacts(new Map())
    setSelectedContactsInCurrentCompany(new Set())
    setCurrentCompany(null)
    setSearchTerm('')
    setContactSearchTerm('')
    // 대량접수 상태 초기화
    setBulkSelectedContacts(new Set())
    setExpandedCompanies(new Set())
  }, [onClose, setSearchTerm, selectorType])

  // 뒤로 가기
  const handleBack = useCallback(() => {
    setSelectionStep('company')
    setCurrentCompany(null)
    setSelectedContactsInCurrentCompany(new Set())
    setContactSearchTerm('')
  }, [])

  // 검색어 클리어
  const clearSearch = useCallback(() => {
    if (selectionStep === 'company' || selectionStep === 'bulk') {
      setSearchTerm('')
    } else {
      setContactSearchTerm('')
    }
  }, [selectionStep, setSearchTerm])

  // 로딩 스켈레톤
  const renderSkeletons = () => (
    <div className={`${viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4' : 'space-y-3'}`}>
      {Array(6).fill(0).map((_, index) => (
        <div key={`skeleton-${index}`} className="p-4 border border-gray-200 rounded-xl bg-white">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center space-x-3">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div>
                <Skeleton className="h-5 w-32 mb-2" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
            <Skeleton className="h-8 w-8 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  )

  // 회사 카드 컴포넌트
  const CompanyCard = useCallback(({ companyGroup }: { companyGroup: CompanyGroup }) => {
    const isSelected = selectedCompanies.has(companyGroup.companyName)
    const selectedContactsForCompany = Array.from(selectedContacts.values()).filter(
      contact => contact.customer.company_name === companyGroup.companyName
    )
    
    return (
      <div
        className={`group relative p-4 border rounded-xl cursor-pointer transition-all duration-200 hover:shadow-lg ${
          isSelected
            ? 'border-blue-500 bg-blue-50 shadow-md ring-2 ring-blue-200'
            : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50'
        }`}
        onClick={() => handleCompanySelect(companyGroup)}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3 flex-1 min-w-0">
            {/* 다중 선택 체크박스 */}
            {multiSelect && selectorType !== 'client' && (
              <div className="flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => handleCompanySelect(companyGroup)}
                  className="rounded border-gray-300 text-[#ff7b6b] focus:ring-[#ff7b6b] w-4 h-4"
                />
              </div>
            )}
            
            {/* 회사 아이콘 */}
            <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
              isSelected ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600 group-hover:bg-gray-200'
            }`}>
              <Building className="h-5 w-5" />
            </div>
            
            {/* 회사 정보 */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center space-x-2 mb-2">
                <h3 className="font-bold text-gray-900 truncate text-lg">
                  {companyGroup.companyName}
                </h3>
                {companyGroup.isFavorite && (
                  <Star className="h-4 w-4 text-yellow-500 fill-current flex-shrink-0" />
                )}
                {isSelected && (
                  <Check className="h-4 w-4 text-blue-500 flex-shrink-0" />
                )}
              </div>
              
              <div className="space-y-1">
                <div className="flex items-center text-sm text-gray-600">
                  <Users className="h-3 w-3 mr-2 flex-shrink-0" />
                  <span>{companyGroup.contacts.length}명의 담당자</span>
                </div>
                
                {companyGroup.location && (
                  <div className="flex items-center text-sm text-gray-600">
                    <MapPin className="h-3 w-3 mr-2 flex-shrink-0" />
                    <span className="truncate">{companyGroup.location}</span>
                  </div>
                )}
                
                {selectedContactsForCompany.length > 0 && (
                  <div className="flex items-center text-sm text-blue-600 font-medium">
                    <User className="h-3 w-3 mr-2 flex-shrink-0" />
                    <span className="truncate">
                      {selectedContactsForCompany.length}명 선택됨
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            {/* 즐겨찾기 버튼 */}
            <Button
              variant="ghost"
              size="icon"
              onClick={(e) => {
                e.stopPropagation()
                // 회사의 첫 번째 고객을 기준으로 즐겨찾기 토글
                if (companyGroup.contacts.length > 0) {
                  toggleFavorite(companyGroup.contacts[0].customer.id)
                }
              }}
              className={`h-8 w-8 flex-shrink-0 ${
                companyGroup.isFavorite ? 'text-yellow-500' : 'text-gray-400'
              }`}
            >
              <Heart className={`h-4 w-4 ${companyGroup.isFavorite ? 'fill-current' : ''}`} />
            </Button>
            
            <ChevronRight className="h-4 w-4 text-gray-400" />
          </div>
        </div>
      </div>
    )
  }, [selectedCompanies, selectedContacts, multiSelect, selectorType, handleCompanySelect, toggleFavorite])

  // 모드 선택 탭 렌더링
  const renderModeSelector = () => {
    if (!showBulkOption || selectionStep === 'contact') return null
    
    return (
      <div className="flex space-x-1 p-1 bg-gray-100 rounded-lg mb-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => handleModeChange('normal')}
          className={`flex-1 h-8 text-sm transition-all ${
            selectionMode === 'normal'
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
          }`}
        >
          <Building className="h-4 w-4 mr-2" />
          일반 선택
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => handleModeChange('bulk')}
          className={`flex-1 h-8 text-sm transition-all ${
            selectionMode === 'bulk'
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
          }`}
        >
          <Package className="h-4 w-4 mr-2" />
          대량접수 거래처
        </Button>
      </div>
    )
  }

  // 대량접수 거래처 화면 (새로 추가)
  const renderBulkSelection = () => (
    <>
      <DialogHeader className="border-b border-gray-200 pb-4">
        <DialogTitle className="flex items-center justify-between">
          <div className="flex items-center">
            <div className="w-10 h-10 bg-[#ff7b6b] text-white rounded-full flex items-center justify-center mr-3">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">대량접수 거래처 선택</h2>
              <p className="text-sm text-gray-600 mt-1">
                대량접수에 사용할 거래처와 담당자를 선택하세요 (다중 선택 가능)
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <Badge variant="secondary" className="bg-purple-100 text-purple-800">
              대량접수
            </Badge>
            <Badge variant="outline" className="border-gray-300">
              다중 선택
            </Badge>
          </div>
        </DialogTitle>
      </DialogHeader>

      {/* 모드 선택 탭 */}
      {renderModeSelector()}

      {/* 검색 및 필터 */}
      <div className="space-y-4 py-4 border-b border-gray-200">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="회사명, 담당자명으로 검색"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-10 h-11 border-gray-300 focus:border-[#ff7b6b] focus:ring-[#ff7b6b]"
          />
          {searchTerm && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 transform -translate-y-1/2 h-8 w-8"
              onClick={clearSearch}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
        
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Button
              variant={showFavoritesOnly ? "default" : "outline"}
              size="sm"
              onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
              className={showFavoritesOnly ? "bg-yellow-500 hover:bg-yellow-600" : "hover:bg-yellow-50"}
            >
              <Star className={`h-4 w-4 mr-2 ${showFavoritesOnly ? "" : "text-yellow-500"}`} />
              즐겨찾기만 보기
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              onClick={toggleBulkSelectAll}
              className="border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              <Check className="h-4 w-4 mr-2" />
              전체 선택/해제
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => toggleAllCompaniesExpanded(true)}
              className="border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              모두 펼치기
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => toggleAllCompaniesExpanded(false)}
              className="border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              모두 접기
            </Button>
          </div>
          
          <div className="flex items-center space-x-2">
            <Badge variant="secondary">
              {searchedCompanyGroups.length}개 회사
            </Badge>
            {bulkSelectedContacts.size > 0 && (
              <Badge variant="default" className="bg-[#ff7b6b]">
                {bulkSelectedContacts.size}명 선택됨
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* 회사별 담당자 리스트 */}
      <div className="flex-1 overflow-y-auto py-4">
        {isLoading ? (
          renderSkeletons()
        ) : searchedCompanyGroups.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Building className="h-8 w-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">검색 결과가 없습니다</h3>
            <p className="text-gray-600">다른 검색어를 입력해보세요.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {searchedCompanyGroups.map((companyGroup) => {
              const isExpanded = expandedCompanies.has(companyGroup.companyName)
              const companyContactIds = companyGroup.contacts.map(c => c.id)
              const selectedInCompany = companyContactIds.filter(id => bulkSelectedContacts.has(id)).length
              const allSelectedInCompany = companyContactIds.length > 0 && companyContactIds.every(id => bulkSelectedContacts.has(id))
              
              return (
                <div key={companyGroup.companyName} className="border rounded-lg bg-white shadow-sm">
                  {/* 회사 헤더 */}
                  <div className="p-4 border-b bg-gray-50">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleCompanyExpanded(companyGroup.companyName)}
                          className="p-1"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </Button>
                        
                        <div className="w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center">
                          <Building className="h-4 w-4" />
                        </div>
                        
                        <div>
                          <h3 className="font-bold text-gray-900 text-lg">
                            {companyGroup.companyName}
                          </h3>
                          <div className="flex items-center space-x-4 text-sm text-gray-600">
                            <span>담당자 {companyGroup.contacts.length}명</span>
                            {selectedInCompany > 0 && (
                              <span className="text-blue-600 font-medium">
                                {selectedInCompany}명 선택됨
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        {companyGroup.isFavorite && (
                          <Star className="h-4 w-4 text-yellow-500 fill-current" />
                        )}
                        
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => toggleCompanyAllContacts(companyGroup)}
                          className="text-xs"
                        >
                          <Check className="h-3 w-3 mr-1" />
                          {allSelectedInCompany ? '전체 해제' : '전체 선택'}
                        </Button>
                      </div>
                    </div>
                  </div>
                  
                  {/* 담당자 리스트 */}
                  {isExpanded && (
                    <div className="p-4">
                      <div className="space-y-2">
                        {companyGroup.contacts.map((contact) => {
                          const isSelected = bulkSelectedContacts.has(contact.id)
                          
                          return (
                            <div
                              key={contact.id}
                              className={`p-3 border rounded-lg cursor-pointer transition-all duration-200 hover:shadow-sm ${
                                isSelected
                                  ? 'border-blue-500 bg-blue-50'
                                  : 'border-gray-200 hover:border-blue-300 hover:bg-blue-50'
                              }`}
                              onClick={() => toggleBulkContactSelection(contact)}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-3">
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => toggleBulkContactSelection(contact)}
                                    className="rounded border-gray-300 text-[#ff7b6b] focus:ring-[#ff7b6b] w-4 h-4"
                                    onClick={(e) => e.stopPropagation()}
                                  />
                                  
                                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                                    isSelected ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'
                                  }`}>
                                    <User className="h-4 w-4" />
                                  </div>
                                  
                                  <div>
                                    <div className="flex items-center space-x-2">
                                      <h4 className="font-medium text-gray-900">{contact.name}</h4>
                                      {isSelected && (
                                        <Check className="h-4 w-4 text-blue-500" />
                                      )}
                                    </div>
                                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                                      <div className="flex items-center">
                                        <Phone className="h-3 w-3 mr-1" />
                                        <span>{contact.phone}</span>
                                      </div>
                                      {contact.deptName && (
                                        <div className="flex items-center">
                                          <Building className="h-3 w-3 mr-1" />
                                          <span>{contact.deptName}</span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </>
  )

  // 회사 선택 화면
  const renderCompanySelection = () => (
    <>
      <DialogHeader className="border-b border-gray-200 pb-4">
        <DialogTitle className="flex items-center justify-between">
          <div className="flex items-center">
            <div className="w-10 h-10 bg-[#ff7b6b] text-white rounded-full flex items-center justify-center mr-3">
              <Building className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
              <p className="text-sm text-gray-600 mt-1">
                {description}
                {multiSelect && selectorType !== 'client' && " (여러 거래처를 선택할 수 있습니다)"}
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            {multiSelect && selectorType !== 'client' && (
              <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                다중 선택
              </Badge>
            )}
            <Badge variant="outline" className="border-gray-300">
              {selectorType === 'client' ? '의뢰자' : selectorType === 'sender' ? '출발지' : '도착지'}
            </Badge>
          </div>
        </DialogTitle>
      </DialogHeader>

      {/* 모드 선택 탭 */}
      {renderModeSelector()}

      {/* 검색 및 필터 */}
      <div className="space-y-4 py-4 border-b border-gray-200">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="회사명, 담당자명으로 검색"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-10 h-11 border-gray-300 focus:border-[#ff7b6b] focus:ring-[#ff7b6b]"
          />
          {searchTerm && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 transform -translate-y-1/2 h-8 w-8"
              onClick={clearSearch}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
        
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Button
              variant={showFavoritesOnly ? "default" : "outline"}
              size="sm"
              onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
              className={showFavoritesOnly ? "bg-yellow-500 hover:bg-yellow-600" : "hover:bg-yellow-50"}
            >
              <Star className={`h-4 w-4 mr-2 ${showFavoritesOnly ? "" : "text-yellow-500"}`} />
              즐겨찾기만 보기
            </Button>
            
            {/* 전체 선택 버튼 */}
            {multiSelect && selectorType !== 'client' && searchedCompanyGroups.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={toggleSelectAll}
                className="border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                <Check className="h-4 w-4 mr-2" />
                {selectedCompanies.size === searchedCompanyGroups.length ? '전체 해제' : '전체 선택'}
              </Button>
            )}
          </div>
          
          <div className="flex items-center space-x-2">
            <Badge variant="secondary">
              {searchedCompanyGroups.length}개 회사
            </Badge>
            {selectedCompanies.size > 0 && (
              <Badge variant="default" className="bg-[#ff7b6b]">
                {selectedCompanies.size}개 선택됨
              </Badge>
            )}
            
            {/* 뷰 모드 전환 */}
            <div className="flex border border-gray-300 rounded-md overflow-hidden">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setViewMode('grid')}
                className={`px-2 py-1.5 border-0 rounded-none ${
                  viewMode === 'grid' ? 'bg-gray-100' : 'hover:bg-gray-50'
                }`}
              >
                <Grid className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setViewMode('list')}
                className={`px-2 py-1.5 border-0 rounded-none border-l border-gray-300 ${
                  viewMode === 'list' ? 'bg-gray-100' : 'hover:bg-gray-50'
                }`}
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* 회사 목록 */}
      <div className="flex-1 overflow-y-auto py-4">
        {isLoading ? (
          renderSkeletons()
        ) : searchedCompanyGroups.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Building className="h-8 w-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">검색 결과가 없습니다</h3>
            <p className="text-gray-600">다른 검색어를 입력해보세요.</p>
          </div>
        ) : (
          <div className={`${
            viewMode === 'grid' 
              ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4' 
              : 'space-y-3'
          }`}>
            {searchedCompanyGroups.map((companyGroup) => (
              <CompanyCard key={companyGroup.companyName} companyGroup={companyGroup} />
            ))}
          </div>
        )}
      </div>
    </>
  )

  // 담당자 선택 화면 (수정됨)
  const renderContactSelection = () => {
    if (!currentCompany) return null
    
    const contacts = getFilteredContacts(currentCompany)
    
    return (
      <>
        <DialogHeader className="border-b border-gray-200 pb-4">
          <DialogTitle className="flex items-center">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleBack}
              className="h-8 w-8 mr-2"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="w-10 h-10 bg-[#ff7b6b] text-white rounded-full flex items-center justify-center mr-3">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">담당자 선택</h2>
              <p className="text-sm text-gray-600 mt-1">
                <span className="font-medium">{currentCompany.companyName}</span>에서 담당자를 선택해주세요
                {multiSelect && selectorType !== 'client' && " (여러 담당자를 선택할 수 있습니다)"}
              </p>
            </div>
          </DialogTitle>
        </DialogHeader>

        {/* 담당자 검색 */}
        <div className="space-y-4 py-4 border-b border-gray-200">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="담당자명, 부서명, 연락처로 검색"
              value={contactSearchTerm}
              onChange={(e) => setContactSearchTerm(e.target.value)}
              className="pl-10 pr-10 h-11 border-gray-300 focus:border-[#ff7b6b] focus:ring-[#ff7b6b]"
            />
            {contactSearchTerm && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 transform -translate-y-1/2 h-8 w-8"
                onClick={clearSearch}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Building className="h-4 w-4 text-gray-600" />
              <span className="font-semibold text-gray-900">{currentCompany.companyName}</span>
              {multiSelect && selectorType !== 'client' && (
                <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                  다중 선택
                </Badge>
              )}
            </div>
            
            <div className="flex items-center space-x-2">
              <Badge variant="secondary">
                {contacts.length}명의 담당자
              </Badge>
              {selectedContactsInCurrentCompany.size > 0 && (
                <Badge variant="default" className="bg-[#ff7b6b]">
                  {selectedContactsInCurrentCompany.size}명 선택됨
                </Badge>
              )}
              
              {/* 전체 선택 버튼 */}
              {multiSelect && selectorType !== 'client' && contacts.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={toggleSelectAllContacts}
                  className="border-gray-300 text-gray-700 hover:bg-gray-50"
                >
                  <Check className="h-4 w-4 mr-2" />
                  {selectedContactsInCurrentCompany.size === contacts.length ? '전체 해제' : '전체 선택'}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* 담당자 목록 */}
        <div className="flex-1 overflow-y-auto py-4">
          <div className="space-y-3">
            {contacts.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <User className="h-8 w-8 text-gray-400" />
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">검색 결과가 없습니다</h3>
                <p className="text-gray-600">다른 검색어를 입력해보세요.</p>
              </div>
            ) : (
              contacts.map((contact) => {
                const isSelected = selectedContactsInCurrentCompany.has(contact.id)
                
                return (
                  <div
                    key={contact.id}
                    className={`p-4 border rounded-xl cursor-pointer transition-all duration-200 hover:shadow-md ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50 shadow-sm'
                        : 'border-gray-200 hover:border-blue-300 hover:bg-blue-50'
                    }`}
                    onClick={() => toggleContactSelection(contact)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        {/* 다중 선택 체크박스 */}
                        {multiSelect && selectorType !== 'client' && (
                          <div onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleContactSelection(contact)}
                              className="rounded border-gray-300 text-[#ff7b6b] focus:ring-[#ff7b6b] w-4 h-4"
                            />
                          </div>
                        )}
                        
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                          isSelected ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'
                        }`}>
                          <User className="h-5 w-5" />
                        </div>
                        
                        <div>
                          <div className="flex items-center space-x-2 mb-1">
                            <h4 className="font-semibold text-gray-900 text-lg">{contact.name}</h4>
                            {isSelected && (
                              <Check className="h-4 w-4 text-blue-500" />
                            )}
                          </div>
                          <div className="space-y-1 text-sm text-gray-600">
                            <div className="flex items-center">
                              <Phone className="h-3 w-3 mr-2" />
                              <span>{contact.phone}</span>
                            </div>
                            {contact.deptName && (
                              <div className="flex items-center">
                                <Building className="h-3 w-3 mr-2" />
                                <span>{contact.deptName}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      <ChevronRight className="h-4 w-4 text-gray-400" />
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </>
    )
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-4xl lg:max-w-6xl max-h-[85vh] flex flex-col">
        {selectionMode === 'bulk' ? renderBulkSelection() : 
         selectionStep === 'company' ? renderCompanySelection() : 
         renderContactSelection()}

        <DialogFooter className="border-t border-gray-200 pt-4">
          <div className="flex items-center justify-between w-full">
            <div className="text-sm text-gray-600">
              {selectionMode === 'bulk' && bulkSelectedContacts.size > 0 && (
                <span>{bulkSelectedContacts.size}명의 담당자 선택됨</span>
              )}
              {selectionStep === 'company' && selectedCompanies.size > 0 && (
                <span>{selectedContacts.size}명의 담당자 선택됨</span>
              )}
              {selectionStep === 'contact' && selectedContactsInCurrentCompany.size > 0 && (
                <span>{selectedContactsInCurrentCompany.size}명 선택됨</span>
              )}
            </div>
            
            <div className="flex space-x-3">
              <Button 
                variant="outline" 
                onClick={handleClose}
                className="border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                취소
              </Button>
              
              {selectionMode === 'bulk' ? (
                <Button 
                  onClick={handleFinalSelect} 
                  disabled={bulkSelectedContacts.size === 0}
                  className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white px-6"
                >
                  <Check className="h-4 w-4 mr-2" />
                  선택 완료 ({bulkSelectedContacts.size})
                </Button>
              ) : selectionStep === 'company' ? (
                <Button 
                  onClick={handleFinalSelect} 
                  disabled={selectedContacts.size === 0}
                  className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white px-6"
                >
                  <Check className="h-4 w-4 mr-2" />
                  선택 완료 ({selectedContacts.size})
                </Button>
              ) : (
                <Button 
                  onClick={handleContactSelectionComplete}
                  disabled={selectedContactsInCurrentCompany.size === 0}
                  className="bg-[#ff7b6b] hover:bg-[#e56a5a] text-white px-6"
                >
                  <Check className="h-4 w-4 mr-2" />
                  {multiSelect && selectorType !== 'client' ? '선택 완료' : '선택'} ({selectedContactsInCurrentCompany.size})
                </Button>
              )}
            </div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}