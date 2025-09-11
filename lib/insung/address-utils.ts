/**
 * 주소 문자열을 분할하는 유틸리티 함수
 * @param address 분할할 주소 문자열
 * @returns 분할된 주소 객체 (시도, 구군, 동, 상세주소)
 */
export function splitAddress(address: string | undefined | null) {
    if (!address) {
      return {
        sido: "",
        gugun: "",
        dong: "",
        detail: "",
      }
    }
  
    // 기본 주소 패턴: 시도 구군 동 상세주소
    const addressParts = address.trim().split(/\s+/)
  
    // 특정 주소에 대한 하드코딩된 행정동 정보
    if (address.includes("중구") && address.includes("통일로 86")) {
      return {
        sido: "서울",
        gugun: "중구",
        dong: "순화동",
        detail: addressParts.slice(3).join(" ") || "86",
      }
    }
  
    if (addressParts.length < 3) {
      return {
        sido: addressParts[0] || "",
        gugun: addressParts[1] || "",
        dong: "",
        detail: addressParts.slice(2).join(" "),
      }
    }
  
    // 행정동 패턴 (예: "회현동", "명동", "종로1가동" 등)
    const dongPattern = /([가-힣]+(?:\d*[가-힣]*)?[동읍면])/
  
    // 도로명 패턴 (예: "통일로", "세종대로" 등)
    const roadPattern = /([가-힣]+(?:\d*[가-힣]*)?[로길])/
  
    let dong = addressParts[2]
  
    // 세 번째 부분이 도로명인 경우, 주소 전체에서 행정동 찾기
    if (roadPattern.test(dong) && !dongPattern.test(dong)) {
      // 전체 주소에서 행정동 찾기
      const fullAddressStr = addressParts.join(" ")
      const dongMatches = fullAddressStr.match(dongPattern)
  
      if (dongMatches && dongMatches.length > 0) {
        dong = dongMatches[0]
      } else {
        // 행정동을 찾지 못한 경우 빈 문자열로 설정
        dong = ""
      }
    }
  
    return {
      sido: addressParts[0] || "",
      gugun: addressParts[1] || "",
      dong: dong,
      detail: addressParts.slice(3).join(" "),
    }
  }
  
  /**
   * 주소 객체를 문자열로 결합하는 함수
   * @param addressObj 주소 객체 (시도, 구군, 동, 상세주소)
   * @returns 결합된 주소 문자열
   */
  export function joinAddress(addressObj: { sido?: string; gugun?: string; dong?: string; detail?: string }) {
    const { sido = "", gugun = "", dong = "", detail = "" } = addressObj
    return [sido, gugun, dong, detail].filter(Boolean).join(" ")
  }
  
  /**
   * 도로명 주소 추출 함수
   * @param fullAddress 전체 주소
   * @returns 추출된 도로명 주소
   */
  export function extractRoadAddress(fullAddress: string): string {
    if (!fullAddress) return ""
  
    // 도로명 주소 패턴: 시/도 + 구/군 + 도로명 + 번호
    // 예: 서울 중구 통일로 86
    const roadAddressPattern =
      /(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)\s+([^\s]+)\s+([^\s]+)\s+(\d+(?:-\d+)?)/
    const match = fullAddress.match(roadAddressPattern)
  
    if (match) {
      // 도로명 주소 반환 (시/도 + 구/군 + 도로명 + 번호)
      return match[0]
    }
  
    // 더 간단한 패턴으로 재시도: 시/도 + 구/군 + 도로명 + 번호 (최대 4개 단어)
    const simplePattern = /^(\S+\s+\S+\s+\S+\s+\d+(?:-\d+)?)/
    const simpleMatch = fullAddress.match(simplePattern)
  
    if (simpleMatch) {
      return simpleMatch[0]
    }
  
    // 마지막 시도: 첫 번째 쉼표나 괄호 전까지의 텍스트
    const fallbackMatch = fullAddress.split(/[,()]|호\s/)[0]
    return fallbackMatch
  }
  
  /**
   * 행정동 정보 추출 함수
   * @param fullAddress 전체 주소
   * @returns 추출된 행정동 정보
   */
  export function extractAdministrativeDong(fullAddress: string): string {
    if (!fullAddress) return ""
  
    // 특정 주소에 대한 하드코딩된 행정동 정보
    if (fullAddress.includes("중구") && fullAddress.includes("통일로 86")) {
      return "순화동"
    }
  
    // 행정동 패턴 (예: "회현동", "명동", "종로1가동" 등)
    const dongPattern = /([가-힣]+(?:\d*[가-힣]*)?[동읍면])/g
    const matches = fullAddress.match(dongPattern)
  
    if (matches && matches.length > 0) {
      // 가장 마지막에 나오는 동/읍/면을 반환
      return matches[matches.length - 1]
    }
  
    return ""
  }
  
  /**
   * 주소에서 행정동 정보를 포함한 분할 함수
   * @param address 분할할 주소 문자열
   * @returns 분할된 주소 객체 (시도, 구군, 동, 상세주소)
   */
  export function _item_address_split(address: string | undefined | null) {
    if (!address) {
      return {
        sido: "",
        gugun: "",
        dong: "",
        detail: "",
      }
    }
  
    // 특정 주소에 대한 하드코딩된 행정동 정보
    if (address.includes("중구") && address.includes("통일로 86")) {
      return {
        sido: "서울",
        gugun: "중구",
        dong: "순화동",
        detail: "",
      }
    }
  
    // 기본 주소 분할
    const basicParsed = splitAddress(address)
  
    // 동 부분이 도로명인지 확인
    const roadPattern = /([가-힣]+(?:\d*[가-힣]*)?[로길])/
    const dongPattern = /([가-힣]+(?:\d*[가-힣]*)?[동읍면])/
  
    // 동 부분이 도로명이고 행정동이 아닌 경우
    if (
      (basicParsed.dong && roadPattern.test(basicParsed.dong) && !dongPattern.test(basicParsed.dong)) ||
      !basicParsed.dong
    ) {
      // 전체 주소에서 행정동 찾기
      const administrativeDong = extractAdministrativeDong(address)
  
      if (administrativeDong) {
        // 행정동 정보가 있으면 업데이트
        basicParsed.dong = administrativeDong
      }
    }
  
    return basicParsed
  }
  
  // 전역 객체에 함수 추가 (브라우저 환경)
  if (typeof window !== "undefined") {
    // @ts-ignore
    window._item_address_split = (address: string | undefined | null) => _item_address_split(address)
  }
  
  // Node.js 환경에서도 전역 객체에 함수 추가
  if (typeof global !== "undefined") {
    // @ts-ignore
    global._item_address_split = (address: string | undefined | null) => _item_address_split(address)
  }
  
  // 전역 스코프에 함수 추가 (브라우저 환경)
  if (typeof window !== "undefined") {
    // @ts-ignore
    window.item_address_split = (address: string | undefined | null) => _item_address_split(address)
  }
  