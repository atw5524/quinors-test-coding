import type { Document } from "mongoose"

export interface SurchargeInfo {
  _id?: string
  date: string | Date
  type?: string
  types: string[]
  description: string
  createdAt?: Date
  updatedAt?: Date
  __v?: number
}

export interface SurchargeDocument extends Document, Omit<SurchargeInfo, "_id"> {
  _id: string | any
  date: Date | string | any
}