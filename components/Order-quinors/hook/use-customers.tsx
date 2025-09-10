// hooks/use-customers.ts
import { useState, useEffect, useCallback } from 'react'
import { useToast } from '@/components/ui/use-toast'

export interface Customer {
  id: string
  _id?: any
  c_code: string
  comp_no: string
  company_name: string
  company_code: string
  cust_name: string
  charge_name: string
  tel_no1: string
  dept_name?: string
  user_id: string
  use_state: string
  internet_id?: string
  location?: string
  remark?: string
  createdAt: string
  updatedAt: string
  sendSmsRequester?: boolean
  sendSmsOrigin?: boolean
  sendSmsDestination?: boolean
  isFavorite?: boolean
}

export function useCustomers() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [filteredCustomers, setFilteredCustomers] = useState<Customer[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false)
  const { toast } = useToast()

  // 거래처 목록 가져오기
  const fetchCustomers = useCallback(async () => {
    try {
      setIsLoading(true)
      const response = await fetch('/api/admin/customers')
      if (!response.ok) throw new Error('Failed to fetch customers')
      const data = await response.json()
      setCustomers(data)
      setFilteredCustomers(data)
    } catch (error) {
      console.error('Error fetching customers:', error)
      toast({
        title: "오류",
        description: "거래처 목록을 불러오는데 실패했습니다",
        variant: "destructive"
      })
    } finally {
      setIsLoading(false)
    }
  }, [toast])

  // 거래처 필터링
  const filterCustomers = useCallback(() => {
    let filtered = [...customers]

    // 즐겨찾기 필터링
    if (showFavoritesOnly) {
      filtered = filtered.filter(customer => customer.isFavorite)
    }

    // 검색어 필터링
    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase()
      filtered = filtered.filter(customer =>
        customer.company_name.toLowerCase().includes(searchLower) ||
        customer.charge_name.toLowerCase().includes(searchLower) ||
        (customer.tel_no1 && customer.tel_no1.includes(searchTerm)) ||
        (customer.location && customer.location.toLowerCase().includes(searchLower)) ||
        (customer.remark && customer.remark.toLowerCase().includes(searchLower))
      )
    }

    // 즐겨찾기 우선 정렬
    filtered.sort((a, b) => {
      if (a.isFavorite && !b.isFavorite) return -1
      if (!a.isFavorite && b.isFavorite) return 1
      return a.company_name.localeCompare(b.company_name)
    })

    setFilteredCustomers(filtered)
  }, [customers, searchTerm, showFavoritesOnly])

  // 즐겨찾기 토글
  const toggleFavorite = useCallback(async (customerId: string) => {
    try {
      const customer = customers.find(c => c.id === customerId)
      if (!customer) return

      const response = await fetch(`/api/admin/customers/${customerId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...customer,
          isFavorite: !customer.isFavorite
        })
      })

      if (!response.ok) throw new Error('Failed to toggle favorite')

      setCustomers(prev => prev.map(c => 
        c.id === customerId ? { ...c, isFavorite: !c.isFavorite } : c
      ))
    } catch (error) {
      console.error('Error toggling favorite:', error)
      toast({
        title: "오류",
        description: "즐겨찾기 상태 변경에 실패했습니다",
        variant: "destructive"
      })
    }
  }, [customers, toast])

  useEffect(() => {
    fetchCustomers()
  }, [fetchCustomers])

  useEffect(() => {
    filterCustomers()
  }, [filterCustomers])

  return {
    customers,
    filteredCustomers,
    isLoading,
    searchTerm,
    setSearchTerm,
    showFavoritesOnly,
    setShowFavoritesOnly,
    fetchCustomers,
    toggleFavorite
  }
}