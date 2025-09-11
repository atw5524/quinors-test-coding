// 인터넷 ID 목록 가져오기
export async function getInternetIds(): Promise<any[]> {
    try {
      const response = await fetch("/api/internet-ids")
  
      if (!response.ok) {
        throw new Error(`API 오류: ${response.status}`)
      }
  
      const data = await response.json()
      return data
    } catch (error) {
      console.error("인터넷 ID 목록 가져오기 오류:", error)
      throw new Error("인터넷 ID 목록을 가져오는데 실패했습니다")
    }
  }
  
  // 기본 인터넷 ID 가져오기 (첫 번째 ID 또는 기본값)
  export async function getDefaultInternetId(): Promise<string> {
    try {
      const internetIds = await getInternetIds()
  
      if (internetIds && internetIds.length > 0) {
        return internetIds[0].username
      }
  
      return "새한" // 기본값
    } catch (error) {
      console.error("기본 인터넷 ID 가져오기 오류:", error)
      return "새한" // 오류 발생 시 기본값
    }
  }
  