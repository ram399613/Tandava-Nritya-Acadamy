import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import InteractiveEffects from '@/components/common/InteractiveEffects';

export const metadata = {
  title: 'Dance Academy | Classical & Contemporary Real-Time Conservatory',
  description: 'A premier classical Indian and global dance academy platform with real-time scheduling, attendance, and student portal.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <InteractiveEffects />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
