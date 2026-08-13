import type { AxiosRequestConfig, AxiosResponse, AxiosStatic } from 'axios'
import axios from 'axios'
import type { Counter } from 'prom-client'
import type z from 'zod'
import {
  safeParsePayload,
  strictParsePayload
} from '../utils/guards/parsePayload'

/**
 * Combined type that includes both axios static methods and validation methods
 */
export type AxiosStaticValidator = AxiosStatic & AxiosValidator

/**
 * Optional metrics counters for tracking validation errors
 */
type AxiosValidatorMetrics = {
  request?: Counter
  response?: Counter
}

export function createAxiosWithValidation(
  axios: AxiosStatic
): AxiosStaticValidator {
  return Object.assign(new AxiosValidator(axios), axios)
}

class AxiosValidator {
  private readonly axios: AxiosStatic
  private _reqErrorCounter?: Counter
  private _resErrorCounter?: Counter

  constructor(axios: AxiosStatic, metrics?: AxiosValidatorMetrics) {
    this.axios = axios
    this._reqErrorCounter = metrics?.request
    this._resErrorCounter = metrics?.response
  }

  /**
   * Sets the request validation error counter (can only be set once)
   */
  set reqErrorCounter(counter: Counter) {
    if (this._reqErrorCounter) {
      return
    }
    this._reqErrorCounter = counter
  }

  /**
   * Sets the response validation error counter (can only be set once)
   */
  set resErrorCounter(counter: Counter) {
    if (this._resErrorCounter) {
      return
    }
    this._resErrorCounter = counter
  }

  /************************************************************
   * Safe parsing methods
   *
   * Validate request/response payloads with Zod schemas, logging errors but not throwing.
   * Return type is not guaranteed since validation can fail silently.
   ************************************************************/

  /**
   * GET request with safe response validation that logs errors but doesn't throw
   */
  async getAndSafeParse<T extends z.ZodTypeAny>(
    resSchema: T,
    url: string,
    config?: AxiosRequestConfig
  ): Promise<AxiosResponse<unknown>> {
    return this.axios.get(url, config).then(res => {
      safeParsePayload(resSchema, res.data, this._resErrorCounter)
      return res
    })
  }

  /**
   * POST request with safe request/response validation that logs errors but doesn't throw
   */
  async postAndSafeParse<TReq extends z.ZodTypeAny, TRes extends z.ZodTypeAny>(
    reqSchema: TReq,
    resSchema: TRes,
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<AxiosResponse<unknown>> {
    safeParsePayload(reqSchema, data, this._reqErrorCounter)
    return this.axios.post(url, data, config).then(res => {
      safeParsePayload(resSchema, res.data, this._resErrorCounter)
      return res
    })
  }

  /**
   * PUT request with safe request/response validation that logs errors but doesn't throw
   */
  async putAndSafeParse<TReq extends z.ZodTypeAny, TRes extends z.ZodTypeAny>(
    reqSchema: TReq,
    resSchema: TRes,
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<AxiosResponse<unknown>> {
    safeParsePayload(reqSchema, data, this._reqErrorCounter)
    return this.axios.put(url, data, config).then(res => {
      safeParsePayload(resSchema, res.data, this._resErrorCounter)
      return res
    })
  }

  /**
   * DELETE request with safe response validation that logs errors but doesn't throw
   */
  async deleteAndSafeParse<T extends z.ZodTypeAny>(
    resSchema: T,
    url: string,
    config?: AxiosRequestConfig
  ): Promise<AxiosResponse<unknown>> {
    return this.axios.delete(url, config).then(res => {
      safeParsePayload(resSchema, res.data, this._resErrorCounter)
      return res
    })
  }

  /**
   * PATCH request with safe request/response validation that logs errors but doesn't throw
   */
  async patchAndSafeParse<TReq extends z.ZodTypeAny, TRes extends z.ZodTypeAny>(
    reqSchema: TReq,
    resSchema: TRes,
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<AxiosResponse<unknown>> {
    safeParsePayload(reqSchema, data, this._reqErrorCounter)
    return this.axios.patch(url, data, config).then(res => {
      safeParsePayload(resSchema, res.data, this._resErrorCounter)
      return res
    })
  }

  /************************************************************
   * Strict parsing methods
   *
   * Validate request/response payloads with Zod schemas, logging errors and throwing.
   * So return is properly typed.
   ************************************************************/

  /**
   * GET request with strict response validation that throws on validation errors
   */
  async getAndParse<T extends z.ZodTypeAny>(
    responseSchema: T,
    url: string,
    config: AxiosRequestConfig
  ): Promise<AxiosResponse<z.infer<T>>> {
    return this.axios.get(url, config).then(res => {
      strictParsePayload(responseSchema, res.data, this._resErrorCounter)
      return res
    })
  }

  /**
   * POST request with strict request/response validation that throws on validation errors
   */
  async postAndParse<TReq extends z.ZodTypeAny, TRes extends z.ZodTypeAny>(
    reqSchema: TReq,
    resSchema: TRes,
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<AxiosResponse<z.infer<TRes>>> {
    const validReqData = strictParsePayload(
      reqSchema,
      data,
      this._reqErrorCounter
    )
    return this.axios.post(url, validReqData, config).then(res => {
      strictParsePayload(resSchema, res.data, this._resErrorCounter)
      return res
    })
  }

  /**
   * PUT request with strict request/response validation that throws on validation errors
   */
  async putAndParse<TReq extends z.ZodTypeAny, TRes extends z.ZodTypeAny>(
    reqSchema: TReq,
    resSchema: TRes,
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<AxiosResponse<z.infer<TRes>>> {
    const validReqData = strictParsePayload(
      reqSchema,
      data,
      this._reqErrorCounter
    )
    return this.axios.put(url, validReqData, config).then(res => {
      strictParsePayload(resSchema, res.data, this._resErrorCounter)
      return res
    })
  }

  /**
   * DELETE request with strict response validation that throws on validation errors
   */
  async deleteAndParse<T extends z.ZodTypeAny>(
    resSchema: T,
    url: string,
    config?: AxiosRequestConfig
  ): Promise<AxiosResponse<z.infer<T>>> {
    return this.axios.delete(url, config).then(res => {
      strictParsePayload(resSchema, res.data, this._resErrorCounter)
      return res
    })
  }

  /**
   * PATCH request with strict request/response validation that throws on validation errors
   */
  async patchAndParse<TReq extends z.ZodTypeAny, TRes extends z.ZodTypeAny>(
    reqSchema: TReq,
    resSchema: TRes,
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<AxiosResponse<z.infer<TRes>>> {
    const validReqData = strictParsePayload(
      reqSchema,
      data,
      this._reqErrorCounter
    )
    return this.axios.patch(url, validReqData, config).then(res => {
      strictParsePayload(resSchema, res.data, this._resErrorCounter)
      return res
    })
  }
}

export const axiosWithValidation = createAxiosWithValidation(axios)
