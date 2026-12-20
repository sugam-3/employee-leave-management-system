import { BrowserRouter } from 'react-router-dom'
import { ToastContainer } from 'react-toastify'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider, useTheme } from './context/ThemeContext'
import AppRoutes from './routes/AppRoutes'

function ThemedToasts() {
  const { theme } = useTheme()
  return <ToastContainer position="top-right" autoClose={4000} theme={theme} />
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
          <ThemedToasts />
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  )
}