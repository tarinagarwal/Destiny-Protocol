import * as Dialog from '@radix-ui/react-dialog'
import * as Switch from '@radix-ui/react-switch'
import {
  Activity, Bell, BellRing, Check, ChevronRight, CircleHelp, CreditCard,
  Fingerprint, Globe2, Home, KeyRound, Languages, LoaderCircle, LockKeyhole,
  LogOut, Mail, MapPin, Plus, RefreshCw, Settings, ShieldCheck, Sparkles,
  Trash2, UsersRound, Vault, WalletCards, X,
} from 'lucide-react'
import { type FormEvent, type ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  ApiError, appApi, type AppBootstrap, type AuthUser, type BeneficiaryRelationship,
  type PropertyRecord,
} from '@/services/api'

type Tab = 'home' | 'vaults' | 'people' | 'activity' | 'settings'
type PropertyFilter = 'all' | 'verified' | 'verifying'

interface DestinyAppShellProps {
  token: string
  user: AuthUser
  onUserUpdate: (user: AuthUser) => void
  onLogout: () => Promise<void>
}

const words = {
  en: {
    home: 'Home', vaults: 'Vaults', people: 'People', activity: 'Activity', settings: 'Settings',
    protected: 'Protected identity', greeting: 'Good to see you', overview: 'Your protection overview',
    verifiedVaults: 'Verified vaults', protectionScore: 'Protection score', capacity: 'Vault capacity',
    recentVaults: 'Your vaults', recentActivity: 'Recent activity', viewAll: 'View all',
    noVaults: 'No property vaults yet', noVaultsBody: 'Verified government land records will appear here when property registration is connected.',
    beneficiaries: 'Beneficiaries', addPerson: 'Add person', noPeople: 'No beneficiaries yet',
    noPeopleBody: 'Add the people you may later include in a succession instruction.',
    accountActivity: 'Account activity', noActivity: 'No account activity yet',
    profile: 'Profile', identity: 'Identity', pan: 'PAN', wallet: 'Wallet', notifications: 'Notifications',
    language: 'Language', security: 'Security', help: 'Help & support', signOut: 'Sign out', verified: 'Verified',
    notLinked: 'Not linked', linked: 'Linked', all: 'All', verifying: 'Verifying',
  },
  hi: {
    home: 'होम', vaults: 'वॉल्ट', people: 'लोग', activity: 'गतिविधि', settings: 'सेटिंग्स',
    protected: 'सुरक्षित पहचान', greeting: 'आपका स्वागत है', overview: 'आपकी सुरक्षा का सार',
    verifiedVaults: 'सत्यापित वॉल्ट', protectionScore: 'सुरक्षा स्कोर', capacity: 'वॉल्ट क्षमता',
    recentVaults: 'आपके वॉल्ट', recentActivity: 'हाल की गतिविधि', viewAll: 'सभी देखें',
    noVaults: 'अभी कोई प्रॉपर्टी वॉल्ट नहीं', noVaultsBody: 'प्रॉपर्टी पंजीकरण जुड़ने पर सत्यापित सरकारी भूमि रिकॉर्ड यहाँ दिखेंगे।',
    beneficiaries: 'लाभार्थी', addPerson: 'व्यक्ति जोड़ें', noPeople: 'अभी कोई लाभार्थी नहीं',
    noPeopleBody: 'उन लोगों को जोड़ें जिन्हें आप बाद में उत्तराधिकार निर्देश में शामिल कर सकते हैं।',
    accountActivity: 'अकाउंट गतिविधि', noActivity: 'अभी कोई गतिविधि नहीं',
    profile: 'प्रोफ़ाइल', identity: 'पहचान', pan: 'पैन', wallet: 'वॉलेट', notifications: 'सूचनाएँ',
    language: 'भाषा', security: 'सुरक्षा', help: 'सहायता', signOut: 'साइन आउट', verified: 'सत्यापित',
    notLinked: 'नहीं जुड़ा', linked: 'जुड़ा हुआ', all: 'सभी', verifying: 'जाँच जारी',
  },
} as const

function errorMessage(error: unknown) {
  if (error instanceof ApiError || error instanceof Error) return error.message
  return 'Something went wrong. Please try again.'
}

