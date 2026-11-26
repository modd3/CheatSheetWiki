import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from './hooks/useTheme';
import { AnimatePresence } from 'framer-motion';
import { CommandPaletteProvider } from './hooks/useCommandPalette';
import RootLayout from './components/RootLayout';
import HomePage from './pages/HomePage';
import NotesPage from './pages/NotesPage';
import ResumePage from './pages/ResumePage';
import ArticlePage from './pages/ArticlePage';
import ContributorsPage from './pages/ContributorsPage';
import AdminPage from './pages/AdminPage';
import CommandPalette from './components/CommandPalette';

function App() {
  return (
    <ThemeProvider>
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
                <Route path="/admin" element={<AdminPage />} />
              </Routes>
            </AnimatePresence>
            <CommandPalette />
          </RootLayout>
        </CommandPaletteProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;