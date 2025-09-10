// utils/customer-utils.ts
import { Customer } from '@/components/Order-quinors/hook/use-customers'
import { AddressInfo, ClientInfo } from '@/components/Order-quinors/OrderReceptionModal'

// 거래처 정보를 주소 정보로 변환
export function customerToAddressInfo(customer: Customer): AddressInfo {
  return {
    id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
    name: customer.company_name,
    phone: customer.tel_no1 || '',
    postcode: '',
    address: customer.location || '',
    detailAddress: '',
    deptName: customer.dept_name || '',
    chargeName: customer.charge_name || ''
  }
}

// 거래처 정보를 의뢰자 정보로 변환
export function customerToClientInfo(customer: Customer): ClientInfo {
  return {
    name: customer.company_name,
    phone: customer.tel_no1 || '',
    deptName: customer.dept_name || '',
    chargeName: customer.charge_name || ''
  }
}

// 거래처 검색 필터링 함수
export function filterCustomers(customers: Customer[], searchTerm: string, showFavoritesOnly: boolean = false): Customer[] {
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

  return filtered
}