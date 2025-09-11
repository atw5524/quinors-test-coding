// TRIP_TYPES 상수 정의
export const TRIP_TYPES = {
  '1': { name: '편도', description: '편도 배송' },
  '2': { name: '왕복', description: '왕복 배송' },
  '3': { name: '경유', description: '경유 배송' }
} as const

// 할증정보(sfast) 상수 정의
export const SFAST_TYPES = {
  '1': { name: '일반', description: '일반 배송' },
  '3': { name: '급송', description: '급송 배송' },
  '5': { name: '조조', description: '조조 배송' },
  '7': { name: '야간', description: '야간 배송' },
  '8': { name: '할증', description: '할증 배송' },
  '9': { name: '과적', description: '과적 배송' },
  '0': { name: '택배', description: '택배 배송' },
  'A': { name: '심야', description: '심야 배송' },
  'B': { name: '휴일', description: '휴일 배송' },
  'C': { name: '납품', description: '납품 배송' },
  'D': { name: '대기', description: '대기 배송' },
  'F': { name: '눈비', description: '눈비 배송' },
  '4': { name: '독차', description: '독차 배송' },
  '6': { name: '혼적', description: '혼적 배송' },
  'G': { name: '할인', description: '할인 배송' },
  'M': { name: '마일', description: '마일 배송' },
  'H': { name: '우편', description: '우편 배송' },
  'I': { name: '행랑', description: '행랑 배송' },
  'J': { name: '해외', description: '해외 배송' },
  'K': { name: '신문', description: '신문 배송' },
  'Q': { name: '퀵', description: '퀵 배송' },
  'N': { name: '보관', description: '보관 배송' },
  'O': { name: '혹한', description: '혹한 배송' },
  'P': { name: '상하차', description: '상하차 배송' },
  'R': { name: '명절', description: '명절 배송' }
} as const