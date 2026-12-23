import { Loader2 } from 'lucide-react'

export default function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center text-fg-2">
      <Loader2 className="mr-2 animate-spin" size={22} /> Loading...
    </div>
  )
}