function formatTime(value: string, language: 'en' | 'hi', withDate = false) {
  const locale = language === 'hi' ? 'hi-IN' : 'en-IN'
  return new Intl.DateTimeFormat(locale, withDate
    ? { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }
    : { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(value))
}

function DialogFrame({ open, onOpenChange, eyebrow, title, description, children }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  eyebrow: string
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="app-dialog-overlay" />
        <Dialog.Content className="app-dialog-content">
          <div className="app-dialog-heading">
            <div><p className="eyebrow">{eyebrow}</p><Dialog.Title>{title}</Dialog.Title></div>
            <Dialog.Close className="app-icon-button" aria-label="Close"><X /></Dialog.Close>
          </div>
          {description && <Dialog.Description className="app-dialog-description">{description}</Dialog.Description>}
          {!description && <Dialog.Description className="sr-only">{title}</Dialog.Description>}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function EmptyState({ icon, title, body }: { icon: ReactNode; title: string; body: string }) {
  return <div className="app-empty"><span>{icon}</span><h3>{title}</h3><p>{body}</p></div>
}

function StatusPill({ status }: { status: 'verified' | 'verifying' }) {
  return <span className={`app-status app-status--${status}`}>{status === 'verified' ? <Check /> : <LoaderCircle />}{status}</span>
}

function PropertyRow({ property, onClick }: { property: PropertyRecord; onClick: () => void }) {
  return (
    <button className="property-row" onClick={onClick}>
      <span className={`property-letter property-letter--${property.status}`}>{property.title.charAt(0).toUpperCase()}</span>
      <span className="property-copy"><strong>{property.title}</strong><small><MapPin />{property.location}</small></span>
      <StatusPill status={property.status} />
      <ChevronRight className="property-chevron" />
    </button>
  )
}

function ToggleRow({ icon, title, body, checked, disabled, onCheckedChange }: {
  icon: ReactNode; title: string; body: string; checked: boolean; disabled?: boolean; onCheckedChange: (value: boolean) => void
}) {
  return (
    <div className="toggle-row">
      <span className="settings-icon">{icon}</span>
      <span><strong>{title}</strong><small>{body}</small></span>
      <Switch.Root className="destiny-switch" checked={checked} disabled={disabled} onCheckedChange={onCheckedChange}>
        <Switch.Thumb className="destiny-switch-thumb" />
      </Switch.Root>
    </div>
  )
}

export function DestinyAppShell({ token, user: initialUser, onUserUpdate, onLogout }: DestinyAppShellProps) {
  const [data, setData] = useState<AppBootstrap | null>(null)
  const [activeTab, setActiveTab] = useState<Tab>('home')
  const [filter, setFilter] = useState<PropertyFilter>('all')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [addPersonOpen, setAddPersonOpen] = useState(false)
  const [walletOpen, setWalletOpen] = useState(false)
  const [notificationSettingsOpen, setNotificationSettingsOpen] = useState(false)
  const [languageOpen, setLanguageOpen] = useState(false)
  const [securityOpen, setSecurityOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [selectedProperty, setSelectedProperty] = useState<PropertyRecord | null>(null)
  const [propertyLoading, setPropertyLoading] = useState(false)
  const [removePersonId, setRemovePersonId] = useState<string | null>(null)

  const currentUser = data?.user ?? initialUser
  const language = currentUser.preferences?.language ?? 'en'
  const t = words[language]
  const firstName = currentUser.verifiedIdentity?.legalName.trim().split(/\s+/)[0] || currentUser.displayName.trim().split(/\s+/)[0]
  const visibleNotifications = currentUser.preferences?.notifications.verification ? (data?.notifications ?? []) : []

  const reload = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true)
    try {
      const next = await appApi.bootstrap(token)
      setData(next)
      onUserUpdate(next.user)
      setLoadError('')
    } catch (error) {
      setLoadError(errorMessage(error))
    } finally {
      if (showLoader) setLoading(false)
    }
  }, [onUserUpdate, token])

  useEffect(() => { void reload(true) }, [reload])
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 3000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const updateUser = (next: AuthUser) => {
    setData((current) => current ? { ...current, user: next } : current)
    onUserUpdate(next)
  }

  const openProperty = async (property: PropertyRecord) => {
    setSelectedProperty(property)
    setPropertyLoading(true)
    setActionError('')
    try {
      const result = await appApi.property(token, property.id)
      setSelectedProperty(result.property)
    } catch (error) {
      setActionError(errorMessage(error))
    } finally {
      setPropertyLoading(false)
    }
  }

  const filteredProperties = useMemo(() => data?.properties.filter((property) => filter === 'all' || property.status === filter) ?? [], [data?.properties, filter])

  if (loading) return (
    <main className="destiny-app app-loading-shell">
      <div className="app-topbar"><Skeleton className="h-11 w-36 rounded-xl" /><Skeleton className="size-11 rounded-full" /></div>
      <Skeleton className="h-36 rounded-[1.6rem]" /><div className="app-stat-grid"><Skeleton className="h-32 rounded-3xl" /><Skeleton className="h-32 rounded-3xl" /></div>
      <Skeleton className="h-64 rounded-[1.6rem]" />
    </main>
  )

  if (!data) return (
    <main className="destiny-app app-load-error"><ShieldCheck /><h1>Couldn’t open your vault</h1><p>{loadError}</p><Button variant="destiny" onClick={() => void reload(true)}><RefreshCw />Try again</Button><Button variant="ghost" onClick={() => void onLogout()}>Sign out</Button></main>
  )

  const tabs: Array<{ id: Tab; label: string; icon: ReactNode }> = [
    { id: 'home', label: t.home, icon: <Home /> }, { id: 'vaults', label: t.vaults, icon: <Vault /> },
    { id: 'people', label: t.people, icon: <UsersRound /> }, { id: 'activity', label: t.activity, icon: <Activity /> },
    { id: 'settings', label: t.settings, icon: <Settings /> },
  ]

  const renderHome = () => (
    <div className="app-view app-view--home">
      <header className="app-hero">
        <div><p className="app-kicker">{t.protected}</p><h1>{t.greeting}, <span>{firstName}</span></h1><p>{t.overview}</p></div>
        <div className="identity-orbit"><ShieldCheck /><span /></div>
      </header>
      <div className="app-stat-grid">
        <article className="app-stat-card"><span><Vault /></span><small>{t.verifiedVaults}</small><strong>{data.portfolio.verified}<em>/{data.portfolio.total}</em></strong></article>
        <article className="app-stat-card app-stat-card--score"><span><Sparkles /></span><small>{t.protectionScore}</small><strong>{data.portfolio.protectionScore}<em>%</em></strong></article>
      </div>
      <article className="capacity-card">
        <div><span><CreditCard /></span><div><small>{t.capacity}</small><strong>{data.portfolio.capacity}%</strong></div></div>
        <div className="capacity-track"><span style={{ width: `${Math.min(data.portfolio.capacity, 100)}%` }} /></div>
        <p>{data.portfolio.total} {data.portfolio.total === 1 ? 'property' : 'properties'} secured in Destiny</p>
      </article>
      <section className="app-section">
        <div className="app-section-title"><div><p className="eyebrow">Portfolio</p><h2>{t.recentVaults}</h2></div>{data.properties.length > 0 && <button onClick={() => setActiveTab('vaults')}>{t.viewAll}<ChevronRight /></button>}</div>
        {data.properties.length ? <div className="app-list">{data.properties.slice(0, 3).map((property) => <PropertyRow key={property.id} property={property} onClick={() => void openProperty(property)} />)}</div> : <EmptyState icon={<Vault />} title={t.noVaults} body={t.noVaultsBody} />}
      </section>
      <section className="app-section">
        <div className="app-section-title"><div><p className="eyebrow">Ledger</p><h2>{t.recentActivity}</h2></div>{data.activities.length > 5 && <button onClick={() => setActiveTab('activity')}>{t.viewAll}<ChevronRight /></button>}</div>
        {data.activities.length ? <div className="activity-list">{data.activities.slice(0, 5).map((item) => <div className="activity-row" key={item.id}><span><Activity /></span><div><strong>{item.description}</strong><small>{formatTime(item.createdAt, language)}</small></div></div>)}</div> : <EmptyState icon={<Activity />} title={t.noActivity} body="Your verified account events will be recorded here." />}
      </section>
    </div>
  )

  const renderVaults = () => (
    <div className="app-view">
      <div className="app-page-heading"><p className="eyebrow">Property portfolio</p><h1>{t.vaults}</h1><p>Official property snapshots tied to your verified identity.</p></div>
      <div className="vault-filter" aria-label="Filter vaults">
        {(['all', 'verified', 'verifying'] as const).map((status) => <button key={status} className={filter === status ? 'active' : ''} onClick={() => setFilter(status)}>{status === 'all' ? t.all : status === 'verified' ? t.verified : t.verifying}<span>{status === 'all' ? data.portfolio.total : status === 'verified' ? data.portfolio.verified : data.portfolio.verifying}</span></button>)}
      </div>
      {filteredProperties.length ? <div className="app-list property-list">{filteredProperties.map((property) => <PropertyRow key={property.id} property={property} onClick={() => void openProperty(property)} />)}</div> : <EmptyState icon={<Vault />} title={filter === 'all' ? t.noVaults : `No ${filter} vaults`} body={filter === 'all' ? t.noVaultsBody : 'Properties with this verification status will appear here.'} />}
    </div>
  )

  const renderPeople = () => (
    <div className="app-view">
      <div className="app-page-heading app-page-heading--action"><div><p className="eyebrow">Trusted circle</p><h1>{t.beneficiaries}</h1><p>People saved for future succession instructions.</p></div><Button variant="destiny" size="sm" onClick={() => { setActionError(''); setAddPersonOpen(true) }}><Plus />{t.addPerson}</Button></div>
      {data.beneficiaries.length ? <div className="people-grid">{data.beneficiaries.map((person) => <article className="person-card" key={person.id}><div className="person-avatar">{person.name.charAt(0).toUpperCase()}</div><div className="person-card-copy"><strong>{person.name}</strong><span>{person.relationship}</span>{person.email && <small><Mail />{person.email}</small>}{person.walletAddress && <small><WalletCards />{person.walletAddress.slice(0, 8)}…{person.walletAddress.slice(-5)}</small>}</div><button className="person-remove" aria-label={`Remove ${person.name}`} onClick={() => setRemovePersonId(person.id)}><Trash2 /></button></article>)}</div> : <EmptyState icon={<UsersRound />} title={t.noPeople} body={t.noPeopleBody} />}
    </div>
  )

  const renderActivity = () => (
    <div className="app-view">
      <div className="app-page-heading"><p className="eyebrow">Immutable account trail</p><h1>{t.accountActivity}</h1><p>Security and account actions recorded with their exact time.</p></div>
      {data.activities.length ? <div className="activity-timeline">{data.activities.map((item) => <div className="timeline-event" key={item.id}><span><Activity /></span><div><strong>{item.description}</strong><small>{formatTime(item.createdAt, language, true)}</small></div></div>)}</div> : <EmptyState icon={<Activity />} title={t.noActivity} body="Your verified account events will be recorded here." />}
    </div>
  )

  const settingRow = (icon: ReactNode, title: string, detail: string, onClick: () => void) => <button className="settings-row" onClick={onClick}><span className="settings-icon">{icon}</span><span><strong>{title}</strong><small>{detail}</small></span><ChevronRight /></button>

  const renderSettings = () => (
    <div className="app-view">
      <div className="app-page-heading"><p className="eyebrow">Control centre</p><h1>{t.settings}</h1><p>Manage your verified profile and account protection.</p></div>
      <article className="profile-card"><div className="profile-avatar">{firstName.charAt(0).toUpperCase()}</div><div><strong>{currentUser.verifiedIdentity?.legalName}</strong><span>{currentUser.email}</span><small><ShieldCheck />{t.protected}</small></div></article>
      <section className="identity-status-card">
        <div><span><Fingerprint /></span><p><strong>{t.identity}</strong><small>DigiLocker · Aadhaar •••• {currentUser.verifiedIdentity?.aadhaarLast4}</small></p><em><Check />{t.verified}</em></div>
        <div><span><CreditCard /></span><p><strong>{t.pan}</strong><small>{currentUser.panVerification?.maskedPan}</small></p><em><Check />{t.verified}</em></div>
      </section>
      <section className="settings-group"><h2>Account</h2>
        {settingRow(<WalletCards />, t.wallet, currentUser.walletAddress ? `${currentUser.walletAddress.slice(0, 8)}…${currentUser.walletAddress.slice(-5)}` : t.notLinked, () => { setActionError(''); setWalletOpen(true) })}
        {settingRow(<BellRing />, t.notifications, 'Choose the account events you want to hear about', () => { setActionError(''); setNotificationSettingsOpen(true) })}
        {settingRow(<Languages />, t.language, language === 'en' ? 'English' : 'हिन्दी', () => { setActionError(''); setLanguageOpen(true) })}
        {settingRow(<LockKeyhole />, t.security, currentUser.authProviders.includes('password') ? 'Change your password' : 'Managed by Google', () => { setActionError(''); setSecurityOpen(true) })}
        {settingRow(<CircleHelp />, t.help, 'FAQs and contact support', () => { setActionError(''); setHelpOpen(true) })}
      </section>
      <Button className="settings-signout" variant="outline" onClick={() => void onLogout()}><LogOut />{t.signOut}</Button>
      <p className="settings-version">Destiny Protocol · v{__APP_VERSION__}</p>
    </div>
  )

  return (
    <main className="destiny-app">
      <div className="app-topbar">
        <button className="app-wordmark" onClick={() => setActiveTab('home')} aria-label="Destiny home"><span>D</span><div><strong>DESTINY</strong><small>PROTOCOL</small></div></button>
        <button className="app-bell" onClick={() => setNotificationsOpen(true)} aria-label="Notifications"><Bell />{visibleNotifications.length > 0 && <span />}</button>
      </div>
      <div className="app-content">
        {activeTab === 'home' && renderHome()}{activeTab === 'vaults' && renderVaults()}{activeTab === 'people' && renderPeople()}{activeTab === 'activity' && renderActivity()}{activeTab === 'settings' && renderSettings()}
      </div>
      <nav className="app-tabbar" aria-label="Main navigation">{tabs.map((tab) => <button key={tab.id} className={activeTab === tab.id ? 'active' : ''} onClick={() => setActiveTab(tab.id)}>{tab.icon}<span>{tab.label}</span></button>)}</nav>
      {toast && <div className="app-toast" role="status"><Check />{toast}</div>}

      <DialogFrame open={notificationsOpen} onOpenChange={setNotificationsOpen} eyebrow="Updates" title="Notifications" description="Live updates from your property verification queue.">
        {visibleNotifications.length ? <div className="dialog-list">{visibleNotifications.map((item) => <div className="notification-row" key={item.id}><span><LoaderCircle /></span><div><strong>{item.title}</strong><p>{item.message}</p><small>{formatTime(item.createdAt, language)}</small></div></div>)}</div> : <EmptyState icon={<Bell />} title="You're all caught up" body={currentUser.preferences.notifications.verification ? 'New verification updates will appear here.' : 'Verification notifications are currently turned off in Settings.'} />}
      </DialogFrame>

      <DialogFrame open={Boolean(selectedProperty)} onOpenChange={(open) => { if (!open) { setSelectedProperty(null); setActionError('') } }} eyebrow="Verified record" title={selectedProperty?.title ?? 'Vault details'}>
        {propertyLoading ? <div className="dialog-skeleton"><Skeleton className="h-20 rounded-2xl" /><Skeleton className="h-14 rounded-2xl" /><Skeleton className="h-14 rounded-2xl" /></div> : selectedProperty && <div className="property-detail"><div className="property-detail-status"><span className={`property-letter property-letter--${selectedProperty.status}`}>{selectedProperty.title.charAt(0)}</span><div><strong>{selectedProperty.location}</strong><StatusPill status={selectedProperty.status} /></div></div><dl><div><dt>Parcel ID</dt><dd>{selectedProperty.parcelId || 'Not supplied'}</dd></div><div><dt>Recorded area</dt><dd>{selectedProperty.area || 'Not supplied'}</dd></div><div><dt>Classification</dt><dd>{selectedProperty.classification || 'Not supplied'}</dd></div><div><dt>Last updated</dt><dd>{formatTime(selectedProperty.updatedAt, language, true)}</dd></div></dl>{selectedProperty.verificationNote && <p className="detail-note"><ShieldCheck />{selectedProperty.verificationNote}</p>}</div>}
        {actionError && <p className="form-error">{actionError}</p>}
      </DialogFrame>

      <AddPersonDialog open={addPersonOpen} busy={busy} error={actionError} onOpenChange={setAddPersonOpen} onSubmit={async (values) => {
        setBusy(true); setActionError('')
        try { await appApi.addBeneficiary(token, values); await reload(); setAddPersonOpen(false); setToast('Beneficiary saved') } catch (error) { setActionError(errorMessage(error)) } finally { setBusy(false) }
      }} />

      <DialogFrame open={Boolean(removePersonId)} onOpenChange={(open) => { if (!open) setRemovePersonId(null) }} eyebrow="Remove person" title="Remove this beneficiary?" description="This removes the saved person from your account. It does not change any property record.">
        {actionError && <p className="form-error">{actionError}</p>}<div className="dialog-actions"><Button variant="ghost" onClick={() => setRemovePersonId(null)}>Cancel</Button><Button className="danger-button" disabled={busy} onClick={async () => { if (!removePersonId) return; setBusy(true); setActionError(''); try { await appApi.removeBeneficiary(token, removePersonId); await reload(); setRemovePersonId(null); setToast('Beneficiary removed') } catch (error) { setActionError(errorMessage(error)) } finally { setBusy(false) } }}><Trash2 />Remove</Button></div>
      </DialogFrame>

      <WalletDialog open={walletOpen} initialValue={currentUser.walletAddress ?? ''} busy={busy} error={actionError} onOpenChange={setWalletOpen} onSave={async (walletAddress) => {
        setBusy(true); setActionError(''); try { const result = await appApi.updateWallet(token, walletAddress || null); updateUser(result.user); await reload(); setWalletOpen(false); setToast(walletAddress ? 'Wallet linked' : 'Wallet removed') } catch (error) { setActionError(errorMessage(error)) } finally { setBusy(false) }
      }} />

      <DialogFrame open={notificationSettingsOpen} onOpenChange={setNotificationSettingsOpen} eyebrow="Preferences" title="Notifications" description="Choose which in-app notification categories are enabled for your account.">
        <div className="toggle-list">
          <ToggleRow icon={<KeyRound />} title="Security" body="Password and account security events" checked={currentUser.preferences.notifications.security} disabled={busy} onCheckedChange={(value) => void saveNotification('security', value)} />
          <ToggleRow icon={<ShieldCheck />} title="Verification" body="Property and identity verification updates" checked={currentUser.preferences.notifications.verification} disabled={busy} onCheckedChange={(value) => void saveNotification('verification', value)} />
          <ToggleRow icon={<Activity />} title="Account activity" body="Beneficiary and profile changes" checked={currentUser.preferences.notifications.activity} disabled={busy} onCheckedChange={(value) => void saveNotification('activity', value)} />
        </div>{actionError && <p className="form-error">{actionError}</p>}
      </DialogFrame>

      <DialogFrame open={languageOpen} onOpenChange={setLanguageOpen} eyebrow="Display language" title="Language" description="The protected app changes immediately and your choice is saved to your profile.">
        <div className="language-options"><button className={language === 'en' ? 'active' : ''} disabled={busy} onClick={() => void saveLanguage('en')}><Globe2 /><span><strong>English</strong><small>English (India)</small></span>{language === 'en' && <Check />}</button><button className={language === 'hi' ? 'active' : ''} disabled={busy} onClick={() => void saveLanguage('hi')}><Languages /><span><strong>हिन्दी</strong><small>Hindi (India)</small></span>{language === 'hi' && <Check />}</button></div>{actionError && <p className="form-error">{actionError}</p>}
      </DialogFrame>

      <SecurityDialog open={securityOpen} passwordAvailable={currentUser.authProviders.includes('password')} busy={busy} error={actionError} onOpenChange={setSecurityOpen} onSave={async (currentPassword, newPassword) => {
        setBusy(true); setActionError(''); try { await appApi.changePassword(token, currentPassword, newPassword); await reload(); setSecurityOpen(false); setToast('Password changed securely') } catch (error) { setActionError(errorMessage(error)) } finally { setBusy(false) }
      }} />

      <HelpDialog open={helpOpen} busy={busy} error={actionError} onOpenChange={setHelpOpen} onSubmit={async (subject, message) => {
        setBusy(true); setActionError(''); try { const result = await appApi.submitSupport(token, subject, message); await reload(); setHelpOpen(false); setToast(`Support request ${result.requestId.slice(-6)} opened`) } catch (error) { setActionError(errorMessage(error)) } finally { setBusy(false) }
      }} />
    </main>
  )

  async function saveNotification(key: 'security' | 'verification' | 'activity', value: boolean) {
    setBusy(true); setActionError('')
    try { const result = await appApi.updatePreferences(token, { notifications: { [key]: value } }); updateUser(result.user); await reload(); setToast('Notification preferences saved') } catch (error) { setActionError(errorMessage(error)) } finally { setBusy(false) }
  }

  async function saveLanguage(nextLanguage: 'en' | 'hi') {
    if (nextLanguage === language) return
    setBusy(true); setActionError('')
    try { const result = await appApi.updatePreferences(token, { language: nextLanguage }); updateUser(result.user); await reload(); setToast(nextLanguage === 'hi' ? 'भाषा सेव हो गई' : 'Language saved') } catch (error) { setActionError(errorMessage(error)) } finally { setBusy(false) }
  }
}

