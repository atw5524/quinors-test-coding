// 다음 우편번호 API를 호출하는 함수
export const searchDaumAddress = async (address: string) => {
    try {
      const response = await fetch(`/api/daum-address?query=${encodeURIComponent(address)}`)
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      return await response.json()
    } catch (error) {
      console.error("다음 주소 검색 API 호출 오류:", error)
      throw error
    }
  }
  
  // 다음 우편번호 API 결과를 파싱하는 함수
  export const parseDaumAddressResult = (result: any) => {
    if (!result || !result.results || result.results.length === 0) {
      return null
    }
  
    const addressData = result.results[0]
    return {
      sido: addressData.sido || "",
      gugun: addressData.sigungu || "",
      dong: addressData.bname || "",
      detail: addressData.address || "",
      fullAddress: addressData.address || "",
      buildingName: addressData.buildingName || "",
      zonecode: addressData.zonecode || "",
      roadAddress: addressData.roadAddress || "",
      jibunAddress: addressData.jibunAddress || "",
    }
  }
  
  