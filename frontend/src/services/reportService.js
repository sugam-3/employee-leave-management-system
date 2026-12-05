import { cleanParams } from '../utils/params'
import api from './api'

const get = (path, params) => api.get(path, { params: cleanParams(params) }).then((response) => response.data)

export const getOverview = (params) => get('/reports/overview/', params)
export const getMonthlyReport = (params) => get('/reports/monthly/', params)
export const getDepartmentReport = (params) => get('/reports/department/', params)
export const getLeaveTypeReport = (params) => get('/reports/leave-types/', params)

// The CSV is fetched with the login cookie (it is private) and saved from memory.
export async function downloadReportCsv(params) {
  const response = await api.get('/reports/export/', {
    params: cleanParams(params),
    responseType: 'blob',
  })
  const url = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = url
  link.download = `leave-report-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}