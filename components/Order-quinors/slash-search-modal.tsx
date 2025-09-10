'use client'

import { useState, useEffect, useCallback } from 'react'
import { Hash, X, Building, Phone, Star, Users, Search as SearchIcon, MapPin, MessageSquare } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Customer } from '@/components/Order-quinors/hook/use-customers'

interface SlashSearchResult {
  id: string
  customer: Customer
  displayText: string
  matchScore: number
}

interface SlashSearchModalProps {
  isOpen: boolean
  searchQuery: string
  customers: Customer[]
  onClose: () => void
  onSelect: (customer: Customer) => void
}

export default function SlashSearchModal({
  isOpen,
  searchQuery,
  customers,
  onClose,
  onSelect
}: SlashSearchModalProps) {
  const [searchResults, setSearchResults] = useState<SlashSearchResult[]>([])
  const [selectedIndex, setSelectedIndex] = useState(0)

  // 검색 결과 생성
  const generateSearchResults = useCallback((query: string): SlashSearchResult[] => {
    if (!query.startsWith('/') || query.length <= 1) return []
    
    const parts = query.slice(1).split('/')
    if (parts.length === 0 || parts[0] === '') return []
    
    const companyQuery = parts[0].toLowerCase()
    const contactQuery = parts[1]?.toLowerCase() || ''
    
    const results: SlashSearchResult[] = []
    
    customers.forEach(customer => {
      let matchScore = 0
      let displayText = ''
      
      const companyMatch = customer.company_name.toLowerCase().includes(companyQuery)
      
      if (companyMatch) {
        matchScore += 10
        
        if (contactQuery && customer.charge_name) {
          const contactMatch = customer.charge_name.toLowerCase().includes(contactQuery)
          if (contactMatch) {
            matchScore += 20
            displayText = `/${customer.company_name}/${customer.charge_name}`
          } else {
            matchScore -= 5
            displayText = `/${customer.company_name}/${customer.charge_name || '담당자없음'}`
          }
        } else {
          displayText = `/${customer.company_name}${customer.charge_name ? `/${customer.charge_name}` : ''}`
        }
        
        if (customer.company_name.toLowerCase() === companyQuery) {
          matchScore += 5
        }
        
        if (contactQuery && customer.charge_name?.toLowerCase() === contactQuery) {
          matchScore += 10
        }
        
        if (customer.isFavorite) {
          matchScore += 3
        }
        
        results.push({
          id: customer.id,
          customer,
          displayText,
          matchScore
        })
      }
    })
    
    return results
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 20) // 더 많은 결과 표시
  }, [customers])

  // 검색 쿼리 변경 시 결과 업데이트
  useEffect(() => {
    if (isOpen && searchQuery) {
      const results = generateSearchResults(searchQuery)
      setSearchResults(results)
      setSelectedIndex(0)
    }
  }, [isOpen, searchQuery, generateSearchResults])

  // 키보드 네비게이션
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (!isOpen || searchResults.length === 0) return

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setSelectedIndex(prev => 
          prev < searchResults.length - 1 ? prev + 1 : 0
        )
        break
      
      case 'ArrowUp':
        e.preventDefault()
        setSelectedIndex(prev => 
          prev > 0 ? prev - 1 : searchResults.length - 1
        )
        break
      
      case 'Enter':
        e.preventDefault()
        if (selectedIndex >= 0 && selectedIndex < searchResults.length) {
          onSelect(searchResults[selectedIndex].customer)
        }
        break
      
      case 'Escape':
        onClose()
        break
    }
  }, [isOpen, searchResults, selectedIndex, onSelect, onClose])

  // 검색어 하이라이팅
  const highlightMatch = useCallback((text: string, query: string) => {
    if (!query.startsWith('/')) return text
    
    const searchParts = query.slice(1).split('/')
    let highlightedText = text
    
    searchParts.forEach((part) => {
      if (part) {
        const regex = new RegExp(`(${part})`, 'gi')
        highlightedText = highlightedText.replace(regex, (match) => 
          `<mark class="bg-yellow-200 text-yellow-900 px-0.5 rounded">${match}</mark>`
        )
      }
    })
    
    return <span dangerouslySetInnerHTML={{ __html: highlightedText }} />
  }, [])

  // 모달이 열려있을 때 키보드 이벤트 리스너 등록
  useEffect(() => {
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown as any)
      return () => document.removeEventListener('keydown', handleKeyDown as any)
    }
  }, [isOpen, handleKeyDown])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4" style={{ zIndex: 11000 }}>
      <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[80vh] overflow-hidden shadow-2xl">
        {/* 헤더 */}
        <div className="bg-green-600 text-white p-4 flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <Hash className="h-6 w-6" />
            <div>
              <h3 className="text-lg font-semibold">조회 결과</h3>
              <p className="text-sm text-green-100">검색어: {searchQuery}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* 검색 결과 */}
        <div className="p-6">
          {searchResults.length === 0 ? (
            <div className="text-center py-12">
              <SearchIcon className="h-16 w-16 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">검색 결과가 없습니다</h3>
              <p className="text-gray-600">다른 검색어를 시도해보세요.</p>
            </div>
          ) : (
            <>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Users className="h-5 w-5 text-green-600" />
                  <span className="font-medium text-gray-900">
                    {searchResults.length}개의 검색 결과
                  </span>
                </div>
                <div className="text-sm text-gray-500">
                  화살표 키로 탐색, Enter로 선택
                </div>
              </div>

              <div className="space-y-2 max-h-96 overflow-y-auto">
                {searchResults.map((result, index) => (
                  <div
                    key={result.id}
                    className={`p-4 border rounded-lg cursor-pointer transition-all duration-150 ${
                      index === selectedIndex
                        ? 'bg-green-50 border-green-300 shadow-md'
                        : 'bg-white border-gray-200 hover:bg-gray-50'
                    }`}
                    onClick={() => onSelect(result.customer)}
                    onMouseEnter={() => setSelectedIndex(index)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4 flex-1 min-w-0">
                        {/* 회사 아이콘 */}
                        <div className="flex-shrink-0">
                          <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                            <Building className="h-6 w-6 text-green-600" />
                          </div>
                        </div>
                        
                        {/* 회사 정보 */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center space-x-2 mb-2">
                            <h4 className="text-lg font-semibold text-gray-900 truncate">
                              {highlightMatch(result.customer.company_name, searchQuery)}
                            </h4>
                            {result.customer.isFavorite && (
                              <Star className="h-4 w-4 text-yellow-500 fill-current flex-shrink-0" />
                            )}
                          </div>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-gray-600">
                            {/* 담당자 정보 */}
                            {result.customer.charge_name && (
                              <div className="flex items-center space-x-2">
                                <span className="font-medium text-gray-700">담당자:</span>
                                <span className="truncate">
                                  {highlightMatch(result.customer.charge_name, searchQuery)}
                                </span>
                              </div>
                            )}
                            
                            {/* 연락처 정보 */}
                            {result.customer.tel_no1 && (
                              <div className="flex items-center space-x-2">
                                <Phone className="h-3 w-3 text-gray-500" />
                                <span className="truncate">{result.customer.tel_no1}</span>
                              </div>
                            )}
                            
                            {/* 부서 정보 */}
                            {result.customer.dept_name && (
                              <div className="flex items-center space-x-2">
                                <span className="font-medium text-gray-700">부서:</span>
                                <span className="truncate">{result.customer.dept_name}</span>
                              </div>
                            )}
                            
                            {/* 고객명 정보 */}
                            {result.customer.cust_name && (
                              <div className="flex items-center space-x-2">
                                <span className="font-medium text-gray-700">고객명:</span>
                                <span className="truncate">{result.customer.cust_name}</span>
                              </div>
                            )}
                            
                            {/* 회사 코드 정보 */}
                            {result.customer.company_code && (
                              <div className="flex items-center space-x-2">
                                <span className="font-medium text-gray-700">코드:</span>
                                <span className="truncate">{result.customer.company_code}</span>
                              </div>
                            )}
                            
                            {/* 사용 상태 */}
                            {result.customer.use_state && (
                              <div className="flex items-center space-x-2">
                                <span className="font-medium text-gray-700">상태:</span>
                                <Badge 
                                  variant={result.customer.use_state === 'Y' ? 'default' : 'secondary'}
                                  className="text-xs"
                                >
                                  {result.customer.use_state === 'Y' ? '사용중' : '미사용'}
                                </Badge>
                              </div>
                            )}
                          </div>
                          
                          {/* 위치 정보 */}
                          {result.customer.location && (
                            <div className="mt-2 flex items-start space-x-2">
                              <MapPin className="h-3 w-3 text-gray-500 mt-0.5 flex-shrink-0" />
                              <span className="text-sm text-gray-600 line-clamp-2">
                                {result.customer.location}
                              </span>
                            </div>
                          )}
                          
                          {/* 비고 정보 */}
                          {result.customer.remark && (
                            <div className="mt-2 flex items-start space-x-2">
                              <MessageSquare className="h-3 w-3 text-gray-500 mt-0.5 flex-shrink-0" />
                              <span className="text-sm text-gray-600 line-clamp-2">
                                {result.customer.remark}
                              </span>
                            </div>
                          )}
                          
                          {/* 매칭 패턴 표시 */}
                          <div className="mt-3">
                            <Badge variant="outline" className="text-xs bg-green-100 text-green-800">
                              {result.displayText}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      
                      {/* 매칭 점수 및 선택 표시 */}
                      <div className="flex items-center space-x-3 flex-shrink-0">
                        <div className="text-xs text-gray-500 text-center">
                          <div>매칭</div>
                          <div className="font-semibold">{result.matchScore}점</div>
                        </div>
                        {index === selectedIndex && (
                          <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* 푸터 */}
        <div className="border-t bg-gray-50 p-4">
          <div className="flex justify-between items-center">
            <div className="text-sm text-gray-600">
              <span className="font-medium">사용법:</span> /회사명 또는 /회사명/담당자명
            </div>
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={onClose}
              >
                취소
              </Button>
              {searchResults.length > 0 && (
                <Button
                  onClick={() => onSelect(searchResults[selectedIndex].customer)}
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  선택
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}