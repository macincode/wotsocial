import React, { useEffect, useState } from 'react';
import { getBrands, getBrandById, Brand } from '../dbAdapter';
import { BrandSelector } from '../components/BrandSelector';
import { Banner, Button, Card, CardHeader, EmptyState, PageHeader, TabNav } from '../components/ui';
import {
  googleAdsApi, describeError, IntegrationError, PublicConnection, LiveGoogleCampaign, GoogleAdsAccount
} from '../services/integrationsApi';
import { generatePaidAdCampaign, downloadGoogleAdsEditorCSV, GoogleSearchAdPackage } from '../services/adService';
import {
  Sparkles, Layers, BarChart3, Settings, RefreshCw, ShieldCheck, AlertTriangle,
  Download, ExternalLink, Pause, Play, Trash2, Plus, Search
} from 'lucide-react';

type TabId = 'copy' | 'builder' | 'performance' | 'connection';
type DatePreset = 'last_7d' | 'last_14d' | 'last_30d';

const inputClass =
  'w-full px-4 py-2.5 text-xs border border-line-strong rounded-xl outline-none focus:ring-2 focus:ring-ink bg-surface';
const labelClass = 'text-xs font-bold text-ink-2';

const splitLines = (value: string) =>
  value.split(/\n|,/).map((item) => item.trim()).filter(Boolean);

const money = (amount: number, currency: string) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'USD', maximumFractionDigits: 2 }).format(amount || 0);

