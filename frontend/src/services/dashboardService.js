import api from './api'

// The shape of the answer depends on your role (see the backend's /dashboard/ endpoint)
export const getDashboard = () => api.get('/dashboard/').then((response) => response.data)