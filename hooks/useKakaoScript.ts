import { useState, useEffect } from 'react'

export const useKakaoScript = () => {
  const [scriptLoaded, setScriptLoaded] = useState(false)
  const [scriptError, setScriptError] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window === "undefined") return

    // 이미 스크립트가 로드되어 있는지 확인
    if (window.kakao && window.kakao.maps) {
      console.log("카카오맵 스크립트가 이미 로드되어 있습니다.")
      setScriptLoaded(true)
      return
    }

    // 이미 스크립트 태그가 있는지 확인
    const existingScript = document.getElementById("kakao-maps-sdk")
    if (existingScript) {
      console.log("카카오맵 스크립트 태그가 이미 존재합니다.")
      setScriptLoaded(true)
      return
    }

    console.log("카카오맵 스크립트 로드 시작")

    // 스크립트 태그 생성
    const script = document.createElement("script")
    script.id = "kakao-maps-sdk"
    script.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${process.env.NEXT_PUBLIC_KAKAO_MAP_API_KEY || "a177d9d3342c9c7404c714ff507d660c"}&autoload=false`
    script.async = true

    // 스크립트 로드 이벤트 핸들러
    script.onload = () => {
      console.log("카카오맵 스크립트 로드 완료, maps.load 호출")
      window.kakao.maps.load(() => {
        console.log("카카오맵 API 로드 완료")
        setScriptLoaded(true)
      })
    }

    script.onerror = () => {
      console.error("카카오맵 스크립트 로드 실패")
      setScriptError("카카오맵 스크립트를 불러오는데 실패했습니다.")
    }

    // 스크립트 태그 추가
    document.head.appendChild(script)
  }, [])

  const retryLoad = () => {
    setScriptError(null)
    setScriptLoaded(false)
    
    // 기존 스크립트 제거
    const existingScript = document.getElementById("kakao-maps-sdk")
    if (existingScript) {
      existingScript.remove()
    }
    
    // 페이지 새로고침으로 재시도
    window.location.reload()
  }

  return {
    scriptLoaded,
    scriptError,
    retryLoad
  }
}