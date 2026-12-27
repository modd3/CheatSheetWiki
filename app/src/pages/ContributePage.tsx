import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Clock,
  Eye,
  EyeOff,
  FilePlus2,
  FileText,
  Github,
  ImagePlus,
  LogOut,
  PenLine,
  Rocket,
  Search,
  Send,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import LogoBlock from '../components/LogoBlock';
import Footer from '../components/Footer';
import HeaderWave from '../components/HeaderWave';
import { useAuth } from '../hooks/useAuth';
import { useArticle, useArticles, useMySubmissions } from '../lib/hooks';
import * as api from '../lib/api';
import { categories, type Article, type Category, type Submission, type SubmissionKind } from '../lib/api';
import { renderMarkdown } from '../lib/markdown';
import { useSeo } from '../lib/seo';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function insertAtCursor(
  ref: React.RefObject<HTMLTextAreaElement | null>,
  current: string,
  setCurrent: (value: string) => void,
  text: string,
) {
  const element = ref.current;
  if (!element) {
    setCurrent(current + text);
    return;
  }
  const start = element.selectionStart ?? current.length;
  const end = element.selectionEnd ?? start;
  const next = current.slice(0, start) + text + current.slice(end);
  setCurrent(next);
  requestAnimationFrame(() => {
    element.focus();
    const position = start + text.length;
    element.selectionStart = position;
    element.selectionEnd = position;
  });
}

function statusPillClass(status: string): string {
  if (status === 'approved') return 'pill pill-approved';
  if (status === 'rejected') return 'pill pill-rejected';
  return 'pill pill-pending';
}

function roleLabel(role: string): string {
  if (role === 'admin') return 'admin';
  if (role === 'reviewer') return 'reviewer';
  return 'contributor';
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function Avatar({
  name,
  avatarUrl,
  size = 44,
}: {
  name: string;
  avatarUrl?: string | null;
  size?: number;
}) {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        width={size}
        height={size}
        className="rounded-full border border-[var(--border)] object-cover flex-shrink-0"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="rounded-full border border-[var(--border)] bg-[var(--border)] flex items-center justify-center font-mono text-[12px] text-[var(--muted-foreground)] flex-shrink-0"
      style={{ width: size, height: size }}
    >
      {initials(name) || '?'}
    </span>
  );
}

function PageHeader({ title }: { title: string }) {
  return (
    <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-10">
      <LogoBlock />
      <h1 className="font-mono text-[22px] text-[var(--heading)]">
        <span className="text-[var(--muted-foreground)]">$ </span>
        {title}
      </h1>
      <div className="flex items-center gap-3 font-mono text-[11px] text-[var(--muted-foreground)] mx-4">
        <Link to="/notes" className="hover:text-red-500 transition-colors">
          notes
        </Link>
        <span>&middot;</span>
        <Link to="/contributors" className="hover:text-red-500 transition-colors">
          contributors
        </Link>
        <span>&middot;</span>
        <Link to="/" className="hover:text-red-500 transition-colors">
          cd ~
        </Link>
      </div>
      <HeaderWave />
    </div>
  );
}

// ---------- Auth panel ----------

