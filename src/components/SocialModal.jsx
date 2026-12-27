import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Sparkles, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import SocialPlatformIcon, {
  TikTokIcon,
  buildFallbackSocialLinks,
  getPlatformMeta,
} from './SocialPlatformIcon';

export { TikTokIcon };

export default function SocialModal({ open, onClose, profile, socialLinks: socialLinksProp, loaded = false }) {
  const [copied, setCopied] = useState(false);
  const { t, tr } = useLanguage();

  const socialLinks = useMemo(() => {
    const source = loaded
      ? (Array.isArray(socialLinksProp) ? socialLinksProp : [])
      : (Array.isArray(socialLinksProp) && socialLinksProp.length > 0
          ? socialLinksProp
          : buildFallbackSocialLinks(profile));

    const seen = new Set();
    return source
      .filter((item) => item && item.isActive !== false && item.url)
      .slice()
      .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0))
      .filter((item) => {
        const key = `${String(item.platformKey || 'custom').trim().toLowerCase()}|${String(item.url || '').trim().toLowerCase().replace(/\/+$/, '')}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [socialLinksProp, profile, loaded]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(window.location.origin);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto surface-card rounded-2xl border border-subtle shadow-2xl flex flex-col relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 p-5 sm:p-6 border-b border-subtle surface-card">
          <div className="flex items-center gap-3 min-w-0">
            {profile?.photoUrl ? (
              <img
                src={profile.photoUrl}
                alt={profile.fullName || 'Faris Pratama Putra'}
                className="w-12 h-12 rounded-xl object-cover border border-[var(--border-accent)] shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-[var(--accent)] text-white font-extrabold text-base flex items-center justify-center shrink-0 shadow-md">
                FP
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="font-bold text-base sm:text-lg text-[var(--text-primary)] truncate">
                  {profile?.fullName || 'Faris Pratama Putra'}
                </h3>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" title="Online" />
              </div>
              <p className="text-xs text-accent truncate">
                {tr(profile?.role || 'Web UI/UX Developer · Machine Learning · IoT')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('socialModal.closeAria')}
            className="p-2 rounded-xl text-secondary hover:text-[var(--text-primary)] hover:bg-elevated transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-secondary font-medium">
              {t('socialModal.subtitle')}
            </p>
            <span className="chip-tag text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
              <Sparkles className="w-3 h-3 tone-amber-text" />
              <span>{t('socialModal.officialChannels')}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {socialLinks.map((item) => {
              const meta = getPlatformMeta(item.platformKey, item.url);
              const isMailto = String(item.url || '').toLowerCase().startsWith('mailto:');
              const displayLabel = item.label ? tr(item.label) : meta.name;
              const displayBadge = item.badge ? tr(item.badge) : tr(meta.defaultBadge);
              const displayDesc = item.description ? tr(item.description) : tr(meta.defaultDesc);
              const displayCta = item.ctaLabel ? tr(item.ctaLabel) : tr(meta.defaultCta);

              return (
                <a
                  key={item.id}
                  href={item.url}
                  target={isMailto ? undefined : '_blank'}
                  rel={isMailto ? undefined : 'noopener noreferrer'}
                  className="surface-card rounded-2xl p-4 border border-subtle hover:border-[var(--border-accent)] hover:bg-elevated/70 transition-all duration-200 flex flex-col justify-between group space-y-3 cursor-pointer shadow-sm hover:-translate-y-0.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-11 h-11 rounded-xl flex items-center justify-center transition-all group-hover:brightness-110 shrink-0 ${meta.toneClass}`}>
                        <SocialPlatformIcon
                          platformKey={item.platformKey}
                          url={item.url}
                          customIconUrl={item.customIconUrl}
                          className="w-5 h-5"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className="font-bold text-sm text-[var(--text-primary)] group-hover:text-accent transition-colors truncate">
                            {displayLabel}
                          </h4>
                        </div>
                        {item.handle && (
                          <p className="text-xs text-secondary truncate">{item.handle}</p>
                        )}
                      </div>
                    </div>
                    {displayBadge && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-elevated border border-subtle text-secondary shrink-0">
                        {displayBadge}
                      </span>
                    )}
                  </div>

                  {displayDesc && (
                    <p className="text-[11px] text-secondary line-clamp-2 leading-relaxed text-justify">
                      {displayDesc}
                    </p>
                  )}

                  <div className="pt-2 border-t border-subtle/60 flex items-center justify-between text-xs font-semibold text-accent">
                    <span className="group-hover:underline">{displayCta}</span>
                    <ExternalLink className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </div>
                </a>
              );
            })}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="sticky bottom-0 p-4 sm:p-5 border-t border-subtle surface-card flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleCopyUrl}
            className="inline-flex items-center gap-1.5 text-xs text-secondary hover:text-[var(--text-primary)] transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 tone-emerald-text" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? t('socialModal.copiedUrl') : t('socialModal.copyUrl')}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-subtle text-xs sm:text-sm font-semibold hover:bg-elevated transition-colors"
          >
            {t('socialModal.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
