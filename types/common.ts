export type SubmissionType = "single" | "bulk"

export interface Contact {
  id: string
  name: string
  department: string
  position: string
  phone: string
  internetId: string
  memo?: string //적요(메모)
}

export interface Company {
  id: string
  name: string
  contact?: string
  department?: string
  manager?: string
  address?: {
    sido: string
    gugun: string
    dong: string
    detail: string
  }
  memo?: string
  user_id: string
  contacts?: Array<{
    id: string
    name: string
    department: string
    position: string
    phone: string
    internetId: string
    address?: {
      sido: string
      gugun: string
      dong: string
      detail: string
    }
  }>
}

// 새로운 타입 추가
export interface SelectedCompany extends Company {
    selectedContactId?: string
    selectedContact?: Contact
  }