function AuthPanel({ editSlug }: { editSlug?: string }) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [github, setGithub] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(username.trim().toLowerCase(), password);
      } else {
        await register({
          name: name.trim(),
          username: username.trim().toLowerCase(),
          password,
          github: github.trim() || undefined,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-8 items-start">
      <div>
        <div className="inline-flex items-center gap-2 pill mb-5">
          <PenLine size={11} /> contributor workflow
        </div>
        <h2 className="font-mono text-[26px] text-[var(--foreground)] leading-tight">
          Share what you know.
          <br />
          <span className="text-[var(--heading)]">Get reviewed. Get credited.</span>
        </h2>
        <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed mt-4 max-w-[520px]">
          Contribute cheat sheets and field notes directly on cheatsheet.wiki. Draft an article or
          suggest an edit, a reviewer checks it, and approved work is published with your byline.
        </p>

        {editSlug && (
          <div className="panel-soft p-3 mt-5 font-mono text-[11px] text-[var(--muted-foreground)] flex items-center gap-2">
            <PenLine size={12} className="text-red-500 flex-shrink-0" />
            Sign in to suggest an edit for <span className="text-[var(--foreground)]">{editSlug}</span>
          </div>
        )}

        <div className="grid sm:grid-cols-3 gap-3 mt-8">
          {[
            { n: '01', title: 'draft', body: 'Write markdown or propose changes to an existing note.' },
            { n: '02', title: 'review', body: 'A reviewer approves or leaves feedback before it goes live.' },
            { n: '03', title: 'publish', body: 'Approved work appears on the site with your byline.' },
          ].map((step) => (
            <div key={step.n} className="panel p-4">
              <span className="font-mono text-[10px] text-red-500">{step.n}</span>
              <h3 className="font-mono text-[12px] text-[var(--foreground)] mt-2">[ {step.title} ]</h3>
              <p className="text-[12px] text-[var(--muted-foreground)] leading-relaxed mt-1.5">
                {step.body}
              </p>
            </div>
          ))}
        </div>

        <div className="panel-soft p-4 mt-6">
          <p className="font-mono text-[11px] text-[var(--foreground)] mb-2">what you can submit</p>
          <ul className="space-y-1.5 text-[12px] text-[var(--muted-foreground)]">
            <li>— new cheat sheets in software dev, red team, blue team, bug bounty, or life</li>
            <li>— corrections, clearer explanations, and fresh code examples on existing notes</li>
            <li>— tag cleanups and additions that make notes easier to find</li>
          </ul>
        </div>
      </div>

      <div className="panel p-5 md:p-6">
        <div className="flex items-center gap-1 border-b border-[var(--border)] pb-3 mb-5">
          <button
            type="button"
            className={`tab-btn ${mode === 'login' ? 'tab-btn-active' : ''}`}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            sign in
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'register' ? 'tab-btn-active' : ''}`}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
          >
            create account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="field-label" htmlFor="auth-name">
                  display name
                </label>
                <input
                  id="auth-name"
                  className="field"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ada Lovelace"
                  maxLength={80}
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor="auth-github">
                  github username <span className="opacity-60">(optional)</span>
                </label>
                <div className="relative">
                  <Github
                    size={13}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]"
                  />
                  <input
                    id="auth-github"
                    className="field pl-9"
                    value={github}
                    onChange={(e) => setGithub(e.target.value)}
                    placeholder="octocat"
                    maxLength={80}
                  />
                </div>
              </div>
            </>
          )}
          <div>
            <label className="field-label" htmlFor="auth-username">
              username
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-[12px] text-[var(--muted-foreground)]">
                @
              </span>
              <input
                id="auth-username"
                className="field pl-7"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="ada"
                autoComplete="username"
                maxLength={30}
                required
              />
            </div>
            {mode === 'register' && (
              <p className="field-hint">2–30 lowercase letters, numbers, or hyphens.</p>
            )}
          </div>
          <div>
            <label className="field-label" htmlFor="auth-password">
              password
            </label>
            <input
              id="auth-password"
              type="password"
              className="field"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'at least 8 characters' : '••••••••'}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              minLength={mode === 'register' ? 8 : undefined}
              required
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 font-mono text-[11px] text-red-500 border border-red-500/30 rounded-md px-3 py-2 bg-red-500/5">
              <X size={13} className="mt-0.5 flex-shrink-0" />
              <span className="break-words">{error}</span>
            </div>
          )}

          <button type="submit" className="btn-primary w-full py-2.5" disabled={busy}>
            {busy ? 'working...' : mode === 'login' ? 'sign in →' : 'create account →'}
          </button>
        </form>

        <p className="font-mono text-[10px] text-[var(--muted-foreground)] mt-5 leading-relaxed">
          Accounts are only used for attribution, submissions, and review updates. Maintainers can
          still sign in with the API token at{' '}
          <Link to="/admin" className="text-red-500 hover:underline">
            /admin
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

// ---------- Article editor ----------

function ArticleEditor({
  mode,
  article,
  onSubmitted,
  onCancel,
}: {
  mode: SubmissionKind;
  article?: Article;
  onSubmitted: (submission: Submission) => void;
  onCancel?: () => void;
}) {
  const initialArticle = mode === 'edit' ? article : undefined;
  const [title, setTitle] = useState(initialArticle?.title ?? '');
  const [slug, setSlug] = useState(initialArticle?.slug ?? '');
  const [category, setCategory] = useState<Category>(
    initialArticle?.category ?? 'software development',
  );
  const [date, setDate] = useState(initialArticle?.date ?? new Date().toISOString().slice(0, 10));
  const [readingTime, setReadingTime] = useState(initialArticle?.readingTime ?? '5 min');
  const [description, setDescription] = useState(initialArticle?.description ?? '');
  const [content, setContent] = useState(initialArticle?.content ?? '');
  const [tagsInput, setTagsInput] = useState((initialArticle?.tags ?? []).join(', '));
  const [note, setNote] = useState('');
  const [slugTouched, setSlugTouched] = useState(Boolean(initialArticle));
  const [showPreview, setShowPreview] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const previewHtml = useMemo(() => renderMarkdown(content).html, [content]);

  const handleImageFile = async (file: File) => {
    setImageBusy(true);
    setImageError(null);
    try {
      const uploaded = await api.uploadImage(file, '/api/media');
      const alt = file.name.replace(/\.[^.]+$/, '').replace(/[[\]]/g, '') || 'image';
      insertAtCursor(contentRef, content, setContent, `![${alt}](${uploaded.url})\n\n`);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setImageBusy(false);
    }
  };

  const handleTitleChange = (value: string) => {
    setTitle(value);
    if (mode === 'new' && !slugTouched) setSlug(slugify(value));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const tags = tagsInput
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean);

      const submission = await api.createSubmission({
        kind: mode,
        articleSlug: mode === 'edit' ? article?.slug : undefined,
        slug: mode === 'new' ? slug : article?.slug,
        title: title.trim(),
        category,
        date,
        readingTime: readingTime.trim(),
        description: description.trim(),
        content,
        tags,
        codeBlocks: mode === 'edit' ? article?.codeBlocks ?? [] : [],
        note: note.trim(),
      });

      if (mode === 'new') {
        setTitle('');
        setSlug('');
        setCategory('software development');
        setDate(new Date().toISOString().slice(0, 10));
        setReadingTime('5 min');
        setDescription('');
        setContent('');
        setTagsInput('');
        setNote('');
        setSlugTouched(false);
      } else {
        setNote('');
      }
      onSubmitted(submission);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-mono text-[15px] text-[var(--foreground)]">
            {mode === 'new' ? 'new cheat sheet' : `suggest an edit to /${article?.slug ?? ''}`}
          </h2>
          <p className="font-mono text-[11px] text-[var(--muted-foreground)] mt-1">
            {mode === 'new'
              ? 'markdown supported: ## headings, lists, **bold**, [links](url), and fenced code blocks.'
              : 'submit the full updated note; only the changed fields are applied on approval.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {onCancel && (
            <button type="button" className="btn" onClick={onCancel}>
              cancel
            </button>
          )}
          <label className="btn cursor-pointer flex items-center gap-1.5">
            <ImagePlus size={12} />
            {imageBusy ? 'uploading...' : 'insert image'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              disabled={imageBusy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void handleImageFile(file);
                event.currentTarget.value = '';
              }}
            />
          </label>
          <button
            type="button"
            className="btn"
            onClick={() => setShowPreview((value) => !value)}
            aria-pressed={showPreview}
          >
            {showPreview ? <EyeOff size={12} /> : <Eye size={12} />}
            {showPreview ? 'hide preview' : 'show preview'}
          </button>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label className="field-label" htmlFor="sub-title">
            title
          </label>
          <input
            id="sub-title"
            className="field"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="e.g. Kubernetes Networking Cheatsheet"
            maxLength={160}
            required
          />
        </div>

        <div>
          <label className="field-label" htmlFor="sub-slug">
            slug <span className="opacity-60">(url path)</span>
          </label>
          <input
            id="sub-slug"
            className="field"
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            placeholder="kubernetes-networking"
            disabled={mode === 'edit'}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            required
          />
          <p className="field-hint">/article/{slug || 'your-slug'}</p>
        </div>

        <div>
          <label className="field-label" htmlFor="sub-category">
            category
          </label>
          <select
            id="sub-category"
            className="field"
            value={category}
            onChange={(e) => setCategory(e.target.value as Category)}
          >
            {categories.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="field-label" htmlFor="sub-date">
            publish date
          </label>
          <input
            id="sub-date"
            type="date"
            className="field"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>

        <div>
          <label className="field-label" htmlFor="sub-reading">
            reading time
          </label>
          <input
            id="sub-reading"
            className="field"
            value={readingTime}
            onChange={(e) => setReadingTime(e.target.value)}
            placeholder="5 min"
            maxLength={40}
            required
          />
        </div>

        <div className="sm:col-span-2">
          <label className="field-label" htmlFor="sub-tags">
            tags <span className="opacity-60">(comma separated)</span>
          </label>
          <input
            id="sub-tags"
            className="field"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="kubernetes, networking, security"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="field-label" htmlFor="sub-description">
            description
          </label>
          <textarea
            id="sub-description"
            className="field resize-y"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="One or two sentences shown in cards and search results."
            maxLength={600}
            required
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="field-label mb-0" htmlFor="sub-content">
            content
          </label>
          <span className="font-mono text-[10px] text-[var(--muted-foreground)]">
            {content.trim() ? `${content.trim().split(/\s+/).length} words` : 'markdown'}
          </span>
        </div>
        <div className={showPreview ? 'grid lg:grid-cols-2 gap-4' : ''}>
          <textarea
            id="sub-content"
            ref={contentRef}
            className="field font-mono leading-relaxed resize-y min-h-[380px]"
            rows={18}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={'## overview\n\nWrite the short version here.\n\n## commands\n\n- item one\n- item two'}
            required
          />
          {showPreview && (
            <div className="md-preview" aria-label="Markdown preview">
              {content.trim() ? (
                <div
                  className="prose-custom"
                  dangerouslySetInnerHTML={{ __html: previewHtml }}
                />
              ) : (
                <p className="font-mono text-[11px] text-[var(--muted-foreground)]">
                  live preview appears here.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <div>
        <label className="field-label" htmlFor="sub-note">
          note for the reviewer <span className="opacity-60">(optional)</span>
        </label>
        <textarea
          id="sub-note"
          className="field resize-y"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={
            mode === 'new'
              ? 'What does this note cover? Anything the reviewer should know?'
              : 'What did you change and why?'
          }
          maxLength={500}
        />
      </div>

      {error && (
        <div className="flex items-start gap-2 font-mono text-[11px] text-red-500 border border-red-500/30 rounded-md px-3 py-2 bg-red-500/5">
          <X size={13} className="mt-0.5 flex-shrink-0" />
          <span className="break-words">{error}</span>
        </div>
      )}
      {imageError && <p className="font-mono text-[11px] text-red-500">{imageError}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary py-2" disabled={saving}>
          {saving ? (
            'submitting...'
          ) : (
            <>
              <Send size={12} /> {mode === 'new' ? 'submit for review' : 'submit edit for review'}
            </>
          )}
        </button>
        <span className="font-mono text-[10px] text-[var(--muted-foreground)]">
          You keep editing until a reviewer approves or rejects it.
        </span>
      </div>
    </form>
  );
}

// ---------- Edit picker ----------

function EditPicker() {
  const { data: articles, loading, error } = useArticles();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const source = articles ?? [];
    if (!q) return source.slice(0, 12);
    return source
      .filter(
        (article) =>
          article.title.toLowerCase().includes(q) ||
          article.slug.toLowerCase().includes(q) ||
          article.tags.some((tag) => tag.toLowerCase().includes(q)),
      )
      .slice(0, 20);
  }, [articles, query]);

  return (
    <div>
      <h2 className="font-mono text-[15px] text-[var(--foreground)]">edit an existing note</h2>
      <p className="font-mono text-[11px] text-[var(--muted-foreground)] mt-1 mb-5">
        Pick an article to update. Your revision is queued for review and leaves the live note untouched
        until approved.
      </p>

      <div className="relative mb-4">
        <Search
          size={13}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]"
        />
        <input
          className="field pl-9"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="search by title, slug, or tag..."
          aria-label="Search articles to edit"
        />
      </div>

      {loading && (
        <p className="font-mono text-[12px] text-[var(--muted-foreground)]">loading articles...</p>
      )}
      {error && <p className="font-mono text-[12px] text-red-500">{error}</p>}

      {!loading && !error && filtered.length === 0 && (
        <p className="font-mono text-[12px] text-[var(--muted-foreground)]">
          no articles matched “{query}”.
        </p>
      )}

      <div className="border-t border-[var(--border)]">
        {filtered.map((article) => (
          <Link
            key={article.id}
            to={`/contribute/edit/${article.slug}`}
            className="flex items-center justify-between gap-4 py-2.5 border-b border-[var(--border)] group hover:bg-[var(--border)]/40 px-2 -mx-2 rounded transition-colors"
          >
            <span className="min-w-0">
              <span className="block text-[13px] text-[var(--foreground)] group-hover:text-red-500 transition-colors truncate">
                {article.title}
              </span>
              <span className="block font-mono text-[10px] text-[var(--muted-foreground)] truncate">
                {article.category} · /{article.slug}
              </span>
            </span>
            <PenLine
              size={12}
              className="text-[var(--muted-foreground)] group-hover:text-red-500 flex-shrink-0"
            />
          </Link>
        ))}
      </div>
    </div>
  );
}

// ---------- Submissions list ----------

function SubmissionList({
  submissions,
  loading,
  error,
  onWithdraw,
}: {
  submissions: Submission[];
  loading: boolean;
  error: string | null;
  onWithdraw: (id: string) => Promise<void>;
}) {
  const [withdrawing, setWithdrawing] = useState<string | null>(null);

  const handleWithdraw = async (id: string) => {
    if (!confirm('Withdraw this pending submission?')) return;
    setWithdrawing(id);
    try {
      await onWithdraw(id);
    } finally {
      setWithdrawing(null);
    }
  };

  if (loading) {
    return <p className="font-mono text-[12px] text-[var(--muted-foreground)]">loading submissions...</p>;
  }
  if (error) {
    return <p className="font-mono text-[12px] text-red-500">{error}</p>;
  }
  if (submissions.length === 0) {
    return (
      <div className="panel-soft p-6 text-center">
        <FileText size={20} className="mx-auto text-[var(--muted-foreground)] mb-3" />
        <p className="font-mono text-[12px] text-[var(--foreground)]">no submissions yet</p>
        <p className="text-[12px] text-[var(--muted-foreground)] mt-1">
          Start with a new cheat sheet or suggest an edit to an existing note.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {submissions.map((submission) => (
        <article key={submission.id} className="panel p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className={`pill ${submission.kind === 'new' ? 'pill-new' : 'pill-edit'}`}>
                  {submission.kind === 'new' ? 'new article' : 'edit'}
                </span>
                <span className={statusPillClass(submission.status)}>
                  {submission.status === 'pending' && <Clock size={10} />}
                  {submission.status === 'approved' && <Check size={10} />}
                  {submission.status === 'rejected' && <X size={10} />}
                  {submission.status}
                </span>
              </div>
              <h3 className="font-mono text-[13px] text-[var(--foreground)]">{submission.title}</h3>
              <p className="font-mono text-[10px] text-[var(--muted-foreground)] mt-1">
                {submission.kind === 'new' ? `/${submission.slug}` : `edit of /${submission.targetSlug}`}
                {' · '}
                submitted {new Date(submission.createdAt).toLocaleDateString()}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {submission.status === 'approved' && (
                <Link to={`/article/${submission.article?.slug ?? submission.slug}`} className="btn">
                  view article →
                </Link>
              )}
              {submission.status === 'pending' && (
                <button
                  type="button"
                  className="btn-danger"
                  disabled={withdrawing === submission.id}
                  onClick={() => handleWithdraw(submission.id)}
                >
                  {withdrawing === submission.id ? 'withdrawing...' : 'withdraw'}
                </button>
              )}
            </div>
          </div>

          {submission.note && (
            <p className="text-[12px] text-[var(--muted-foreground)] mt-3 leading-relaxed">
              <span className="font-mono text-[10px] text-[var(--foreground)]">note: </span>
              {submission.note}
            </p>
          )}

          {submission.reviewNote && (
            <div className="mt-3 border-l-2 border-[var(--border)] pl-3 text-[12px] text-[var(--muted-foreground)]">
              <span className="font-mono text-[10px] text-[var(--foreground)]">
                reviewer{submission.reviewedBy ? ` (${submission.reviewedBy})` : ''}:{' '}
              </span>
              {submission.reviewNote}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}

// ---------- Profile editor ----------

function ProfileForm() {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [github, setGithub] = useState(user?.github ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? '');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const avatarPreview = avatarFile ? avatarPreviewUrl : user?.avatarUrl ?? null;
  const [expertise, setExpertise] = useState((user?.expertise ?? []).join(', '));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAvatarFile = (file: File | null) => {
    if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    setAvatarFile(file);
    setAvatarPreviewUrl(file ? URL.createObjectURL(file) : null);
    if (file) setAvatarUrl('');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setUploading(false);
    setMessage(null);
    setError(null);
    try {
      let avatarMediaId: string | null | undefined;
      let avatarPayload: string | undefined;

      if (avatarFile) {
        setUploading(true);
        const uploaded = await api.uploadImage(avatarFile, '/api/media');
        if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
        setAvatarPreviewUrl(null);
        avatarMediaId = uploaded.id;
        avatarPayload = '';
        setAvatarFile(null);
      } else if (avatarUrl.trim() !== (user?.avatarUrl ?? '')) {
        avatarPayload = avatarUrl.trim();
      }

      await updateProfile({
        name: name.trim(),
        github: github.trim(),
        bio: bio.trim(),
        avatarUrl: avatarPayload,
        avatarMediaId,
        expertise: expertise
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      });
      setMessage('Profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setSaving(false);
      setUploading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-xl">
      <h2 className="font-mono text-[15px] text-[var(--foreground)]">public contributor profile</h2>
      <p className="font-mono text-[11px] text-[var(--muted-foreground)]">
        Shown on the contributors page and next to your submissions.
      </p>

      <div>
        <label className="field-label" htmlFor="profile-name">
          display name
        </label>
        <input
          id="profile-name"
          className="field"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          required
        />
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="field-label" htmlFor="profile-github">
            github username
          </label>
          <input
            id="profile-github"
            className="field"
            value={github}
            onChange={(e) => setGithub(e.target.value)}
            maxLength={100}
          />
        </div>
      </div>

      <div>
        <span className="field-label">avatar</span>
        <div className="flex items-center gap-3">
          <Avatar name={name || 'your name'} avatarUrl={avatarPreview ?? undefined} size={56} />
          <div>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(event) => handleAvatarFile(event.target.files?.[0] ?? null)}
              className="text-[11px] text-[var(--muted-foreground)]"
              aria-label="Choose avatar image"
            />
            <p className="field-hint">JPEG, PNG, WebP, or GIF · up to 5 MB</p>
          </div>
        </div>
      </div>

      <div>
        <label className="field-label" htmlFor="profile-avatar">
          avatar URL <span className="opacity-60">(optional, ignored while a file is selected)</span>
        </label>
        <input
          id="profile-avatar"
          className="field"
          value={avatarUrl}
          onChange={(e) => {
            setAvatarUrl(e.target.value);
            if (e.target.value) {
              if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
              setAvatarPreviewUrl(null);
              setAvatarFile(null);
            }
          }}
          placeholder="https://..."
          maxLength={500}
          disabled={Boolean(avatarFile)}
        />
      </div>
      <div>
        <label className="field-label" htmlFor="profile-bio">
          bio
        </label>
        <textarea
          id="profile-bio"
          className="field resize-y"
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="A sentence or two about what you work on."
          maxLength={500}
        />
      </div>
      <div>
        <label className="field-label" htmlFor="profile-expertise">
          expertise <span className="opacity-60">(comma separated)</span>
        </label>
        <input
          id="profile-expertise"
          className="field"
          value={expertise}
          onChange={(e) => setExpertise(e.target.value)}
          placeholder="apache spark, cassandra, streaming"
        />
      </div>

      {message && <p className="font-mono text-[11px] text-emerald-500">{message}</p>}
      {error && <p className="font-mono text-[11px] text-red-500">{error}</p>}

      <button type="submit" className="btn-primary py-2" disabled={saving}>
        {saving ? (uploading ? 'uploading avatar...' : 'saving...') : 'save profile'}
      </button>
    </form>
  );
}

// ---------- Direct publishing for reviewers/admins ----------

function DirectPublishForm({ onPublished }: { onPublished: () => void }) {
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [category, setCategory] = useState<Category>('software development');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [readingTime, setReadingTime] = useState('5 min');
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [published, setPublished] = useState<Article | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTitleChange = (value: string) => {
    setTitle(value);
    if (!slugTouched) setSlug(slugify(value));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const article = await api.createArticle({
        slug: slug.trim(),
        title: title.trim(),
        category,
        date,
        readingTime: readingTime.trim(),
        description: description.trim(),
        content,
        tags: tagsInput.split(',').map((tag) => tag.trim()).filter(Boolean),
      });
      setPublished(article);
      setTitle('');
      setSlug('');
      setSlugTouched(false);
      setCategory('software development');
      setDate(new Date().toISOString().slice(0, 10));
      setReadingTime('5 min');
      setDescription('');
      setContent('');
      setTagsInput('');
      onPublished();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish article');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="panel-soft p-4 mb-5 font-mono text-[11px] text-[var(--muted-foreground)] leading-relaxed">
        <span className="text-[var(--foreground)]">direct publishing.</span> Reviewers and admins
        can publish an article immediately — it goes live without a review queue. Everyone else
        submits for review from the new-article tab.
      </div>

      {published && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-4 py-3">
          <p className="text-[12px] text-emerald-500">
            Published <span className="font-mono">/{published.slug}</span>.
          </p>
          <div className="flex gap-2">
            <Link to={`/article/${published.slug}`} className="btn">
              view article →
            </Link>
            <button
              type="button"
              className="btn"
              onClick={() => setPublished(null)}
            >
              publish another
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="panel p-4 space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="field-label" htmlFor="publish-title">title</label>
            <input
              id="publish-title"
              className="field"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="e.g. Kubernetes Networking Cheatsheet"
              maxLength={160}
              required
            />
          </div>
          <div>
            <label className="field-label" htmlFor="publish-slug">slug</label>
            <input
              id="publish-slug"
              className="field"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              placeholder="kubernetes-networking"
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              required
            />
          </div>
          <div>
            <label className="field-label" htmlFor="publish-category">category</label>
            <select
              id="publish-category"
              className="field"
              value={category}
              onChange={(e) => setCategory(e.target.value as Category)}
            >
              {categories.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="publish-date">date</label>
            <input
              id="publish-date"
              type="date"
              className="field"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="field-label" htmlFor="publish-reading">reading time</label>
            <input
              id="publish-reading"
              className="field"
              value={readingTime}
              onChange={(e) => setReadingTime(e.target.value)}
              placeholder="5 min"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="field-label" htmlFor="publish-tags">tags (comma separated)</label>
            <input
              id="publish-tags"
              className="field"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="kubernetes, networking, security"
            />
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="publish-description">description</label>
          <textarea
            id="publish-description"
            className="field resize-y"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="One or two sentences shown in cards and search results."
            maxLength={600}
            required
          />
        </div>

        <div>
          <label className="field-label" htmlFor="publish-content">content</label>
          <textarea
            id="publish-content"
            className="field font-mono leading-relaxed resize-y min-h-[380px]"
            rows={18}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={'## overview\n\nWrite the short version here.\n\n## commands\n\n- item one\n- item two'}
            required
          />
        </div>

        {error && <p className="font-mono text-[11px] text-red-500">{error}</p>}

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-primary py-2" disabled={saving}>
            {saving ? 'publishing...' : 'publish article'}
          </button>
          <span className="font-mono text-[10px] text-[var(--muted-foreground)]">
            markdown: ## headings, lists, **bold**, [links](url), fenced code.
          </span>
        </div>
      </form>
    </div>
  );
}

// ---------- Dashboard ----------

function ContributorDashboard({ editSlug }: { editSlug?: string }) {
  const navigate = useNavigate();
  const { user, logout, isMaintainer } = useAuth();
  const {
    data: submissions,
    loading: submissionsLoading,
    error: submissionsError,
    refetch: refetchSubmissions,
  } = useMySubmissions(Boolean(user && !user.isAdminToken));
  const { data: editArticle, loading: editLoading, error: editError } = useArticle(
    editSlug && !user?.isAdminToken ? editSlug : undefined,
  );

  const [tab, setTab] = useState<'new' | 'edit' | 'submissions' | 'profile' | 'publish'>('new');
  const [banner, setBanner] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const activeTab = editSlug ? 'edit' : tab;

  const pendingCount = (submissions ?? []).filter((submission) => submission.status === 'pending').length;
  const approvedCount = (submissions ?? []).filter((submission) => submission.status === 'approved').length;

  if (user?.isAdminToken) {
    return (
      <div className="panel p-6 max-w-xl">
        <h2 className="font-mono text-[15px] text-[var(--foreground)]">
          signed in with a maintainer token
        </h2>
        <p className="text-[13px] text-[var(--muted-foreground)] mt-2 leading-relaxed">
          Submissions and profiles belong to contributor accounts. Use the admin panel to review the
          queue, or sign out and sign in with a contributor account to write.
        </p>
        <div className="flex flex-wrap gap-2 mt-5">
          <Link to="/admin" className="btn-primary">
            open admin panel →
          </Link>
          <button type="button" className="btn" onClick={() => void logout()}>
            sign out
          </button>
        </div>
      </div>
    );
  }

  const handleSubmitted = (submission: Submission) => {
    setBanner({
      kind: 'success',
      text:
        submission.kind === 'new'
          ? `“${submission.title}” was submitted for review.`
          : `Your edit to “${submission.title}” was submitted for review.`,
    });
    refetchSubmissions();
    if (submission.kind === 'edit') navigate('/contribute');
    setTab('submissions');
  };

  const handleWithdraw = async (id: string) => {
    await api.withdrawSubmission(id);
    refetchSubmissions();
  };

  return (
    <div>
      {banner && (
        <div
          className={`mb-6 flex items-start justify-between gap-3 border rounded-lg px-4 py-3 font-mono text-[11px] ${
            banner.kind === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-500'
              : 'border-red-500/30 bg-red-500/5 text-red-500'
          }`}
        >
          <span className="flex items-start gap-2">
            {banner.kind === 'success' ? (
              <Check size={13} className="mt-0.5" />
            ) : (
              <X size={13} className="mt-0.5" />
            )}
            {banner.text}
          </span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setBanner(null)}
            className="opacity-70 hover:opacity-100"
          >
            <X size={13} />
          </button>
        </div>
      )}

      <div className="grid lg:grid-cols-[250px_1fr] gap-8 items-start">
        {/* Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-6">
          <div className="panel p-4">
            <div className="flex items-center gap-3">
              <Avatar name={user?.name ?? ''} avatarUrl={user?.avatarUrl} size={48} />
              <div className="min-w-0">
                <p className="font-mono text-[13px] text-[var(--foreground)] truncate">{user?.name}</p>
                <p className="font-mono text-[10px] text-[var(--muted-foreground)] truncate">
                  @{user?.username}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <span className="pill pill-role">{roleLabel(user?.role ?? 'contributor')}</span>
              <span className="pill">joined {user?.joined}</span>
            </div>

            <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-[var(--border)]">
              <div>
                <p className="font-mono text-[15px] text-[var(--foreground)]">
                  {user?.contributions ?? 0}
                </p>
                <p className="font-mono text-[9px] uppercase tracking-wide text-[var(--muted-foreground)]">
                  approved
                </p>
              </div>
              <div>
                <p className="font-mono text-[15px] text-amber-400">{pendingCount}</p>
                <p className="font-mono text-[9px] uppercase tracking-wide text-[var(--muted-foreground)]">
                  pending
                </p>
              </div>
              <div>
                <p className="font-mono text-[15px] text-[var(--foreground)]">{approvedCount}</p>
                <p className="font-mono text-[9px] uppercase tracking-wide text-[var(--muted-foreground)]">
                  approved here
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void logout()}
              className="btn w-full mt-4"
            >
              <LogOut size={12} /> sign out
            </button>
          </div>

          {isMaintainer && (
            <Link to="/admin" className="panel p-4 block hover:border-red-500/40 transition-colors">
              <div className="flex items-center gap-2 font-mono text-[12px] text-[var(--foreground)]">
                <ShieldCheck size={13} className="text-red-500" /> review queue
              </div>
              <p className="font-mono text-[10px] text-[var(--muted-foreground)] mt-1">
                you have reviewer access · open /admin →
              </p>
            </Link>
          )}

          <div className="panel-soft p-4 font-mono text-[10px] text-[var(--muted-foreground)] leading-relaxed">
            <p className="text-[var(--foreground)] text-[11px] mb-1.5">tips</p>
            <p>— keep notes scannable with headings and short bullet lists.</p>
            <p className="mt-1.5">— fenced code blocks render with terminal chrome.</p>
            <p className="mt-1.5">— approved submissions count toward your contributor profile.</p>
          </div>
        </aside>

        {/* Main panel */}
        <div className="min-w-0">
          <div className="flex items-center gap-1 border-b border-[var(--border)] pb-3 mb-6 overflow-x-auto">
            <button
              type="button"
              className={`tab-btn flex items-center gap-1.5 ${activeTab === 'new' ? 'tab-btn-active' : ''}`}
              onClick={() => {
                setTab('new');
                if (editSlug) navigate('/contribute');
              }}
            >
              <FilePlus2 size={12} /> new article
            </button>
            {isMaintainer && (
              <button
                type="button"
                className={`tab-btn flex items-center gap-1.5 ${activeTab === 'publish' ? 'tab-btn-active' : ''}`}
                onClick={() => {
                  setTab('publish');
                  if (editSlug) navigate('/contribute');
                }}
              >
                <Rocket size={12} /> publish direct
              </button>
            )}
            <button
              type="button"
              className={`tab-btn flex items-center gap-1.5 ${activeTab === 'edit' ? 'tab-btn-active' : ''}`}
              onClick={() => {
                setTab('edit');
                if (editSlug) navigate('/contribute');
              }}
            >
              <PenLine size={12} /> suggest edit
            </button>
            <button
              type="button"
              className={`tab-btn flex items-center gap-1.5 ${activeTab === 'submissions' ? 'tab-btn-active' : ''}`}
              onClick={() => setTab('submissions')}
            >
              <FileText size={12} /> my submissions
              {(submissions?.length ?? 0) > 0 && (
                <span className="font-mono text-[10px] opacity-70">{submissions?.length}</span>
              )}
            </button>
            <button
              type="button"
              className={`tab-btn flex items-center gap-1.5 ${activeTab === 'profile' ? 'tab-btn-active' : ''}`}
              onClick={() => setTab('profile')}
            >
              <User size={12} /> profile
            </button>
          </div>

          {activeTab === 'new' && (
            <ArticleEditor mode="new" onSubmitted={handleSubmitted} />
          )}

          {activeTab === 'publish' && <DirectPublishForm onPublished={() => refetchSubmissions()} />}

          {activeTab === 'edit' && !editSlug && <EditPicker />}

          {activeTab === 'edit' && editSlug && (
            <>
              <div className="mb-4">
                <Link
                  to="/contribute"
                  className="font-mono text-[11px] text-[var(--muted-foreground)] hover:text-red-500 transition-colors inline-flex items-center gap-1"
                >
                  <ArrowLeft size={12} /> back to edit picker
                </Link>
              </div>
              {editLoading && (
                <p className="font-mono text-[12px] text-[var(--muted-foreground)]">loading article...</p>
              )}
              {editError && (
                <div className="panel-soft p-4 font-mono text-[12px] text-red-500">
                  Could not load /{editSlug}: {editError}
                </div>
              )}
              {editArticle && (
                <ArticleEditor
                  key={editArticle.slug}
                  mode="edit"
                  article={editArticle}
                  onSubmitted={handleSubmitted}
                  onCancel={() => navigate('/contribute')}
                />
              )}
            </>
          )}

          {activeTab === 'submissions' && (
            <SubmissionList
              submissions={submissions ?? []}
              loading={submissionsLoading}
              error={submissionsError}
              onWithdraw={handleWithdraw}
            />
          )}

          {activeTab === 'profile' && <ProfileForm key={user?.id} />}
        </div>
      </div>
    </div>
  );
}

// ---------- Page ----------

export default function ContributePage() {
  const { slug: editSlug } = useParams<{ slug?: string }>();
  const { user, loading } = useAuth();

  useSeo({
    title: 'Contribute',
    description:
      'Write cheat sheets and suggest edits to cheatsheet.wiki. Drafts are reviewed and published with your byline.',
    path: editSlug ? `/contribute/edit/${editSlug}` : '/contribute',
  });

  return (
    <div className="min-h-[100dvh] pb-20">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 lg:px-20 pt-10">
        <PageHeader title="contribute" />

        {loading ? (
          <p className="font-mono text-[13px] text-[var(--muted-foreground)]">
            checking session...
          </p>
        ) : user ? (
          <ContributorDashboard editSlug={editSlug} />
        ) : (
          <AuthPanel editSlug={editSlug} />
        )}
      </div>
      <Footer />
    </div>
  );
}
