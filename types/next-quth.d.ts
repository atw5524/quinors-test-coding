declare module "next-auth" {
    /**
     * next-auth의 Session 인터페이스를 확장합니다
     */
    interface Session {
      user: {
        name?: string | null
        email?: string | null
        image?: string | null
        id?: string // id 필드 추가
      }
    }
  }