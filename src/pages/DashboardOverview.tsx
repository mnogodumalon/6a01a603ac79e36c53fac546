import { useDashboardData } from '@/hooks/useDashboardData';
import type { Ausgabenerfassung } from '@/types/app';
import { LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { AusgabenerfassungDialog } from '@/components/dialogs/AusgabenerfassungDialog';
import {
  IconAlertCircle,
  IconTool,
  IconRefresh,
  IconCheck,
  IconPlus,
  IconPencil,
  IconTrash,
  IconReceipt,
  IconWallet,
  IconCalendar,
  IconMapPin,
  IconChevronDown,
  IconChevronUp,
  IconCurrencyEuro,
} from '@tabler/icons-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

const APPGROUP_ID = '6a01a603ac79e36c53fac546';
const REPAIR_ENDPOINT = '/claude/build/repair';

const CATEGORY_COLORS: Record<string, string> = {
  unterkunft: '#6366f1',
  verpflegung: '#f59e0b',
  transport: '#3b82f6',
  aktivitaeten: '#10b981',
  einkaufen: '#ec4899',
  gesundheit: '#ef4444',
  kommunikation: '#8b5cf6',
  sonstiges: '#94a3b8',
};

const CURRENCY_SYMBOLS: Record<string, string> = {
  eur: '€', usd: '$', gbp: '£', chf: 'CHF', jpy: '¥', try: '₺', hrk: 'kn', sonstige: '',
};

function fmtAmount(betrag?: number, waehrung?: { key: string; label: string }) {
  if (betrag == null) return '—';
  const sym = waehrung ? (CURRENCY_SYMBOLS[waehrung.key] ?? waehrung.label) : '€';
  const formatted = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(betrag);
  return `${formatted} ${sym}`.trim();
}

export default function DashboardOverview() {
  const { ausgabenerfassung, loading, error, fetchAll } = useDashboardData();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<Ausgabenerfassung | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Ausgabenerfassung | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [activeFilter, setActiveFilter] = useState<string | null>(null);

  const kategorieOptions = LOOKUP_OPTIONS['ausgabenerfassung']?.['kategorie'] ?? [];

  const stats = useMemo(() => {
    const total = ausgabenerfassung.reduce((s, r) => s + (r.fields.betrag ?? 0), 0);
    const heute = new Date().toISOString().slice(0, 10);
    const heuteCount = ausgabenerfassung.filter(r => r.fields.datum === heute).length;
    const avgBetrag = ausgabenerfassung.length > 0 ? total / ausgabenerfassung.length : 0;
    return { total, count: ausgabenerfassung.length, heuteCount, avgBetrag };
  }, [ausgabenerfassung]);

  const kategorieData = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of ausgabenerfassung) {
      const key = r.fields.kategorie?.key ?? 'sonstiges';
      map[key] = (map[key] ?? 0) + (r.fields.betrag ?? 0);
    }
    return kategorieOptions
      .map(opt => ({ key: opt.key, label: opt.label, value: map[opt.key] ?? 0, color: CATEGORY_COLORS[opt.key] ?? '#94a3b8' }))
      .filter(d => d.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [ausgabenerfassung, kategorieOptions]);

  const grouped = useMemo(() => {
    const filtered = activeFilter
      ? ausgabenerfassung.filter(r => (r.fields.kategorie?.key ?? 'sonstiges') === activeFilter)
      : ausgabenerfassung;

    const map: Record<string, Ausgabenerfassung[]> = {};
    for (const r of filtered) {
      const key = r.fields.kategorie?.key ?? 'sonstiges';
      if (!map[key]) map[key] = [];
      map[key].push(r);
    }
    // Sort entries within each group by date desc
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => (b.fields.datum ?? '').localeCompare(a.fields.datum ?? ''));
    }
    return map;
  }, [ausgabenerfassung, activeFilter]);

  const groupedKeys = useMemo(() => {
    return Object.keys(grouped).sort((a, b) => {
      const sumA = grouped[a].reduce((s, r) => s + (r.fields.betrag ?? 0), 0);
      const sumB = grouped[b].reduce((s, r) => s + (r.fields.betrag ?? 0), 0);
      return sumB - sumA;
    });
  }, [grouped]);

  function toggleCategory(key: string) {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    await LivingAppsService.deleteAusgabenerfassungEntry(deleteTarget.record_id);
    fetchAll();
    setDeleteTarget(null);
  }

  function openCreate() {
    setEditRecord(null);
    setDialogOpen(true);
  }

  function openEdit(r: Ausgabenerfassung) {
    setEditRecord(r);
    setDialogOpen(true);
  }

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Urlaubsausgaben</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Alle Ausgaben im Überblick</p>
        </div>
        <Button onClick={openCreate} className="shrink-0">
          <IconPlus size={16} className="mr-2 shrink-0" />
          Ausgabe erfassen
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Gesamt"
          value={`${new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(stats.total)} €`}
          description="Alle Ausgaben (EUR)"
          icon={<IconCurrencyEuro size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Einträge"
          value={String(stats.count)}
          description="Erfasste Ausgaben"
          icon={<IconReceipt size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Heute"
          value={String(stats.heuteCount)}
          description="Ausgaben heute"
          icon={<IconCalendar size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Ø Betrag"
          value={`${new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(stats.avgBetrag)} €`}
          description="Durchschnitt je Ausgabe"
          icon={<IconWallet size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Chart + Category Filter */}
      {kategorieData.length > 0 && (
        <div className="rounded-[20px] bg-card shadow-sm border border-border overflow-hidden">
          <div className="px-5 pt-5 pb-2">
            <h2 className="text-sm font-semibold text-foreground">Ausgaben nach Kategorie</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Klicke auf eine Kategorie zum Filtern</p>
          </div>
          <div className="px-2 pb-2">
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={kategorieData} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} width={45} tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v)} />
                <Tooltip
                  contentStyle={{ backgroundColor: 'var(--background)', border: '1px solid var(--border)', borderRadius: '10px', fontSize: 12 }}
                  formatter={(val: number) => [`${new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2 }).format(val)} €`, 'Betrag']}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} cursor="pointer" onClick={(d) => setActiveFilter(activeFilter === d.key ? null : d.key)}>
                  {kategorieData.map(entry => (
                    <Cell
                      key={entry.key}
                      fill={entry.color}
                      opacity={activeFilter && activeFilter !== entry.key ? 0.3 : 1}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          {/* Category chips */}
          <div className="flex flex-wrap gap-2 px-5 pb-4 pt-1">
            <button
              onClick={() => setActiveFilter(null)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${!activeFilter ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
            >
              Alle
            </button>
            {kategorieData.map(cat => (
              <button
                key={cat.key}
                onClick={() => setActiveFilter(activeFilter === cat.key ? null : cat.key)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${activeFilter === cat.key ? 'text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
                style={activeFilter === cat.key ? { backgroundColor: cat.color } : undefined}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Grouped Expense List */}
      <div className="space-y-3">
        {ausgabenerfassung.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4 rounded-[20px] bg-card border border-border">
            <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center">
              <IconReceipt size={28} className="text-muted-foreground" stroke={1.5} />
            </div>
            <div className="text-center">
              <p className="font-semibold text-foreground">Noch keine Ausgaben</p>
              <p className="text-sm text-muted-foreground mt-1">Erfasse deine erste Urlaubsausgabe</p>
            </div>
            <Button onClick={openCreate} variant="outline" size="sm">
              <IconPlus size={14} className="mr-1.5" /> Ausgabe erfassen
            </Button>
          </div>
        ) : groupedKeys.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 rounded-[20px] bg-card border border-border">
            <p className="text-muted-foreground text-sm">Keine Ausgaben in dieser Kategorie</p>
            <Button variant="ghost" size="sm" onClick={() => setActiveFilter(null)}>Filter zurücksetzen</Button>
          </div>
        ) : (
          groupedKeys.map(catKey => {
            const entries = grouped[catKey];
            const catOpt = kategorieOptions.find(o => o.key === catKey);
            const catLabel = catOpt?.label ?? catKey;
            const catColor = CATEGORY_COLORS[catKey] ?? '#94a3b8';
            const catTotal = entries.reduce((s, r) => s + (r.fields.betrag ?? 0), 0);
            const isExpanded = expandedCategories.has(catKey);
            const visibleEntries = isExpanded ? entries : entries.slice(0, 3);
            const hasMore = entries.length > 3;

            return (
              <div key={catKey} className="rounded-[20px] bg-card border border-border overflow-hidden shadow-sm">
                {/* Category Header */}
                <div className="flex items-center justify-between px-5 py-3 border-b border-border/60">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: catColor }}
                    />
                    <span className="font-semibold text-sm text-foreground truncate">{catLabel}</span>
                    <Badge variant="secondary" className="text-xs shrink-0">{entries.length}</Badge>
                  </div>
                  <span className="font-bold text-sm text-foreground shrink-0 ml-2">
                    {new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(catTotal)} €
                  </span>
                </div>

                {/* Entries */}
                <div className="divide-y divide-border/40">
                  {visibleEntries.map(record => (
                    <div key={record.record_id} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/30 transition-colors">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-foreground text-sm">
                            {fmtAmount(record.fields.betrag, record.fields.waehrung)}
                          </span>
                          {record.fields.zahlungsart && (
                            <Badge variant="outline" className="text-xs px-1.5 py-0 shrink-0">
                              {record.fields.zahlungsart.label}
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                          {record.fields.datum && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <IconCalendar size={11} className="shrink-0" />
                              {formatDate(record.fields.datum)}
                            </span>
                          )}
                          {record.fields.ort && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1 truncate max-w-[160px]">
                              <IconMapPin size={11} className="shrink-0" />
                              <span className="truncate">{record.fields.ort}</span>
                            </span>
                          )}
                        </div>
                        {record.fields.notiz && (
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">{record.fields.notiz}</p>
                        )}
                      </div>
                      {/* Receipt thumbnail */}
                      {record.fields.beleg && (
                        <a href={record.fields.beleg} target="_blank" rel="noopener noreferrer" className="shrink-0">
                          <div className="h-10 w-10 rounded-lg overflow-hidden bg-muted">
                            <img src={record.fields.beleg} alt="Beleg" className="h-full w-full object-cover" onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                          </div>
                        </a>
                      )}
                      {/* Actions */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => openEdit(record)}
                          className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                          title="Bearbeiten"
                        >
                          <IconPencil size={14} />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(record)}
                          className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                          title="Löschen"
                        >
                          <IconTrash size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Show more / less */}
                {hasMore && (
                  <button
                    onClick={() => toggleCategory(catKey)}
                    className="w-full flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors border-t border-border/40"
                  >
                    {isExpanded ? (
                      <><IconChevronUp size={13} /> Weniger anzeigen</>
                    ) : (
                      <><IconChevronDown size={13} /> {entries.length - 3} weitere anzeigen</>
                    )}
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Dialogs */}
      <AusgabenerfassungDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditRecord(null); }}
        onSubmit={async (fields) => {
          if (editRecord) {
            await LivingAppsService.updateAusgabenerfassungEntry(editRecord.record_id, fields);
          } else {
            await LivingAppsService.createAusgabenerfassungEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editRecord?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Ausgabenerfassung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Ausgabenerfassung']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Ausgabe löschen"
        description={`Soll die Ausgabe wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden.`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-40" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-56 rounded-2xl" />
      <div className="space-y-3">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          if (content.startsWith('[DONE]')) { setRepairDone(true); setRepairing(false); }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) setRepairFailed(true);
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" /> Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
