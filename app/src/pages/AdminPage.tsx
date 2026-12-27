import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  ImageIcon,
  LogOut,
  MessageSquare,
  PenLine,
  RotateCcw,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import LogoBlock from '../components/LogoBlock';
import HeaderWave from '../components/HeaderWave';
import { useAuth } from '../hooks/useAuth';
import {
  useAllSubmissions,
  useArticles,
  useContributors,
  useGuestbook,
  usePhotos,
  useTags,
} from '../lib/hooks';
import {
  approveSubmission,
  categories,
  createArticle,
  createPhoto,
  deleteArticle,
  deleteGuestbookEntry,
  deletePhoto,
  importVault,
  rejectSubmission,
  updateArticle,
  updateContributor,
  updatePhoto,
  uploadImage,
} from '../lib/api';
import type { VaultImportResult } from '../lib/api';
import type {
  Article,
  ArticleInput,
  Category,
  Contributor,
  ContributorRole,
  Photo,
  Submission,
  SubmissionStatus,
} from '../lib/api';
import { renderMarkdown } from '../lib/markdown';
import { useSeo } from '../lib/seo';

type Tab = 'submissions' | 'articles' | 'contributors' | 'photos' | 'guestbook' | 'tags' | 'import';

// ---------- helpers ----------

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function roleLabel(role: string): string {
  if (role === 'admin') return 'admin';
  if (role === 'reviewer') return 'reviewer';
  return 'contributor';
}

function StatusPill({ status }: { status: SubmissionStatus }) {
  if (status === 'approved') {
    return (
      <span className="pill pill-approved">
        <Check size={10} /> approved
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="pill pill-rejected">
        <X size={10} /> rejected
      </span>
    );
  }
  return (
    <span className="pill pill-pending">
      <Clock size={10} /> pending
    </span>
  );
}

function ErrorNote({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 font-mono text-[11px] text-red-500 border border-red-500/30 rounded-md px-3 py-2 bg-red-500/5">
      <X size={13} className="mt-0.5 flex-shrink-0" />
      <span className="break-words">{message}</span>
    </div>
  );
}

// ---------- Login ----------

function AdminLogin() {
  const { loginAdmin, login } = useAuth();
  const [token, setToken] = useState('');
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [tokenBusy, setTokenBusy] = useState(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [accountError, setAccountError] = useState<string | null>(null);
  const [accountBusy, setAccountBusy] = useState(false);

  const handleTokenLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setTokenError(null);
    setTokenBusy(true);
    try {
      await loginAdmin(token.trim());
      setToken('');
    } catch (err) {
      setTokenError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setTokenBusy(false);
    }
  };

  const handleAccountLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setAccountError(null);
    setAccountBusy(true);
    try {
      await login(username.trim().toLowerCase(), password);
    } catch (err) {
      setAccountError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setAccountBusy(false);
    }
  };

  return (
    <div className="grid md:grid-cols-2 gap-5 max-w-3xl">
      <div className="panel p-5">
        <div className="flex items-center gap-2 font-mono text-[12px] text-[var(--foreground)] mb-1">
          <Users size={13} className="text-red-500" /> contributor account
        </div>
        <p className="font-mono text-[10px] text-[var(--muted-foreground)] mb-4 leading-relaxed">
          Normal sign-in for reviewers and admins with a contributor account. Admins can also manage
          roles here. Create an account at{' '}
          <Link to="/contribute" className="text-red-500 hover:underline">
            /contribute
          </Link>{' '}
          and ask an admin to promote you.
        </p>
        <form onSubmit={handleAccountLogin} className="space-y-3">
          <div>
            <label className="field-label" htmlFor="admin-username">
              username
            </label>
            <input
              id="admin-username"
              className="field"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              placeholder="ada"
              required
            />
          </div>
          <div>
            <label className="field-label" htmlFor="admin-password">
              password
            </label>
            <input
              id="admin-password"
              className="field"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </div>
          {accountError && <ErrorNote message={accountError} />}
          <button type="submit" className="btn w-full py-2" disabled={accountBusy}>
            {accountBusy ? 'checking...' : 'log in as reviewer or admin'}
          </button>
        </form>
      </div>

      <div className="panel p-5">
        <div className="flex items-center gap-2 font-mono text-[12px] text-[var(--foreground)] mb-1">
          <ShieldCheck size={13} className="text-red-500" /> maintainer token · break-glass
        </div>
        <p className="font-mono text-[10px] text-[var(--muted-foreground)] mb-4 leading-relaxed">
          Shared fallback using <span className="text-[var(--foreground)]">API_ADMIN_TOKEN</span>.
          Stored only for this browser session. Prefer the account form above if you have an admin
          login.
        </p>
        <form onSubmit={handleTokenLogin} className="space-y-3">
          <div>
            <label className="field-label" htmlFor="admin-token">
              admin API token
            </label>
            <input
              id="admin-token"
              className="field"
              type="password"
              autoComplete="current-password"
              value={token}
              onChange={(event) => setToken(event.target.value)}
              required
            />
          </div>
          {tokenError && <ErrorNote message={tokenError} />}
          <button type="submit" className="btn w-full py-2" disabled={tokenBusy}>
            {tokenBusy ? 'checking...' : 'log in with token'}
          </button>
        </form>
      </div>
    </div>
  );
}

// ---------- Submissions ----------

