import './globals.css'
import AuthProvider from '@/app/components/AuthProvider'
import { ReactNode } from 'react'
import { Toaster } from 'react-hot-toast'

export default function RootLayout({
  children,
}: {
  children: ReactNode
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <AuthProvider>
          {children}
        </AuthProvider>
        <Toaster />
      </body>
    </html>
  )
}