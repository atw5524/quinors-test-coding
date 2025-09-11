export interface Contact {
  id: string
  name: string
  department: string
  position: string
  phone: string
  internetId: string
  memo?: string // 담당자별 메모 필드 추가
}

export interface Company {
  _id?: string
  id: string
  name: string
  user_id?: string | null
  contact: string | null
  department: string | null
  manager: string | null
  memo?: string // 담당자별 메모 필드 추가
  address: {
    sido: string
    gugun: string
    dong: string
    detail: string
  }
  contacts: Contact[]
}

