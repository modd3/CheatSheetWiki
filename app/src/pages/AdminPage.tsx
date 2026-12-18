import { useState } from 'react';
import { Link } from 'react-router-dom';
import LogoBlock from '../components/LogoBlock';
import { useArticles, useGuestbook, usePhotos, useTags } from '../lib/hooks';
import {
  authenticateAdmin,
  categories,
  createArticle,
  updateArticle,
  deleteArticle,
  createPhoto,
  updatePhoto,
  deletePhoto,
  deleteGuestbookEntry,
  getAdminToken,
  storeAdminToken,
} from '../lib/api';
import type { Article, ArticleInput, Category, Photo } from '../lib/api';

type Tab = 'articles' | 'photos' | 'guestbook' | 'tags';

const inputClass =
  'w-full bg-transparent border border-[var(--border)] rounded-md px-3 py-2 font-mono text-[13px] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none focus:border-red-500/50';

const buttonClass =
  'font-mono text-[11px] px-3 py-1.5 rounded-md border border-[var(--border)] text-[var(--foreground)] hover:border-red-500/50 hover:text-red-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

const dangerButtonClass =
  'font-mono text-[11px] px-3 py-1.5 rounded-md border border-red-500/30 text-red-500 hover:bg-red-500/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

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
    <form onSubmit={handleSubmit} className="space-y-3 border border-[var(--border)] rounded-lg p-4 mb-6">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="font-mono text-[11px] text-[var(--muted-foreground)] block mb-1">title</label>
          <input
            className={inputClass}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />
        </div>
        <div>
          <label className="font-mono text-[11px] text-[var(--muted-foreground)] block mb-1">slug</label>
          <input
            className={inputClass}
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
            disabled={!!initial}
            required
          />
        </div>
        <div>
          <label className="font-mono text-[11px] text-[var(--muted-foreground)] block mb-1">category</label>
          <select
            className={inputClass}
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
          <label className="font-mono text-[11px] text-[var(--muted-foreground)] block mb-1">date</label>
          <input
            type="date"
            className={inputClass}
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            required
          />
        </div>
        <div>
          <label className="font-mono text-[11px] text-[var(--muted-foreground)] block mb-1">reading time</label>
          <input
            className={inputClass}
            placeholder="5 min"
            value={form.readingTime}
            onChange={(e) => setForm({ ...form, readingTime: e.target.value })}
            required
          />
        </div>
        <div>
          <label className="font-mono text-[11px] text-[var(--muted-foreground)] block mb-1">tags (comma separated)</label>
          <input
            className={inputClass}
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
          />
        </div>
      </div>

      <div>
        <label className="font-mono text-[11px] text-[var(--muted-foreground)] block mb-1">description</label>
        <textarea
          className={inputClass}
          rows={2}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          required
        />
      </div>

      <div>
        <label className="font-mono text-[11px] text-[var(--muted-foreground)] block mb-1">
          content (use ## for headings, — for list items, **text** for bold)
        </label>
        <textarea
          className={inputClass}
          rows={10}
          value={form.content}
          onChange={(e) => setForm({ ...form, content: e.target.value })}
          required
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="font-mono text-[11px] text-[var(--muted-foreground)]">code blocks</label>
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
              className={`${inputClass} w-32`}
              placeholder="language"
              value={cb.language}
              onChange={(e) => updateCodeBlock(i, 'language', e.target.value)}
            />
            <textarea
              className={inputClass}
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

      {error && <p className="text-[11px] text-red-500">{error}</p>}

      <div className="flex gap-2">
        <button type="submit" disabled={saving} className={buttonClass}>
          {saving ? 'saving...' : initial ? 'save changes' : 'create article'}
        </button>
        <button type="button" onClick={onCancel} className={buttonClass}>
          cancel
        </button>
      </div>
    </form>
  );
}