function AddPersonDialog({ open, onOpenChange, onSubmit, busy, error }: { open: boolean; onOpenChange: (open: boolean) => void; onSubmit: (values: { name: string; relationship: BeneficiaryRelationship; email?: string; walletAddress?: string }) => Promise<void>; busy: boolean; error: string }) {
  const [name, setName] = useState(''); const [relationship, setRelationship] = useState<BeneficiaryRelationship>('spouse'); const [email, setEmail] = useState(''); const [wallet, setWallet] = useState('')
  const submit = (event: FormEvent) => { event.preventDefault(); void onSubmit({ name, relationship, ...(email ? { email } : {}), ...(wallet ? { walletAddress: wallet } : {}) }) }
  return <DialogFrame open={open} onOpenChange={(value) => { onOpenChange(value); if (!value) { setName(''); setRelationship('spouse'); setEmail(''); setWallet('') } }} eyebrow="Trusted circle" title="Add a beneficiary" description="Save a person to your trusted circle. No property is assigned at this stage."><form className="dialog-form" onSubmit={submit}><div><Label htmlFor="person-name">Legal name</Label><Input id="person-name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={120} required autoFocus placeholder="Full name" /></div><div><Label htmlFor="relationship">Relationship</Label><select id="relationship" value={relationship} onChange={(event) => setRelationship(event.target.value as BeneficiaryRelationship)}><option value="spouse">Spouse</option><option value="child">Child</option><option value="parent">Parent</option><option value="trustee">Trustee</option></select></div><div><Label htmlFor="person-email">Email <small>optional</small></Label><Input id="person-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" /></div><div><Label htmlFor="person-wallet">Wallet address <small>optional</small></Label><Input id="person-wallet" value={wallet} onChange={(event) => setWallet(event.target.value)} maxLength={128} placeholder="0x…" /></div>{error && <p className="form-error">{error}</p>}<Button type="submit" variant="destiny" disabled={busy}>{busy ? <LoaderCircle className="spin" /> : <Plus />}{busy ? 'Saving…' : 'Save beneficiary'}</Button></form></DialogFrame>
}

