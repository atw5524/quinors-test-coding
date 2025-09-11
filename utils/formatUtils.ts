export const formatDuration = (seconds: number): string => {
  if (seconds < 60) {
    return `${seconds}초`
  } else if (seconds < 3600) {
    const minutes = Math.floor(seconds / 60)
    return `${minutes}분`
  } else {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    return `${hours}시간 ${minutes}분`
  }
}

export const formatDistance = (meters: number): string => {
  if (meters < 1000) {
    return `${meters}m`
  } else {
    const km = (meters / 1000).toFixed(1)
    return `${km}km`
  }
}

export const easeInOutCubic = (t: number): number => {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}