import React, { useEffect, useState } from 'react';
import { ScrollText } from 'lucide-react';
import { authApi, AuditEntry } from '../services/authApi';
import {
  PageHeader, Card, Banner, EmptyState, Field, Input, Button, LoadingPage
} from '../components/ui';

export function Audit() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [scope, setScope] = useState<'workspace' | 'self'>('self');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState('');
  const [actor, setActor] = useState('');
  const [brandId, setBrandId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await authApi.audit({
        action: action.trim(),
        actor: actor.trim(),
        brandId: brandId.trim(),
        from: from ? new Date(from).toISOString() : '',
        to: to ? new Date(`${to}T23:59:59`).toISOString() : ''
      });
      setEntries(data.entries || []);
      setScope(data.scope);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the audit log.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  if (loading && !entries.length && !error) return <LoadingPage label="Loading audit log..." />;

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      <PageHeader
        eyebrow="Security"
        title="Audit log"
        description={scope === 'workspace'
          ? 'Workspace activity across every signed-in account.'
          : 'Your own account activity.'}
      />

      <Card className="space-y-4">
        <div className="grid md:grid-cols-5 gap-3">
          <Field label="Action">
            <Input value={action} onChange={(e) => setAction(e.target.value)} placeholder="auth.login" />
          </Field>
          <Field label="Actor">
            <Input value={actor} onChange={(e) => setActor(e.target.value)} placeholder="email" />
          </Field>
          <Field label="Brand">
            <Input value={brandId} onChange={(e) => setBrandId(e.target.value)} placeholder="brand id" />
          </Field>
          <Field label="From">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="To">
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
        </div>
        <Button variant="primary" onClick={() => void load()}>Apply filters</Button>
      </Card>

      {error && <Banner kind="error" message={error} />}

      {!entries.length ? (
        <EmptyState
          icon={ScrollText}
          title="No audit entries"
          description="Sign-ins, password changes, publishing, and team updates will show up here."
        />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-ink-4 uppercase tracking-wider">
                <th className="py-2 pr-4">When</th>
                <th className="py-2 pr-4">Actor</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Target</th>
                <th className="py-2 pr-4">Brand</th>
                <th className="py-2">IP</th>
              </tr>
            </thead>
            <tbody>
              {entries.map(entry => (
                <tr key={entry.id} className="border-t border-line">
                  <td className="py-2.5 pr-4 whitespace-nowrap text-ink-3">
                    {entry.createdAt ? new Date(entry.createdAt).toLocaleString() : '—'}
                  </td>
                  <td className="py-2.5 pr-4 text-ink">{entry.actor}</td>
                  <td className="py-2.5 pr-4 font-semibold text-ink">{entry.action}</td>
                  <td className="py-2.5 pr-4 text-ink-3">{entry.targetType} {entry.targetId}</td>
                  <td className="py-2.5 pr-4 text-ink-3">{entry.brandId || '—'}</td>
                  <td className="py-2.5 text-ink-3">{entry.ip || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
