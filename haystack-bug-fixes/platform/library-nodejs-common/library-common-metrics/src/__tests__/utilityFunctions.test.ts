import {
  AxiosError,
  type AxiosRequestHeaders,
  type AxiosResponse,
  type InternalAxiosRequestConfig
} from 'axios'
import { createHttpMetricLabels } from '../index'

describe('Utility Functions', () => {
  describe('createHttpMetricLabels', () => {
    it('should create labels for AxiosError with complete data', () => {
      const config: InternalAxiosRequestConfig = {
        method: 'POST',
        url: '/api/users',
        headers: {} as AxiosRequestHeaders
      }

      const request = {
        method: 'POST',
        path: '/api/users'
      }

      const response: AxiosResponse = {
        status: 400,
        data: {},
        statusText: 'Bad Request',
        headers: {},
        config,
        request
      }

      const axiosError = new AxiosError(
        'Bad Request',
        '400',
        config,
        request,
        response
      )
      const result = createHttpMetricLabels(axiosError)

      expect(result).toEqual({
        method: 'POST',
        endpoint: '/api/users',
        status_code: '400',
        error: 'AxiosError'
      })
    })

    it('should create labels for AxiosError with missing request data', () => {
      const config: InternalAxiosRequestConfig = {
        method: 'GET',
        url: '/api/test',
        headers: {} as AxiosRequestHeaders
      }

      const request = {
        method: 'GET',
        path: '/api/test'
      }

      const response: AxiosResponse = {
        status: 500,
        data: {},
        statusText: 'Internal Server Error',
        headers: {},
        config,
        request
      }

      // Create AxiosError with undefined request
      const axiosError = new AxiosError(
        'Internal Server Error',
        '500',
        config,
        undefined,
        response
      )
      const result = createHttpMetricLabels(axiosError)

      expect(result).toEqual({
        method: 'GET',
        endpoint: '/api/test',
        status_code: '500',
        error: 'AxiosError'
      })
    })

    it('should create labels for AxiosError with missing response data', () => {
      const config: InternalAxiosRequestConfig = {
        method: 'GET',
        url: '/api/test',
        headers: {} as AxiosRequestHeaders
      }

      const request = {
        method: 'GET',
        path: '/api/test'
      }

      // Create AxiosError with undefined response
      const axiosError = new AxiosError(
        'Network Error',
        'NETWORK_ERROR',
        config,
        request,
        undefined
      )
      const result = createHttpMetricLabels(axiosError)

      expect(result).toEqual({
        method: 'GET',
        endpoint: '/api/test',
        status_code: 'unknown',
        error: 'AxiosError'
      })
    })
  })
})