export function GoogleAds() {
  const [brand, setBrand] = useState<Brand | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>('copy');
  const [banner, setBanner] = useState<{ kind: 'error' | 'success' | 'info' | 'warning'; message: string; detail?: string } | null>(null);

  const [configured, setConfigured] = useState(true);
  const [configNote, setConfigNote] = useState<string | undefined>();
  const [connection, setConnection] = useState<PublicConnection | null>(null);
  const [connected, setConnected] = useState(false);
  const [account, setAccount] = useState<GoogleAdsAccount | null>(null);
  const [refreshToken, setRefreshToken] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [loginCustomerId, setLoginCustomerId] = useState('');
  const [discoveredIds, setDiscoveredIds] = useState<string[]>([]);
  const [connecting, setConnecting] = useState(false);

  const [prompt, setPrompt] = useState('');
  const [destinationUrl, setDestinationUrl] = useState('');
  const [generating, setGenerating] = useState(false);
  const [googleAd, setGoogleAd] = useState<GoogleSearchAdPackage | null>(null);

  const [campaignName, setCampaignName] = useState('');
  const [dailyBudget, setDailyBudget] = useState(25);
  const [cpcBid, setCpcBid] = useState(1);
  const [finalUrl, setFinalUrl] = useState('');
  const [headlines, setHeadlines] = useState<string[]>(['', '', '']);
  const [descriptions, setDescriptions] = useState<string[]>(['', '']);
  const [path1, setPath1] = useState('');
  const [path2, setPath2] = useState('');
  const [keywordsText, setKeywordsText] = useState('');
  const [negativeKeywordsText, setNegativeKeywordsText] = useState('');
  const [activateOnLaunch, setActivateOnLaunch] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [launchResult, setLaunchResult] = useState<{ campaignId: string; reviewUrl: string; status: string; warnings: string[] } | null>(null);

  const [campaigns, setCampaigns] = useState<LiveGoogleCampaign[]>([]);
  const [currency, setCurrency] = useState('USD');
  const [datePreset, setDatePreset] = useState<DatePreset>('last_30d');
  const [refreshing, setRefreshing] = useState(false);
  const [statusBusy, setStatusBusy] = useState<string | null>(null);

  const applyPackage = (pkg: GoogleSearchAdPackage) => {
    setGoogleAd(pkg);
    setCampaignName(pkg.campaignName || '');
    setFinalUrl(pkg.finalUrl || destinationUrl || '');
    setHeadlines((pkg.headlines?.length ? pkg.headlines : ['', '', '']).slice(0, 15));
    setDescriptions((pkg.descriptions?.length ? pkg.descriptions : ['', '']).slice(0, 4));
    setPath1(pkg.displayPath1 || '');
    setPath2(pkg.displayPath2 || '');
    setKeywordsText((pkg.keywords || []).join('\n'));
    setNegativeKeywordsText((pkg.negativeKeywords || []).join('\n'));
  };

  const refreshCampaigns = async (brandId: string, preset: DatePreset = datePreset, silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await googleAdsApi.campaigns(brandId, preset);
      setCampaigns(res.campaigns || []);
      setCurrency(res.currency || 'USD');
    } catch (err) {
      if (err instanceof IntegrationError && err.notConnected) {
        setCampaigns([]);
      } else {
        setBanner({ kind: 'error', message: `Could not load Google Ads campaigns: ${describeError(err)}` });
      }
    } finally {
      setRefreshing(false);
    }
  };

  const loadData = async (brandIdToLoad?: string) => {
    setLoading(true);
    setBanner(null);
    setLaunchResult(null);
    try {
      const statusRes = await googleAdsApi.status().catch(() => ({ configured: false, apiVersion: 'v18', note: 'Could not read Google Ads server status.' }));
      setConfigured(statusRes.configured);
      setConfigNote(statusRes.note);

      const activeId = brandIdToLoad || localStorage.getItem('activeBrandId');
      let currentBrand: Brand | null = null;
      if (activeId) currentBrand = await getBrandById(activeId);
      if (!currentBrand) {
        const all = await getBrands();
        if (all.length > 0) currentBrand = all[0];
      }
      if (!currentBrand) {
        setBrand(null);
        return;
      }

      setBrand(currentBrand);
      localStorage.setItem('activeBrandId', currentBrand.id);
      if (!destinationUrl && currentBrand.websiteUrl) setDestinationUrl(currentBrand.websiteUrl);

      const connRes = await googleAdsApi.connection(currentBrand.id);
      setConnected(connRes.connected);
      setConnection(connRes.connection);
      setAccount(connRes.account || (connRes.connection
        ? {
            id: connRes.connection.externalId,
            name: connRes.connection.name,
            currency: connRes.connection.metadata?.currency,
            timeZone: connRes.connection.metadata?.timeZone
          }
        : null));
      setCustomerId(connRes.connection?.externalId || '');
      setLoginCustomerId(connRes.connection?.metadata?.loginCustomerId || '');
      setCurrency(connRes.account?.currency || connRes.connection?.metadata?.currency || 'USD');

      if (!statusRes.configured) {
        setBanner({
          kind: 'warning',
          message: 'Google Ads is not configured on this server.',
          detail: statusRes.note
        });
      } else if (connRes.connection && !connRes.connected) {
        setBanner({
          kind: 'error',
          message: connRes.error || connRes.connection.lastError || 'The stored Google Ads connection needs attention. Reconnect the account.'
        });
      }

      if (connRes.connected) {
        await refreshCampaigns(currentBrand.id, datePreset, true);
      } else {
        setCampaigns([]);
      }
    } catch (err) {
      setBanner({ kind: 'error', message: `Failed to load Google Ads Studio: ${describeError(err)}` });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const handleBrandChange = (e: any) => {
      if (e.detail) loadData(e.detail.id);
    };
    window.addEventListener('activeBrandChanged', handleBrandChange);
    return () => window.removeEventListener('activeBrandChanged', handleBrandChange);
  }, []);

  const handleDiscover = async () => {
    if (!brand) return;
    if (!refreshToken.trim()) {
      setBanner({ kind: 'error', message: 'Paste a Google refresh token first.' });
      return;
    }
    setConnecting(true);
    setBanner(null);
    try {
      const res = await googleAdsApi.discover(brand.id, refreshToken.trim());
      setDiscoveredIds(res.customerIds || []);
      if (!res.customerIds?.length) {
        setBanner({ kind: 'error', message: 'This refresh token cannot reach any Google Ads accounts.' });
      } else {
        if (!customerId) setCustomerId(res.customerIds[0]);
        setBanner({ kind: 'success', message: `Found ${res.customerIds.length} Google Ads account(s).` });
      }
    } catch (err) {
      setBanner({ kind: 'error', message: describeError(err) });
    } finally {
      setConnecting(false);
    }
  };

  const handleConnect = async () => {
    if (!brand) return;
    if (!refreshToken.trim() || !customerId.trim()) {
      setBanner({ kind: 'error', message: 'A refresh token and a customer ID are both required.' });
      return;
    }
    setConnecting(true);
    setBanner(null);
    try {
      const res = await googleAdsApi.connect({
        brandId: brand.id,
        refreshToken: refreshToken.trim(),
        customerId: customerId.trim(),
        loginCustomerId: loginCustomerId.trim() || undefined
      });
      setConnection(res.connection);
      setConnected(true);
      setAccount(res.account);
      setRefreshToken('');
      setBanner({
        kind: 'success',
        message: `Connected to ${res.account.name || res.account.id}${res.account.currency ? ` (${res.account.currency})` : ''}.`
      });
      await refreshCampaigns(brand.id, datePreset, true);
    } catch (err) {
      setConnected(false);
      setBanner({ kind: 'error', message: describeError(err) });
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    if (!brand) return;
    try {
      await googleAdsApi.disconnect(brand.id);
      setConnection(null);
      setConnected(false);
      setAccount(null);
      setCampaigns([]);
      setDiscoveredIds([]);
      setBanner({ kind: 'info', message: 'Google Ads disconnected. Stored credentials were deleted.' });
    } catch (err) {
      setBanner({ kind: 'error', message: describeError(err) });
    }
  };

  const handleGenerate = async () => {
    if (!brand || !prompt.trim()) return;
    setGenerating(true);
    setBanner(null);
    try {
      const result = await generatePaidAdCampaign({
        productOrOffer: prompt.trim(),
        brand,
        destinationUrl: destinationUrl.trim() || brand.websiteUrl
      });
      applyPackage(result.googleAd);
      setBanner({ kind: 'success', message: 'Google search ad copy is ready. Review it, then launch from Campaign Builder.' });
    } catch (err) {
      setBanner({ kind: 'error', message: describeError(err) });
    } finally {
      setGenerating(false);
    }
  };

  const filledHeadlines = headlines.map((h) => h.trim()).filter(Boolean);
  const filledDescriptions = descriptions.map((d) => d.trim()).filter(Boolean);

  const handleLaunch = async () => {
    if (!brand) return;
    if (!connected) {
      setBanner({ kind: 'error', message: 'Connect a Google Ads account before launching a campaign.' });
      setActiveTab('connection');
      return;
    }
    if (!campaignName.trim() || !finalUrl.trim() || !dailyBudget) {
      setBanner({ kind: 'error', message: 'Campaign name, daily budget, and final URL are required.' });
      return;
    }
    if (filledHeadlines.length < 3) {
      setBanner({ kind: 'error', message: 'Google requires at least 3 headlines.' });
      return;
    }
    if (filledDescriptions.length < 2) {
      setBanner({ kind: 'error', message: 'Google requires at least 2 descriptions.' });
      return;
    }

    setLaunching(true);
    setBanner(null);
    setLaunchResult(null);
    try {
      const res = await googleAdsApi.launchCampaign({
        brandId: brand.id,
        name: campaignName.trim(),
        dailyBudget: Number(dailyBudget),
        cpcBid: Number(cpcBid) || 1,
        headlines: filledHeadlines.slice(0, 15),
        descriptions: filledDescriptions.slice(0, 4),
        finalUrl: finalUrl.trim(),
        keywords: splitLines(keywordsText),
        negativeKeywords: splitLines(negativeKeywordsText),
        path1: path1.trim() || undefined,
        path2: path2.trim() || undefined,
        activate: activateOnLaunch
      });
      setLaunchResult({
        campaignId: res.campaignId,
        reviewUrl: res.reviewUrl,
        status: res.status,
        warnings: res.spendWarnings || []
      });
      setBanner({
        kind: res.spendWarnings?.length ? 'warning' : 'success',
        message: `Campaign ${res.campaignId} created as ${res.status}.`,
        detail: res.spendWarnings?.join(' ')
      });
      await refreshCampaigns(brand.id, datePreset, true);
    } catch (err) {
      setBanner({ kind: 'error', message: describeError(err) });
    } finally {
      setLaunching(false);
    }
  };

  const handleStatus = async (campaign: LiveGoogleCampaign, status: 'ENABLED' | 'PAUSED' | 'REMOVED') => {
    if (!brand) return;
    if (!connected) {
      setBanner({ kind: 'error', message: 'Connect a Google Ads account before changing campaign status.' });
      setActiveTab('connection');
      return;
    }
    setStatusBusy(campaign.id);
    setBanner(null);
    try {
      const res = await googleAdsApi.setStatus(campaign.id, brand.id, status);
      setBanner({
        kind: res.spendWarnings?.length ? 'warning' : 'success',
        message: `${campaign.name} is now ${res.status}.`,
        detail: res.spendWarnings?.join(' ')
      });
      await refreshCampaigns(brand.id, datePreset, true);
    } catch (err) {
      setBanner({ kind: 'error', message: describeError(err) });
    } finally {
      setStatusBusy(null);
    }
  };

  const currentPackage = (): GoogleSearchAdPackage => ({
    campaignName: campaignName || googleAd?.campaignName || 'Google Search Campaign',
    adGroupName: googleAd?.adGroupName || `${campaignName || 'Search'} ad group`,
    headlines: filledHeadlines,
    descriptions: filledDescriptions,
    keywords: splitLines(keywordsText),
    negativeKeywords: splitLines(negativeKeywordsText),
    displayPath1: path1,
    displayPath2: path2,
    finalUrl: finalUrl || destinationUrl
  });

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-ink-3">
        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
        Loading Google Ads Studio…
      </div>
    );
  }

  if (!brand) {
    return (
      <EmptyState
        icon={Search}
        title="Create a brand first"
        description="Google Ads Studio needs an active brand before it can store a connection or launch campaigns."
      />
    );
  }

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-16 font-sans">
      <PageHeader
        eyebrow="Google Ads"
        title="Google Ads Studio"
        description="Write search ads, launch paused campaigns, and read live performance from a connected Google Ads account."
        actions={
          <>
            <BrandSelector
              activeBrandId={brand.id}
              onBrandChange={(selected) => {
                setBrand(selected);
                localStorage.setItem('activeBrandId', selected.id);
                loadData(selected.id);
              }}
            />
            {connected ? (
              <span className="bg-ok-soft border border-ok-line px-3 py-1.5 rounded-xl flex items-center gap-2 text-xs font-bold text-ok">
                <ShieldCheck className="w-4 h-4" />
                Live · {account?.name || connection?.name || customerId}
              </span>
            ) : (
              <button
                onClick={() => setActiveTab('connection')}
                className="bg-warn-soft border border-warn-line px-3 py-1.5 rounded-xl flex items-center gap-2 text-xs font-bold text-warn"
              >
                <AlertTriangle className="w-4 h-4" />
                {connection ? 'Reconnect Google Ads' : 'Connect Google Ads'}
              </button>
            )}
          </>
        }
      />

      {banner && (
        <Banner
          kind={banner.kind}
          message={banner.message}
          detail={banner.detail}
          onDismiss={() => setBanner(null)}
          action={
            launchResult?.reviewUrl ? (
              <a
                href={launchResult.reviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-bold underline inline-flex items-center gap-1"
              >
                Open in Google Ads <ExternalLink className="w-3 h-3" />
              </a>
            ) : undefined
          }
        />
      )}

      {!configured && banner?.kind !== 'warning' && (
        <Banner
          kind="warning"
          message="Google Ads is not configured on this server."
          detail={configNote}
        />
      )}

      <TabNav
        tabs={[
          { id: 'copy', label: 'Ad Copy', icon: Sparkles },
          { id: 'builder', label: 'Campaign Builder', icon: Layers },
          { id: 'performance', label: 'Performance', icon: BarChart3, count: campaigns.length },
          { id: 'connection', label: 'Connection', icon: Settings }
        ]}
        active={activeTab}
        onChange={(id) => setActiveTab(id as TabId)}
      />

      {activeTab === 'copy' && (
        <div className="grid md:grid-cols-12 gap-8">
          <div className="md:col-span-7 space-y-6">
            <Card className="space-y-4">
              <CardHeader
                icon={Sparkles}
                title="Search ad copy"
                description="Describe the offer. WotSocial fills a Google responsive search ad package you can edit and launch."
              />
              <div className="space-y-1.5">
                <label className={labelClass}>Campaign prompt</label>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  rows={4}
                  placeholder="e.g. Drive demo requests for our AI social studio. Target marketers searching for scheduled posting tools."
                  className={`${inputClass} leading-relaxed`}
                />
              </div>
              <div className="space-y-1.5">
                <label className={labelClass}>Destination URL</label>
                <input
                  value={destinationUrl}
                  onChange={(e) => setDestinationUrl(e.target.value)}
                  placeholder="https://example.com/offer"
                  className={inputClass}
                />
              </div>
              <Button variant="primary" className="w-full" loading={generating} disabled={!prompt.trim()} onClick={handleGenerate} icon={Sparkles}>
                {generating ? 'Generating search ads…' : 'Generate Google search ads'}
              </Button>
            </Card>
          </div>

          <div className="md:col-span-5 space-y-6">
            <Card className="space-y-4">
              <CardHeader
                icon={Search}
                title="Responsive search ad"
                description="Headlines stay within 30 characters and descriptions within 90."
                actions={
                  googleAd ? (
                    <Button size="sm" icon={Download} onClick={() => downloadGoogleAdsEditorCSV(currentPackage())}>
                      CSV
                    </Button>
                  ) : undefined
                }
              />
              {!googleAd ? (
                <EmptyState title="No copy yet" description="Generate a package, or type headlines in Campaign Builder." />
              ) : (
                <div className="space-y-3 text-xs">
                  <p className="font-bold text-ink">{googleAd.campaignName}</p>
                  <p className="text-ink-3 break-all">{googleAd.finalUrl}</p>
                  <div>
                    <p className="font-bold text-ink-4 uppercase tracking-wider text-[10px] mb-1">Headlines</p>
                    <ul className="space-y-1">
                      {googleAd.headlines.map((h, i) => <li key={i} className="text-ink">{h}</li>)}
                    </ul>
                  </div>
                  <div>
                    <p className="font-bold text-ink-4 uppercase tracking-wider text-[10px] mb-1">Descriptions</p>
                    <ul className="space-y-1">
                      {googleAd.descriptions.map((d, i) => <li key={i} className="text-ink">{d}</li>)}
                    </ul>
                  </div>
                  <div>
                    <p className="font-bold text-ink-4 uppercase tracking-wider text-[10px] mb-1">Keywords</p>
                    <p className="text-ink-2">{(googleAd.keywords || []).join(', ') || '—'}</p>
                  </div>
                  <Button className="w-full" onClick={() => setActiveTab('builder')}>Open Campaign Builder</Button>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'builder' && (
        <Card className="space-y-6">
          <CardHeader
            icon={Layers}
            title="Campaign Builder"
            description="Launch creates a paused search campaign by default. Activation is optional and still goes through spend-cap checks."
          />
          {!connected && (
            <Banner
              kind="warning"
              message="Connect a Google Ads account before launching."
              action={<Button size="sm" onClick={() => setActiveTab('connection')}>Open Connection</Button>}
            />
          )}
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelClass}>Campaign name</label>
              <input value={campaignName} onChange={(e) => setCampaignName(e.target.value)} className={inputClass} />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>Final URL</label>
              <input value={finalUrl} onChange={(e) => setFinalUrl(e.target.value)} className={inputClass} />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>Daily budget</label>
              <input type="number" min={1} value={dailyBudget} onChange={(e) => setDailyBudget(Number(e.target.value))} className={inputClass} />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>CPC bid</label>
              <input type="number" min={0.01} step={0.01} value={cpcBid} onChange={(e) => setCpcBid(Number(e.target.value))} className={inputClass} />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>Path 1</label>
              <input maxLength={15} value={path1} onChange={(e) => setPath1(e.target.value)} className={inputClass} />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>Path 2</label>
              <input maxLength={15} value={path2} onChange={(e) => setPath2(e.target.value)} className={inputClass} />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className={labelClass}>Headlines (3–15, 30 characters)</label>
              {headlines.length < 15 && (
                <button type="button" onClick={() => setHeadlines([...headlines, ''])} className="text-[11px] font-bold text-accent inline-flex items-center gap-1">
                  <Plus className="w-3 h-3" /> Add headline
                </button>
              )}
            </div>
            {headlines.map((headline, i) => (
              <div key={i} className="flex gap-2">
                <input
                  maxLength={30}
                  value={headline}
                  onChange={(e) => setHeadlines(headlines.map((item, idx) => idx === i ? e.target.value : item))}
                  className={inputClass}
                  placeholder={`Headline ${i + 1}`}
                />
                {headlines.length > 3 && (
                  <button type="button" onClick={() => setHeadlines(headlines.filter((_, idx) => idx !== i))} className="text-ink-3 hover:text-danger px-2">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className={labelClass}>Descriptions (2–4, 90 characters)</label>
              {descriptions.length < 4 && (
                <button type="button" onClick={() => setDescriptions([...descriptions, ''])} className="text-[11px] font-bold text-accent inline-flex items-center gap-1">
                  <Plus className="w-3 h-3" /> Add description
                </button>
              )}
            </div>
            {descriptions.map((description, i) => (
              <div key={i} className="flex gap-2">
                <input
                  maxLength={90}
                  value={description}
                  onChange={(e) => setDescriptions(descriptions.map((item, idx) => idx === i ? e.target.value : item))}
                  className={inputClass}
                  placeholder={`Description ${i + 1}`}
                />
                {descriptions.length > 2 && (
                  <button type="button" onClick={() => setDescriptions(descriptions.filter((_, idx) => idx !== i))} className="text-ink-3 hover:text-danger px-2">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelClass}>Keywords</label>
              <textarea
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                rows={5}
                placeholder={'One per line. [exact], "phrase", or broad'}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>Negative keywords</label>
              <textarea
                value={negativeKeywordsText}
                onChange={(e) => setNegativeKeywordsText(e.target.value)}
                rows={5}
                placeholder="One per line"
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-ink-2">
            <input type="checkbox" checked={activateOnLaunch} onChange={(e) => setActivateOnLaunch(e.target.checked)} />
            Activate after launch (otherwise the campaign stays paused)
          </label>

          <div className="flex flex-wrap gap-3">
            <Button variant="primary" loading={launching} disabled={!connected} onClick={handleLaunch}>
              {launching ? 'Launching…' : activateOnLaunch ? 'Launch and activate' : 'Launch paused campaign'}
            </Button>
            <Button icon={Download} onClick={() => downloadGoogleAdsEditorCSV(currentPackage())}>
              Download CSV fallback
            </Button>
          </div>
        </Card>
      )}

      {activeTab === 'performance' && (
        <Card className="space-y-4" padded={false}>
          <div className="p-6 pb-0">
            <CardHeader
              icon={BarChart3}
              title="Performance"
              description="Live campaign metrics from the connected Google Ads account."
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={datePreset}
                    onChange={(e) => {
                      const next = e.target.value as DatePreset;
                      setDatePreset(next);
                      if (brand && connected) refreshCampaigns(brand.id, next);
                    }}
                    className="px-3 py-1.5 text-xs border border-line-strong rounded-lg bg-surface"
                  >
                    <option value="last_7d">Last 7 days</option>
                    <option value="last_14d">Last 14 days</option>
                    <option value="last_30d">Last 30 days</option>
                  </select>
                  <Button size="sm" icon={RefreshCw} loading={refreshing} disabled={!connected} onClick={() => brand && refreshCampaigns(brand.id)}>
                    Refresh
                  </Button>
                </div>
              }
            />
          </div>
          {!connected ? (
            <EmptyState
              icon={AlertTriangle}
              title="No live connection"
              description="Connect Google Ads to load campaign performance."
              action={<Button onClick={() => setActiveTab('connection')}>Open Connection</Button>}
            />
          ) : campaigns.length === 0 ? (
            <EmptyState title="No campaigns in this range" description="Launch a search campaign, or pick another date range." />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs">
                <thead className="bg-sunk text-ink-3">
                  <tr>
                    {['Campaign', 'Status', 'Budget', 'Impr.', 'Clicks', 'Spend', 'Conv.', 'CTR', 'CPC', ''].map((h) => (
                      <th key={h} className="px-4 py-3 text-left font-bold uppercase tracking-wider text-[10px]">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map((campaign) => (
                    <tr key={campaign.id} className="border-t border-line">
                      <td className="px-4 py-3 font-bold text-ink">{campaign.name}</td>
                      <td className="px-4 py-3 text-ink-2">{campaign.status}</td>
                      <td className="px-4 py-3">{money(campaign.dailyBudget, currency)}</td>
                      <td className="px-4 py-3">{campaign.impressions}</td>
                      <td className="px-4 py-3">{campaign.clicks}</td>
                      <td className="px-4 py-3">{money(campaign.spent, currency)}</td>
                      <td className="px-4 py-3">{campaign.conversions}</td>
                      <td className="px-4 py-3">{campaign.ctr}%</td>
                      <td className="px-4 py-3">{money(campaign.cpc, currency)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          {campaign.status === 'ENABLED' ? (
                            <Button size="sm" icon={Pause} loading={statusBusy === campaign.id} onClick={() => handleStatus(campaign, 'PAUSED')}>Pause</Button>
                          ) : (
                            <Button size="sm" icon={Play} loading={statusBusy === campaign.id} onClick={() => handleStatus(campaign, 'ENABLED')}>Enable</Button>
                          )}
                          <Button size="sm" variant="danger" icon={Trash2} loading={statusBusy === campaign.id} onClick={() => handleStatus(campaign, 'REMOVED')}>Remove</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {activeTab === 'connection' && (
        <Card className="space-y-6 max-w-3xl mx-auto">
          <CardHeader
            icon={Settings}
            title="Google Ads connection"
            description="Connect with a Google refresh token and customer ID. Credentials are verified, then stored encrypted on the server."
          />
          <Banner
            kind={configured ? 'info' : 'warning'}
            message={configured ? 'Google Ads API credentials are present on this server.' : 'Google Ads is not configured on this server.'}
            detail={configNote || 'Set GOOGLE_ADS_DEVELOPER_TOKEN, GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.'}
          />

          {connection && (
            <div className={`rounded-xl border p-4 ${connected ? 'bg-ok-soft border-ok-line' : 'bg-danger-soft border-danger-line'}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-ink flex items-center gap-2">
                    {connected
                      ? <><ShieldCheck className="w-4 h-4 text-ok" /> Live connection verified</>
                      : <><AlertTriangle className="w-4 h-4 text-danger" /> Connection needs attention</>}
                  </div>
                  <div className="text-[11px] text-ink-3 font-mono">
                    {account?.name || connection.name} · {connection.externalId}
                  </div>
                  <div className="text-[11px] text-ink-3">
                    {account?.currency || connection.metadata?.currency || '—'}
                    {account?.timeZone || connection.metadata?.timeZone ? ` · ${account?.timeZone || connection.metadata?.timeZone}` : ''}
                    {connection.lastVerifiedAt ? ` · verified ${new Date(connection.lastVerifiedAt).toLocaleString()}` : ''}
                  </div>
                </div>
                <Button size="sm" onClick={handleDisconnect}>Disconnect</Button>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className={labelClass}>Google refresh token</label>
            <input
              type="password"
              value={refreshToken}
              onChange={(e) => setRefreshToken(e.target.value)}
              placeholder="1//…"
              className={`${inputClass} font-mono`}
            />
          </div>

          <Button className="w-full" loading={connecting} disabled={!refreshToken.trim() || !configured} onClick={handleDiscover} icon={RefreshCw}>
            Discover accounts
          </Button>

          {discoveredIds.length > 0 && (
            <div className="space-y-1.5">
              <label className={labelClass}>Discovered customer IDs</label>
              <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={inputClass}>
                {discoveredIds.map((id) => <option key={id} value={id}>{id}</option>)}
              </select>
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelClass}>Customer ID</label>
              <input value={customerId} onChange={(e) => setCustomerId(e.target.value)} placeholder="1234567890" className={`${inputClass} font-mono`} />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>Manager login customer ID (optional)</label>
              <input value={loginCustomerId} onChange={(e) => setLoginCustomerId(e.target.value)} placeholder="0987654321" className={`${inputClass} font-mono`} />
            </div>
          </div>

          <Button variant="primary" className="w-full" loading={connecting} disabled={!configured} onClick={handleConnect}>
            {connecting ? 'Connecting…' : 'Connect Google Ads'}
          </Button>
        </Card>
      )}
    </div>
  );
}
