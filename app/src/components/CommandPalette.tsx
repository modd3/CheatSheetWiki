import { CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from './ui/command';
import { useCommandPalette } from '../hooks/useCommandPalette';
import { Home, FileText, User, BookOpen } from 'lucide-react';

export default function CommandPalette() {
  const { open, setOpen } = useCommandPalette();

  const navigate = (path: string) => {
    window.location.href = path;
    setOpen(false);
  };

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Type a command or search..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandGroup heading="Navigation">
          <CommandItem onSelect={() => navigate('/')}>
            <Home className="mr-2 h-4 w-4" />
            <span>Home</span>
          </CommandItem>
          <CommandItem onSelect={() => navigate('/notes')}>
            <FileText className="mr-2 h-4 w-4" />
            <span>Notes</span>
          </CommandItem>
          <CommandItem onSelect={() => navigate('/resume')}>
            <User className="mr-2 h-4 w-4" />
            <span>Resume</span>
          </CommandItem>
        </CommandGroup>
        <CommandGroup heading="Resources">
          <CommandItem onSelect={() => navigate('/article/getting-started')}>
            <BookOpen className="mr-2 h-4 w-4" />
            <span>Getting Started Guide</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}