export async function downloadFile(fileId: string, fileName: string) {
    try {
      const response = await fetch(`/api/files/${fileId}`, {
        headers: {
          "x-download": "true",
        },
      })
  
      if (!response.ok) {
        throw new Error("파일 다운로드에 실패했습니다.")
      }
  
      // Get the content type from the response headers
      const contentType = response.headers.get("content-type") || "application/octet-stream"
  
      // Convert response to blob with the correct content type
      const blob = await response.blob()
      const file = new Blob([blob], { type: contentType })
  
      // Create object URL
      const url = URL.createObjectURL(file)
  
      // Create hidden download link
      const link = document.createElement("a")
      link.style.display = "none"
      link.href = url
      link.download = fileName
  
      // Add to document, click, and cleanup
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
  
      // Cleanup object URL after a short delay
      setTimeout(() => {
        URL.revokeObjectURL(url)
      }, 100)
    } catch (error) {
      console.error("File download error:", error)
      throw error
    }
  }
  
  export async function deleteFile(fileId: string) {
    try {
      const confirmResponse = await fetch(`/api/files/${fileId}`, {
        method: "DELETE",
        headers: {
          "x-confirm-delete": "false",
        },
      })
  
      const confirmData = await confirmResponse.json()
  
      if (confirmResponse.status === 400 && confirmData.error === "CONFIRM_REQUIRED") {
        if (!window.confirm(confirmData.message)) {
          return false
        }
      } else if (!confirmResponse.ok) {
        throw new Error(`HTTP error! status: ${confirmResponse.status}`)
      }
  
      const deleteResponse = await fetch(`/api/files/${fileId}`, {
        method: "DELETE",
        headers: {
          "x-confirm-delete": "true",
        },
      })
  
      if (!deleteResponse.ok) {
        const errorData = await deleteResponse.json()
        throw new Error(errorData.error || `HTTP error! status: ${deleteResponse.status}`)
      }
  
      const data = await deleteResponse.json()
  
      if (data.success) {
        return true
      } else {
        throw new Error(data.error || "파일 삭제에 실패했습니다.")
      }
    } catch (error) {
      console.error("File deletion error:", error)
      throw error
    }
  }
  
  