function WalletDialog({ open, onOpenChange, initialValue, onSave, busy, error }: { open: boolean; onOpenChange: (open: boolean) => void; initialValue: string; onSave: (wallet: string) => Promise<void>; busy: boolean; error: string }) {
  const [wallet, setWallet] = useState(initialValue)
  useEffect(() => { if (open) setWallet(initialValue) }, [initialValue, open])
  return <DialogFrame open={open} onOpenChange={onOpenChange} eyebrow="Wallet profile" title={initialValue ? 'Update wallet' : 'Link a wallet'} description="Save an Ethereum address to your profile. Destiny never asks for a seed phrase or private key."><form className="dialog-form" onSubmit={(event) => { event.preventDefault(); void onSave(wallet.trim()) }}><div><Label htmlFor="wallet-address">Ethereum address</Label><Input id="wallet-address" value={wallet} onChange={(event) => setWallet(event.target.value)} pattern="0x[a-fA-F0-9]{40}" placeholder="0x…" required /></div>{error && <p className="form-error">{error}</p>}<Button type="submit" variant="destiny" disabled={busy}>{busy ? <LoaderCircle className="spin" /> : <WalletCards />}{busy ? 'Saving…' : 'Save wallet'}</Button>{initialValue && <Button variant="ghost" disabled={busy} onClick={() => void onSave('')}><Trash2 />Remove wallet</Button>}</form></DialogFrame>
}