function SubmissionCard({
  submission,
  reviewerName,
  onChanged,
}: {
  submission: Submission;
  reviewerName: string;
  onChanged: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [reviewNote, setReviewNote] = useState('');
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [approvedSlug, setApprovedSlug] = useState<string | null>(null);

  const previewHtml = useMemo(() => renderMarkdown(submission.content).html, [submission.content]);

  const handleApprove = async () => {
    setBusy('approve');
    setError(null);
    try {
      const result = await approveSubmission(submission.id, reviewNote);
      setApprovedSlug(result.article.slug);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve');
    } finally {
      setBusy(null);
    }
  };

  const handleReject = async () => {
    setBusy('reject');
    setError(null);
    try {
      await rejectSubmission(submission.id, reviewNote);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject');
    } finally {
      setBusy(null);
    }
  };

  return (
    <article className="panel overflow-hidden">
      <div className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className={`pill ${submission.kind === 'new' ? 'pill-new' : 'pill-edit'}`}>
                {submission.kind === 'new' ? 'new article' : 'edit'}
              </span>
              <StatusPill status={submission.status} />
              <span className="pill">{submission.category}</span>
            </div>
            <h3 className="font-mono text-[14px] text-[var(--foreground)]">{submission.title}</h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] text-[var(--muted-foreground)] mt-1.5">
              <span>
                by {submission.author?.name ?? 'unknown'}
                {submission.author ? ` (@${submission.author.username})` : ''}
              </span>
              <span>&middot;</span>
              <span>{new Date(submission.createdAt).toLocaleString()}</span>
              {submission.kind === 'edit' && (
                <>
                  <span>&middot;</span>
                  <span>target: /{submission.targetSlug}</span>
                </>
              )}
            </div>
          </div>
          <button type="button" className="btn flex-shrink-0" onClick={() => setExpanded((v) => !v)}>
            {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            {expanded ? 'hide' : 'review'}
          </button>
        </div>

        {submission.note && (
          <p className="text-[12px] text-[var(--muted-foreground)] mt-3 leading-relaxed">
            <span className="font-mono text-[10px] text-[var(--foreground)]">contributor note: </span>
            {submission.note}
          </p>
        )}

        {submission.status !== 'pending' && (
          <div className="mt-3 pt-3 border-t border-[var(--border)] font-mono text-[10px] text-[var(--muted-foreground)]">
            {submission.status === 'approved' && approvedSlug && (
              <Link
                to={`/article/${approvedSlug}`}
                className="text-emerald-500 hover:underline mr-3"
              >
                view published article →
              </Link>
            )}
            {submission.status === 'approved' && !approvedSlug && submission.article && (
              <Link
                to={`/article/${submission.article.slug}`}
                className="text-emerald-500 hover:underline mr-3"
              >
                view article →
              </Link>
            )}
            reviewed by {submission.reviewedBy ?? 'maintainer'}
            {submission.reviewedAt ? ` · ${new Date(submission.reviewedAt).toLocaleString()}` : ''}
            {submission.reviewNote && (
              <p className="text-[11px] text-[var(--muted-foreground)] mt-2 leading-relaxed">
                “{submission.reviewNote}”
              </p>
            )}
          </div>
        )}
      </div>

      {expanded && (
        <div className="border-t border-[var(--border)] bg-[var(--background)]/40 p-4 space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 font-mono text-[10px]">
            <div>
              <p className="text-[var(--muted-foreground)]">slug</p>
              <p className="text-[var(--foreground)] mt-0.5 break-all">/{submission.slug}</p>
            </div>
            <div>
              <p className="text-[var(--muted-foreground)]">date</p>
              <p className="text-[var(--foreground)] mt-0.5">{submission.date}</p>
            </div>
            <div>
              <p className="text-[var(--muted-foreground)]">reading time</p>
              <p className="text-[var(--foreground)] mt-0.5">{submission.readingTime}</p>
            </div>
            <div>
              <p className="text-[var(--muted-foreground)]">tags</p>
              <p className="text-[var(--foreground)] mt-0.5 break-words">
                {submission.tags.length ? submission.tags.join(', ') : '—'}
              </p>
            </div>
          </div>

          <div>
            <p className="field-label">description</p>
            <p className="text-[12px] text-[var(--muted-foreground)] leading-relaxed">
              {submission.description}
            </p>
          </div>

          <div>
            <p className="field-label">content preview</p>
            <div className="md-preview">
              <div
                className="prose-custom"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            </div>
          </div>

          {submission.status === 'pending' && (
            <div className="border-t border-[var(--border)] pt-4">
              {error && <ErrorNote message={error} />}
              <label className="field-label mt-3" htmlFor={`review-note-${submission.id}`}>
                review note <span className="opacity-60">(shared with the contributor)</span>
              </label>
              <textarea
                id={`review-note-${submission.id}`}
                className="field resize-y"
                rows={2}
                value={reviewNote}
                onChange={(event) => setReviewNote(event.target.value)}
                placeholder="Optional feedback, e.g. what to tweak before resubmitting."
                maxLength={1000}
              />
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <button
                  type="button"
                  className="btn-success py-2"
                  disabled={busy !== null}
                  onClick={() => void handleApprove()}
                >
                  <Check size={12} />
                  {busy === 'approve'
                    ? 'publishing...'
                    : submission.kind === 'new'
                      ? 'approve & publish'
                      : 'approve & apply edit'}
                </button>
                <button
                  type="button"
                  className="btn-danger py-2"
                  disabled={busy !== null}
                  onClick={() => void handleReject()}
                >
                  <X size={12} />
                  {busy === 'reject' ? 'rejecting...' : 'reject'}
                </button>
                <span className="font-mono text-[10px] text-[var(--muted-foreground)]">
                  reviewer: {reviewerName}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function SubmissionsAdmin({
  submissions,
  loading,
  error,
  refetch,
}: {
  submissions: Submission[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}) {
  const { user } = useAuth();
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');

  const counts = useMemo(
    () => ({
      pending: submissions.filter((s) => s.status === 'pending').length,
      approved: submissions.filter((s) => s.status === 'approved').length,
      rejected: submissions.filter((s) => s.status === 'rejected').length,
      all: submissions.length,
    }),
    [submissions],
  );

  const filtered = useMemo(
    () =>
      filter === 'all' ? submissions : submissions.filter((submission) => submission.status === filter),
    [submissions, filter],
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="font-mono text-[15px] text-[var(--foreground)]">review queue</h2>
          <p className="font-mono text-[11px] text-[var(--muted-foreground)] mt-1">
            Approve to publish immediately; rejected contributors can revise and resubmit.
          </p>
        </div>
        <button type="button" className="btn" onClick={refetch}>
          <RotateCcw size={12} /> refresh
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-5">
        {(['pending', 'approved', 'rejected', 'all'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`font-mono text-[11px] px-2.5 py-1 rounded-full border transition-colors ${
              filter === key
                ? 'bg-red-500/10 border-red-500/40 text-red-500'
                : 'border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
          >
            {key} ({counts[key]})
          </button>
        ))}
      </div>

      {loading && (
        <p className="font-mono text-[12px] text-[var(--muted-foreground)]">loading submissions...</p>
      )}
      {error && <ErrorNote message={error} />}

      {!loading && !error && filtered.length === 0 && (
        <div className="panel-soft p-6 text-center">
          <FileText size={20} className="mx-auto text-[var(--muted-foreground)] mb-3" />
          <p className="font-mono text-[12px] text-[var(--foreground)]">
            no {filter === 'all' ? '' : filter} submissions
          </p>
          <p className="text-[12px] text-[var(--muted-foreground)] mt-1">
            Contributor submissions will show up here for review.
          </p>
        </div>
      )}

      <div className="space-y-3">
        {filtered.map((submission) => (
          <SubmissionCard
            key={submission.id}
            submission={submission}
            reviewerName={user?.name ?? 'maintainer'}
            onChanged={refetch}
          />
        ))}
      </div>
    </div>
  );
}

// ---------- Articles ----------

const emptyArticleForm: ArticleInput = {
  slug: '',
  title: '',
  category: 'software development',
  date: new Date().toISOString().slice(0, 10),
  readingTime: '5 min',
  description: '',
  content: '',
  tags: [],
  codeBlocks: [],
};

function ArticleForm({
  initial,
  onSaved,
  onCancel,
}: {
  initial?: Article;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<ArticleInput>(
    initial
      ? {
          slug: initial.slug,
          title: initial.title,
          category: initial.category,
          date: initial.date,
          readingTime: initial.readingTime,
          description: initial.description,
          content: initial.content,
          tags: initial.tags,
          codeBlocks: initial.codeBlocks ?? [],
        }
      : emptyArticleForm,
  );
  const [tagsInput, setTagsInput] = useState(form.tags.join(', '));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: ArticleInput = {
      ...form,
      tags: tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    };
    try {
      if (initial) {
        await updateArticle(initial.slug, payload);
      } else {
        await createArticle(payload);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save article');
    } finally {
      setSaving(false);
    }
  };

  const updateCodeBlock = (index: number, field: 'language' | 'code', value: string) => {
    const next = [...(form.codeBlocks ?? [])];
    next[index] = { ...next[index], [field]: value };
    setForm({ ...form, codeBlocks: next });
  };

  return (
    <form onSubmit={handleSubmit} className="panel p-4 mb-6 space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="field-label" htmlFor="admin-article-title">
            title
          </label>
          <input
            id="admin-article-title"
            className="field"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />
        </div>
        <div>
          <label className="field-label" htmlFor="admin-article-slug">
            slug
          </label>
          <input
            id="admin-article-slug"
            className="field"
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
            disabled={!!initial}
            required
          />
        </div>
        <div>
          <label className="field-label" htmlFor="admin-article-category">
            category
          </label>
          <select
            id="admin-article-category"
            className="field"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value as Category })}
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="admin-article-date">
            date
          </label>
          <input
            id="admin-article-date"
            type="date"
            className="field"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            required
          />
        </div>
        <div>
          <label className="field-label" htmlFor="admin-article-reading">
            reading time
          </label>
          <input
            id="admin-article-reading"
            className="field"
            placeholder="5 min"
            value={form.readingTime}
            onChange={(e) => setForm({ ...form, readingTime: e.target.value })}
            required
          />
        </div>
        <div>
          <label className="field-label" htmlFor="admin-article-tags">
            tags (comma separated)
          </label>
          <input
            id="admin-article-tags"
            className="field"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
          />
        </div>
      </div>

      <div>
        <label className="field-label" htmlFor="admin-article-description">
          description
        </label>
        <textarea
          id="admin-article-description"
          className="field resize-y"
          rows={2}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          required
        />
      </div>

      <div>
        <label className="field-label" htmlFor="admin-article-content">
          content (use ## for headings, — for list items, **text** for bold)
        </label>
        <textarea
          id="admin-article-content"
          className="field resize-y"
          rows={10}
          value={form.content}
          onChange={(e) => setForm({ ...form, content: e.target.value })}
          required
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <span className="field-label mb-0">legacy code blocks</span>
          <button
            type="button"
            className="font-mono text-[11px] text-[var(--muted-foreground)] hover:text-red-500"
            onClick={() =>
              setForm({ ...form, codeBlocks: [...(form.codeBlocks ?? []), { language: '', code: '' }] })
            }
          >
            + add block
          </button>
        </div>
        {(form.codeBlocks ?? []).map((cb, i) => (
          <div key={i} className="flex gap-2 mb-2">
            <input
              className="field w-32"
              placeholder="language"
              value={cb.language}
              onChange={(e) => updateCodeBlock(i, 'language', e.target.value)}
            />
            <textarea
              className="field resize-y"
              rows={3}
              placeholder="code"
              value={cb.code}
              onChange={(e) => updateCodeBlock(i, 'code', e.target.value)}
            />
            <button
              type="button"
              className="font-mono text-[11px] text-red-500 self-start"
              onClick={() =>
                setForm({
                  ...form,
                  codeBlocks: (form.codeBlocks ?? []).filter((_, idx) => idx !== i),
                })
              }
            >
              remove
            </button>
          </div>
        ))}
      </div>

      {error && <ErrorNote message={error} />}

      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? 'saving...' : initial ? 'save changes' : 'create article'}
        </button>
        <button type="button" onClick={onCancel} className="btn">
          cancel
        </button>
      </div>
    </form>
  );
}

function ArticlesAdmin({
  articles,
  loading,
  error,
  refetch,
}: {
  articles: Article[] | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}) {
  const [editing, setEditing] = useState<Article | null>(null);
  const [creating, setCreating] = useState(false);
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const source = articles ?? [];
    if (!q) return source;
    return source.filter(
      (article) =>
        article.title.toLowerCase().includes(q) ||
        article.slug.toLowerCase().includes(q) ||
        article.category.toLowerCase().includes(q),
    );
  }, [articles, query]);

  const handleDelete = async (slug: string) => {
    if (!confirm(`Delete article "${slug}"? This cannot be undone.`)) return;
    setDeletingSlug(slug);
    try {
      await deleteArticle(slug);
      refetch();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete');
    } finally {
      setDeletingSlug(null);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="font-mono text-[15px] text-[var(--foreground)]">
          Articles <span className="text-[var(--muted-foreground)]">({articles?.length ?? 0})</span>
        </h2>
        {!creating && !editing && (
          <button className="btn-primary" onClick={() => setCreating(true)}>
            + new article
          </button>
        )}
      </div>

      {creating && (
        <ArticleForm
          onCancel={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            refetch();
          }}
        />
      )}

      {editing && (
        <ArticleForm
          initial={editing}
          onCancel={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refetch();
          }}
        />
      )}

      <div className="mb-4">
        <input
          className="field max-w-md"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="filter articles by title, slug, or category..."
          aria-label="Filter articles"
        />
      </div>

      {loading && <p className="font-mono text-[13px] text-[var(--muted-foreground)]">loading...</p>}
      {error && <ErrorNote message={error} />}

      <div className="border-t border-[var(--border)]">
        {filtered.map((a) => (
          <div
            key={a.id}
            className="flex items-center justify-between py-2.5 border-b border-[var(--border)] gap-3"
          >
            <div className="min-w-0">
              <p className="font-mono text-[13px] text-[var(--foreground)] truncate">{a.title}</p>
              <p className="font-mono text-[10px] text-[var(--muted-foreground)] truncate">
                {a.category} · /{a.slug} · {a.date}
                {a.author ? ` · by @${a.author.username}` : ''}
              </p>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <button className="btn px-2.5 py-1" onClick={() => setEditing(a)}>
                edit
              </button>
              <button
                className="btn-danger px-2.5 py-1"
                disabled={deletingSlug === a.slug}
                onClick={() => handleDelete(a.slug)}
              >
                {deletingSlug === a.slug ? 'deleting...' : 'delete'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- Contributors ----------

function ContributorsAdmin({
  contributors,
  loading,
  error,
  refetch,
}: {
  contributors: Contributor[] | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}) {
  const { user } = useAuth();
  const canChangeRoles = user?.role === 'admin';
  const [savingId, setSavingId] = useState<string | null>(null);
  const [draftRoles, setDraftRoles] = useState<Record<string, ContributorRole>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const saveRole = async (contributor: Contributor) => {
    const nextRole = draftRoles[contributor.id] ?? (contributor.role as ContributorRole);
    setSavingId(contributor.id);
    setMessage(null);
    setActionError(null);
    try {
      await updateContributor(contributor.id, { role: nextRole });
      setMessage(`@${contributor.username} is now ${roleLabel(nextRole)}.`);
      refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update role');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div>
      <h2 className="font-mono text-[15px] text-[var(--foreground)]">
        Contributors{' '}
        <span className="text-[var(--muted-foreground)]">({contributors?.length ?? 0})</span>
      </h2>
      <p className="text-[12px] text-[var(--muted-foreground)] mt-1 mb-4 leading-relaxed max-w-2xl">
        People create their own accounts on{' '}
        <Link to="/contribute" className="text-red-500 hover:underline">
          /contribute
        </Link>{' '}
        and manage their own bios. Promote trusted contributors to{' '}
        <span className="font-mono text-[11px] text-[var(--foreground)]">reviewer</span> so they can
        approve submissions, or to{' '}
        <span className="font-mono text-[11px] text-[var(--foreground)]">admin</span> so they can manage
        roles too. Approved submissions increment their contribution count automatically.
      </p>

      {message && <p className="font-mono text-[11px] text-emerald-500 mb-3">{message}</p>}
      {actionError && <ErrorNote message={actionError} />}

      {loading && <p className="font-mono text-[13px] text-[var(--muted-foreground)]">loading...</p>}
      {error && <ErrorNote message={error} />}

      <div className="border-t border-[var(--border)] mt-4">
        {(contributors ?? []).map((contributor) => {
          const selectedRole =
            draftRoles[contributor.id] ?? (contributor.role as ContributorRole) ?? 'contributor';
          const dirty = selectedRole !== contributor.role;
          return (
            <div
              key={contributor.id}
              className="flex flex-col md:flex-row md:items-center justify-between gap-3 py-3 border-b border-[var(--border)]"
            >
              <div className="flex items-start gap-3 min-w-0">
                {contributor.avatarUrl ? (
                  <img
                    src={contributor.avatarUrl}
                    alt={contributor.name}
                    className="w-10 h-10 rounded-full border border-[var(--border)] object-cover flex-shrink-0"
                  />
                ) : (
                  <span className="w-10 h-10 rounded-full border border-[var(--border)] bg-[var(--border)] flex items-center justify-center font-mono text-[11px] text-[var(--muted-foreground)] flex-shrink-0">
                    {initials(contributor.name)}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="font-mono text-[13px] text-[var(--foreground)]">
                    {contributor.name}{' '}
                    <span className="text-[var(--muted-foreground)]">@{contributor.username}</span>
                  </p>
                  <p className="font-mono text-[10px] text-[var(--muted-foreground)] mt-0.5">
                    {contributor.contributions} approved · joined {contributor.joined}
                    {contributor.expertise.length ? ` · ${contributor.expertise.join(', ')}` : ''}
                  </p>
                  {contributor.bio && (
                    <p className="text-[12px] text-[var(--muted-foreground)] mt-1 line-clamp-1">
                      {contributor.bio}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                <label className="sr-only" htmlFor={`role-${contributor.id}`}>
                  Role for {contributor.name}
                </label>
                <select
                  id={`role-${contributor.id}`}
                  className="field w-auto py-1.5"
                  value={selectedRole}
                  disabled={!canChangeRoles || savingId === contributor.id}
                  onChange={(event) =>
                    setDraftRoles((prev) => ({
                      ...prev,
                      [contributor.id]: event.target.value as ContributorRole,
                    }))
                  }
                >
                  <option value="contributor">contributor</option>
                  <option value="reviewer">reviewer</option>
                  <option value="admin">admin</option>
                </select>
                <button
                  type="button"
                  className="btn px-2.5 py-1"
                  disabled={!canChangeRoles || !dirty || savingId === contributor.id}
                  onClick={() => void saveRole(contributor)}
                >
                  {savingId === contributor.id ? 'saving...' : 'save'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {!canChangeRoles && (
        <p className="font-mono text-[10px] text-[var(--muted-foreground)] mt-3">
          Only admins can change roles. You are signed in as {roleLabel(user?.role ?? 'reviewer')}.
        </p>
      )}
    </div>
  );
}

// ---------- Photos ----------

function PhotosAdmin({
  photos,
  loading,
  error,
  refetch,
}: {
  photos: Photo[] | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}) {
  const [caption, setCaption] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleImageFile = (file: File | null) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(file);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim()) {
      setActionError('Add a caption.');
      return;
    }
    if (!imageFile) {
      setActionError('Choose an image for this photo.');
      return;
    }
    setSaving(true);
    setActionError(null);
    try {
      const uploaded = await uploadImage(imageFile, '/api/media/photo');
      await createPhoto({ caption: caption.trim(), imageId: uploaded.id });
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setCaption('');
      setImageFile(null);
      setPreviewUrl(null);
      refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to create photo');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (photo: Photo) => {
    setEditingId(photo.id);
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this photo?')) return;
    try {
      await deletePhoto(id);
      refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete photo');
    }
  };

  return (
    <div>
      <h2 className="font-mono text-[15px] text-[var(--foreground)] mb-4">
        Photos <span className="text-[var(--muted-foreground)]">({photos?.length ?? 0})</span>
      </h2>

      <form onSubmit={handleCreate} className="flex flex-wrap items-center gap-2 mb-6">
        <input
          className="field flex-1 min-w-[180px]"
          placeholder="caption"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          required
        />
        <label className="btn cursor-pointer flex items-center gap-1.5">
          <ImageIcon size={12} />
          {imageFile ? imageFile.name : 'choose image'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(event) => handleImageFile(event.target.files?.[0] ?? null)}
          />
        </label>
        {imageFile && (
          <button type="button" className="btn" onClick={() => handleImageFile(null)}>
            clear
          </button>
        )}
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? 'adding...' : 'add photo'}
        </button>
      </form>
      {previewUrl && (
        <div className="mb-4 flex items-center gap-3 font-mono text-[10px] text-[var(--muted-foreground)]">
          <img src={previewUrl} alt="" className="h-16 w-16 rounded object-cover border border-[var(--border)]" />
          New image will be uploaded when you save.
        </div>
      )}

      {actionError && <ErrorNote message={actionError} />}
      {loading && <p className="font-mono text-[13px] text-[var(--muted-foreground)]">loading...</p>}
      {error && <ErrorNote message={error} />}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {(photos ?? []).map((p: Photo) => (
          <div key={p.id} className="panel overflow-hidden">
            <div className="aspect-square bg-[var(--border)]">
              {p.imageUrl ? (
                <img
                  src={p.imageUrl}
                  alt={p.caption}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="h-full w-full flex flex-col items-center justify-center gap-1 text-[var(--muted-foreground)]">
                  <ImageIcon size={20} />
                  <span className="font-mono text-[10px]">no image</span>
                </div>
              )}
            </div>
            <div className="p-2.5">
              {editingId === p.id ? (
                <EditPhotoInline
                  photo={p}
                  onDone={() => {
                    cancelEdit();
                    refetch();
                  }}
                />
              ) : (
                <>
                  <p className="font-mono text-[11px] text-[var(--foreground)] truncate">{p.caption}</p>
                  <div className="flex gap-3 mt-1.5">
                    <button
                      className="font-mono text-[10px] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                      onClick={() => startEdit(p)}
                    >
                      edit
                    </button>
                    <button
                      className="font-mono text-[10px] text-red-500"
                      onClick={() => void handleDelete(p.id)}
                    >
                      delete
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function EditPhotoInline({ photo, onDone }: { photo: Photo; onDone: () => void }) {
  const [caption, setCaption] = useState(photo.caption);
  const [file, setFile] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const payload: { caption: string; imageId?: string | null } = { caption: caption.trim() };
      if (file) {
        const uploaded = await uploadImage(file, '/api/media/photo');
        payload.imageId = uploaded.id;
      } else if (removeImage) {
        payload.imageId = null;
      }
      await updatePhoto(photo.id, payload);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <input
        className="field px-2 py-1 text-[10px]"
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
      />
      {photo.imageUrl && !file && !removeImage && (
        <img
          src={photo.imageUrl}
          alt=""
          className="h-16 w-16 rounded border border-[var(--border)] object-cover"
        />
      )}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="text-[10px] text-[var(--muted-foreground)]"
        onChange={(event) => {
          setFile(event.target.files?.[0] ?? null);
          setRemoveImage(false);
        }}
      />
      <label className="flex items-center gap-1.5 font-mono text-[10px]">
        <input
          type="checkbox"
          checked={removeImage}
          onChange={(event) => {
            setRemoveImage(event.target.checked);
            if (event.target.checked) setFile(null);
          }}
        />
        remove uploaded image
      </label>
      {error && <p className="text-[10px] text-red-500">{error}</p>}
      <div className="flex gap-1.5 items-center">
        <button
          disabled={saving}
          onClick={() => void handleSave()}
          className="font-mono text-[10px] text-emerald-500 hover:underline"
        >
          {saving ? 'saving...' : 'save'}
        </button>
        <button onClick={onDone} className="font-mono text-[10px] text-[var(--muted-foreground)]">
          cancel
        </button>
      </div>
    </div>
  );
}

// ---------- Obsidian vault import ----------

function ImportVaultAdmin({ articlesRefresh }: { articlesRefresh: () => void }) {
  const [files, setFiles] = useState<File[]>([]);
  const [dryRun, setDryRun] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VaultImportResult | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (files.length === 0) {
      setError('Choose a .zip archive or at least one .md file.');
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const imported = await importVault(files, dryRun);
      setResult(imported);
      if (!dryRun) articlesRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Vault import failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h2 className="font-mono text-[15px] text-[var(--foreground)] mb-1">
        Import Obsidian vault
      </h2>
      <p className="text-[12px] text-[var(--muted-foreground)] mb-4 leading-relaxed max-w-2xl">
        Upload a zip of the folder you want to publish (or select multiple .md files). Notes are
        upserted by slug and wikilinks are converted to article links. Nothing is written in dry-run
        mode.
      </p>

      <form onSubmit={handleSubmit} className="panel p-4 max-w-2xl space-y-3">
        <input
          type="file"
          accept=".zip,.md"
          multiple
          onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
          className="block w-full text-[11px] text-[var(--muted-foreground)]"
          aria-label="Vault archive or markdown files"
        />
        <label className="flex items-center gap-2 font-mono text-[11px] text-[var(--muted-foreground)]">
          <input
            type="checkbox"
            checked={dryRun}
            onChange={(event) => setDryRun(event.target.checked)}
          />
          dry run (show what would change without writing)
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className="btn-primary" disabled={busy || files.length === 0}>
            {busy ? 'importing...' : dryRun ? 'dry run import' : 'import vault'}
          </button>
          {files.length > 0 && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                setFiles([]);
                setResult(null);
              }}
            >
              clear
            </button>
          )}
        </div>
        <p className="font-mono text-[10px] text-[var(--muted-foreground)] leading-relaxed">
          Each note needs frontmatter <span className="text-[var(--foreground)]">title</span> and a
          valid <span className="text-[var(--foreground)]">category</span>
          (software development, red team, blue team, bug bounty, life). Folders .obsidian, .trash,
          Templates, Drafts, and Daily Notes are skipped. Uploaded files are processed server-side;
          no database credentials are needed in the browser.
        </p>
      </form>

      {error && <div className="mt-4"><ErrorNote message={error} /></div>}

      {result && (
        <div className="panel mt-4 max-w-2xl space-y-3">
          <div className="flex flex-wrap gap-2 font-mono text-[11px]">
            <span className="pill pill-approved">{result.created} created</span>
            <span className="pill">{result.updated} updated</span>
            <span className="pill pill-pending">{result.skipped.length} skipped</span>
            {result.dryRun && <span className="pill">dry run</span>}
          </div>

          {result.imported.length > 0 && (
            <div>
              <p className="field-label">imported</p>
              <ul className="max-h-64 overflow-auto space-y-1 font-mono text-[11px]">
                {result.imported.map((item) => (
                  <li key={`${item.slug}-${item.action}`}>
                    <span className={item.action === 'created' ? 'text-emerald-500' : 'text-amber-400'}>
                      {item.action}
                    </span>{' '}
                    /{item.slug} — {item.title}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.skipped.length > 0 && (
            <div>
              <p className="field-label">skipped</p>
              <ul className="max-h-64 overflow-auto space-y-1 font-mono text-[11px] text-[var(--muted-foreground)]">
                {result.skipped.map((item) => (
                  <li key={item.path}>
                    <span className="text-[var(--foreground)]">{item.path}</span> — {item.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- Guestbook ----------

function GuestbookAdmin({
  entries,
  loading,
  error,
  refetch,
}: {
  entries: { id: string; author: string; message: string; date: string }[] | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}) {
  const [actionError, setActionError] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this guestbook entry?')) return;
    setActionError(null);
    try {
      await deleteGuestbookEntry(id);
      refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete entry');
    }
  };

  return (
    <div>
      <div className="flex items-center gap-2 mb-1">
        <MessageSquare size={14} className="text-red-500" />
        <h2 className="font-mono text-[15px] text-[var(--foreground)]">
          Guestbook <span className="text-[var(--muted-foreground)]">({entries?.length ?? 0})</span>
        </h2>
      </div>
      <p className="text-[12px] text-[var(--muted-foreground)] mb-4 leading-relaxed max-w-2xl">
        The guestbook is the public message wall on the homepage — greetings and quick feedback, not
        article submissions. Contributors submit and edit notes on{' '}
        <Link to="/contribute" className="text-red-500 hover:underline">
          /contribute
        </Link>
        . Delete spam or abusive entries here.
      </p>
      {actionError && <ErrorNote message={actionError} />}
      {loading && <p className="font-mono text-[13px] text-[var(--muted-foreground)]">loading...</p>}
      {error && <ErrorNote message={error} />}
      <div className="border-t border-[var(--border)]">
        {(entries ?? []).map((entry) => (
          <div
            key={entry.id}
            className="flex items-center justify-between py-2.5 border-b border-[var(--border)] gap-3"
          >
            <div className="min-w-0">
              <p className="font-mono text-[13px] text-[var(--foreground)]">
                {entry.author}{' '}
                <span className="text-[var(--muted-foreground)] text-[10px]">{entry.date}</span>
              </p>
              <p className="font-mono text-[11px] text-[var(--muted-foreground)] truncate">
                {entry.message}
              </p>
            </div>
            <button className="btn-danger px-2.5 py-1" onClick={() => void handleDelete(entry.id)}>
              delete
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- Tags ----------

function TagsAdmin({
  tags,
  loading,
  error,
}: {
  tags: { name: string; count: number }[] | null;
  loading: boolean;
  error: string | null;
}) {
  return (
    <div>
      <h2 className="font-mono text-[15px] text-[var(--foreground)] mb-4">
        Tags <span className="text-[var(--muted-foreground)]">({tags?.length ?? 0})</span>
      </h2>
      <p className="font-mono text-[11px] text-[var(--muted-foreground)] mb-4">
        Tags are managed automatically through articles — add or remove them from an article&apos;s tag
        field. A tag disappears once no article references it.
      </p>
      {loading && <p className="font-mono text-[13px] text-[var(--muted-foreground)]">loading...</p>}
      {error && <ErrorNote message={error} />}
      <div className="flex flex-wrap gap-2">
        {(tags ?? []).map((t) => (
          <span
            key={t.name}
            className="font-mono text-[11px] px-2.5 py-1 rounded-full bg-[var(--border)] text-[var(--muted-foreground)]"
          >
            {t.name} ({t.count})
          </span>
        ))}
      </div>
    </div>
  );
}

// ---------- Dashboard ----------

function AdminDashboard() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState<Tab>('submissions');

  const submissions = useAllSubmissions(true);
  const articles = useArticles();
  const contributors = useContributors();
  const guestbook = useGuestbook();
  const photos = usePhotos();
  const tags = useTags();

  const pendingCount = (submissions.data ?? []).filter((s) => s.status === 'pending').length;

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'submissions', label: 'review', count: pendingCount },
    { id: 'articles', label: 'articles', count: articles.data?.length },
    { id: 'contributors', label: 'contributors', count: contributors.data?.length },
    { id: 'photos', label: 'photos', count: photos.data?.length },
    { id: 'guestbook', label: 'guestbook', count: guestbook.data?.length },
    { id: 'tags', label: 'tags', count: tags.data?.length },
    { id: 'import', label: 'import' },
  ];

  const stats = [
    { label: 'pending review', value: pendingCount, accent: 'text-amber-400' },
    { label: 'articles', value: articles.data?.length ?? 0, accent: 'text-[var(--foreground)]' },
    {
      label: 'contributors',
      value: contributors.data?.length ?? 0,
      accent: 'text-[var(--foreground)]',
    },
    {
      label: 'guestbook entries',
      value: guestbook.data?.length ?? 0,
      accent: 'text-[var(--foreground)]',
    },
  ];

  return (
    <div className="min-h-[100dvh] pb-20">
      <div className="max-w-[1120px] mx-auto px-6 md:px-10 lg:px-20 pt-10">
        {/* Header */}
        <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <LogoBlock />
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="pill pill-role">
              <ShieldCheck size={10} /> {roleLabel(user?.role ?? 'admin')}
            </span>
            <span className="text-[var(--muted-foreground)]">@{user?.username}</span>
            {!user?.isAdminToken && (
              <Link to="/contribute" className="btn px-2.5 py-1">
                <PenLine size={11} /> contribute
              </Link>
            )}
            <Link to="/" className="btn px-2.5 py-1">
              cd ~
            </Link>
            <button type="button" className="btn px-2.5 py-1" onClick={() => void logout()}>
              <LogOut size={11} /> sign out
            </button>
          </div>
          <HeaderWave />
        </div>

        <div className="mb-8">
          <h1 className="font-mono text-[22px] text-[var(--heading)]">
            <span className="text-[var(--muted-foreground)]">$ </span>admin
          </h1>
          <p className="font-mono text-[11px] text-[var(--muted-foreground)] mt-1">
            Manage submissions, content, contributors, and the public guestbook.
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
          {stats.map((stat) => (
            <div key={stat.label} className="panel p-4">
              <p className={`font-mono text-[22px] leading-none ${stat.accent}`}>{stat.value}</p>
              <p className="font-mono text-[10px] uppercase tracking-wide text-[var(--muted-foreground)] mt-2">
                {stat.label}
              </p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 border-b border-[var(--border)] pb-3 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`tab-btn flex items-center gap-1.5 ${tab === t.id ? 'tab-btn-active' : ''}`}
            >
              {t.label}
              {t.count !== undefined && (
                <span className={`font-mono text-[10px] ${t.id === 'submissions' && pendingCount > 0 ? 'text-amber-400' : 'opacity-60'}`}>
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {tab === 'submissions' && (
          <SubmissionsAdmin
            submissions={submissions.data ?? []}
            loading={submissions.loading}
            error={submissions.error}
            refetch={submissions.refetch}
          />
        )}
        {tab === 'articles' && (
          <ArticlesAdmin
            articles={articles.data}
            loading={articles.loading}
            error={articles.error}
            refetch={articles.refetch}
          />
        )}
        {tab === 'contributors' && (
          <ContributorsAdmin
            contributors={contributors.data}
            loading={contributors.loading}
            error={contributors.error}
            refetch={contributors.refetch}
          />
        )}
        {tab === 'photos' && (
          <PhotosAdmin
            photos={photos.data}
            loading={photos.loading}
            error={photos.error}
            refetch={photos.refetch}
          />
        )}
        {tab === 'guestbook' && (
          <GuestbookAdmin
            entries={guestbook.data}
            loading={guestbook.loading}
            error={guestbook.error}
            refetch={guestbook.refetch}
          />
        )}
        {tab === 'tags' && (
          <TagsAdmin tags={tags.data} loading={tags.loading} error={tags.error} />
        )}
        {tab === 'import' && <ImportVaultAdmin articlesRefresh={articles.refetch} />}
      </div>
    </div>
  );
}

// ---------- Page ----------

export default function AdminPage() {
  const { user, loading, isMaintainer, logout } = useAuth();

  useSeo({
    title: 'Admin',
    description: 'Manage cheatsheet.wiki content, submissions, contributors, and guestbook entries.',
    path: '/admin',
  });

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center">
        <p className="font-mono text-[13px] text-[var(--muted-foreground)]">checking session...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[100dvh] pb-20">
        <div className="max-w-[1120px] mx-auto px-6 md:px-10 lg:px-20 pt-10">
          <div className="relative flex items-center justify-between mb-10">
            <LogoBlock />
            <Link
              to="/"
              className="font-mono text-[11px] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
            >
              cd ~
            </Link>
            <HeaderWave />
          </div>
          <h1 className="font-mono text-[22px] text-[var(--heading)] mb-1">
            <span className="text-[var(--muted-foreground)]">$ </span>admin
          </h1>
          <p className="font-mono text-[11px] text-[var(--muted-foreground)] mb-7">
            Sign in to reach the review queue and content management tools.
          </p>
          <AdminLogin />
        </div>
      </div>
    );
  }

  if (!isMaintainer) {
    return (
      <div className="min-h-[100dvh] pb-20">
        <div className="max-w-[1120px] mx-auto px-6 md:px-10 lg:px-20 pt-10">
          <div className="relative flex items-center justify-between mb-10">
            <LogoBlock />
            <Link
              to="/"
              className="font-mono text-[11px] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
            >
              cd ~
            </Link>
            <HeaderWave />
          </div>
          <div className="panel p-6 max-w-xl">
            <h1 className="font-mono text-[16px] text-[var(--heading)]">reviewer access required</h1>
            <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed mt-2">
              You are signed in as <span className="font-mono text-[var(--foreground)]">@{user.username}</span>{' '}
              ({roleLabel(user.role)}). Contributor accounts write and submit notes from{' '}
              <Link to="/contribute" className="text-red-500 hover:underline">
                /contribute
              </Link>
              . Ask an admin to promote you to reviewer if you need to approve submissions.
            </p>
            <div className="flex flex-wrap gap-2 mt-5">
              <Link to="/contribute" className="btn-primary">
                go to contributor dashboard →
              </Link>
              <button type="button" className="btn" onClick={() => void logout()}>
                sign out
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return <AdminDashboard />;
}
