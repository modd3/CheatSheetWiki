import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from './hooks/useTheme';
import { AuthProvider } from './hooks/useAuth';
import { AnimatePresence } from 'framer-motion';
import { CommandPaletteProvider } from './hooks/useCommandPalette';
import RootLayout from './components/RootLayout';
import HomePage from './pages/HomePage';
import NotesPage from './pages/NotesPage';
import ResumePage from './pages/ResumePage';
import ArticlePage from './pages/ArticlePage';
import ContributorsPage from './pages/ContributorsPage';
import ContributePage from './pages/ContributePage';
import AdminPage from './pages/AdminPage';
import CommandPalette from './components/CommandPalette';

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <CommandPaletteProvider>
            <RootLayout>
              <AnimatePresence mode="wait">
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/notes" element={<NotesPage />} />
                  <Route path="/resume" element={<ResumePage />} />
                  <Route path="/article/:slug" element={<ArticlePage />} />
                  <Route path="/contributors" element={<ContributorsPage />} />
                  <Route path="/contribute" element={<ContributePage />} />
                  <Route path="/contribute/edit/:slug" element={<ContributePage />} />
                  <Route path="/admin" element={<AdminPage />} />
                </Routes>
              </AnimatePresence>
              <CommandPalette />
            </RootLayout>
          </CommandPaletteProvider>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
