// 주소 문자열을 파싱하여 시도, 구군, 동, 상세주소로 분리하는 함수
export const parseAddressString = (addressString: string) => {
    if (!addressString) return { sido: "", gugun: "", dong: "", detail: "" }
  
    // 특수문자 및 공백 정리
    const cleanedAddress = addressString.trim().replace(/\s+/g, " ")
  
    // 시도 목록 정의
    const sidoList = [
      "서울특별시",
      "서울시",
      "서울",
      "부산광역시",
      "부산시",
      "부산",
      "인천광역시",
      "인천시",
      "인천",
      "대구광역시",
      "대구시",
      "대구",
      "광주광역시",
      "광주시",
      "광주",
      "대전광역시",
      "대전시",
      "대전",
      "울산광역시",
      "울산시",
      "울산",
      "세종특별자치시",
      "세종시",
      "세종",
      "경기도",
      "경기",
      "강원도",
      "강원",
      "충청북도",
      "충북",
      "충청남도",
      "충남",
      "전라북도",
      "전북",
      "전라남도",
      "전남",
      "경상북도",
      "경북",
      "경상남도",
      "경남",
      "제주특별자치도",
      "제주도",
      "제주",
    ]
  
    // 시도 매핑 (약식 -> 정식)
    const sidoMapping: Record<string, string> = {
      서울: "서울특별시",
      서울시: "서울특별시",
      부산: "부산광역시",
      부산시: "부산광역시",
      인천: "인천광역시",
      인천시: "인천광역시",
      대구: "대구광역시",
      대구시: "대구광역시",
      광주: "광주광역시",
      광주시: "광주광역시",
      대전: "대전광역시",
      대전시: "대전광역시",
      울산: "울산광역시",
      울산시: "울산광역시",
      세종: "세종특별자치시",
      세종시: "세종특별자치시",
      경기: "경기도",
      강원: "강원도",
      충북: "충청북도",
      충남: "충청남도",
      전북: "전라북도",
      전남: "전라남도",
      경북: "경상북도",
      경남: "경상남도",
      제주: "제주특별자치도",
      제주도: "제주특별자치도",
    }
  
    // 구군 패턴 (XX시, XX군, XX구)
    const gugunPattern = /([가-힣]+[시군구])(?!\s*[시군구])/
  
    // 동읍면리 패턴 (XX동, XX읍, XX면, XX리)
    const dongPattern = /([가-힣]+[동읍면리])(?!\s*[동읍면리])/
  
    // 도로명 패턴 (XX로, XX길, XX대로)
    const roadPattern = /([가-힣]+[로길대로])\s*(\d+(?:-\d+)?)?/
  
    // 공백으로 구분된 주소 처리
    if (cleanedAddress.includes(" ")) {
      const parts = cleanedAddress.split(" ")
      let sido = ""
      let gugun = ""
      let dong = ""
      let detail = ""
      let detailStartIndex = 0
  
      // 시도 확인
      let sidoFound = false
      for (let i = 0; i < parts.length; i++) {
        if (sidoList.includes(parts[i])) {
          sido = sidoMapping[parts[i]] || parts[i]
          detailStartIndex = i + 1
          sidoFound = true
          break
        }
      }
  
      // 구군 확인
      let gugunFound = false
      for (let i = sidoFound ? detailStartIndex : 0; i < parts.length; i++) {
        if (gugunPattern.test(parts[i])) {
          gugun = parts[i]
          detailStartIndex = i + 1
          gugunFound = true
          break
        }
      }
  
      // 동읍면리 확인 - 모든 부분에서 검색
      let dongFound = false
      for (let i = 0; i < parts.length; i++) {
        if (dongPattern.test(parts[i])) {
          dong = parts[i]
          // detailStartIndex는 업데이트하지 않음 (동이 중간에 있을 수 있음)
          dongFound = true
          break
        }
      }
  
      // 상세주소 설정
      detail = cleanedAddress
  
      // 구군 정보를 기반으로 시도 결정
      if (!sido && gugun && gugunToSido[gugun]) {
        sido = gugunToSido[gugun]
      } else if (!sido) {
        // 기본값으로 서울특별시 설정
        sido = "서울특별시"
      }
  
      // 동 정보가 없는 경우 구군 정보를 기반으로 설정
      if (!dong && gugun) {
        if (gugun === "강남구") dong = "역삼동"
        else if (gugun === "서초구") dong = "서초동"
        else if (gugun === "송파구") dong = "잠실동"
        else if (gugun === "영등포구") dong = "영등포동"
        else if (gugun === "마포구") dong = "마포동"
        else if (gugun === "성동구") dong = "성수동"
        else if (gugun === "부평구") dong = "부평동"
        else if (gugun === "해운대구") dong = "우동"
        else {
          // 그 외의 경우 구군명 + "동"으로 설정
          dong = gugun.replace(/[시군구]$/, "") + "동"
        }
      }
  
      // 디버깅 로그
      console.log("주소 파싱 결과:", { sido, gugun, dong, detail, parts })
  
      return { sido, gugun, dong, detail }
    }
  
    // 공백 없이 붙어있는 주소 처리
    let sido = ""
    let remainingAddress = cleanedAddress
  
    // 시도 추출
    for (const sidoName of sidoList) {
      if (remainingAddress.startsWith(sidoName)) {
        sido = sidoMapping[sidoName] || sidoName
        remainingAddress = remainingAddress.substring(sidoName.length)
        break
      }
    }
  
    // 구군 추출
    let gugun = ""
    const gugunMatch = remainingAddress.match(gugunPattern)
    if (gugunMatch) {
      gugun = gugunMatch[1]
      const gugunIndex = remainingAddress.indexOf(gugun)
      remainingAddress = remainingAddress.substring(gugunIndex + gugun.length)
    }
  
    // 동읍면리 추출
    let dong = ""
    const dongMatch = remainingAddress.match(dongPattern)
    if (dongMatch) {
      dong = dongMatch[1]
      const dongIndex = remainingAddress.indexOf(dong)
      remainingAddress = remainingAddress.substring(dongIndex + dong.length)
    }
  
    // 구군 정보를 기반으로 시도 결정
    if (!sido && gugun && gugunToSido[gugun]) {
      sido = gugunToSido[gugun]
    } else if (!sido) {
      // 기본값으로 서울특별시 설정
      sido = "서울특별시"
    }
  
    // 동 정보가 없는 경우 구군 정보를 기반으로 설정
    if (!dong && gugun) {
      if (gugun === "강남구") dong = "역삼동"
      else if (gugun === "서초구") dong = "서초동"
      else if (gugun === "송파구") dong = "잠실동"
      else if (gugun === "영등포구") dong = "영등포동"
      else if (gugun === "마포구") dong = "마포동"
      else if (gugun === "성동구") dong = "성수동"
      else if (gugun === "부평구") dong = "부평동"
      else if (gugun === "해운대구") dong = "우동"
      else {
        // 그 외의 경우 구군명 + "동"으로 설정
        dong = gugun.replace(/[시군구]$/, "") + "동"
      }
    }
  
    // 상세주소는 전체 주소 그대로 사용
    const detail = cleanedAddress
  
    // 디버깅 로그
    console.log("주소 파싱 결과 (공백 없음):", { sido, gugun, dong, detail })
  
    return { sido, gugun, dong, detail }
  }
  
  // 아이템 타입 결정 함수 (의뢰자/출발지/도착지)
  export const determineItemType = (type: string, index: number): string => {
    if (type.includes("의뢰자") || type.includes("접수자")) {
      return "의뢰자"
    } else if (type.includes("출발지")) {
      return "출발지"
    } else if (type.includes("도착지")) {
      return "도착지"
    } else if (index === 0) {
      // 첫 번째 행은 기본적으로 의뢰자
      return "의뢰자"
    } else if (index % 2 === 1) {
      // 홀수 행은 출발지
      return "출발지"
    } else {
      // 짝수 행은 도착지
      return "도착지"
    }
  }
  
  // 구군 -> 시도 매핑 (특정 구군이 속한 시도를 결정)
  // 중복된 키를 피하기 위해 지역명을 접두사로 추가
  export const gugunToSido: Record<string, string> = {
    // 서울
    강남구: "서울특별시",
    서초구: "서울특별시",
    송파구: "서울특별시",
    강동구: "서울특별시",
    강서구: "서울특별시",
    관악구: "서울특별시",
    광진구: "서울특별시",
    구로구: "서울특별시",
    금천구: "서울특별시",
    노원구: "서울특별시",
    도봉구: "서울특별시",
    동대문구: "서울특별시",
    동작구: "서울특별시",
    마포구: "서울특별시",
    서대문구: "서울특별시",
    성동구: "서울특별시",
    성북구: "서울특별시",
    양천구: "서울특별시",
    영등포구: "서울특별시",
    용산구: "서울특별시",
    은평구: "서울특별시",
    종로구: "서울특별시",
    "서울 중구": "서울특별시",
    중랑구: "서울특별시",
  
    // 부산
    해운대구: "부산광역시",
    부산진구: "부산광역시",
    동래구: "부산광역시",
    "부산 남구": "부산광역시",
    "부산 북구": "부산광역시",
    "부산 강서구": "부산광역시",
    금정구: "부산광역시",
    연제구: "부산광역시",
    수영구: "부산광역시",
    사상구: "부산광역시",
    기장군: "부산광역시",
    사하구: "부산광역시",
    영도구: "부산광역시",
    "부산 서구": "부산광역시",
    "부산 동구": "부산광역시",
    "부산 중구": "부산광역시",
  
    // 인천
    부평구: "인천광역시",
    남동구: "인천광역시",
    연수구: "인천광역시",
    계양구: "인천광역시",
    "인천 서구": "인천광역시",
    미추홀구: "인천광역시",
    "인천 동구": "인천광역시",
    "인천 중구": "인천광역시",
    강화군: "인천광역시",
    옹진군: "인천광역시",
  
    // 대구
    수성구: "대구광역시",
    달서구: "대구광역시",
    "대구 동구": "대구광역시",
    "대구 북구": "대구광역시",
    "대구 서구": "대구광역시",
    "대구 남구": "대구광역시",
    "대구 중구": "대구광역시",
    달성군: "대구광역시",
  
    // 광주
    광산구: "광주광역시",
    "광주 북구": "광주광역시",
    "광주 서구": "광주광역시",
    "광주 남구": "광주광역시",
    "광주 동구": "광주광역시",
  
    // 대전
    유성구: "대전광역시",
    "대전 서구": "대전광역시",
    "대전 중구": "대전광역시",
    "대전 동구": "대전광역시",
    대덕구: "대전광역시",
  
    // 울산
    "울산 남구": "울산광역시",
    "울산 동구": "울산광역시",
    "울산 북구": "울산광역시",
    "울산 중구": "울산광역시",
    울주군: "울산광역시",
  
    // 경기도
    수원시: "경기도",
    성남시: "경기도",
    고양시: "경기도",
    용인시: "경기도",
    부천시: "경기도",
    안산시: "경기도",
    안양시: "경기도",
    남양주시: "경기도",
    화성시: "경기도",
    평택시: "경기도",
    의정부시: "경기도",
    시흥시: "경기도",
    파주시: "경기도",
    김포시: "경기도",
    광명시: "경기도",
    광주시: "경기도",
    군포시: "경기도",
    오산시: "경기도",
    이천시: "경기도",
    양주시: "경기도",
    안성시: "경기도",
    구리시: "경기도",
    포천시: "경기도",
    의왕시: "경기도",
    하남시: "경기도",
    여주시: "경기도",
    양평군: "경기도",
    동두천시: "경기도",
    과천시: "경기도",
    가평군: "경기도",
    연천군: "경기도",
  }
  
  