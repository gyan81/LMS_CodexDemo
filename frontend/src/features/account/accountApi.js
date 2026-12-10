import { useEffect, useState } from 'react'
import axios from 'axios'

export const dashboardPaths = {
  student: '/student-dashboard',
  faculty: '/faculty-dashboard',
  admin: '/admin-dashboard',
}

export const accountApi = axios.create({ baseURL: '/api/account', timeout: 10000 })

export function accountError(error, fallback) {
  return error.response?.data?.message ?? fallback
}

export function useAccountData(path) {
  const [request, setRequest] = useState({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    accountApi.get(path, { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setRequest({ status: 'ready', data })
    }).catch((error) => {
      if (!controller.signal.aborted) {
        setRequest({ status: error.response?.status === 401 ? 'signed-out' : 'error' })
      }
    })
    return () => controller.abort()
  }, [path, attempt])

  function retry() {
    setRequest({ status: 'loading' })
    setAttempt((previous) => previous + 1)
  }

  return { ...request, retry }
}