function ArticlesAdmin() {
  const { data: articles, loading, error, refetch } = useArticles();
  const [editing, setEditing] = useState<Article | null>(null);
  const [creating, setCreating] = useState(false);
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);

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
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-mono text-[15px] text-[var(--foreground)]">Articles ({articles?.length ?? 0})</h2>
        {!creating && !editing && (
          <button className={buttonClass} onClick={() => setCreating(true)}>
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

      {loading && <p className="font-mono text-[13px] text-[var(--muted-foreground)]">loading...</p>}
      {error && <p className="font-mono text-[13px] text-red-500">{error}</p>}

      <div className="border-t border-[var(--border)]">
        {(articles ?? []).map((a) => (
          <div
            key={a.id}
            className="flex items-center justify-between py-2 border-b border-[var(--border)] gap-3"
          >
            <div className="min-w-0">
              <p className="font-mono text-[13px] text-[var(--foreground)] truncate">{a.title}</p>
              <p className="font-mono text-[11px] text-[var(--muted-foreground)]">
                {a.category} · {a.slug} · {a.date}
              </p>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <button className={buttonClass} onClick={() => setEditing(a)}>
                edit
              </button>
              <button
                className={dangerButtonClass}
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

// ---------- Photos ----------

function PhotosAdmin() {
  const { data: photos, loading, error, refetch } = usePhotos();
  const [caption, setCaption] = useState('');
  const [color, setColor] = useState('#3f3f46');
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createPhoto({ caption, color });
      setCaption('');
      setColor('#3f3f46');
      refetch();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to create photo');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this photo?')) return;
    await deletePhoto(id).then(refetch).catch((err) => alert(err.message));
  };

  return (
    <div>
      <h2 className="font-mono text-[15px] text-[var(--foreground)] mb-4">Photos ({photos?.length ?? 0})</h2>

      <form onSubmit={handleCreate} className="flex gap-2 mb-6">
        <input
          className={inputClass}
          placeholder="caption"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          required
        />
        <input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          className="w-12 h-10 rounded border border-[var(--border)] bg-transparent"
        />
        <button type="submit" disabled={saving} className={buttonClass}>
          add
        </button>
      </form>

      {loading && <p className="font-mono text-[13px] text-[var(--muted-foreground)]">loading...</p>}
      {error && <p className="font-mono text-[13px] text-red-500">{error}</p>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {(photos ?? []).map((p: Photo) => (
          <div key={p.id} className="border border-[var(--border)] rounded-lg overflow-hidden">
            <div className="aspect-square" style={{ backgroundColor: p.color }} />
            <div className="p-2">
              {editingId === p.id ? (
                <EditPhotoInline
                  photo={p}
                  onDone={() => {
                    setEditingId(null);
                    refetch();
                  }}
                />
              ) : (
                <>
                  <p className="font-mono text-[11px] text-[var(--foreground)] truncate">{p.caption}</p>
                  <div className="flex gap-2 mt-1">
                    <button
                      className="font-mono text-[10px] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                      onClick={() => setEditingId(p.id)}
                    >
                      edit
                    </button>
                    <button
                      className="font-mono text-[10px] text-red-500"
                      onClick={() => handleDelete(p.id)}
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
  const [color, setColor] = useState(photo.color);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updatePhoto(photo.id, { caption, color });
      onDone();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-1">
      <input
        className="w-full bg-transparent border border-[var(--border)] rounded px-1.5 py-1 font-mono text-[10px] text-[var(--foreground)]"
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
      />
      <div className="flex gap-1 items-center">
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-6 h-6" />
        <button
          disabled={saving}
          onClick={handleSave}
          className="font-mono text-[10px] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
        >
          save
        </button>
        <button onClick={onDone} className="font-mono text-[10px] text-[var(--muted-foreground)]">
          cancel
        </button>
      </div>
    </div>
  );
}

// ---------- Guestbook ----------

function GuestbookAdmin() {
  const { data: entries, loading, error, refetch } = useGuestbook();

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this guestbook entry?')) return;
    await deleteGuestbookEntry(id).then(refetch).catch((err) => alert(err.message));
  };

  return (
    <div>
      <h2 className="font-mono text-[15px] text-[var(--foreground)] mb-4">
        Guestbook ({entries?.length ?? 0})
      </h2>
      <p className="font-mono text-[11px] text-[var(--muted-foreground)] mb-4">
        Entries are submitted publicly from the homepage. Manage/delete them here.
      </p>
      {loading && <p className="font-mono text-[13px] text-[var(--muted-foreground)]">loading...</p>}
      {error && <p className="font-mono text-[13px] text-red-500">{error}</p>}
      <div className="border-t border-[var(--border)]">
        {(entries ?? []).map((entry) => (
          <div
            key={entry.id}
            className="flex items-center justify-between py-2 border-b border-[var(--border)] gap-3"
          >
            <div className="min-w-0">
              <p className="font-mono text-[13px] text-[var(--foreground)]">{entry.author}</p>
              <p className="font-mono text-[11px] text-[var(--muted-foreground)] truncate">{entry.message}</p>
            </div>
            <button className={dangerButtonClass} onClick={() => handleDelete(entry.id)}>
              delete
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- Tags ----------

function TagsAdmin() {
  const { data: tags, loading, error } = useTags();
  return (
    <div>
      <h2 className="font-mono text-[15px] text-[var(--foreground)] mb-4">Tags ({tags?.length ?? 0})</h2>
      <p className="font-mono text-[11px] text-[var(--muted-foreground)] mb-4">
        Tags are managed automatically through articles — add or remove them from an article's tag field.
        A tag disappears once no article references it.
      </p>
      {loading && <p className="font-mono text-[13px] text-[var(--muted-foreground)]">loading...</p>}
      {error && <p className="font-mono text-[13px] text-red-500">{error}</p>}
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

// ---------- Page ----------

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>('articles');
  const [adminToken, setAdminToken] = useState<string | null>(() => getAdminToken());
  const [tokenInput, setTokenInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authenticating, setAuthenticating] = useState(false);

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setAuthenticating(true);
    setAuthError(null);
    try {
      await authenticateAdmin(tokenInput);
      storeAdminToken(tokenInput);
      setAdminToken(tokenInput);
      setTokenInput('');
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Authentication failed');
    } finally {
      setAuthenticating(false);
    }
  };

  const handleLogout = () => {
    storeAdminToken(null);
    setAdminToken(null);
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: 'articles', label: 'articles' },
    { id: 'photos', label: 'photos' },
    { id: 'guestbook', label: 'guestbook' },
    { id: 'tags', label: 'tags' },
  ];

  return (
    <div className="min-h-[100dvh] pb-20">
      <div className="max-w-[1000px] mx-auto px-6 md:px-10 lg:px-20 pt-10">
        <div className="flex items-center justify-between mb-8">
          <LogoBlock />
          <Link
            to="/"
            className="font-mono text-[11px] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
          >
            cd ~
          </Link>
        </div>

        <h1 className="font-mono text-[22px] text-[var(--foreground)] mb-1">
          <span className="text-[var(--muted-foreground)]">$ </span>admin
        </h1>
        <p className="font-mono text-[11px] text-[var(--muted-foreground)] mb-6">
          Admin access is protected by the server API token.
        </p>

        {adminToken ? (
          <>
            <div className="flex justify-end mb-4">
              <button className={buttonClass} onClick={handleLogout}>log out</button>
            </div>
            <div className="flex gap-2 mb-8 border-b border-[var(--border)] pb-3">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`font-mono text-[12px] px-3 py-1.5 rounded-md transition-colors ${
                    tab === t.id
                      ? 'bg-red-500/10 text-red-500'
                      : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === 'articles' && <ArticlesAdmin />}
            {tab === 'photos' && <PhotosAdmin />}
            {tab === 'guestbook' && <GuestbookAdmin />}
            {tab === 'tags' && <TagsAdmin />}
          </>
        ) : (
          <form onSubmit={handleLogin} className="max-w-md space-y-3">
            <label className="font-mono text-[11px] text-[var(--muted-foreground)] block" htmlFor="admin-token">
              admin API token
            </label>
            <input
              id="admin-token"
              className={inputClass}
              type="password"
              autoComplete="current-password"
              value={tokenInput}
              onChange={(event) => setTokenInput(event.target.value)}
              required
            />
            {authError && <p className="font-mono text-[11px] text-red-500">{authError}</p>}
            <button type="submit" className={buttonClass} disabled={authenticating}>
              {authenticating ? 'checking...' : 'log in'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
