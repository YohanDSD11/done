import { useState } from 'react';
import { Cloud, CloudOff, KeyRound, LogOut, RefreshCw } from 'lucide-react';
import { useSync } from '../../sync/SyncContext.jsx';
import Sheet from '../../components/ui/Sheet.jsx';
import { Field, Segmented } from '../../components/ui/kit.jsx';

const timeLabel = (d) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

export default function AccountSection() {
  const sync = useSync();
  const [mode, setMode] = useState('signin'); // signin | signup
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { kind, text }

  const [pwSheet, setPwSheet] = useState(false);
  const [newPw, setNewPw] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwErr, setPwErr] = useState(null);
  const [pwBusy, setPwBusy] = useState(false);

  if (!sync.configured) {
    return (
      <>
        <div className="flex items-start gap-3">
          <CloudOff size={18} className="text-mute mt-0.5 shrink-0" />
          <p className="text-sm text-mute leading-relaxed">
            La connexion à un compte n'est pas activée sur cette version : les données restent sur cet appareil (exporte
            pour les transférer).
          </p>
        </div>
      </>
    );
  }

  if (!sync.ready) return <p className="text-sm text-mute">Chargement…</p>;

  if (sync.session) {
    const saveNewPassword = async (e) => {
      e.preventDefault();
      if (newPw !== pwConfirm) return setPwErr('Les deux mots de passe ne correspondent pas.');
      setPwBusy(true);
      setPwErr(null);
      const r = await sync.updatePassword(newPw);
      setPwBusy(false);
      if (r.error) setPwErr(r.error);
      else {
        setPwSheet(false);
        setNewPw('');
        setPwConfirm('');
        setMsg({ kind: 'ok', text: 'Mot de passe mis à jour.' });
      }
    };

    return (
      <>
        <div className="flex items-start gap-3">
          <Cloud size={18} className="text-moss-soft mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="text-sm truncate">{sync.session.user.email}</p>
            <p className={`text-xs mt-0.5 ${sync.status === 'error' ? 'text-danger' : 'text-mute'}`}>
              {sync.status === 'syncing' && 'Synchronisation…'}
              {sync.status === 'error' && (sync.error ?? 'Erreur de synchronisation')}
              {sync.status === 'idle' &&
                (sync.lastSync ? `Synchronisé à ${timeLabel(sync.lastSync)}` : 'Connecté')}
            </p>
          </div>
        </div>
        <p className="text-xs text-mute leading-relaxed">
          Tes données se synchronisent automatiquement entre tes appareils connectés au même compte.
        </p>
        {msg && <p className={`text-xs ${msg.kind === 'ok' ? 'text-moss-soft' : 'text-danger'}`}>{msg.text}</p>}
        <div className="grid grid-cols-2 gap-2">
          <button className="btn" onClick={sync.syncNow} disabled={sync.status === 'syncing'}>
            <RefreshCw size={16} className={sync.status === 'syncing' ? 'animate-spin' : ''} /> Synchroniser
          </button>
          <button className="btn" onClick={sync.signOut}>
            <LogOut size={16} /> Déconnexion
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            setPwErr(null);
            setNewPw('');
            setPwConfirm('');
            setPwSheet(true);
          }}
          className="inline-flex items-center gap-1.5 text-xs text-mute hover:text-ink"
        >
          <KeyRound size={13} /> Changer le mot de passe
        </button>

        <Sheet open={pwSheet} onClose={() => setPwSheet(false)} title="Changer le mot de passe">
          <form onSubmit={saveNewPassword} className="space-y-3">
            <Field label="Nouveau mot de passe (6 caractères min.)">
              <input
                className="input"
                type="password"
                autoComplete="new-password"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                minLength={6}
                required
              />
            </Field>
            <Field label="Confirmer le mot de passe">
              <input
                className="input"
                type="password"
                autoComplete="new-password"
                value={pwConfirm}
                onChange={(e) => setPwConfirm(e.target.value)}
                minLength={6}
                required
              />
            </Field>
            {pwErr && <p className="text-sm text-danger">{pwErr}</p>}
            <button className="btn btn-primary w-full" disabled={pwBusy || newPw.length < 6}>
              {pwBusy ? '…' : 'Enregistrer'}
            </button>
          </form>
        </Sheet>
      </>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const fn = mode === 'signin' ? sync.signIn : sync.signUp;
    const r = await fn(email.trim(), password);
    setBusy(false);
    if (r.error) setMsg({ kind: 'error', text: r.error });
    else if (r.needsConfirm)
      setMsg({ kind: 'ok', text: 'Compte créé. Confirme ton adresse via le mail reçu, puis connecte-toi.' });
  };

  const reset = async () => {
    if (!email.trim()) return setMsg({ kind: 'error', text: 'Saisis d’abord ton e-mail.' });
    const r = await sync.sendReset(email.trim());
    setMsg(r.error ? { kind: 'error', text: r.error } : { kind: 'ok', text: 'Mail de réinitialisation envoyé.' });
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm text-mute leading-relaxed">
        Connecte-toi pour retrouver et synchroniser tes données sur tous tes appareils. L'app reste utilisable sans compte.
      </p>
      <Segmented
        value={mode}
        onChange={(m) => {
          setMode(m);
          setMsg(null);
        }}
        options={[
          { value: 'signin', label: 'Connexion' },
          { value: 'signup', label: 'Créer un compte' },
        ]}
      />
      <input
        className="input"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        placeholder="E-mail"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <input
        className="input"
        type="password"
        autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
        placeholder="Mot de passe (6 caractères min.)"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        minLength={6}
        required
      />
      {msg && <p className={`text-sm ${msg.kind === 'ok' ? 'text-moss-soft' : 'text-danger'}`}>{msg.text}</p>}
      <button className="btn btn-primary w-full" disabled={busy}>
        {busy ? '…' : mode === 'signin' ? 'Se connecter' : 'Créer mon compte'}
      </button>
      {mode === 'signin' && (
        <button type="button" onClick={reset} className="block mx-auto text-xs text-mute underline underline-offset-2">
          Mot de passe oublié
        </button>
      )}
    </form>
  );
}
