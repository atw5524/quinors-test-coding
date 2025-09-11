export interface Post {
    id?: string
    author: {
      id: string
      name: string
      position?: string
    }
    content: string
    type: "notice" | "general" | "question" | "discussion"
    likes: { userId: string; name: string }[]
    comments: Comment[]
    isPinned: boolean
    createdAt: string
    updatedAt: string
    title?: string
  }
  
  export interface Comment {
    id?: string
    author: {
      id: string
      name: string
      position?: string
    }
    content: string
    createdAt: string
    updatedAt: string
  }
  
  