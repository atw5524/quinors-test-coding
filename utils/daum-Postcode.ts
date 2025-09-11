// 다음 우편번호 스크립트 로드 함수
export const loadDaumPostcodeScript = (): Promise<boolean> => {
  return new Promise((resolve) => {
    // 이미 스크립트가 로드되어 있는지 확인
    if (document.getElementById("daum-postcode-script") || (window as any).daum?.Postcode) {
      resolve(true)
      return
    }

    // 스크립트 로드
    const script = document.createElement("script")
    script.id = "daum-postcode-script"
    script.src = "//t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js"
    script.async = true

    script.onload = () => {
      resolve(true)
    }

    script.onerror = () => {
      resolve(false)
    }

    document.body.appendChild(script)
  })
}

// 다음 우편번호 팝업 열기 함수
export const openDaumPostcode = (onComplete: (data: any) => void): Promise<void> => {
  return new Promise(async (resolve, reject) => {
    try {
      // 스크립트 로드 확인
      const isLoaded = await loadDaumPostcodeScript()
      if (!isLoaded || !(window as any).daum?.Postcode) {
        reject(new Error("다음 우편번호 스크립트 로드 실패"))
        return
      }

      // 다음 우편번호 팝업 생성
      new (window as any).daum.Postcode({
        oncomplete: function(data: any) {
          // 도로명주소와 지번주소 조합
          let fullAddress = data.roadAddress // 도로명주소
          if (data.jibunAddress) {
            fullAddress += ` (${data.jibunAddress})` // 지번주소 추가
          }
          
          const addressData = {
            zonecode: data.zonecode, // 우편번호
            address: fullAddress, // 도로명주소 (지번주소)
            roadAddress: data.roadAddress, // 도로명주소만
            jibunAddress: data.jibunAddress, // 지번주소만
            buildingName: data.buildingName, // 건물명
            apartment: data.apartment // 공동주택 여부
          }
          
          onComplete(addressData)
          resolve()
        },
        onclose: function(state: string) {
          if (state === 'FORCE_CLOSE' || state === 'COMPLETE_CLOSE') {
            resolve()
          }
        },
        width: '100%',
        height: '100%'
      }).open()

    } catch (error) {
      reject(error)
    }
  })
}