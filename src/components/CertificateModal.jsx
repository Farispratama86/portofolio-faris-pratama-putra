import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Layers,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getCertificateCategoryStyle, getCertificateImages, getCertificateShareUrl } from '../data/portfolioData';
import { useLanguage } from '../context/LanguageContext';

export default function CertificateModal({ certificate, onClose, onNavigateToSection, onNotify }) {
  const { t, tr } = useLanguage();
  const [zoomed, setZoomed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [linkCopied, setLinkCopied] = useState(false);
  const pointerStartXRef = useRef(null);
  const dragMovedRef = useRef(false);
  const thumbRefs = useRef([]);

  const gallery = useMemo(() => getCertificateImages(certificate), [certificate]);
  const hasMultiple = gallery.length > 1;

  useEffect(() => {
    setZoomed(false);
    setActiveIndex(0);
    setLinkCopied(false);
  }, [certificate]);

  useEffect(() => {
    if (activeIndex >= gallery.length && gallery.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, gallery.length]);

  const goPrev = useCallback(() => {
    if (gallery.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + gallery.length) % gallery.length);
  }, [gallery.length]);

  const goNext = useCallback(() => {
    if (gallery.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % gallery.length);
  }, [gallery.length]);

  useEffect(() => {
    if (!hasMultiple) return;
    const el = thumbRefs.current[activeIndex];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [activeIndex, hasMultiple]);

  useEffect(() => {
    if (!certificate) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (zoomed) setZoomed(false);
        else onClose();
      } else if (hasMultiple && e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (hasMultiple && e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [certificate, zoomed, hasMultiple, goPrev, goNext, onClose]);

  if (!certificate) return null;

  const activeImage = gallery[activeIndex] || gallery[0] || null;
  const activeImageUrl = activeImage?.url || '';
  const activeImageLabel = activeImage?.label ? tr(activeImage.label) : '';
  const activeImageCaption = activeImage?.caption ? tr(activeImage.caption) : '';

  const handlePointerStart = (clientX) => {
    pointerStartXRef.current = clientX;
    dragMovedRef.current = false;
  };

  const handlePointerMove = (clientX) => {
    if (pointerStartXRef.current === null) return;
    if (Math.abs(clientX - pointerStartXRef.current) > 10) {
      dragMovedRef.current = true;
    }
  };

  const handlePointerEnd = (clientX) => {
    if (pointerStartXRef.current === null) return;
    const deltaX = clientX - pointerStartXRef.current;
    pointerStartXRef.current = null;
    if (hasMultiple && Math.abs(deltaX) > 45) {
      if (deltaX < 0) goNext();
      else goPrev();
    }
  };

  const handleImageClick = (e) => {
    e.stopPropagation();
    if (dragMovedRef.current) {
      dragMovedRef.current = false;
      return;
    }
    setZoomed(true);
  };

  const handleCopyShareLink = async () => {
    const shareUrl = getCertificateShareUrl(certificate);
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        if (onNotify) onNotify(t('certificateModal.linkCopyFailed'));
        return;
      }
    }
    setLinkCopied(true);
    if (onNotify) onNotify(t('certificateModal.linkCopiedToast'));
    window.setTimeout(() => setLinkCopied(false), 2400);
  };

  const handleScrollToCertificates = () => {
    onClose();
    if (onNavigateToSection) {
      onNavigateToSection('sertifikat');
    } else {
      const el = document.getElementById('sertifikat');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const rawTitle = tr(certificate.title || '');
  const displayTitle = rawTitle
    ? ((rawTitle.match(/"/g) || []).length % 2 !== 0 ? `${rawTitle}"` : rawTitle)
    : '';
  const displayCategory = tr(certificate.category || t('certificates.fallbackChip'));
  const displayIssueDate = certificate.issueDate ? tr(certificate.issueDate) : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto surface-card rounded-2xl border border-subtle shadow-2xl flex flex-col relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 p-5 sm:p-6 border-b border-subtle surface-card">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl tone-amber border flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${getCertificateCategoryStyle(certificate.category).badgeClass}`}>
                  {displayCategory}
                </span>
                {hasMultiple && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono-code font-semibold px-2 py-0.5 rounded-full bg-elevated border border-subtle text-[var(--text-primary)]">
                    <Layers className="w-3 h-3 text-accent" />
                    {t('certificates.attachmentsCount', { count: gallery.length })}
                  </span>
                )}
                {displayIssueDate && (
                  <span className="text-xs text-secondary flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-muted" />
                    {displayIssueDate}
                  </span>
                )}
              </div>
              <h2 className="text-base sm:text-xl font-bold leading-snug line-clamp-2">
                {displayTitle}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('certificateModal.closeAria')}
            className="p-2 rounded-xl text-secondary hover:text-[var(--text-primary)] hover:bg-elevated transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-5">
          {/* Certificate Carousel Viewer or Mockup */}
          <div className="space-y-3">
            <div
              className={`rounded-2xl overflow-hidden border border-subtle bg-[#0d0c0b] flex items-center justify-center relative group select-none ${
                hasMultiple ? 'touch-pan-y' : ''
              }`}
              onTouchStart={(e) => handlePointerStart(e.touches[0].clientX)}
              onTouchMove={(e) => handlePointerMove(e.touches[0].clientX)}
              onTouchEnd={(e) => {
                if (e.changedTouches && e.changedTouches[0]) {
                  handlePointerEnd(e.changedTouches[0].clientX);
                }
              }}
              onMouseDown={(e) => {
                if (e.button !== 0 || e.target.closest('button')) return;
                handlePointerStart(e.clientX);
              }}
              onMouseMove={(e) => handlePointerMove(e.clientX)}
              onMouseUp={(e) => handlePointerEnd(e.clientX)}
              onMouseLeave={() => {
                pointerStartXRef.current = null;
              }}
            >
              {activeImageUrl ? (
                <>
                  <img
                    key={activeImageUrl}
                    src={activeImageUrl}
                    alt={activeImageLabel ? `${displayTitle} — ${activeImageLabel}` : displayTitle}
                    draggable={false}
                    onClick={handleImageClick}
                    className="w-full max-h-[52vh] min-h-[220px] object-contain rounded-xl cursor-zoom-in transition-opacity duration-200"
                  />

                  {/* Counter & Label aktif */}
                  {(hasMultiple || activeImageLabel) && (
                    <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
                      {hasMultiple ? (
                        <span className="font-mono-code text-[11px] font-bold px-2.5 py-1 rounded-lg bg-black/80 text-[#EDE6D6] border border-white/20 backdrop-blur-sm">
                          {activeIndex + 1} / {gallery.length}
                        </span>
                      ) : <span />}

                      {activeImageLabel && (
                        <span className="font-mono-code text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-black/80 text-amber-300 border border-amber-400/30 backdrop-blur-sm max-w-[70%] truncate">
                          {activeImageLabel}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Tombol Prev / Next (hanya jika > 1 gambar) */}
                  {hasMultiple && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          goPrev();
                        }}
                        aria-label={t('certificateModal.prevSlide')}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/75 hover:bg-[var(--accent)] text-white border border-white/20 flex items-center justify-center transition-colors shadow-lg cursor-pointer"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          goNext();
                        }}
                        aria-label={t('certificateModal.nextSlide')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/75 hover:bg-[var(--accent)] text-white border border-white/20 flex items-center justify-center transition-colors shadow-lg cursor-pointer"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </>
                  )}

                  {/* Tombol ZOOM untuk gambar aktif */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setZoomed(true);
                    }}
                    aria-label="Zoom resolusi penuh"
                    className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/80 text-white border border-white/20 text-xs font-mono-code hover:bg-[var(--accent)] transition-colors cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>ZOOM</span>
                  </button>
                </>
              ) : (
                /* Ornate SVG Certificate Mockup when no photo is uploaded yet */
                <div className="w-full p-6 sm:p-10 text-center relative overflow-hidden bg-gradient-to-br from-[#14110f] via-[#1c1917] to-[#100f0e] border-4 border-double border-amber-500/30 rounded-xl">
                  <div className="absolute top-3 left-3 w-8 h-8 border-t-2 border-l-2 border-amber-400/50" />
                  <div className="absolute top-3 right-3 w-8 h-8 border-t-2 border-r-2 border-amber-400/50" />
                  <div className="absolute bottom-3 left-3 w-8 h-8 border-b-2 border-l-2 border-amber-400/50" />
                  <div className="absolute bottom-3 right-3 w-8 h-8 border-b-2 border-r-2 border-amber-400/50" />

                  <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-amber-500/10 border-2 border-amber-400/50 text-amber-400 mb-3 shadow-lg">
                    <Award className="w-7 h-7" />
                  </div>

                  <p className="text-xs font-bold tracking-widest text-amber-400/90 uppercase mb-1 flex items-center justify-center gap-1.5 font-mono-code">
                    <Sparkles className="w-3.5 h-3.5" />
                    {t('certificateModal.officialTitle')}
                    <Sparkles className="w-3.5 h-3.5" />
                  </p>

                  <h3 className="text-lg sm:text-2xl font-extrabold text-[#EDE6D6] max-w-xl mx-auto mb-2 leading-snug">
                    {displayTitle}
                  </h3>

                  <p className="text-xs text-[#C2B8A7] max-w-md mx-auto mb-4">
                    {t('certificateModal.awardedPrefix')}{' '}
                    <strong className="text-amber-300 font-semibold">{certificate.issuer}</strong>
                  </p>

                  <div className="inline-flex flex-wrap items-center justify-center gap-3 text-xs bg-black/40 px-4 py-2 rounded-xl border border-[#302A26] text-[#EDE6D6]">
                    <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {t('certificateModal.verified')}
                    </span>
                    <span>·</span>
                    <span>{t('certificateModal.issuerPrefix')} {certificate.issuer}</span>
                    {displayIssueDate && (
                      <>
                        <span>·</span>
                        <span>{t('certificateModal.periodPrefix')} {displayIssueDate}</span>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Caption opsional slide aktif */}
            {activeImageCaption && (
              <p className="text-xs text-secondary text-center italic px-2">
                {activeImageCaption}
              </p>
            )}

            {/* Indikator Dots + Strip Thumbnail (hanya jika > 1 gambar) */}
            {hasMultiple && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-center gap-1.5" role="tablist" aria-label="Slide indikator">
                  {gallery.map((img, idx) => {
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={`${img.url}-${idx}`}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={img.label ? tr(img.label) : t('certificateModal.defaultSlideLabel', { index: idx + 1 })}
                        onClick={() => setActiveIndex(idx)}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          isActive
                            ? 'w-6 bg-[var(--accent)]'
                            : 'w-2 bg-[var(--border-subtle)] hover:bg-secondary'
                        }`}
                      />
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-1.5 px-0.5">
                  {gallery.map((img, idx) => {
                    const isActive = idx === activeIndex;
                    const shortLabel = img.label
                      ? tr(img.label)
                      : t('certificateModal.defaultSlideLabel', { index: idx + 1 });
                    return (
                      <button
                        key={`thumb-${img.url}-${idx}`}
                        ref={(el) => {
                          thumbRefs.current[idx] = el;
                        }}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        className={`group/thumb shrink-0 rounded-lg overflow-hidden border-2 transition-all bg-[#0d0c0b] text-left cursor-pointer w-24 sm:w-28 ${
                          isActive
                            ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/35'
                            : 'border-[var(--border-subtle)] opacity-70 hover:opacity-100 hover:border-secondary'
                        }`}
                        title={shortLabel}
                      >
                        <div className="aspect-[16/10] w-full flex items-center justify-center p-1 relative">
                          <img
                            src={img.url}
                            alt={shortLabel}
                            className="w-full h-full object-contain rounded-sm"
                          />
                          <span className="absolute top-1 left-1 font-mono-code text-[9px] font-bold px-1 py-0.5 rounded bg-black/80 text-white leading-none">
                            {idx + 1}
                          </span>
                        </div>
                        <div className={`px-1.5 py-1 text-[10px] font-mono-code truncate border-t ${
                          isActive
                            ? 'bg-[var(--accent)]/15 text-[var(--text-primary)] border-[var(--accent)]/30 font-semibold'
                            : 'bg-elevated/80 text-secondary border-[var(--border-subtle)]'
                        }`}>
                          {shortLabel}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Metadata Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-elevated border border-subtle flex items-start gap-2.5">
              <Building2 className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <div>
                <span className="text-muted block text-[11px] font-mono-code">{t('certificateModal.issuerLabel')}</span>
                <span className="font-semibold text-sm">{certificate.issuer}</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-elevated border border-subtle flex items-start gap-2.5">
              <Calendar className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <span className="text-muted block text-[11px] font-mono-code">{t('certificateModal.issueDateLabel')}</span>
                <span className="font-semibold text-sm">{displayIssueDate || t('certificateModal.recordedFallback')}</span>
              </div>
            </div>
          </div>

          {/* Description */}
          {certificate.description && (
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-accent font-mono-code">{t('certificateModal.descriptionLabel')}</h4>
              <p className="text-sm text-secondary leading-relaxed bg-elevated/60 p-4 rounded-xl border border-subtle text-justify">
                {tr(certificate.description)}
              </p>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="sticky bottom-0 p-4 sm:p-5 border-t border-subtle surface-card flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleScrollToCertificates}
            className="text-xs text-accent hover:underline font-semibold inline-flex items-center gap-1"
          >
            <span>{t('certificateModal.goToSection')} &darr;</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyShareLink}
              title={getCertificateShareUrl(certificate)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                linkCopied
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                  : 'border-subtle hover:border-[var(--border-accent)] hover:text-accent'
              }`}
            >
              {linkCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{linkCopied ? t('certificateModal.linkCopied') : t('certificateModal.copyLink')}</span>
            </button>
            {certificate.credentialUrl && (
              <a
                href={certificate.credentialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-strong)] text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                <span>{t('certificateModal.verifyCredential')}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-subtle text-xs sm:text-sm font-semibold hover:bg-elevated transition-colors"
            >
              {t('certificateModal.close')}
            </button>
          </div>
        </div>
      </div>

      {/* Full-Resolution Zoom Lightbox (selalu memperbesar slide aktif) */}
      {zoomed && activeImageUrl && (
        <div
          className="fixed inset-0 z-[60] bg-black/95 flex items-center justify-center p-4 cursor-zoom-out select-none"
          onClick={(e) => {
            e.stopPropagation();
            if (dragMovedRef.current) {
              dragMovedRef.current = false;
              return;
            }
            setZoomed(false);
          }}
          onTouchStart={(e) => handlePointerStart(e.touches[0].clientX)}
          onTouchMove={(e) => handlePointerMove(e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (e.changedTouches && e.changedTouches[0]) {
              handlePointerEnd(e.changedTouches[0].clientX);
            }
          }}
        >
          <div className="fixed top-4 left-4 right-4 flex items-center justify-between gap-2 pointer-events-none z-10">
            <div className="flex items-center gap-2">
              {hasMultiple && (
                <span className="font-mono-code text-xs font-bold px-3 py-1.5 rounded-xl bg-black/80 text-white border border-white/20">
                  {activeIndex + 1} / {gallery.length}
                </span>
              )}
              {activeImageLabel && (
                <span className="font-mono-code text-xs font-semibold px-3 py-1.5 rounded-xl bg-black/80 text-amber-300 border border-amber-400/30 truncate max-w-[50vw]">
                  {activeImageLabel}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomed(false);
              }}
              aria-label="Tutup zoom"
              className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-[var(--accent)] text-white text-xs font-mono-code border border-white/20 cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
              <span>EXIT ZOOM</span>
            </button>
          </div>

          {hasMultiple && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
                aria-label={t('certificateModal.prevSlide')}
                className="fixed left-3 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-[var(--accent)] text-white border border-white/20 flex items-center justify-center z-10 cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                aria-label={t('certificateModal.nextSlide')}
                className="fixed right-3 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-[var(--accent)] text-white border border-white/20 flex items-center justify-center z-10 cursor-pointer"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <img
            src={activeImageUrl}
            alt={activeImageLabel ? `${displayTitle} — ${activeImageLabel}` : displayTitle}
            draggable={false}
            className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
