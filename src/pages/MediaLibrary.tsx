import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandSelector } from '../components/BrandSelector';
import { saveDraftMedia } from '../services/mediaStorage';
import {
  Folder, Upload, Trash2, PenTool, Search, Copy, Check, X
} from 'lucide-react';
import { format } from 'date-fns';
import { useActiveBrandId } from '../hooks/useActiveBrandId';
import { Banner, PageHeader } from '../components/ui';
import {
  mediaApi, uploadMediaWithProgress, previewUrl, MediaAssetRecord, StorageStatus
} from '../services/mediaLibrary';

const BUILTIN_FOLDERS = ['Uploads', 'AI', 'Imported'] as const;

const folderOf = (asset: MediaAssetRecord) => asset.folder || (
  asset.source === 'imported' || asset.source === 'mcp' ? 'Imported'
    : asset.source === 'ai-generated' || asset.source?.includes('generated') ? 'AI'
      : 'Uploads'
);

export function MediaLibrary() {
  const navigate = useNavigate();
  const navbarBrandId = useActiveBrandId();
  const [selectedBrandId, setSelectedBrandId] = useState<string>(localStorage.getItem('activeBrandId') || '');
  const [media, setMedia] = useState<MediaAssetRecord[]>([]);
  const [status, setStatus] = useState<StorageStatus | null>(null);
  const [storageDriver, setStorageDriver] = useState('local');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'image' | 'video'>('all');
  const [selectedFolder, setSelectedFolder] = useState('All');
  const [tagDrafts, setTagDrafts] = useState<Record<string, string>>({});
  const [folderDraft, setFolderDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadLabel, setUploadLabel] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');

  const loadMedia = async (brandId = selectedBrandId) => {
    if (!brandId) return;

    try {
      setLoading(true);
      setError('');
      const [list, storage] = await Promise.all([
        mediaApi.list(brandId),
        mediaApi.status().catch(() => null)
      ]);
      setMedia((list.assets || []).map(asset => ({
        ...asset,
        tags: asset.tags || [],
        folder: folderOf(asset)
      })));
      setStorageDriver(list.driver || storage?.driver || 'local');
      if (storage) {
        setStatus(storage);
        setWarning(storage.publiclyReachable ? '' : (storage.reason || storage.detail));
      }
    } catch (err) {
      setMedia([]);
      setError(err instanceof Error ? err.message : 'Failed to load media.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMedia(selectedBrandId);
  }, [selectedBrandId]);

  useEffect(() => {
    if (navbarBrandId) setSelectedBrandId(navbarBrandId);
  }, [navbarBrandId]);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (!selectedBrandId || files.length === 0) return;

    try {
      setError('');
      setUploading(true);

      const limits = status?.limits || (await mediaApi.status()).limits;
      for (const file of files) {
        if (file.size > limits.maxBytes) {
          throw new Error(
            `${file.name} is over the ${(limits.maxBytes / (1024 * 1024)).toFixed(0)} MB limit.`
          );
        }

        setUploadLabel(file.name);
        setUploadProgress(0);
        const result = await uploadMediaWithProgress(file, selectedBrandId, ({ percent }) => {
          setUploadProgress(percent);
        });

        if (!result.asset?.url?.startsWith('http')) {
          throw new Error('Server did not return a valid HTTP media URL.');
        }
        if (!result.publiclyReachable && result.reason) setWarning(result.reason);
      }

      await loadMedia(selectedBrandId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      setUploadLabel('');
      setUploadProgress(0);
      event.target.value = '';
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Delete "${title}" from your Digital Media Vault?`)) return;
    try {
      await mediaApi.remove(id);
      setMedia(previous => previous.filter(asset => asset.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleCopyUrl = async (asset: MediaAssetRecord) => {
    if (!asset.url?.startsWith('http')) {
      setError('This media does not have a valid HTTP URL.');
      return;
    }

    try {
      await navigator.clipboard.writeText(asset.url);
      setCopiedId(asset.id);
      setError('');
      window.setTimeout(() => setCopiedId(current => (current === asset.id ? null : current)), 2000);
    } catch {
      setError('Failed to copy media URL.');
    }
  };

  const persistAsset = async (asset: MediaAssetRecord, patch: { tags?: string[]; folder?: string }) => {
    const result = await mediaApi.update(asset.id, patch);
    setMedia(previous => previous.map(item => item.id === asset.id ? {
      ...item,
      ...result.asset,
      tags: result.asset.tags || [],
      folder: folderOf(result.asset)
    } : item));
  };

  const addTag = async (asset: MediaAssetRecord) => {
    const value = (tagDrafts[asset.id] || '').trim();
    if (!value) return;
    const tags = asset.tags || [];
    if (tags.includes(value)) {
      setTagDrafts(previous => ({ ...previous, [asset.id]: '' }));
      return;
    }
    try {
      await persistAsset(asset, { tags: [...tags, value] });
      setTagDrafts(previous => ({ ...previous, [asset.id]: '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save that tag.');
    }
  };

  const removeTag = async (asset: MediaAssetRecord, tag: string) => {
    try {
      await persistAsset(asset, { tags: (asset.tags || []).filter(item => item !== tag) });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove that tag.');
    }
  };

  const moveAsset = async (asset: MediaAssetRecord, folder: string) => {
    const next = folder.trim();
    if (!next || next === folderOf(asset)) return;
    try {
      await persistAsset(asset, { folder: next });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not move that asset.');
    }
  };

  const folders = useMemo(() => {
    const names = new Set<string>(BUILTIN_FOLDERS);
    media.forEach(asset => names.add(folderOf(asset)));
    return ['All', ...Array.from(names)];
  }, [media]);

  const filteredAssets = useMemo(() => media.filter(asset => {
    const tags = asset.tags || [];
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      asset.title.toLowerCase().includes(query) ||
      folderOf(asset).toLowerCase().includes(query) ||
      tags.some(tag => tag.toLowerCase().includes(query));
    const matchesType = filterType === 'all' || asset.type === filterType;
    const matchesFolder = selectedFolder === 'All' || folderOf(asset) === selectedFolder;
    return matchesSearch && matchesType && matchesFolder;
  }), [media, searchQuery, filterType, selectedFolder]);

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-16 font-sans">
      <PageHeader
        eyebrow="Digital Asset Hub"
        title="Media Library"
        description="Upload, organize, and re-use your brand graphics, uploaded photos, and AI rendered videos."
        actions={
          <>
            <BrandSelector
              activeBrandId={selectedBrandId}
              onBrandChange={(selected) => {
                setSelectedBrandId(selected.id);
                localStorage.setItem('activeBrandId', selected.id);
              }}
            />
            <label className="btn btn-primary cursor-pointer shrink-0 text-nowrap">
              <Upload className="w-3.5 h-3.5" />
              Upload Media
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime" multiple onChange={handleFileUpload} className="hidden" />
            </label>
          </>
        }
      />

      {error && <Banner kind="error" message={error} onDismiss={() => setError('')} />}
      {warning && <Banner kind="warning" message={warning} onDismiss={() => setWarning('')} />}

      {uploading && (
        <div className="bg-surface border border-line rounded-2xl p-4 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-ink-2">
            <span>Uploading {uploadLabel}</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="h-2 rounded-full bg-sunk overflow-hidden">
            <div className="h-full bg-accent transition-all" style={{ width: `${uploadProgress}%` }} />
          </div>
        </div>
      )}

      <div className="bg-surface border border-line rounded-2xl p-4 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-ink-4 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search media assets or tags..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs border border-line-strong rounded-xl outline-none focus:ring-2 focus:ring-ink"
            />
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            {[
              { id: 'all', label: `All Assets (${media.length})` },
              { id: 'image', label: `Images (${media.filter(a => a.type === 'image').length})` },
              { id: 'video', label: `Videos (${media.filter(a => a.type === 'video').length})` },
            ].map((type) => (
              <button
                key={type.id}
                onClick={() => setFilterType(type.id as 'all' | 'image' | 'video')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                  filterType === type.id ? 'bg-accent text-accent-contrast' : 'bg-sunk text-ink-2 hover:bg-line'
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {folders.map(folder => (
            <button
              key={folder}
              onClick={() => setSelectedFolder(folder)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                selectedFolder === folder ? 'bg-ink text-white' : 'bg-sunk text-ink-2 hover:bg-line'
              }`}
            >
              {folder}
            </button>
          ))}
          <form
            className="flex items-center gap-1"
            onSubmit={(event) => {
              event.preventDefault();
              const name = folderDraft.trim();
              if (!name) return;
              setSelectedFolder(name);
              setFolderDraft('');
            }}
          >
            <input
              value={folderDraft}
              onChange={(e) => setFolderDraft(e.target.value)}
              placeholder="New folder"
              className="w-28 px-2 py-1.5 text-[10px] border border-line-strong rounded-lg outline-none"
            />
            <button type="submit" className="px-2 py-1.5 text-[10px] font-bold rounded-lg bg-sunk text-ink-2">
              Add
            </button>
          </form>
          {status && (
            <span className="ml-auto text-[10px] font-semibold text-ink-4">
              Limit {(status.limits.maxBytes / (1024 * 1024)).toFixed(0)}MB · {status.driver}
            </span>
          )}
        </div>
      </div>

      {loading ? (
        <div className="bg-surface border border-line rounded-2xl p-12 text-center text-sm font-semibold text-ink-3">
          Loading media library…
        </div>
      ) : filteredAssets.length === 0 ? (
        <div className="bg-surface border border-line rounded-2xl p-12 text-center shadow-sm space-y-4">
          <div className="w-16 h-16 bg-sunk rounded-full flex items-center justify-center mx-auto text-ink-4">
            <Folder className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-bold text-ink">
            {media.length === 0 ? 'No Media Assets in Library' : 'No matching media assets'}
          </h3>
          <p className="text-sm text-ink-3 max-w-md mx-auto">
            {media.length === 0
              ? 'Upload your brand logos, product photos, or generate AI videos to build your persistent digital media vault.'
              : 'Try clearing your search query or switching filters.'}
          </p>
          <label className="px-6 py-3 bg-accent text-accent-contrast font-bold rounded-xl text-xs hover:bg-accent-hover transition-all inline-flex items-center gap-2 shadow-md cursor-pointer">
            <Upload className="w-4 h-4 text-warn" /> Upload Your First Asset
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime" multiple onChange={handleFileUpload} className="hidden" />
          </label>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {filteredAssets.map((asset) => (
            <div key={asset.id} className="bg-surface border border-line rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col justify-between group">
              <div className="min-w-0 flex-1">
                <div className="relative h-48 bg-ink flex items-center justify-center overflow-hidden border-b border-line">
                  {asset.type === 'image' ? (
                    <img src={previewUrl(asset, storageDriver)} alt={asset.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  ) : (
                    <video src={previewUrl(asset, storageDriver)} controls className="w-full h-full object-cover" />
                  )}

                  <span className={`absolute top-2 left-2 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                    asset.type === 'video' ? 'bg-accent text-accent-contrast' : 'bg-ink/80 text-white'
                  }`}>
                    {asset.type}
                  </span>
                </div>

                <div className="p-4 space-y-2">
                  <h3 className="font-bold text-xs text-ink truncate" title={asset.title}>{asset.title}</h3>
                  <p className="text-[10px] text-ink-4">
                    Added {asset.createdAt ? format(new Date(asset.createdAt), 'MMM d, yyyy') : 'just now'}
                    {asset.bytes ? ` · ${(asset.bytes / 1024).toFixed(0)} KB` : ''}
                  </p>
                  <select
                    value={folderOf(asset)}
                    onChange={(e) => moveAsset(asset, e.target.value)}
                    className="w-full px-2 py-1 text-[10px] border border-line-strong rounded-lg outline-none bg-surface"
                  >
                    {folders.filter(folder => folder !== 'All').map(folder => (
                      <option key={folder} value={folder}>{folder}</option>
                    ))}
                    {!folders.includes(folderOf(asset)) && (
                      <option value={folderOf(asset)}>{folderOf(asset)}</option>
                    )}
                  </select>
                  <div className="flex flex-wrap gap-1">
                    {(asset.tags || []).map(tag => (
                      <button
                        key={tag}
                        onClick={() => removeTag(asset, tag)}
                        className="px-2 py-0.5 rounded-full bg-sunk text-[10px] font-bold text-ink-3 inline-flex items-center gap-1"
                        title="Remove tag"
                      >
                        {tag}
                        <X className="w-2.5 h-2.5" />
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      value={tagDrafts[asset.id] || ''}
                      onChange={(e) => setTagDrafts(previous => ({ ...previous, [asset.id]: e.target.value }))}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag(asset); } }}
                      placeholder="Add tag"
                      className="w-full px-2 py-1 text-[10px] border border-line-strong rounded-lg outline-none"
                    />
                    <button
                      onClick={() => addTag(asset)}
                      className="px-2 py-1 text-[10px] font-bold rounded-lg bg-sunk text-ink-2"
                    >
                      Tag
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-3 border-t border-line bg-sunk flex items-center justify-between gap-2 text-xs">
                <button
                  onClick={() => handleCopyUrl(asset)}
                  className="p-1.5 text-ink-3 hover:text-ink hover:bg-line rounded-lg transition-colors"
                  title="Copy Media URL"
                >
                  {copiedId === asset.id ? <Check className="w-3.5 h-3.5 text-ok" /> : <Copy className="w-3.5 h-3.5" />}
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={async () => {
                      await saveDraftMedia(asset.url, asset.type);
                      navigate('/generate');
                    }}
                    className="px-2.5 py-1 bg-accent text-accent-contrast text-[11px] font-bold rounded-lg hover:bg-accent-hover transition-all flex items-center gap-1 shrink-0 text-nowrap"
                  >
                    <PenTool className="w-3 h-3 text-warn-line" /> Use in Studio
                  </button>

                  <button
                    onClick={() => handleDelete(asset.id, asset.title)}
                    className="p-1.5 text-ink-4 hover:text-danger hover:bg-danger-soft rounded-lg transition-colors"
                    title="Delete Asset"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
