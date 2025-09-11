import { useRef, useCallback } from 'react'
import { Position } from '../types/map'
import { AnimationService } from '../services/animationService'

export const useMarkerAnimation = () => {
  const animationServiceRef = useRef<AnimationService | null>(null)

  // 애니메이션 서비스 초기화
  const getAnimationService = useCallback(() => {
    if (!animationServiceRef.current) {
      animationServiceRef.current = new AnimationService()
    }
    return animationServiceRef.current
  }, [])

  const animateMarker = useCallback(async (
    marker: any,
    infoWindow: any | null,
    startPos: Position,
    endPos: Position,
    duration = 2000
  ) => {
    const service = getAnimationService()
    
    try {
      await service.animateMarkerMovement(marker, infoWindow, startPos, endPos, duration)
    } catch (error) {
      console.error("마커 애니메이션 실패:", error)
      
      // 애니메이션 실패 시 즉시 이동
      try {
        marker.setPosition(new window.kakao.maps.LatLng(endPos.lat, endPos.lng))
        if (infoWindow) {
          infoWindow.setPosition(new window.kakao.maps.LatLng(endPos.lat, endPos.lng))
        }
      } catch (fallbackError) {
        console.error("마커 직접 이동 중 오류:", fallbackError)
      }
    }
  }, [getAnimationService])

  const cancelAnimation = useCallback(() => {
    const service = getAnimationService()
    service.cancelAnimation()
  }, [getAnimationService])

  const isAnimating = useCallback(() => {
    const service = getAnimationService()
    return service.isAnimating()
  }, [getAnimationService])

  // 컴포넌트 언마운트 시 애니메이션 정리
  const cleanup = useCallback(() => {
    if (animationServiceRef.current) {
      animationServiceRef.current.cancelAnimation()
      animationServiceRef.current = null
    }
  }, [])

  return {
    animateMarker,
    cancelAnimation,
    isAnimating,
    cleanup
  }
}