function SecurityDialog({ open, onOpenChange, passwordAvailable, onSave, busy, error }: { open: boolean; onOpenChange: (open: boolean) => void; passwordAvailable: boolean; onSave: (currentPassword: string, newPassword: string) => Promise<void>; busy: boolean; error: string }) {
  const [currentPassword, setCurrentPassword] = useState(''); const [newPassword, setNewPassword] = useState(''); const [confirmPassword, setConfirmPassword] = useState(''); const [localError, setLocalError] = useState('')
  const close = (value: boolean) => { onOpenChange(value); if (!value) { setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); setLocalError('') } }
  return <DialogFrame open={open} onOpenChange={close} eyebrow="Account protection" title="Security" description={passwordAvailable ? 'Change your account password. Your current password is required.' : 'Your sign-in security is managed by your Google account.'}>{passwordAvailable ? <form className="dialog-form" onSubmit={(event) => { event.preventDefault(); if (newPassword !== confirmPassword) { setLocalError('New passwords do not match'); return } setLocalError(''); void onSave(currentPassword, newPassword) }}><div><Label htmlFor="current-password">Current password</Label><Input id="current-password" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} minLength={8} required autoComplete="current-password" /></div><div><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={8} maxLength={72} required autoComplete="new-password" /></div><div><Label htmlFor="confirm-password">Confirm new password</Label><Input id="confirm-password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={8} required autoComplete="new-password" /></div>{(localError || error) && <p className="form-error">{localError || error}</p>}<Button type="submit" variant="destiny" disabled={busy}>{busy ? <LoaderCircle className="spin" /> : <KeyRound />}{busy ? 'Updating…' : 'Change password'}</Button></form> : <div className="managed-security"><span><ShieldCheck /></span><h3>Protected by Google</h3><p>Use your Google Account security settings to change your password or review sign-in activity.</p><a href="https://myaccount.google.com/security" target="_blank" rel="noreferrer">Open Google security<ChevronRight /></a></div>}</DialogFrame>
}

