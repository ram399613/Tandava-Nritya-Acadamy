import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import InteractiveEffects from '@/components/InteractiveEffects';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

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
          <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
            <Navbar />
            <main style={{ flex: 1 }}>{children}</main>
            <Footer />
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
