declare module "popbill" {
    interface PopbillConfig {
      LinkID: string
      SecretKey: string
      IsTest: boolean
      IPRestrictOnOff: boolean
      UseStaticIP: boolean
      UseLocalTimeYN: boolean
      defaultErrorHandler?: (error: any) => void
    }
  
    export function config(options: PopbillConfig): void
  
    export class BaseService {
      constructor(options: PopbillConfig)
  
      linkID: string
      secretKey: string
      isTest: boolean
      IPRestrictOnOff: boolean
      useStaticIP: boolean
      useLocalTimeYN: boolean
  
      corpNum: string
      userID: string
  
      defaultErrorHandler: (error: any) => void
    }
  
    export class KakaoService extends BaseService {
      constructor(options: PopbillConfig)
  
      linkID: string
      isTest: boolean
  
      sendATS_one(
        corpNum: string,
        templateCode: string,
        snd: string,
        content: string,
        altSubject: string,
        altContent: string,
        altSendType: string,
        reserveDT: string,
        receiverNum: string,
        receiverName: string,
        userID: string,
        requestNum: string,
        btns: any[],
        success: (result: any) => void,
        error: (error: any) => void,
      ): void
  
      // 다른 메서드들도 필요에 따라 추가
    }
  
    export function KakaoService(config: PopbillConfig): KakaoService
  }
  
  