function HelpDialog({ open, onOpenChange, onSubmit, busy, error }: { open: boolean; onOpenChange: (open: boolean) => void; onSubmit: (subject: string, message: string) => Promise<void>; busy: boolean; error: string }) {
  const [subject, setSubject] = useState(''); const [message, setMessage] = useState('')
  return <DialogFrame open={open} onOpenChange={(value) => { onOpenChange(value); if (!value) { setSubject(''); setMessage('') } }} eyebrow="Destiny support" title="Help & support" description="Find a quick answer or open a support request tied to your account."><div className="help-faq"><details><summary>Why is PAN required?<ChevronRight /></summary><p>PAN completes your property-ready identity check by matching your verified legal name and date of birth.</p></details><details><summary>Where do my vaults come from?<ChevronRight /></summary><p>Vaults are created only from verified land-record sources. Destiny does not treat a manually typed claim as ownership.</p></details><details><summary>Can a beneficiary inherit now?<ChevronRight /></summary><p>Not yet. The People tab currently saves your trusted circle; assigning enforceable succession rules is a later, separate step.</p></details></div><form className="dialog-form support-form" onSubmit={(event) => { event.preventDefault(); void onSubmit(subject, message) }}><h3>Still need help?</h3><div><Label htmlFor="support-subject">Subject</Label><Input id="support-subject" value={subject} onChange={(event) => setSubject(event.target.value)} minLength={3} maxLength={120} required placeholder="What do you need help with?" /></div><div><Label htmlFor="support-message">Message</Label><textarea id="support-message" value={message} onChange={(event) => setMessage(event.target.value)} minLength={10} maxLength={2000} required placeholder="Tell us what happened…" /></div>{error && <p className="form-error">{error}</p>}<Button type="submit" variant="destiny" disabled={busy}>{busy ? <LoaderCircle className="spin" /> : <Mail />}{busy ? 'Sending…' : 'Open support request'}</Button></form></DialogFrame>
}

declare const __APP_VERSION__: string
