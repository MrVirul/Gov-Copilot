(() => {
  'use strict';

  const bootstrapEl = document.getElementById('app-bootstrap');
  if (!bootstrapEl) return;

  const BOOTSTRAP = JSON.parse(bootstrapEl.textContent || '{}');
  const COPY = BOOTSTRAP.copy || {};
  const LOCAL = BOOTSTRAP.local || {};
  const PRESETS = BOOTSTRAP.presets || [];
  const LANGUAGE_OPTIONS = BOOTSTRAP.langOptions || [];
  const SLIDES = BOOTSTRAP.slides || [];
  const DEFAULT_SUGGESTIONS = BOOTSTRAP.defaultSuggestions || {};
  const ICONS = BOOTSTRAP.icons || {};
  const IMPORTANT_LINKS = BOOTSTRAP.importantLinks || [];

  const byId = (id) => document.getElementById(id);
  const OOD_CONFIDENCE_THRESHOLD = 0.6;
  const TOAST_DURATION_MS = 5500;
  const SLIDE_INTERVAL_MS = 5500;
  const MAX_FILE_BYTES = 10 * 1024 * 1024;
  const MAX_IMAGE_DIMENSION = 1280;
  const COMPRESS_THRESHOLD_BYTES = 180 * 1024;

  let language = BOOTSTRAP.lang || 'en';
  if (!COPY[language]) language = 'en';
  let languageRef = language;
  document.documentElement.lang = language;

  // ---------------------------------------------------------------------------
  // Session state (mirrors the former React state machine)
  // ---------------------------------------------------------------------------
  let uploadedForm = null;
  let activePresetId = null;
  let analysis = null;
  let isAnalyzing = false;
  let verifications = {};
  let unmatchedAlert = null;
  let verifyingTargetId = null;
  let isValidatingOodForm = false;
  let oodValidatingTargetId = null;
  let oodWarning = null;
  let isChecklistOpen = false;
  let isHelperOpen = false;
  let helperMessages = [];
  let helperInput = '';
  let helperSending = false;
  let helperListening = false;
  let helperSpeakingId = null;
  let helperIdCounter = 0;
  let helperRequestSeq = 0;
  let helperSpeechSeq = 0;
  let recognitionRef = null;
  let completedForm = null;
  let completedFormReview = null;
  let toasts = [];
  let sessionGeneration = 0;
  let sessionAbortController = new AbortController();

  let progressStage = 0;
  let progressTimerId = null;
  let isDraggingUpload = false;
  let isDraggingGeneral = false;
  let pendingRowId;
  let step2SearchQuery = '';
  let step2Speaking = false;
  let step2SpeechSeq = 0;
  let checklistCopied = false;
  let checklistCopiedTimer = null;

  // ---------------------------------------------------------------------------
  // Copy / formatting helpers
  // ---------------------------------------------------------------------------
  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => {
      switch (ch) {
        case '&': return '&amp;';
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '"': return '&quot;';
        default: return '&#39;';
      }
    });
  }
  const escAttr = esc;

  function icon(name, cls, strokeWidth) {
    const paths = ICONS[name] || ICONS.circle || '';
    const klass = cls || 'w-4 h-4';
    const sw = strokeWidth == null ? 2 : strokeWidth;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" class="${klass}" aria-hidden="true">${paths}</svg>`;
  }

  function fmt(template, vars) {
    return String(template ?? '').replace(/\{(\w+)\}/g, (_, key) =>
      String(vars && Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : '')
    );
  }

  function currentCopy() {
    return COPY[language] || COPY.en || {};
  }

  function currentLocal() {
    return LOCAL[language] || LOCAL.en || {};
  }

  function getLangMeta(lang) {
    return LANGUAGE_OPTIONS.find((l) => l.code === lang) || LANGUAGE_OPTIONS[0] || { speechLang: 'en-LK' };
  }

  function localizedPreset(preset) {
    const loc = (preset.localized && (preset.localized[language] || preset.localized.en)) || {};
    return {
      title: loc.title || preset.title || '',
      department: loc.department || preset.department || '',
      shortDescription: loc.shortDescription || preset.shortDescription || '',
    };
  }

  function getActivePreset() {
    return activePresetId ? PRESETS.find((p) => p.id === activePresetId) || null : null;
  }

  // ---------------------------------------------------------------------------
  // File encoding and in-browser sample documents (ported from sample-docs.ts)
  // ---------------------------------------------------------------------------
  async function compressImageDataUrl(dataUrl, originalSize) {
    if (typeof document === 'undefined' || originalSize <= COMPRESS_THRESHOLD_BYTES) {
      return null;
    }

    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(img.width, img.height));
          const width = Math.max(1, Math.round(img.width * scale));
          const height = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.82);
          resolve(compressed.length < dataUrl.length ? { dataUrl: compressed, mimeType: 'image/jpeg' } : null);
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    });
  }

  async function encodeUploadedFile(file) {
    if (file.size === 0) {
      throw new Error('The selected file is empty. Please choose another file.');
    }
    if (file.size > MAX_FILE_BYTES) {
      throw new Error('File is larger than 10 MB. Please upload a smaller image or PDF.');
    }
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      throw new Error('Please upload a JPG, PNG, WebP image, or PDF document.');
    }

    const rawDataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (!result.includes(',')) {
          reject(new Error('Could not read file contents.'));
          return;
        }
        resolve(result);
      };
      reader.onerror = () => reject(new Error('Failed to read the selected file.'));
      reader.readAsDataURL(file);
    });

    let finalDataUrl = rawDataUrl;
    let finalMimeType = file.type;

    if (file.type.startsWith('image/')) {
      const compressed = await compressImageDataUrl(rawDataUrl, file.size);
      if (compressed) {
        finalDataUrl = compressed.dataUrl;
        finalMimeType = compressed.mimeType;
      }
    }

    const commaIndex = finalDataUrl.indexOf(',');
    const base64Data = finalDataUrl.slice(commaIndex + 1);

    return {
      base64Data,
      mimeType: finalMimeType,
      fileName: file.name,
      previewUrl: finalMimeType.startsWith('image/') ? finalDataUrl : '',
    };
  }

  function generateSampleDocumentImage(kind) {
    const canvas = document.createElement('canvas');
    canvas.width = 760;
    canvas.height = 520;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas not supported in this browser.');
    }

    if (kind === 'ceb-bill') {
      ctx.fillStyle = '#FFFDF7';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#7C1D1D';
      ctx.fillRect(0, 0, canvas.width, 82);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('CEYLON ELECTRICITY BOARD (CEB)', 32, 42);
      ctx.font = '15px sans-serif';
      ctx.fillText('MONTHLY ELECTRICITY STATEMENT — WESTERN PROVINCE SOUTH', 32, 66);

      ctx.fillStyle = '#1E293B';
      ctx.font = 'bold 17px monospace';
      ctx.fillText('ACCOUNT NO: 0419-8824-11', 32, 128);
      ctx.fillText('BILLING MONTH: NOVEMBER 2026', 420, 128);

      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(32, 148);
      ctx.lineTo(728, 148);
      ctx.stroke();

      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('CONSUMER NAME & PREMISES ADDRESS:', 32, 186);
      ctx.font = '18px sans-serif';
      ctx.fillText('K. M. PRADEEP SENANAYAKE', 32, 220);
      ctx.fillText('No. 42/B, Temple Road, Maharagama', 32, 250);
      ctx.fillText('Colombo District — GN Division 528A', 32, 280);

      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(32, 315, 696, 110);
      ctx.fillStyle = '#0F172A';
      ctx.font = '16px monospace';
      ctx.fillText('PREVIOUS READING : 14,220 kWh', 52, 352);
      ctx.fillText('CURRENT READING  : 14,348 kWh (128 Units)', 52, 382);
      ctx.font = 'bold 18px monospace';
      ctx.fillText('TOTAL AMOUNT DUE : LKR 4,890.00   |   PAID ON TIME', 52, 412);

      ctx.fillStyle = '#64748B';
      ctx.font = '13px sans-serif';
      ctx.fillText('Sample utility statement generated in-browser for Gov-Copilot testing.', 32, 488);

      const dataUrl = canvas.toDataURL('image/png');
      return {
        base64Data: dataUrl.split(',')[1],
        mimeType: 'image/png',
        fileName: 'sample-ceb-utility-bill.png',
        previewUrl: dataUrl,
      };
    }

    if (kind === 'studio-receipt') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = '#0F2942';
      ctx.lineWidth = 3;
      ctx.strokeRect(20, 20, 720, 480);

      ctx.fillStyle = '#0F2942';
      ctx.fillRect(20, 20, 720, 76);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('AUTHORISED PHOTO STUDIO ACKNOWLEDGEMENT SLIP', 44, 56);
      ctx.font = '14px sans-serif';
      ctx.fillText('ICAO Compliant Digital Photograph — Dept. of Immigration / DRP Online Upload', 44, 80);

      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(48, 126, 150, 190);
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.arc(123, 192, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(123, 290, 56, Math.PI, 0);
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('STUDIO REG NO : LK-DIE-4082', 230, 152);
      ctx.fillText('RECEIPT REF   : 2026-11-904821-CM', 230, 186);
      ctx.font = '17px sans-serif';
      ctx.fillText('Applicant NIC : 199524801234', 230, 224);
      ctx.fillText('Captured Date : 2026-12-02 (Valid 6 Months)', 230, 256);
      ctx.fillText('Background    : Plain White / ICAO Passed', 230, 288);

      ctx.fillStyle = '#0F172A';
      for (let x = 230; x < 680; x += 6) {
        const w = (x * 7) % 4 === 0 ? 3 : 1.5;
        ctx.fillRect(x, 336, w, 58);
      }
      ctx.font = '14px monospace';
      ctx.fillText('*202611904821CM-ICAO-VERIFIED*', 320, 416);

      ctx.fillStyle = '#15803D';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText('OFFICIAL STUDIO SEAL: LANKA DIGITAL PHOTO STUDIO — COLOMBO 07', 48, 466);

      const dataUrl = canvas.toDataURL('image/png');
      return {
        base64Data: dataUrl.split(',')[1],
        mimeType: 'image/png',
        fileName: 'sample-icao-studio-receipt.png',
        previewUrl: dataUrl,
      };
    }

    // Intentionally blurry / faded sample birth certificate
    ctx.fillStyle = '#F5F0E1';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.filter = 'blur(3.6px)';
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 24px serif';
    ctx.fillText('CERTIFICATE OF BIRTH — SRI LANKA', 150, 74);
    ctx.font = '16px serif';
    ctx.fillText('Registration Division: Colombo North', 64, 140);
    ctx.fillText('Date & Place of Birth: 14 / 08 / 1995  —  General Hospital', 64, 182);
    ctx.fillText('Name: K. M. Pradeep Senanayake', 64, 224);
    ctx.fillText('Father Name: K. M. Bandula Senanayake', 64, 266);
    ctx.fillText('Mother Name: R. D. Kusuma Perera', 64, 308);
    ctx.fillText('Registrar Signature: [Faded / Partially Cropped]', 64, 384);
    ctx.strokeStyle = '#94A3B8';
    ctx.strokeRect(36, 34, 688, 440);
    ctx.filter = 'none';

    const grad = ctx.createRadialGradient(580, 390, 20, 580, 390, 220);
    grad.addColorStop(0, 'rgba(255,255,255,0.92)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/png');
    return {
      base64Data: dataUrl.split(',')[1],
      mimeType: 'image/png',
      fileName: 'sample-blurry-birth-certificate.png',
      previewUrl: dataUrl,
    };
  }

  // ---------------------------------------------------------------------------
  // Markdown rendering for the helper drawer (safe, escaped, external links only)
  // ---------------------------------------------------------------------------
  const MARKDOWN_LINK_SPLIT = /(\[[^\]]+\]\([^)]+\))/g;
  const AUTO_LINK_PATTERN =
    /(https?:\/\/[^\s<>()[\]*]+|\b(?:[a-z0-9-]+\.)*gov\.lk(?:\/[^\s<>()[\]*]*)?|\bwww\.[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s<>()[\]*]*)?)/gi;

  function linkifyMarkdown(text) {
    return String(text ?? '')
      .split(MARKDOWN_LINK_SPLIT)
      .map((segment, idx) => {
        if (idx % 2 === 1) return segment;
        return segment.replace(AUTO_LINK_PATTERN, (rawMatch) => {
          const match = rawMatch.replace(/[.,;:!?]+$/, '');
          const trailing = rawMatch.slice(match.length);
          const href = /^https?:\/\//i.test(match) ? match : `https://${match}`;
          return `[${match}](${href})${trailing}`;
        });
      })
      .join('');
  }

  function getSafeExternalHref(href) {
    if (!href) return null;
    try {
      const parsed = new URL(href);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.toString();
      }
      return null;
    } catch {
      return null;
    }
  }

  function renderInlineMarkdown(raw) {
    const tokens = [];
    const stash = (html) => {
      const idx = tokens.length;
      tokens.push(html);
      return `\uE000${idx}\uE001`;
    };

    let text = String(raw ?? '');

    // Extract inline code first.
    text = text.replace(/`([^`]+)`/g, (_, code) => stash(`<code class="rounded bg-surface-sunken px-1 py-0.5 font-mono text-[12px]">${esc(code)}</code>`));

    // Extract markdown links.
    text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
      const safeHref = getSafeExternalHref(href.trim());
      const labelHtml = renderInlineMarkdown(label);
      if (!safeHref) return stash(`<span>${labelHtml}</span>`);
      return stash(
        `<a href="${escAttr(safeHref)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-baseline gap-0.5 font-medium text-[#015989] underline decoration-[#0178ba]/60 underline-offset-2 hover:text-[#0178ba] break-words"><span>${labelHtml}</span>${icon('external-link', 'inline w-3 h-3 shrink-0 self-center opacity-75')}</a>`
      );
    });

    let html = esc(text);
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-ink">$1</strong>');
    html = html.replace(/__([^_]+)__/g, '<strong class="font-semibold text-ink">$1</strong>');
    html = html.replace(/(^|[^\w*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
    html = html.replace(/(^|[^\w_])_([^_\n]+)_(?![\w_])/g, '$1<em>$2</em>');

    return html.replace(/\uE000(\d+)\uE001/g, (_, idx) => tokens[Number(idx)] || '');
  }

  function renderMarkdown(raw) {
    const linked = linkifyMarkdown(raw);
    const lines = String(linked).replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let i = 0;

    const isBlockStart = (line) =>
      /^\s*$/.test(line) ||
      /^\s*```/.test(line) ||
      /^\s{0,3}#{1,6}\s+/.test(line) ||
      /^\s{0,3}>\s?/.test(line) ||
      /^\s*[-*+]\s+/.test(line) ||
      /^\s*\d+[.)]\s+/.test(line) ||
      /^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line);

    while (i < lines.length) {
      const line = lines[i];

      if (/^\s*$/.test(line)) {
        i += 1;
        continue;
      }

      if (/^\s*```/.test(line)) {
        const codeLines = [];
        i += 1;
        while (i < lines.length && !/^\s*```/.test(lines[i])) {
          codeLines.push(lines[i]);
          i += 1;
        }
        if (i < lines.length) i += 1;
        out.push(`<pre class="my-3 overflow-x-auto rounded-lg bg-surface-sunken p-3 text-xs"><code>${esc(codeLines.join('\n'))}</code></pre>`);
        continue;
      }

      const heading = line.match(/^\s{0,3}(#{1,6})\s+(.*)$/);
      if (heading) {
        const level = Math.min(6, heading[1].length);
        out.push(`<h${level} class="mb-2 mt-3 font-semibold leading-7 text-ink">${renderInlineMarkdown(heading[2].replace(/\s+#+\s*$/, ''))}</h${level}>`);
        i += 1;
        continue;
      }

      if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) {
        out.push('<hr class="my-3 border-border-subtle">');
        i += 1;
        continue;
      }

      if (/^\s{0,3}>\s?/.test(line)) {
        const quoteLines = [];
        while (i < lines.length && /^\s{0,3}>\s?/.test(lines[i])) {
          quoteLines.push(lines[i].replace(/^\s{0,3}>\s?/, ''));
          i += 1;
        }
        out.push(`<blockquote class="my-3 border-l-2 border-border-strong pl-3 italic leading-7">${renderInlineMarkdown(quoteLines.join('\n'))}</blockquote>`);
        continue;
      }

      if (/^\s*[-*+]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\s*[-*+]\s+/, ''));
          i += 1;
        }
        out.push(`<ul class="my-3 list-disc pl-5 space-y-2 marker:text-[#0178ba]">${items.map((item) => `<li class="leading-7 pl-0.5">${renderInlineMarkdown(item)}</li>`).join('')}</ul>`);
        continue;
      }

      if (/^\s*\d+[.)]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ''));
          i += 1;
        }
        out.push(`<ol class="my-3 list-decimal pl-5 space-y-2 marker:text-[#0178ba]">${items.map((item) => `<li class="leading-7 pl-0.5">${renderInlineMarkdown(item)}</li>`).join('')}</ol>`);
        continue;
      }

      const paragraphLines = [line];
      i += 1;
      while (i < lines.length && !isBlockStart(lines[i])) {
        paragraphLines.push(lines[i]);
        i += 1;
      }
      out.push(`<p class="mb-3 last:mb-0 leading-7">${renderInlineMarkdown(paragraphLines.join('\n'))}</p>`);
    }

    return out.join('');
  }

  // ---------------------------------------------------------------------------
  // Toasts
  // ---------------------------------------------------------------------------
  const TOAST_TONES = {
    error: { icon: 'alert-circle', iconColor: 'text-status-wrong', iconBg: 'bg-rose-50', border: 'border-rose-200', bar: 'bg-status-wrong' },
    success: { icon: 'check-circle-2', iconColor: 'text-status-verified', iconBg: 'bg-emerald-50', border: 'border-emerald-200', bar: 'bg-status-verified' },
    info: { icon: 'info', iconColor: 'text-brand', iconBg: 'bg-slate-100', border: 'border-border-strong', bar: 'bg-brand' },
  };

  function pushToast(type, title, message) {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    toasts = [...toasts.slice(-2), { id, type, title, message }];
    renderToasts();
    setTimeout(() => {
      toasts = toasts.filter((t) => t.id !== id);
      renderToasts();
    }, TOAST_DURATION_MS);
  }

  function dismissToast(id) {
    toasts = toasts.filter((t) => t.id !== id);
    renderToasts();
  }

  function renderToasts() {
    const stack = byId('toast-stack');
    if (!stack) return;
    const copy = currentCopy();
    stack.innerHTML = toasts.map((toast) => {
      const tone = TOAST_TONES[toast.type] || TOAST_TONES.info;
      return `<div role="${toast.type === 'error' ? 'alert' : 'status'}" class="pointer-events-auto relative overflow-hidden flex items-start gap-3 p-4 rounded-[3px] border bg-white shadow-elevated ${tone.border}">
        <span class="flex items-center justify-center w-8 h-8 rounded-[3px] shrink-0 ${tone.iconBg}">${icon(tone.icon, `w-4.5 h-4.5 ${tone.iconColor}`)}</span>
        <div class="min-w-0 flex-1">
          <p class="text-sm font-semibold text-ink">${esc(toast.title)}</p>
          <p class="text-xs text-ink-muted mt-0.5 leading-relaxed">${esc(toast.message)}</p>
        </div>
        <button type="button" data-toast-dismiss="${escAttr(toast.id)}" aria-label="${escAttr(copy.dismissLabel || 'Dismiss notification')}" class="flex items-center justify-center w-11 h-11 -mr-2 -mt-2 text-ink-subtle hover:text-ink hover:bg-surface-sunken rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">${icon('x', 'w-4 h-4')}</button>
        <span aria-hidden="true" class="gc-toast-progress absolute left-0 bottom-0 h-0.5 w-full origin-left ${tone.bar} opacity-70"></span>
      </div>`;
    }).join('');
  }

  // ---------------------------------------------------------------------------
  // Focus trap + Escape / Tab handling for overlays
  // ---------------------------------------------------------------------------
  const FOCUSABLE =
    'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
  let trapKey = null;
  let trapReturnFocus = null;

  function currentTrapKey() {
    if (oodWarning) return 'ood';
    if (isChecklistOpen && analysis) return 'checklist';
    if (isHelperOpen) return 'helper';
    return null;
  }

  function getTrapContainer(key) {
    if (key === 'ood') return byId('ood-modal');
    if (key === 'checklist') {
      const root = byId('checklist-modal-root');
      return root ? root.firstElementChild : null;
    }
    if (key === 'helper') return byId('helper-panel');
    return null;
  }

  function getFocusable(container) {
    if (!container) return [];
    return Array.from(container.querySelectorAll(FOCUSABLE)).filter(
      (el) => el.offsetParent !== null || el === document.activeElement
    );
  }

  function focusFirstIn(container) {
    if (!container) return;
    const items = getFocusable(container);
    const target = items[0] || container;
    if (target && typeof target.focus === 'function') target.focus();
  }

  function syncFocusTrap() {
    const key = currentTrapKey();
    if (key !== trapKey) {
      if (!key) {
        const prev = trapReturnFocus;
        trapKey = null;
        trapReturnFocus = null;
        if (prev && document.contains(prev) && typeof prev.focus === 'function') prev.focus();
        return;
      }
      if (!trapKey) trapReturnFocus = document.activeElement;
      trapKey = key;
      const expected = key;
      requestAnimationFrame(() => {
        if (trapKey !== expected) return;
        const container = getTrapContainer(expected);
        if (container && !container.contains(document.activeElement)) focusFirstIn(container);
      });
      return;
    }
    if (key) {
      const container = getTrapContainer(key);
      if (container && !container.contains(document.activeElement)) focusFirstIn(container);
    }
  }

  function onGlobalKeydown(e) {
    if (e.key === 'Escape') {
      if (oodWarning) {
        e.preventDefault();
        e.stopPropagation();
        handleOodUploadGovernmentDoc();
        return;
      }
      if (isChecklistOpen && analysis) {
        e.preventDefault();
        e.stopPropagation();
        closeChecklistModal();
        return;
      }
      if (isHelperOpen) {
        e.preventDefault();
        e.stopPropagation();
        handleCloseHelperDrawer();
        return;
      }
      if (toasts.length > 0) {
        e.preventDefault();
        dismissToast(toasts[toasts.length - 1].id);
        return;
      }
    }

    if (e.key === 'Tab') {
      const key = currentTrapKey();
      if (!key) return;
      const container = getTrapContainer(key);
      if (!container) return;
      const items = getFocusable(container);
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement;
      if (e.shiftKey && (current === first || !container.contains(current))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (current === last || !container.contains(current))) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // API orchestration
  // ---------------------------------------------------------------------------
  async function runFormAnalysis(opts) {
    const gen = sessionGeneration;
    const signal = sessionAbortController.signal;
    progressStage = 0;
    isAnalyzing = true;
    renderStep1();

    try {
      const res = await fetch('/api/analyze-form', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({
          language: opts.lang,
          presetId: opts.presetId,
          fileData: opts.file ? opts.file.base64Data : undefined,
          mimeType: opts.file ? opts.file.mimeType : undefined,
          fileName: opts.file ? opts.file.fileName : undefined,
        }),
      });

      const data = await res.json();
      if (gen !== sessionGeneration) return;
      if (!res.ok || !data.formTitle) {
        throw new Error(data.error || 'Could not analyze the form right now. Please try again.');
      }

      analysis = data;
      verifications = {};
      unmatchedAlert = null;
      helperMessages = [];
      step2SearchQuery = '';
      stopStep2Speech();

      pushToast(
        'success',
        (COPY[opts.lang] || COPY.en || {}).toastFormReady,
        fmt((COPY[opts.lang] || COPY.en || {}).toastFormReadyMsg, {
          title: data.formTitle,
          n: (data.requiredDocuments || []).length,
        })
      );

      renderStep2();
      renderLayout();
      renderStep3();
      renderHelper();
      renderChecklistModal();
    } catch (err) {
      if (signal.aborted || gen !== sessionGeneration) return;
      const copyAtStart = COPY[opts.lang] || COPY.en || {};
      pushToast(
        'error',
        copyAtStart.toastAnalysisFailed,
        err instanceof Error ? err.message : 'Unexpected error occurred.'
      );
    } finally {
      if (gen === sessionGeneration) {
        isAnalyzing = false;
        renderStep1();
      }
    }
  }

  async function runOodValidation(file, mode, lang) {
    const signal = sessionAbortController.signal;
    const res = await fetch('/api/validate-ood', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        fileData: file.base64Data,
        mimeType: file.mimeType,
        fileName: file.fileName,
        mode,
        language: lang || language,
      }),
    });

    const data = await res.json();
    if (!res.ok || typeof data.isAllowed !== 'boolean') {
      throw new Error(data.error || 'Could not verify document relevance right now. Please try again.');
    }
    return data;
  }

  async function validateAndAnalyzeUploadedForm(file) {
    const gen = sessionGeneration;
    activePresetId = null;
    isValidatingOodForm = true;
    renderStep1();

    let oodResult = null;
    try {
      oodResult = await runOodValidation(file, 'GOV_FORM', languageRef.current);
    } catch (err) {
      if (gen !== sessionGeneration) return;
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('rate limit') || msg.includes('429')) {
        await runFormAnalysis({ lang: languageRef.current, file });
        return;
      }
      pushToast(
        'error',
        'Document validation failed',
        msg || 'Network error while verifying document relevance. Please try again.'
      );
      return;
    } finally {
      if (gen === sessionGeneration) {
        isValidatingOodForm = false;
        renderStep1();
      }
    }

    if (gen !== sessionGeneration) return;
    if (oodResult.isAllowed && oodResult.confidence >= OOD_CONFIDENCE_THRESHOLD) {
      await runFormAnalysis({ lang: languageRef.current, file });
    } else {
      oodWarning = { result: oodResult, mode: 'GOV_FORM', file };
      renderOodModal();
      syncFocusTrap();
    }
  }

  async function handleAnalyzePreset(preset) {
    activePresetId = preset.id;
    uploadedForm = null;
    await runFormAnalysis({ lang: language, presetId: preset.id });
  }

  function handleSelectFormFile(file) {
    uploadedForm = file;
    if (file) {
      void validateAndAnalyzeUploadedForm(file);
    } else {
      renderStep1();
    }
  }

  async function handleAnalyzeUploaded() {
    if (!uploadedForm) return;
    await validateAndAnalyzeUploadedForm(uploadedForm);
  }

  function handleSwitchForm() {
    sessionGeneration += 1;
    sessionAbortController.abort();
    sessionAbortController = new AbortController();

    stopProgressTimer();
    progressStage = 0;
    stopStep2Speech();
    stopHelperSpeech();
    analysis = null;
    isAnalyzing = false;
    activePresetId = null;
    uploadedForm = null;
    verifications = {};
    unmatchedAlert = null;
    verifyingTargetId = null;
    isValidatingOodForm = false;
    oodValidatingTargetId = null;
    oodWarning = null;
    helperMessages = [];
    helperInput = '';
    helperSending = false;
    helperListening = false;
    helperSpeakingId = null;
    helperIdCounter = 0;
    helperRequestSeq += 1;
    completedForm = null;
    completedFormReview = null;
    isChecklistOpen = false;
    step2SearchQuery = '';
    pendingRowId = undefined;
    isDraggingGeneral = false;
    isDraggingUpload = false;

    renderOodModal();
    renderChecklistModal();
    renderStep2();
    renderStep3();
    renderStep1();
    renderLayout();
    renderHelper();
    syncFocusTrap();
  }

  async function executeVerifyFile(file, targetRequirementId) {
    if (!analysis) return;
    const gen = sessionGeneration;
    const signal = sessionAbortController.signal;
    const analysisAtStart = analysis;
    const copyAtStart = currentCopy();
    const verifyLanguage = language;
    verifyingTargetId = targetRequirementId == null ? '__auto__' : targetRequirementId;
    unmatchedAlert = null;
    renderStep3();
    renderHelper();

    try {
      const previousVerifiedDocs = Object.entries(verifications)
        .filter(([reqId, v]) =>
          reqId !== targetRequirementId &&
          v.status !== 'WRONG_DOCUMENT' &&
          v.observedEntities &&
          (v.observedEntities.observedName ||
            v.observedEntities.observedAddress ||
            v.observedEntities.observedDate)
        )
        .map(([reqId, v]) => {
          const reqDoc = (analysisAtStart.requiredDocuments || []).find((d) => d.id === reqId);
          const observed = v.observedEntities || {};
          return {
            docName: (reqDoc && reqDoc.docName) || v.fileName || reqId,
            observedName: observed.observedName ?? null,
            observedAddress: observed.observedAddress ?? null,
            observedDate: observed.observedDate ?? null,
          };
        });

      const res = await fetch('/api/verify-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({
          language: verifyLanguage,
          formTitle: analysisAtStart.formTitle,
          requiredDocuments: analysisAtStart.requiredDocuments,
          targetRequirementId,
          fileData: file.base64Data,
          mimeType: file.mimeType,
          fileName: file.fileName,
          previousVerifiedDocs,
        }),
      });

      const data = await res.json();
      if (gen !== sessionGeneration) return;
      if (!res.ok || !data.status) {
        throw new Error(data.error || 'Could not verify this document right now.');
      }

      const enriched = {
        ...data,
        observedEntities: data.observedEntities ?? {
          observedName: null,
          observedAddress: null,
          observedDate: null,
        },
        consistencyWarnings: Array.isArray(data.consistencyWarnings) ? data.consistencyWarnings : [],
        fileName: file.fileName,
        previewUrl: file.previewUrl,
        verifiedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      const matchedDoc = (analysisAtStart.requiredDocuments || []).find(
        (d) => d.id === data.matchedRequirementId
      );

      if (matchedDoc) {
        verifications = { ...verifications, [matchedDoc.id]: enriched };
        pushToast(
          data.status === 'VERIFIED' ? 'success' : data.status === 'NEEDS_ATTENTION' ? 'info' : 'error',
          data.status === 'VERIFIED'
            ? fmt(copyAtStart.toastVerified, { name: matchedDoc.docName })
            : data.status === 'NEEDS_ATTENTION'
              ? fmt(copyAtStart.toastAttention, { name: matchedDoc.docName })
              : fmt(copyAtStart.toastMismatch, { name: matchedDoc.docName }),
          data.feedback
        );
      } else if (targetRequirementId) {
        verifications = { ...verifications, [targetRequirementId]: enriched };
        pushToast('error', copyAtStart.toastWrongUpload, data.feedback);
      } else {
        unmatchedAlert = enriched;
        pushToast('error', copyAtStart.toastNoMatch, data.feedback);
      }
    } catch (err) {
      if (signal.aborted || gen !== sessionGeneration) return;
      pushToast(
        'error',
        copyAtStart.toastCheckFailed,
        err instanceof Error ? err.message : 'Please try uploading again.'
      );
    } finally {
      if (gen === sessionGeneration) {
        verifyingTargetId = null;
        renderStep3();
        renderProgressRail();
        renderMobileBar();
        renderHelper();
      }
    }
  }

  async function handleVerifyFile(file, targetRequirementId) {
    if (!analysis) return;
    const gen = sessionGeneration;
    const verifyLanguage = language;
    oodValidatingTargetId = targetRequirementId == null ? '__auto__' : targetRequirementId;
    unmatchedAlert = null;
    renderStep3();

    let oodResult = null;
    try {
      oodResult = await runOodValidation(file, 'SUPPORTING_DOC', verifyLanguage);
    } catch (err) {
      if (gen !== sessionGeneration) return;
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('rate limit') || msg.includes('429')) {
        await executeVerifyFile(file, targetRequirementId);
        return;
      }
      pushToast(
        'error',
        'Document validation failed',
        msg || 'Network error while verifying document relevance. Please try again.'
      );
      return;
    } finally {
      if (gen === sessionGeneration) {
        oodValidatingTargetId = null;
        renderStep3();
      }
    }

    if (gen !== sessionGeneration) return;
    if (oodResult.isAllowed && oodResult.confidence >= OOD_CONFIDENCE_THRESHOLD) {
      await executeVerifyFile(file, targetRequirementId);
    } else {
      oodWarning = {
        result: oodResult,
        mode: 'SUPPORTING_DOC',
        file,
        targetRequirementId,
      };
      renderOodModal();
      syncFocusTrap();
    }
  }

  function handleOodUploadGovernmentDoc() {
    if (oodWarning && oodWarning.mode === 'GOV_FORM') {
      uploadedForm = null;
    }
    oodWarning = null;
    renderOodModal();
    renderStep1();
    syncFocusTrap();
  }

  function handleOodAnalyzeAnyway() {
    if (!oodWarning) return;
    const pending = oodWarning;
    oodWarning = null;
    renderOodModal();
    syncFocusTrap();

    if (pending.mode === 'GOV_FORM') {
      void runFormAnalysis({ lang: languageRef.current, file: pending.file });
    } else {
      void executeVerifyFile(pending.file, pending.targetRequirementId);
    }
  }

  function handleRemoveVerification(requirementId) {
    const next = { ...verifications };
    delete next[requirementId];
    verifications = next;
    renderStep3();
    renderProgressRail();
    renderMobileBar();
  }

  // ---------------------------------------------------------------------------
  // File picker helpers for Step 1 and Step 3
  // ---------------------------------------------------------------------------
  async function handleFormUploadFiles(files) {
    const file = files && files[0];
    if (!file) return;
    const gen = sessionGeneration;
    const copyAtStart = currentCopy();
    try {
      const encoded = await encodeUploadedFile(file);
      if (gen !== sessionGeneration) return;
      handleSelectFormFile(encoded);
    } catch (err) {
      if (gen !== sessionGeneration) return;
      pushToast(
        'error',
        copyAtStart.fileAddFailed,
        err instanceof Error ? err.message : 'Please select a valid JPG, PNG, WebP, or PDF file.'
      );
    }
  }

  async function handleSelectedFiles(files, targetId) {
    const file = files && files[0];
    if (!file) return;
    const copyAtStart = currentCopy();
    try {
      const encoded = await encodeUploadedFile(file);
      await handleVerifyFile(encoded, targetId);
    } catch (err) {
      pushToast(
        'error',
        copyAtStart.uploadFailedTitle,
        err instanceof Error ? err.message : 'Please select a valid image or PDF.'
      );
    }
  }

  async function handleRunSample(kind) {
    const copyAtStart = currentCopy();
    try {
      const sampleFile = generateSampleDocumentImage(kind);
      await handleVerifyFile(sampleFile);
    } catch (err) {
      pushToast(
        'error',
        copyAtStart.sampleFailedTitle,
        err instanceof Error ? err.message : 'Canvas generation failed.'
      );
    }
  }

  function openRowPicker(docId, camera) {
    pendingRowId = docId;
    const input = byId(camera ? 'step3-camera-input' : 'step3-row-input');
    if (input) input.click();
  }

  // ---------------------------------------------------------------------------
  // Language / static copy refresh
  // ---------------------------------------------------------------------------
  function applyStaticCopy() {
    const copy = currentCopy();
    const local = currentLocal();

    document.querySelectorAll('[data-copy]').forEach((el) => {
      const key = el.getAttribute('data-copy');
      if (key && Object.prototype.hasOwnProperty.call(copy, key)) {
        el.textContent = copy[key];
      }
    });
    document.querySelectorAll('[data-local]').forEach((el) => {
      const key = el.getAttribute('data-local');
      if (key && Object.prototype.hasOwnProperty.call(local, key)) {
        el.textContent = local[key];
      }
    });
    document.querySelectorAll('[data-copy-aria]').forEach((el) => {
      const key = el.getAttribute('data-copy-aria');
      if (key && copy[key] !== undefined) el.setAttribute('aria-label', copy[key]);
    });
    document.querySelectorAll('[data-copy-title]').forEach((el) => {
      const key = el.getAttribute('data-copy-title');
      if (key && copy[key] !== undefined) el.setAttribute('title', copy[key]);
    });
    document.querySelectorAll('[data-copy-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-copy-placeholder');
      if (key && copy[key] !== undefined) el.setAttribute('placeholder', copy[key]);
    });
    document.querySelectorAll('[data-linkbox]').forEach((el) => {
      const idx = Number(el.getAttribute('data-linkbox'));
      if (local.linkboxItems && local.linkboxItems[idx] !== undefined) {
        el.textContent = local.linkboxItems[idx];
      }
    });

    document.querySelectorAll('[data-lang]').forEach((btn) => {
      const active = btn.getAttribute('data-lang') === language;
      btn.setAttribute('aria-pressed', String(active));
      btn.className =
        'lang-btn min-h-9 px-3 sm:px-3.5 py-1.5 text-xs sm:text-[13px] leading-none whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B35] ' +
        (active
          ? 'text-white font-bold underline decoration-[#FF6B35] decoration-2 underline-offset-4'
          : 'text-[#d4d4d4] hover:text-white hover:bg-[#111111]');
    });
  }

  function renderImportantLinks() {
    const grid = byId('important-links-grid');
    if (!grid) return;
    grid.innerHTML = IMPORTANT_LINKS.map((item) => `
      <a href="${escAttr(item.href || item.Href || '')}" target="_blank" rel="noopener noreferrer" class="p-4 sm:p-5 text-center flex flex-col items-center justify-start gap-1.5 hover:bg-[#f2f8fc] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0178ba]">
        <span class="font-display text-[15px] font-bold text-[#015989] hover:underline">${esc(item.title || item.Title || '')}</span>
        <span class="text-xs text-[#464646] leading-relaxed">${esc(item.desc || item.Desc || '')}</span>
      </a>`).join('');
  }

  // ---------------------------------------------------------------------------
  // Step 1 — upload + presets + analysis progress
  // ---------------------------------------------------------------------------
  function stopProgressTimer() {
    if (progressTimerId !== null) {
      clearInterval(progressTimerId);
      progressTimerId = null;
    }
  }

  function startProgressTimer() {
    if (progressTimerId !== null) return;
    progressTimerId = setInterval(() => {
      const stages = currentLocal().stages || [];
      progressStage = Math.min(progressStage + 1, Math.max(0, stages.length - 1));
      renderProgressStages();
    }, 3200);
  }

  function renderProgressStages() {
    const list = byId('analysis-stages');
    if (!list) return;
    const local = currentLocal();
    const stages = local.stages || [];
    list.innerHTML = stages.map((label, i) => {
      const done = i < progressStage;
      const active = i === progressStage;
      return `<li class="flex items-start gap-3 text-sm transition-colors ${done ? 'text-status-verified' : active ? 'text-[#015989] font-semibold' : 'text-[#6e6e6e]'}">
        <span class="mt-0.5 flex items-center justify-center w-5 h-5 rounded-[3px] text-[11px] shrink-0 ${done ? 'bg-status-verified text-white' : active ? 'bg-[#0178ba] text-white' : 'bg-[#efefef] border border-[#cccccc]'}">
          ${done ? icon('check', 'w-3 h-3') : active ? '<span class="w-1.5 h-1.5 rounded-full bg-[#7accfc] animate-pulse"></span>' : ''}
        </span>
        <span>${esc(label)}</span>
      </li>`;
    }).join('');
  }

  function uploadDropzoneHtml(local) {
    const dragging = isDraggingUpload;
    return `<button type="button" id="upload-drop-btn" class="group w-full min-h-[190px] rounded-[3px] border-2 border-dashed flex flex-col items-center justify-center text-center p-6 gap-3.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba] ${dragging ? 'border-[#FF6B35] bg-[#fff2ec]' : 'border-[#cccccc] bg-[#fafafa] hover:border-[#015989] hover:bg-[#f2f8fc]'}">
      <span id="upload-drop-icon-wrap" class="flex items-center justify-center w-12 h-12 rounded-[3px] transition-colors ${dragging ? 'bg-[#FF6B35] text-white' : 'bg-[#015989] text-white group-hover:bg-[#005180]'}">
        ${icon('upload', 'w-5 h-5')}
      </span>
      <div class="space-y-1">
        <p class="text-sm sm:text-[15px] font-bold text-[#015989]">${esc(dragging ? local.dropActive : local.dropCta)}</p>
        <p class="text-xs font-mono text-ink-subtle">${esc(local.dropSub)}</p>
      </div>
    </button>`;
  }

  function updateUploadDropzoneDragState() {
    const btn = byId('upload-drop-btn');
    if (!btn) return;
    const local = currentLocal();
    btn.className =
      'group w-full min-h-[190px] rounded-[3px] border-2 border-dashed flex flex-col items-center justify-center text-center p-6 gap-3.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba] ' +
      (isDraggingUpload
        ? 'border-[#FF6B35] bg-[#fff2ec]'
        : 'border-[#cccccc] bg-[#fafafa] hover:border-[#015989] hover:bg-[#f2f8fc]');
    const iconWrap = byId('upload-drop-icon-wrap');
    if (iconWrap) {
      iconWrap.className =
        'flex items-center justify-center w-12 h-12 rounded-[3px] transition-colors ' +
        (isDraggingUpload
          ? 'bg-[#FF6B35] text-white'
          : 'bg-[#015989] text-white group-hover:bg-[#005180]');
    }
    const title = btn.querySelector('p');
    if (title) title.textContent = isDraggingUpload ? local.dropActive : local.dropCta;
  }

  function presetIconName(preset) {
    if (preset.id === 'passport-k35a') return 'book-open-check';
    if (preset.id === 'nic-renewal') return 'credit-card';
    return 'stamp';
  }

  function renderStep1() {
    const local = currentLocal();
    const copy = currentCopy();
    const busy = isAnalyzing || isValidatingOodForm;

    const progress = byId('analysis-progress');
    const inputs = byId('step1-inputs');
    if (progress) progress.hidden = !isAnalyzing;
    if (inputs) inputs.hidden = isAnalyzing;

    if (isAnalyzing) {
      startProgressTimer();
      const title = byId('analysis-progress-title');
      const sub = byId('analysis-progress-sub');
      const subtitle = byId('analysis-progress-subtitle');
      if (title) title.textContent = local.progressTitle;
      if (sub) sub.textContent = local.progressSub;
      if (subtitle) {
        const preset = getActivePreset();
        const presetTitle = preset ? localizedPreset(preset).title : '';
        const text = presetTitle || (uploadedForm && uploadedForm.fileName) || '';
        subtitle.textContent = text;
        subtitle.hidden = !text;
      }
      renderProgressStages();
    } else {
      stopProgressTimer();
    }

    const uploadEmpty = byId('upload-empty');
    const preview = byId('upload-preview');

    if (!uploadedForm) {
      if (uploadEmpty) {
        uploadEmpty.hidden = false;
        uploadEmpty.innerHTML = uploadDropzoneHtml(local);
      }
      if (preview) {
        preview.hidden = true;
        preview.innerHTML = '';
      }
    } else {
      if (uploadEmpty) {
        uploadEmpty.hidden = true;
        uploadEmpty.innerHTML = '';
      }
      if (preview) {
        preview.hidden = false;
        const isPdf = uploadedForm.mimeType === 'application/pdf';
        const fileIcon = isPdf ? 'file-text' : 'file-check-2';
        const statusText = isValidatingOodForm ? local.verifyingRelevance : copy.readyForBreakdown;
        const previewBody = uploadedForm.previewUrl
          ? `<div class="relative w-full h-44 rounded-[3px] overflow-hidden border border-[#dcdcdc] bg-white flex items-center justify-center">
              <img src="${escAttr(uploadedForm.previewUrl)}" alt="${escAttr('Preview of ' + uploadedForm.fileName)}" class="max-h-full max-w-full object-contain">
            </div>`
          : `<div class="h-44 rounded-[3px] border border-[#dcdcdc] bg-white flex flex-col items-center justify-center gap-2">
              ${icon('file-text', 'w-8 h-8 text-[#015989]')}
              <span class="text-xs font-medium text-[#464646]">${esc(local.pdfLoaded)}</span>
            </div>`;
        preview.innerHTML = `
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <span class="w-9 h-9 rounded-[3px] bg-[#015989] text-white flex items-center justify-center shrink-0">${icon(fileIcon, 'w-4 h-4')}</span>
              <div class="min-w-0">
                <p class="text-sm font-bold text-black truncate">${esc(uploadedForm.fileName)}</p>
                <p class="text-xs text-ink-subtle">${esc(statusText)}</p>
              </div>
            </div>
            <button id="remove-form-btn" type="button" ${busy ? 'disabled' : ''} aria-label="${escAttr(copy.removeFormLabel)}" class="flex items-center justify-center w-9 h-9 text-[#595959] hover:text-black hover:bg-[#ededed] rounded-[3px] transition-colors disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba]">
              ${icon('x', 'w-4 h-4')}
            </button>
          </div>
          ${previewBody}`;
      }
    }

    const chooseBtn = byId('choose-another-btn');
    if (chooseBtn) {
      chooseBtn.hidden = !uploadedForm;
      chooseBtn.disabled = busy;
      chooseBtn.textContent = local.chooseAnother;
    }
    const subtext = byId('upload-subtext');
    if (subtext) {
      subtext.hidden = Boolean(uploadedForm);
      subtext.textContent = copy.presetsSubheading;
    }
    const analyzeBtn = byId('analyze-uploaded-btn');
    if (analyzeBtn) {
      analyzeBtn.disabled = !uploadedForm || busy;
      analyzeBtn.innerHTML = isValidatingOodForm
        ? `${icon('loader-2', 'w-4 h-4 animate-spin text-[#7accfc]')}<span>${esc(local.verifyingRelevance)}</span>`
        : `<span>${esc(copy.analyzeButton)}</span>${icon('arrow-up-right', 'w-4 h-4')}`;
    }

    const presetsInner = byId('presets-grid-inner');
    if (presetsInner) {
      presetsInner.innerHTML = PRESETS.map((preset) => {
        const active = activePresetId === preset.id;
        const t = localizedPreset(preset);
        const presetIcon = presetIconName(preset);
        return `<div class="group flex flex-col justify-between transition-colors duration-150 ${active ? 'bg-[#005180]' : 'bg-white hover:bg-[#005180]'}">
          <button type="button" data-preset-button="${escAttr(preset.id)}" ${busy ? 'disabled' : ''} class="flex-1 w-full px-6 pt-7 pb-5 text-center flex flex-col items-center gap-3 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#7accfc]">
            <span class="flex items-center justify-center w-14 h-14 transition-colors ${active ? 'text-[#7accfc]' : 'text-[#015989] group-hover:text-[#7accfc]'}" aria-hidden="true">
              ${active ? icon('loader-2', 'w-10 h-10 animate-spin') : icon(presetIcon, 'w-11 h-11', 1.6)}
            </span>
            <span class="font-mono text-[11px] font-bold tracking-wide transition-colors ${active ? 'text-[#FF6B35]' : 'text-[#c94718] group-hover:text-[#FF6B35]'}">${esc(preset.code)}</span>
            <h3 class="text-[13.5px] font-bold uppercase tracking-wide leading-snug transition-colors ${active ? 'text-[#7accfc]' : 'text-black group-hover:text-[#7accfc]'}">${esc(t.title)}</h3>
            <p class="text-[13.5px] leading-relaxed transition-colors ${active ? 'text-[#7accfc]/90' : 'text-[#333333] group-hover:text-[#7accfc]'}">${esc(t.shortDescription)}</p>
            <p class="text-[11px] font-medium transition-colors ${active ? 'text-white/80' : 'text-[#595959] group-hover:text-white/80'}">${esc(t.department)}</p>
          </button>
          <div class="px-5 py-2.5 border-t text-center transition-colors ${active ? 'border-white/15 bg-[#033f61]/40' : 'border-[#ededed] bg-[#fafafa] group-hover:border-white/15 group-hover:bg-[#033f61]/40'}">
            <a href="${escAttr(preset.officialResourceUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center gap-1.5 text-xs font-semibold underline underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7accfc] rounded-[2px] ${active ? 'text-white hover:text-[#FF6B35]' : 'text-[#015989] group-hover:text-white hover:text-[#FF6B35]'}">
              ${icon('file-text', 'w-3.5 h-3.5 text-[#FF6B35] shrink-0')}
              <span>${esc(preset.officialResourceType === 'form' ? copy.officialFormDownload : copy.officialGuidanceDownload)}</span>
              ${icon('external-link', 'w-3 h-3 opacity-75')}
            </a>
          </div>
        </div>`;
      }).join('');
    }
  }

  // ---------------------------------------------------------------------------
  // Step 2 — AI form breakdown + read aloud
  // ---------------------------------------------------------------------------
  function step2SpeechButtonHtml(copy, supported, speaking) {
    if (!supported) return '';
    return `<button id="step2-speak-btn" type="button" aria-pressed="${speaking}" class="inline-flex items-center gap-2 min-h-10 px-4 text-sm font-semibold rounded-[3px] transition whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${speaking ? 'bg-[#7accfc] text-[#033f61]' : 'bg-white text-[#015989] hover:bg-[#e6f3fa]'}">
      ${speaking
        ? `<span class="flex items-end gap-0.5 h-4" aria-hidden="true">${[0, 1, 2, 3].map(() => '<span class="gc-eq-bar w-0.5 rounded-full bg-[#033f61]"></span>').join('')}</span><span>${esc(copy.stopReading)}</span>${icon('volume-x', 'w-4 h-4 shrink-0')}`
        : `${icon('volume-2', 'w-4 h-4 shrink-0')}<span>${esc(copy.readAloud)}</span>`}
    </button>`;
  }

  function step2FieldsHtml(copy, analysisArg, query) {
    const q = String(query || '').trim().toLowerCase();
    const fields = analysisArg.fieldsExplained || [];
    const filtered = !q
      ? fields
      : fields.filter((f) =>
          String(f.fieldName || '').toLowerCase().includes(q) ||
          String(f.whatToWrite || '').toLowerCase().includes(q) ||
          String(f.commonMistake || '').toLowerCase().includes(q)
        );

    if (filtered.length === 0) {
      return `<div class="bg-[#fafafa] border border-[#dcdcdc] rounded-[3px] p-8 text-center text-sm text-ink-muted">${esc(fmt(copy.noFieldsMatch, { q: query }))}</div>`;
    }

    return `<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      ${filtered.map((field, idx) => `<article class="bg-white border border-[#dcdcdc] rounded-[3px] shadow-card overflow-hidden flex flex-col transition hover:border-[#0178ba]">
        <header class="px-4 pt-4 pb-3 flex items-start gap-3 border-b border-[#ededed] bg-[#fafafa]">
          <span class="flex items-center justify-center w-7 h-7 rounded-[3px] bg-[#015989] text-white font-mono text-xs font-bold shrink-0">${String(idx + 1).padStart(2, '0')}</span>
          <h4 class="text-[15px] font-bold text-[#015989] leading-snug pt-0.5">${esc(field.fieldName)}</h4>
        </header>
        <div class="px-4 pt-4 pb-3 flex-1">
          <div class="rounded-[3px] bg-emerald-50/80 border border-emerald-200 border-l-4 border-l-status-verified p-3 space-y-1">
            <p class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-status-verified">${icon('pen-line', 'w-3.5 h-3.5')}${esc(copy.whatToWrite)}</p>
            <p class="text-sm text-ink leading-relaxed">${esc(field.whatToWrite)}</p>
          </div>
        </div>
        <div class="px-4 pb-4">
          <div class="rounded-[3px] bg-amber-50 border border-amber-200 border-l-4 border-l-status-attention p-3 space-y-1">
            <p class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-status-attention">${icon('alert-triangle', 'w-3.5 h-3.5')}${esc(copy.commonMistake)}</p>
            <p class="text-sm text-ink leading-relaxed">${esc(field.commonMistake)}</p>
          </div>
        </div>
      </article>`).join('')}
    </div>`;
  }

  function updateStep2Fields() {
    const wrap = byId('step2-fields-wrap');
    if (!wrap || !analysis) return;
    wrap.innerHTML = step2FieldsHtml(currentCopy(), analysis, step2SearchQuery);
  }

  function updateStep2SpeechButton() {
    const btn = byId('step2-speak-btn');
    if (!btn || !analysis) return;
    const copy = currentCopy();
    btn.setAttribute('aria-pressed', String(step2Speaking));
    btn.className =
      'inline-flex items-center gap-2 min-h-10 px-4 text-sm font-semibold rounded-[3px] transition whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ' +
      (step2Speaking
        ? 'bg-[#7accfc] text-[#033f61]'
        : 'bg-white text-[#015989] hover:bg-[#e6f3fa]');
    btn.innerHTML = step2Speaking
      ? `<span class="flex items-end gap-0.5 h-4" aria-hidden="true">${[0, 1, 2, 3].map(() => '<span class="gc-eq-bar w-0.5 rounded-full bg-[#033f61]"></span>').join('')}</span><span>${esc(copy.stopReading)}</span>${icon('volume-x', 'w-4 h-4 shrink-0')}`
      : `${icon('volume-2', 'w-4 h-4 shrink-0')}<span>${esc(copy.readAloud)}</span>`;
  }

  function stopStep2Speech() {
    step2SpeechSeq += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    step2Speaking = false;
    updateStep2SpeechButton();
  }

  function handleToggleStep2Speak() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (!analysis) return;
    if (step2Speaking) {
      stopStep2Speech();
      return;
    }

    window.speechSynthesis.cancel();
    const copy = currentCopy();
    const langMeta = getLangMeta(language);
    const spokenText = [
      analysis.formTitle,
      analysis.issuingDepartment,
      analysis.plainLanguageSummary,
      `${copy.officeTimeLabel}: ${analysis.estimatedOfficeTime}`,
    ].join('. ');

    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.lang = langMeta.speechLang;
    utterance.rate = 0.96;

    const voices = window.speechSynthesis.getVoices();
    const langPrefix = String(langMeta.speechLang).split('-')[0].toLowerCase();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === String(langMeta.speechLang).toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
    if (matchedVoice) utterance.voice = matchedVoice;

    const seq = ++step2SpeechSeq;
    const onDone = () => {
      if (seq !== step2SpeechSeq) return;
      step2Speaking = false;
      updateStep2SpeechButton();
    };
    utterance.onend = onDone;
    utterance.onerror = onDone;

    step2Speaking = true;
    updateStep2SpeechButton();
    window.speechSynthesis.speak(utterance);
  }

  function renderStep2() {
    const container = byId('step2-container');
    if (!container) return;
    if (!analysis) {
      container.innerHTML = '';
      return;
    }

    const copy = currentCopy();
    const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
    const fieldsExplained = analysis.fieldsExplained || [];
    const requiredDocuments = analysis.requiredDocuments || [];

    container.innerHTML = `<section aria-labelledby="step2-heading" class="space-y-8">
      <div class="bg-surface border border-border-subtle rounded-[3px] shadow-card overflow-hidden">
        <div class="bg-[#0178ba] text-white px-5 sm:px-7 py-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div class="space-y-2 min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] bg-[#015989] border border-white/20 text-xs font-medium">
                ${icon('building-2', 'w-3.5 h-3.5 text-[#7accfc]')}
                <span class="truncate">${esc(analysis.issuingDepartment)}</span>
              </span>
              <span class="text-[11px] font-bold uppercase tracking-wider text-[#e9ecef]">${esc(copy.step2Label)}</span>
            </div>
            <h2 id="step2-heading" class="text-2xl sm:text-[28px] font-bold tracking-tight text-balance leading-tight">${esc(analysis.formTitle)}</h2>
          </div>
          <div class="flex items-center gap-2 shrink-0 flex-wrap">
            ${step2SpeechButtonHtml(copy, speechSupported, step2Speaking)}
            <button id="step2-start-over-btn" type="button" class="inline-flex items-center gap-1.5 min-h-10 px-4 text-sm font-semibold text-white bg-[#015989] hover:bg-[#005180] border border-white/20 rounded-[3px] transition whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              ${icon('rotate-ccw', 'w-3.5 h-3.5 shrink-0')}
              <span>${esc(copy.startOverBtn)}</span>
            </button>
          </div>
        </div>

        <div class="p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div class="lg:col-span-8 space-y-2">
            <h3 class="text-xs font-bold uppercase tracking-wider text-[#015989]">${esc(copy.summaryHeading)}</h3>
            <p class="text-[15px] text-ink leading-relaxed">${esc(analysis.plainLanguageSummary)}</p>
          </div>
          <div class="lg:col-span-4 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
            <div class="rounded-[3px] bg-[#e6f3fa] border border-[#0178ba]/25 p-4 flex items-start gap-3 sm:col-span-3 lg:col-span-1">
              ${icon('clock', 'w-5 h-5 text-[#015989] mt-0.5 shrink-0')}
              <div class="min-w-0">
                <p class="text-xs text-ink-muted">${esc(copy.officeTimeLabel)}</p>
                <p class="text-sm font-bold text-[#015989] font-mono tabular-nums mt-0.5">${esc(analysis.estimatedOfficeTime)}</p>
              </div>
            </div>
            <div class="rounded-[3px] bg-[#efefef] border border-[#dcdcdc] p-3 sm:col-span-3 flex items-center gap-2 text-xs text-ink-muted font-mono tabular-nums lg:col-span-1">
              <span class="font-bold text-[#015989] text-base">${fieldsExplained.length}</span>
              <span>${esc(copy.trickyCount)}</span>
              <span aria-hidden="true">·</span>
              <span class="font-bold text-[#015989] text-base">${requiredDocuments.length}</span>
              <span>${esc(copy.docsCount)}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="bg-surface border border-border-subtle rounded-[3px] overflow-hidden">
        <div class="bg-[#efefef] border-b border-[#dcdcdc] px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 class="font-display text-[17px] sm:text-[19px] font-bold uppercase tracking-wide text-[#015989]">${esc(copy.trickyFieldsHeading)}</h3>
            <p class="text-xs sm:text-sm text-ink-muted mt-0.5">${esc(copy.trickyFieldsSub)}</p>
          </div>
          <div class="relative w-full sm:w-72 flex items-center">
            <input id="step2-search-input" type="text" value="${escAttr(step2SearchQuery)}" placeholder="${escAttr(copy.searchFieldsPlaceholder)}" aria-label="${escAttr(copy.searchFieldsPlaceholder)}" class="w-full min-h-10 pl-3 pr-10 text-sm bg-white border border-[#cccccc] rounded-[3px] text-ink placeholder:text-[#68a3cf] placeholder:italic focus:outline-none focus:ring-2 focus:ring-[#0178ba]/40 focus:border-[#0178ba]">
            <span class="pointer-events-none absolute right-0 inset-y-0 w-9 bg-[#464646] text-white rounded-r-[3px] flex items-center justify-center" aria-hidden="true">${icon('search', 'w-4 h-4')}</span>
          </div>
        </div>
        <div id="step2-fields-wrap" class="p-5 sm:p-6">${step2FieldsHtml(copy, analysis, step2SearchQuery)}</div>
      </div>
    </section>`;
  }

  // ---------------------------------------------------------------------------
  // Step 3 — readiness dashboard, consistency alerts, checklist, samples
  // ---------------------------------------------------------------------------
  function computeReadinessScore(analysisArg, vers) {
    const docs = (analysisArg && analysisArg.requiredDocuments) || [];
    const mandatoryDocs = docs.filter((d) => d.isMandatory);
    const scoringDocs = mandatoryDocs.length > 0 ? mandatoryDocs : docs;

    let points = 0;
    let verifiedMandatory = 0;
    let verifiedTotal = 0;

    for (const doc of docs) {
      const v = vers[doc.id];
      if (v && v.status === 'VERIFIED') {
        verifiedTotal += 1;
        if (doc.isMandatory) verifiedMandatory += 1;
      }
    }

    for (const doc of scoringDocs) {
      const v = vers[doc.id];
      if (v && v.status === 'VERIFIED') {
        points += 1;
      } else if (v && v.status === 'NEEDS_ATTENTION') {
        points += 0.4;
      }
    }

    const score = scoringDocs.length > 0 ? Math.round((points / scoringDocs.length) * 100) : 0;

    return {
      score,
      verifiedMandatory,
      totalMandatory: mandatoryDocs.length,
      verifiedTotal,
      totalDocs: docs.length,
    };
  }

  function renderStep3() {
    const container = byId('step3-container');
    if (!container) return;
    if (!analysis) {
      container.innerHTML = '';
      return;
    }

    const copy = currentCopy();
    const vers = verifications;
    const metrics = computeReadinessScore(analysis, vers);
    const docs = analysis.requiredDocuments || [];

    const consistencyItems = [];
    for (const doc of docs) {
      const result = vers[doc.id];
      if (!result || !Array.isArray(result.consistencyWarnings) || result.consistencyWarnings.length === 0) continue;
      for (const warning of result.consistencyWarnings) {
        consistencyItems.push({ docId: doc.id, docName: doc.docName, warning });
      }
    }
    const hasHighConsistencyRisk = consistencyItems.some((item) => item.warning.severity === 'HIGH');

    const getFieldLabel = (field) => {
      if (field === 'NAME') return copy.consistencyFieldName;
      if (field === 'ADDRESS') return copy.consistencyFieldAddress;
      return copy.consistencyFieldDate;
    };
    const getFieldTip = (field) => {
      if (field === 'NAME') return copy.consistencyTipName;
      if (field === 'ADDRESS') return copy.consistencyTipAddress;
      return copy.consistencyTipDate;
    };

    const readinessTier =
      metrics.score >= 85
        ? { label: copy.tierReady, stroke: 'var(--color-status-verified)', textColor: 'text-status-verified' }
        : metrics.score >= 40
          ? { label: copy.tierPartial, stroke: 'var(--color-status-attention)', textColor: 'text-status-attention' }
          : { label: copy.tierNot, stroke: 'var(--color-brand)', textColor: 'text-brand' };

    const optionalTotal = metrics.totalDocs - metrics.totalMandatory;
    const optionalVerified = metrics.verifiedTotal - metrics.verifiedMandatory;
    const GAUGE_R = 52;
    const GAUGE_C = 2 * Math.PI * GAUGE_R;
    const gaugeOffset = GAUGE_C * (1 - metrics.score / 100);
    const isVerifyingAny = verifyingTargetId !== null || oodValidatingTargetId !== null;

    const consistencyHtml = consistencyItems.length > 0
      ? `<div role="alert" class="rounded-2xl border p-5 sm:p-6 shadow-card space-y-4 ${hasHighConsistencyRisk ? 'border-rose-200 bg-rose-50/80' : 'border-amber-200 bg-amber-50/80'}">
          <div class="flex items-start gap-3">
            <div class="w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${hasHighConsistencyRisk ? 'bg-rose-100 text-status-wrong' : 'bg-amber-100 text-status-attention'}">
              ${icon('shield-alert', 'w-5 h-5')}
            </div>
            <div class="min-w-0">
              <h3 class="text-base font-bold tracking-tight ${hasHighConsistencyRisk ? 'text-rose-950' : 'text-amber-950'}">${esc(copy.consistencyAlertTitle)}</h3>
              <p class="text-xs font-medium mt-0.5 ${hasHighConsistencyRisk ? 'text-rose-800' : 'text-amber-800'}">${esc(fmt(copy.consistencyAlertCount, { count: consistencyItems.length }))}</p>
            </div>
          </div>
          <ul class="space-y-3">
            ${consistencyItems.map(({ docId, docName, warning }, idx) => {
              const isHigh = warning.severity === 'HIGH';
              return `<li class="rounded-xl bg-surface/95 ring-1 ring-border-subtle p-4 space-y-2.5">
                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <span class="px-2.5 py-0.5 rounded-full font-semibold bg-surface-sunken text-brand ring-1 ring-border-subtle">${esc(getFieldLabel(warning.field))}</span>
                  <span class="px-2.5 py-0.5 rounded-full font-semibold ring-1 ${isHigh ? 'bg-rose-50 text-status-wrong ring-rose-200' : 'bg-amber-50 text-status-attention ring-amber-200'}">${esc(isHigh ? copy.consistencySeverityHigh : copy.consistencySeverityMedium)}</span>
                </div>
                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-sunken ring-1 ring-border-subtle text-ink max-w-full">
                    <span class="font-semibold text-brand shrink-0">${esc(warning.conflictingDocName)}:</span>
                    <span class="truncate">&ldquo;${esc(warning.previousValue)}&rdquo;</span>
                  </span>
                  <span class="text-[11px] font-bold uppercase tracking-wider text-ink-subtle">vs</span>
                  <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg ring-1 max-w-full ${isHigh ? 'bg-rose-50 ring-rose-200 text-rose-950' : 'bg-amber-50 ring-amber-200 text-amber-950'}">
                    <span class="font-semibold shrink-0">${esc(docName)}:</span>
                    <span class="truncate">&ldquo;${esc(warning.currentValue)}&rdquo;</span>
                  </span>
                </div>
                <p class="text-sm text-ink leading-relaxed">${esc(warning.explanation)}</p>
                <p class="text-xs font-medium text-ink-muted leading-relaxed">${esc(getFieldTip(warning.field))}</p>
              </li>`;
            }).join('')}
          </ul>
        </div>`
      : metrics.verifiedTotal >= 2
        ? `<div class="flex items-center">
            <span class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-status-verified ring-1 ring-emerald-200">
              ${icon('shield-check', 'w-4 h-4 shrink-0')}
              <span>${esc(copy.consistencyConsistentBadge)}</span>
            </span>
          </div>`
        : '';

    const checklistHtml = docs.map((doc) => {
      const result = vers[doc.id];
      const isValidatingRow = oodValidatingTargetId === doc.id;
      const isCheckingRow = verifyingTargetId === doc.id;
      const state = isCheckingRow || isValidatingRow ? 'verifying' : (result && result.status) || 'pending';

      const metaMap = {
        pending: { label: copy.statusPending, iconName: 'circle-dashed', text: 'text-ink-subtle', badge: 'bg-surface-sunken ring-border-subtle', card: 'border-border-subtle', bar: 'bg-border-strong' },
        verifying: { label: copy.verifyingLabel, iconName: 'loader-2', text: 'text-brand', badge: 'bg-accent-soft ring-accent/30', card: 'border-accent/40', bar: 'bg-accent' },
        VERIFIED: { label: copy.statusVerified, iconName: 'check-circle-2', text: 'text-status-verified', badge: 'bg-emerald-50 ring-emerald-200', card: 'border-emerald-200', bar: 'bg-status-verified' },
        NEEDS_ATTENTION: { label: copy.statusAttention, iconName: 'alert-triangle', text: 'text-status-attention', badge: 'bg-amber-50 ring-amber-200', card: 'border-amber-200', bar: 'bg-accent' },
        WRONG_DOCUMENT: { label: copy.statusWrong, iconName: 'x-circle', text: 'text-status-wrong', badge: 'bg-rose-50 ring-rose-200', card: 'border-rose-200', bar: 'bg-status-wrong' },
      };
      const meta = metaMap[state] || metaMap.pending;

      const feedbackHtml = result
        ? `<div class="rounded-xl bg-surface-sunken/70 ring-1 ring-border-subtle p-3.5 flex items-start gap-3.5">
            ${result.previewUrl
              ? `<div class="w-16 h-16 rounded-lg overflow-hidden ring-1 ring-border-subtle bg-white shrink-0"><img src="${escAttr(result.previewUrl)}" alt="${escAttr(result.fileName || doc.docName)}" class="w-full h-full object-cover"></div>`
              : `<div class="w-16 h-16 rounded-lg ring-1 ring-border-subtle bg-white shrink-0 flex items-center justify-center text-ink-subtle">${icon('file-image', 'w-6 h-6')}</div>`}
            <div class="min-w-0 flex-1 space-y-1">
              <p class="text-xs text-ink-subtle font-medium truncate">${esc(result.fileName || copy.uploadedDocument)}${result.verifiedAt ? ` · ${esc(fmt(copy.checkedAt, { time: result.verifiedAt }))}` : ''}</p>
              <p class="text-sm text-ink leading-relaxed">${esc(result.feedback || '')}</p>
            </div>
          </div>`
        : '';

      const actionInner = isValidatingRow
        ? `${icon('loader-2', 'w-4 h-4 animate-spin')}<span>Verifying document relevance...</span>`
        : isCheckingRow
          ? `${icon('loader-2', 'w-4 h-4 animate-spin')}<span>${esc(copy.checkingLabel)}</span>`
          : `${icon(result ? 'refresh-cw' : 'upload', 'w-4 h-4 shrink-0')}<span>${esc(result ? copy.reuploadDocBtn : copy.uploadDocBtn)}</span>`;

      return `<li class="relative bg-surface border rounded-[3px] shadow-card overflow-hidden transition-colors ${meta.card}">
        <span class="absolute left-0 inset-y-0 w-1 ${meta.bar}" aria-hidden="true"></span>
        ${state === 'verifying' ? '<span class="shimmer absolute inset-x-0 top-0 h-1 opacity-80" aria-hidden="true"></span>' : ''}
        <div class="p-5 pl-6 sm:p-6 sm:pl-7 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div class="space-y-2 min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2 text-xs">
                <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[3px] font-semibold ring-1 ${meta.badge} ${meta.text}">
                  ${icon(meta.iconName, `w-3.5 h-3.5 shrink-0 ${state === 'verifying' ? 'animate-spin' : ''}`)}
                  <span>${esc(meta.label)}</span>
                </span>
                <span class="px-2 py-0.5 rounded-[3px] text-[11px] font-semibold ${doc.isMandatory ? 'bg-[#015989] text-white' : 'bg-[#efefef] text-ink-muted ring-1 ring-[#cccccc]'}">${esc(doc.isMandatory ? copy.mandatoryLabel : copy.optionalLabel)}</span>
              </div>
              <h3 class="text-base font-bold text-[#015989]">${esc(doc.docName)}</h3>
              <p class="text-sm text-ink-muted leading-relaxed">${esc(doc.whyNeeded)}</p>
            </div>
            <div class="flex items-center gap-2 shrink-0 flex-wrap">
              ${result ? `<button type="button" data-step3-action="remove-verification" data-doc-id="${escAttr(doc.id)}" ${isVerifyingAny ? 'disabled' : ''} aria-label="${escAttr(fmt(copy.removePhoto, { name: doc.docName }))}" class="flex items-center justify-center w-10 h-10 text-ink-subtle hover:text-status-wrong hover:bg-rose-50 rounded-[3px] transition-colors disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba]">${icon('trash-2', 'w-4 h-4')}</button>` : ''}
              <button type="button" data-step3-action="row-pick" data-doc-id="${escAttr(doc.id)}" data-camera="true" ${isVerifyingAny ? 'disabled' : ''} aria-label="${escAttr(fmt(copy.takePhoto, { name: doc.docName }))}" class="md:hidden flex items-center justify-center w-10 h-10 text-white bg-[#0178ba] hover:bg-[#015989] rounded-[3px] shadow-card transition disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#015989]">${icon('camera', 'w-5 h-5')}</button>
              <button type="button" data-step3-action="row-pick" data-doc-id="${escAttr(doc.id)}" data-camera="false" ${isVerifyingAny ? 'disabled' : ''} class="inline-flex items-center gap-2 min-h-10 px-4 text-sm font-semibold rounded-[3px] border transition whitespace-nowrap disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba] ${result ? 'bg-white text-[#464646] border-[#cccccc] hover:bg-[#efefef]' : 'bg-[#015989] text-white border-[#015989] hover:bg-[#005180]'}">${actionInner}</button>
            </div>
          </div>
          ${feedbackHtml}
        </div>
      </li>`;
    }).join('');

    container.innerHTML = `<section aria-labelledby="step3-heading" class="space-y-6">
      <input id="step3-general-input" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" class="hidden">
      <input id="step3-row-input" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" class="hidden">
      <input id="step3-camera-input" type="file" accept="image/*" capture="environment" class="hidden">

      <div class="bg-surface border border-border-subtle rounded-[3px] shadow-card overflow-hidden">
        <div class="bg-[#efefef] border-b border-[#dcdcdc] px-5 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div class="space-y-0.5">
            <p class="text-[11px] font-bold uppercase tracking-wider text-[#0178ba]">${esc(copy.step3Label)}</p>
            <h2 id="step3-heading" class="font-display text-lg sm:text-xl font-bold uppercase tracking-wide text-[#015989]">${esc(copy.verificationHeading)}</h2>
          </div>
        </div>

        <div class="p-5 sm:p-7 space-y-6">
          <div class="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div class="md:col-span-4 flex flex-col items-center gap-2">
              <div role="progressbar" aria-valuenow="${metrics.score}" aria-valuemin="0" aria-valuemax="100" aria-label="${escAttr(copy.readinessLabel)}" class="relative w-36 h-36">
                <svg viewBox="0 0 120 120" class="w-full h-full -rotate-90">
                  <circle cx="60" cy="60" r="${GAUGE_R}" fill="none" stroke="var(--color-surface-sunken)" stroke-width="10"></circle>
                  <circle cx="60" cy="60" r="${GAUGE_R}" fill="none" stroke="${readinessTier.stroke}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${GAUGE_C}" stroke-dashoffset="${gaugeOffset}" style="transition: stroke-dashoffset 0.8s ease-out"></circle>
                </svg>
                <div class="absolute inset-0 flex flex-col items-center justify-center">
                  <span class="text-3xl font-bold text-[#015989] tabular-nums font-display">${metrics.score}<span class="text-lg">%</span></span>
                </div>
              </div>
              <p class="text-xs font-semibold text-ink-muted text-center">${esc(copy.readinessLabel)}</p>
            </div>

            <div class="md:col-span-8 space-y-4">
              <p class="text-sm font-semibold ${readinessTier.textColor}">${esc(readinessTier.label)}</p>
              <div class="grid grid-cols-2 gap-3">
                <div class="rounded-[3px] bg-[#efefef] border border-[#dcdcdc] p-4">
                  <p class="text-xs text-ink-muted">${esc(copy.mandatoryLabel)}</p>
                  <p class="mt-1 font-display text-2xl font-bold text-[#015989] tabular-nums">${metrics.verifiedMandatory}<span class="text-base text-ink-subtle font-medium"> / ${metrics.totalMandatory}</span></p>
                </div>
                <div class="rounded-[3px] bg-[#efefef] border border-[#dcdcdc] p-4">
                  <p class="text-xs text-ink-muted">${esc(copy.optionalLabel)}</p>
                  <p class="mt-1 font-display text-2xl font-bold text-[#015989] tabular-nums">${optionalVerified}<span class="text-base text-ink-subtle font-medium"> / ${optionalTotal}</span></p>
                </div>
              </div>
              <button type="button" data-step3-action="open-checklist" class="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-11 px-6 text-sm font-semibold text-white bg-[#FF6B35] hover:bg-[#e55824] active:bg-[#cc4a1b] rounded-[3px] transition whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba] focus-visible:ring-offset-2">
                ${icon('printer', 'w-4 h-4 shrink-0')}
                <span>${esc(copy.printChecklistBtn)}</span>
              </button>
            </div>
          </div>

          <div class="space-y-4">
            <button type="button" data-step3-action="auto-drop" data-auto-dropzone="true" ${isVerifyingAny ? 'disabled' : ''} class="w-full rounded-[3px] border-2 border-dashed p-5 transition-colors flex flex-col sm:flex-row items-center justify-between gap-4 text-left disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba] ${isDraggingGeneral ? 'border-[#0178ba] bg-[#e6f3fa]' : 'border-[#cccccc] bg-[#fafafa] hover:border-[#015989] hover:bg-[#f2f8fc]'}">
              <div class="flex items-center gap-3.5 min-w-0">
                <div class="w-11 h-11 rounded-[3px] bg-[#015989] text-white flex items-center justify-center shrink-0">
                  ${oodValidatingTargetId === '__auto__' || verifyingTargetId === '__auto__'
                    ? icon('loader-2', 'w-5 h-5 animate-spin text-[#7accfc]')
                    : icon('upload', 'w-5 h-5')}
                </div>
                <div class="min-w-0">
                  <p class="text-sm font-bold text-[#015989]">${esc(oodValidatingTargetId === '__auto__' ? 'Verifying document relevance...' : verifyingTargetId === '__auto__' ? copy.inspectingDoc : copy.autoMatchDropTitle)}</p>
                  <p class="text-xs text-ink-muted mt-0.5">${esc(copy.autoMatchDropHint)}</p>
                </div>
              </div>
              <span class="px-4 py-2 text-xs font-semibold text-[#015989] bg-white border border-[#015989] rounded-[3px] whitespace-nowrap shrink-0">${esc(copy.selectPhotoPdf)}</span>
            </button>

            <div class="rounded-[3px] border border-dashed border-[#cccccc] bg-[#efefef]/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
              <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted shrink-0">
                ${icon('flask-conical', 'w-3.5 h-3.5 text-[#0178ba]')}
                ${esc(copy.tryWithSamples)}
                <span class="px-1.5 py-0.5 rounded-[3px] bg-white border border-[#dcdcdc] text-[10px] font-mono uppercase text-ink-subtle">${esc(copy.demoTag)}</span>
              </span>
              <div class="flex flex-wrap gap-2">
                ${[
                  ['ceb-bill', copy.sampleCeb],
                  ['studio-receipt', copy.sampleStudio],
                  ['blurry-birth-cert', copy.sampleBirth],
                ].map(([kind, label]) => `<button type="button" data-step3-action="sample" data-kind="${escAttr(kind)}" ${isVerifyingAny ? 'disabled' : ''} class="inline-flex items-center min-h-10 px-3.5 text-xs font-semibold text-[#015989] bg-white border border-[#cccccc] hover:bg-[#005180] hover:text-[#7accfc] hover:border-[#005180] rounded-[3px] transition disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba]">${esc(label)}</button>`).join('')}
              </div>
            </div>
          </div>

          ${unmatchedAlert ? `<div role="alert" class="rounded-[3px] border border-rose-300 bg-rose-50 p-4 flex items-start justify-between gap-4">
            <div class="flex items-start gap-3 min-w-0">
              ${icon('x-circle', 'w-5 h-5 text-status-wrong mt-0.5 shrink-0')}
              <div class="space-y-1 min-w-0">
                <p class="text-sm font-semibold text-rose-900">${esc(copy.statusWrong)}${unmatchedAlert.fileName ? ` · ${esc(unmatchedAlert.fileName)}` : ''}</p>
                <p class="text-xs text-rose-800 leading-relaxed">${esc(unmatchedAlert.feedback || '')}</p>
              </div>
            </div>
            <button type="button" data-step3-action="dismiss-unmatched" aria-label="${escAttr(copy.dismissMismatch)}" class="flex items-center justify-center w-9 h-9 text-rose-600 hover:text-rose-900 hover:bg-rose-100 rounded-[3px] cursor-pointer">${icon('x', 'w-4 h-4')}</button>
          </div>` : ''}
        </div>
      </div>

      ${consistencyHtml}

      <ul class="space-y-3">${checklistHtml}</ul>
    </section>`;
  }

  // ---------------------------------------------------------------------------
  // Printable A4 office visit checklist modal
  // ---------------------------------------------------------------------------
  function getChecklistGeneratedDate() {
    return new Date().toLocaleDateString('en-LK', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  function buildChecklistPlainText() {
    if (!analysis) return '';
    const copy = currentCopy();
    const metrics = computeReadinessScore(analysis, verifications);
    const generatedDate = getChecklistGeneratedDate();
    const lines = [
      'GOV-COPILOT — OFFICE VISIT CHECKLIST',
      `Generated: ${generatedDate}`,
      '========================================',
      `Form: ${analysis.formTitle}`,
      `Department: ${analysis.issuingDepartment}`,
      `Estimated Office Time: ${analysis.estimatedOfficeTime}`,
      `Trip Readiness Score: ${metrics.score}% (${metrics.verifiedMandatory}/${metrics.totalMandatory} Mandatory Verified)`,
      '',
      'SUMMARY:',
      analysis.plainLanguageSummary,
      '',
      'SUPPORTING DOCUMENTS TO BRING:',
    ];

    (analysis.requiredDocuments || []).forEach((doc, idx) => {
      const v = verifications[doc.id];
      const tag = v ? v.status : 'NOT CHECKED YET';
      lines.push(
        `${idx + 1}. [${tag}] ${doc.docName} (${doc.isMandatory ? copy.mandatoryLabel : copy.optionalLabel})`
      );
      lines.push(`   Why needed: ${doc.whyNeeded}`);
      if (v && v.feedback) {
        lines.push(`   AI Note: ${v.feedback}`);
      }
    });

    lines.push('', 'KEY FORM FILLING REMINDERS:');
    (analysis.fieldsExplained || []).forEach((field, idx) => {
      lines.push(`${idx + 1}. ${field.fieldName}`);
      lines.push(`   Write: ${field.whatToWrite}`);
      lines.push(`   Avoid: ${field.commonMistake}`);
    });

    lines.push(
      '',
      'Privacy Note: Prepared in-memory with Gov-Copilot. Bring originals + clear photocopies and a black pen.'
    );
    return lines.join('\n');
  }

  function buildQrSvg(summary, title) {
    try {
      const qr = window.qrcodegen.QrCode.encodeText(
        summary,
        window.qrcodegen.QrCode.Ecc.MEDIUM
      );
      const size = qr.size || (typeof qr.getSize === 'function' ? qr.getSize() : 0);
      if (!size) return '';
      let path = '';
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          if (qr.getModule(x, y)) path += `M${x} ${y}h1v1h-1z`;
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="72" height="72" role="img" aria-label="${escAttr(title)}"><title>${esc(title)}</title><rect width="100%" height="100%" fill="#ffffff"/><path d="${path}" fill="#000000" shape-rendering="crispEdges"/></svg>`;
    } catch {
      return '';
    }
  }

  function checklistCopyButtonHtml(copy) {
    return checklistCopied
      ? `${icon('check', 'w-3.5 h-3.5 text-emerald-300')}<span>${esc(copy.copiedBtn)}</span>`
      : `${icon('copy', 'w-3.5 h-3.5')}<span class="hidden sm:inline">${esc(copy.copyBtn)}</span>`;
  }

  function updateChecklistCopyButton() {
    const btn = document.querySelector('#checklist-modal-root [data-checklist-action="copy"]');
    if (!btn) return;
    btn.innerHTML = checklistCopyButtonHtml(currentCopy());
  }

  function renderChecklistModal() {
    const root = byId('checklist-modal-root');
    if (!root) return;
    if (!isChecklistOpen || !analysis) {
      root.innerHTML = '';
      root.classList.add('hidden');
      return;
    }

    const copy = currentCopy();
    const metrics = computeReadinessScore(analysis, verifications);
    const docs = analysis.requiredDocuments || [];
    const fields = analysis.fieldsExplained || [];
    const mismatchCount = docs.filter((doc) => verifications[doc.id] && verifications[doc.id].status === 'WRONG_DOCUMENT').length;
    const readyForCounter = metrics.verifiedMandatory === metrics.totalMandatory && mismatchCount === 0;
    const counterSummary = JSON.stringify({
      v: 1,
      mandatory: [metrics.verifiedMandatory, metrics.totalMandatory],
      mismatches: mismatchCount,
      ready: readyForCounter,
    });
    const generatedDate = getChecklistGeneratedDate();
    const qrSvg = buildQrSvg(counterSummary, copy.counterQrDescription);

    const scoreBoxTone =
      metrics.score >= 85
        ? 'border-status-verified text-status-verified'
        : metrics.score >= 40
          ? 'border-accent text-status-attention'
          : 'border-brand text-brand';

    const docsHtml = docs.map((doc) => {
      const v = verifications[doc.id];
      const stamp = !v
        ? { label: copy.stampPending, cls: 'text-ink-subtle border-border-strong', iconName: 'circle' }
        : v.status === 'VERIFIED'
          ? { label: copy.stampVerified, cls: 'text-status-verified border-status-verified', iconName: 'check-circle-2' }
          : v.status === 'NEEDS_ATTENTION'
            ? { label: copy.stampAttention, cls: 'text-status-attention border-status-attention', iconName: 'alert-triangle' }
            : { label: copy.stampWrong, cls: 'text-status-wrong border-status-wrong', iconName: 'x-circle' };
      return `<li class="p-3.5 flex items-start gap-3 print-break-inside-avoid">
        <span class="mt-0.5 flex items-center justify-center w-5 h-5 rounded border-2 border-brand shrink-0" aria-hidden="true">
          ${v && v.status === 'VERIFIED' ? icon('check', 'w-3.5 h-3.5 text-status-verified', 3) : ''}
        </span>
        <div class="min-w-0 flex-1 space-y-0.5">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <span class="text-sm font-semibold text-ink">${esc(doc.docName)}</span>
            <span class="text-[10px] font-bold uppercase tracking-wider text-ink-subtle">${esc(doc.isMandatory ? copy.mandatoryLabel : copy.optionalLabel)}</span>
          </div>
          <p class="text-xs text-ink-muted">${esc(doc.whyNeeded)}</p>
          ${v && v.feedback ? `<p class="text-xs text-ink font-medium pt-1">${esc(copy.noteLabel)}: ${esc(v.feedback)}</p>` : ''}
        </div>
        <span class="shrink-0 inline-flex items-center gap-1 px-2 py-1 border-2 rounded-md text-[10px] font-extrabold uppercase tracking-wider -rotate-2 ${stamp.cls}">
          ${icon(stamp.iconName, 'w-3 h-3')}
          ${esc(stamp.label)}
        </span>
      </li>`;
    }).join('');

    const fieldsHtml = fields.map((field, idx) => `
      <div class="p-3 border border-border-strong rounded-lg space-y-1 print-break-inside-avoid">
        <p class="text-xs font-bold text-brand"><span class="font-mono text-accent-strong mr-1">${String(idx + 1).padStart(2, '0')}</span>${esc(field.fieldName)}</p>
        <p class="text-xs text-ink"><span class="font-semibold text-status-verified">${esc(copy.writeLabel)}: </span>${esc(field.whatToWrite)}</p>
        <p class="text-[11px] text-ink-muted"><span class="font-semibold text-status-attention">${esc(copy.avoidLabel)}: </span>${esc(field.commonMistake)}</p>
      </div>`).join('');

    const bringItems = [copy.bringPen, copy.bringOriginals, copy.bringCopies].map((item) => `
      <li class="flex items-center gap-2">
        <span class="w-3.5 h-3.5 rounded-sm border-2 border-brand shrink-0" aria-hidden="true"></span>
        ${esc(item)}
      </li>`).join('');

    root.classList.remove('hidden');
    root.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="checklist-modal-title" class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-brand/50 backdrop-blur-sm print:static print:block print:p-0 print:bg-white print:backdrop-blur-none">
      <div class="bg-surface-sunken rounded-[3px] shadow-elevated max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden print:max-w-none print:max-h-none print:overflow-visible print:shadow-none print:rounded-none print:bg-white">
        <div class="no-print px-4 sm:px-6 py-3.5 bg-[#015989] text-white flex items-center justify-between gap-3 border-b border-[#033f61]">
          <div class="flex items-center gap-2.5 min-w-0">
            ${icon('landmark', 'w-5 h-5 text-[#7accfc] shrink-0')}
            <h2 id="checklist-modal-title" class="text-base font-bold truncate font-display">${esc(copy.printTitle)}<span class="hidden sm:inline text-xs font-normal text-[#e9ecef] ml-2">${esc(copy.a4Preview)}</span></h2>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" data-checklist-action="copy" class="inline-flex items-center gap-1.5 min-h-10 px-3 text-xs font-semibold text-white bg-white/10 hover:bg-[#005180] border border-white/20 rounded-[3px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7accfc]">${checklistCopyButtonHtml(copy)}</button>
            <button type="button" data-checklist-action="download" class="inline-flex items-center gap-1.5 min-h-10 px-3 text-xs font-semibold text-white bg-white/10 hover:bg-[#005180] border border-white/20 rounded-[3px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7accfc]">${icon('download', 'w-3.5 h-3.5')}<span class="hidden sm:inline">${esc(copy.saveTxtBtn)}</span></button>
            <button type="button" data-checklist-action="print" class="inline-flex items-center gap-1.5 min-h-10 px-4 text-xs font-bold text-[#015989] bg-white hover:bg-[#e6f3fa] rounded-[3px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7accfc]">${icon('printer', 'w-3.5 h-3.5')}<span>${esc(copy.printPdfBtn)}</span></button>
            <button type="button" data-checklist-action="close" aria-label="${escAttr(copy.closeLabel)}" class="flex items-center justify-center w-10 h-10 text-white/90 hover:text-white hover:bg-[#005180] rounded-[3px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7accfc]">${icon('x', 'w-4 h-4')}</button>
          </div>
        </div>

        <div class="overflow-y-auto scrollbar-thin p-3 sm:p-8 print:p-0 print:overflow-visible">
          <article class="mx-auto w-full max-w-[210mm] bg-white text-ink shadow-elevated ring-1 ring-border-subtle p-6 sm:p-[14mm] space-y-6 print:max-w-none print:shadow-none print:ring-0 print:p-0">
            <section aria-label="${escAttr(copy.counterTriageTitle)}" class="flex items-center justify-between gap-4 rounded-lg border-2 p-3 print-break-inside-avoid ${readyForCounter ? 'border-status-verified bg-emerald-50' : 'border-status-attention bg-amber-50'}">
              <div class="min-w-0 space-y-1">
                <p class="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-subtle">${esc(copy.counterTriageTitle)}</p>
                <p class="text-sm font-bold text-brand">${esc(copy.precheckedBundle)}</p>
                <div class="flex flex-wrap gap-x-3 text-xs font-semibold text-ink">
                  <span>${esc(fmt(copy.counterMandatoryProgress, { verified: metrics.verifiedMandatory, total: metrics.totalMandatory }))}</span>
                  <span>${esc(fmt(copy.counterMismatchCount, { count: mismatchCount }))}</span>
                  <span class="${readyForCounter ? 'text-status-verified' : 'text-status-attention'}">${esc(readyForCounter ? copy.readyForCounter : copy.counterReviewRequired)}</span>
                </div>
              </div>
              <div class="shrink-0 rounded bg-white p-1.5 text-center">
                ${qrSvg}
                <p class="max-w-[72px] text-[8px] leading-tight text-ink-subtle">${esc(copy.counterQrDescription)}</p>
              </div>
            </section>

            <header class="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b-2 border-brand">
              <div class="space-y-1.5 min-w-0">
                <p class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-accent-strong">${icon('landmark', 'w-3.5 h-3.5')}${esc(copy.sheetTitle)}</p>
                <h3 class="text-xl sm:text-2xl font-extrabold text-brand leading-tight">${esc(analysis.formTitle)}</h3>
                <p class="text-sm text-ink-muted">${esc(analysis.issuingDepartment)}</p>
                <p class="text-xs text-ink-subtle font-mono">${esc(fmt(copy.preparedOn, { date: generatedDate }))}</p>
              </div>
              <div class="shrink-0 self-start rounded-xl border-2 px-4 py-2.5 text-center ${scoreBoxTone}">
                <p class="text-[10px] font-bold uppercase tracking-wider">${esc(copy.tripReadiness)}</p>
                <p class="font-display text-3xl font-extrabold tabular-nums leading-none mt-1">${metrics.score}%</p>
                <p class="text-[10px] font-mono mt-1 text-ink-muted">${metrics.verifiedMandatory}/${metrics.totalMandatory} ${esc(copy.mandatoryShort)}</p>
              </div>
            </header>

            <section class="grid grid-cols-1 sm:grid-cols-3 gap-4 print-break-inside-avoid">
              <div class="sm:col-span-2 space-y-1">
                <h4 class="text-[11px] font-bold uppercase tracking-wider text-ink-subtle">${esc(copy.overviewLabel)}</h4>
                <p class="text-sm text-ink leading-relaxed">${esc(analysis.plainLanguageSummary)}</p>
              </div>
              <div class="rounded-lg bg-accent-soft/60 ring-1 ring-accent/20 p-3 space-y-0.5 self-start">
                <p class="text-[11px] font-bold uppercase tracking-wider text-accent-strong">${esc(copy.estimatedVisit)}</p>
                <p class="text-sm font-semibold font-mono text-brand">${esc(analysis.estimatedOfficeTime)}</p>
              </div>
            </section>

            <section class="space-y-2.5">
              <h4 class="flex items-center justify-between text-sm font-bold text-brand">
                <span>${esc(copy.docsToCarry)}</span>
                <span class="text-xs font-mono font-medium text-ink-muted">${esc(fmt(copy.verifiedCount, { a: metrics.verifiedTotal, b: metrics.totalDocs }))}</span>
              </h4>
              <ul class="border border-border-strong rounded-lg divide-y divide-border-subtle overflow-hidden">${docsHtml}</ul>
            </section>

            <section class="space-y-2.5">
              <h4 class="text-sm font-bold text-brand">${esc(copy.formReminders)}</h4>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${fieldsHtml}</div>
            </section>

            <footer class="pt-4 border-t border-border-strong space-y-3 print-break-inside-avoid">
              <ul class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-ink">${bringItems}</ul>
              <p class="text-[11px] text-ink-subtle leading-relaxed">${esc(copy.disclaimer)}</p>
            </footer>
          </article>
        </div>
      </div>
    </div>`;
  }

  async function handleChecklistCopy() {
    if (!analysis) return;
    try {
      await navigator.clipboard.writeText(buildChecklistPlainText());
      checklistCopied = true;
      if (checklistCopiedTimer !== null) clearTimeout(checklistCopiedTimer);
      updateChecklistCopyButton();
      checklistCopiedTimer = setTimeout(() => {
        checklistCopied = false;
        checklistCopiedTimer = null;
        if (isChecklistOpen && analysis) updateChecklistCopyButton();
      }, 2000);
    } catch {
      // Clipboard fallback ignored gracefully, matching the original UI.
    }
  }

  function handleChecklistDownload() {
    if (!analysis) return;
    const content = buildChecklistPlainText();
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gov-copilot-checklist-${analysis.formTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function closeChecklistModal() {
    isChecklistOpen = false;
    renderChecklistModal();
    syncFocusTrap();
  }

  // ---------------------------------------------------------------------------
  // Progress rail, mobile action bar, hero slider, OOD modal
  // ---------------------------------------------------------------------------
  function stripPrefix(label) {
    return String(label || '').replace(/^\s*\d+\.\s*/, '');
  }

  function renderProgressRail() {
    const copy = currentCopy();
    const hasAnalysis = Boolean(analysis);
    const currentStep = !analysis ? 1 : Object.keys(verifications).length > 0 ? 3 : 2;
    const readiness = analysis ? computeReadinessScore(analysis, verifications) : null;

    for (let n = 1; n <= 3; n += 1) {
      const btn = byId(`progress-step-${n}`);
      if (!btn) continue;
      const enabled = n === 1 || hasAnalysis;
      const done = hasAnalysis && n < currentStep;
      const active = n === currentStep;
      const label = stripPrefix(copy[`step${n}Label`] || '');

      btn.disabled = !enabled;
      if (active) btn.setAttribute('aria-current', 'step');
      else btn.removeAttribute('aria-current');
      btn.className =
        'relative inline-flex items-center gap-2 min-h-11 py-3 text-xs sm:text-[13px] whitespace-nowrap transition-colors border-b-[3px] -mb-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0178ba] ' +
        (enabled ? 'cursor-pointer' : 'cursor-not-allowed') +
        ' ' +
        (active
          ? 'border-[#FF6B35] text-[#015989] font-bold'
          : done
            ? 'border-transparent text-status-verified font-semibold hover:text-[#015989]'
            : enabled
              ? 'border-transparent text-[#464646] hover:text-[#015989]'
              : 'border-transparent text-[#8c8c8c]');
      btn.innerHTML = `<span class="font-mono text-[11px] font-bold tabular-nums ${active ? 'text-[#FF6B35]' : done ? 'text-status-verified' : 'text-[#8c8c8c]'}">${done ? icon('check', 'w-3.5 h-3.5 inline') : `0${n}`}</span><span>${esc(label)}</span>`;
    }

    const badge = byId('progress-score');
    if (!badge) return;
    const show = hasAnalysis && currentStep >= 2 && readiness !== null;
    badge.hidden = !show;
    if (!show) return;
    const score = readiness.score;
    badge.textContent = `${score}%`;
    badge.setAttribute('aria-label', `Readiness ${score} percent`);
    badge.className =
      'shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] text-xs font-mono font-bold tabular-nums border ' +
      (score >= 85
        ? 'bg-emerald-50 text-status-verified border-emerald-300'
        : score >= 40
          ? 'bg-amber-50 text-status-attention border-amber-300'
          : 'bg-[#efefef] text-[#464646] border-[#cccccc]');
  }

  function renderMobileBar() {
    const bar = byId('mobile-action-bar');
    if (!bar) return;
    if (!analysis) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    const copy = currentCopy();
    const readiness = computeReadinessScore(analysis, verifications);
    const score = readiness.score;
    const tone = score >= 85 ? 'text-status-verified' : score >= 40 ? 'text-status-attention' : 'text-ink-muted';

    const scoreEl = byId('mobile-score');
    if (scoreEl) {
      scoreEl.textContent = `${score}%`;
      scoreEl.className = `text-base font-bold leading-none tabular-nums ${tone}`;
    }
    const scoreBtn = byId('mobile-score-btn');
    if (scoreBtn) scoreBtn.setAttribute('aria-label', `Readiness ${score} percent`);
    const checklistBtn = byId('mobile-checklist-btn');
    if (checklistBtn) {
      const label = checklistBtn.querySelector('span');
      if (label) label.textContent = copy.printChecklistBtn;
    }
    const helperBtn = byId('mobile-helper-btn');
    if (helperBtn) helperBtn.setAttribute('aria-label', copy.askHelper);
    const readyLabel = bar.querySelector('[data-copy="readyShort"]');
    if (readyLabel) readyLabel.textContent = copy.readyShort;
  }

  let heroIndex = 0;
  let heroPaused = false;
  let heroTimerId = null;

  function slideText(slide, key) {
    const map = slide && slide[key];
    if (!map) return '';
    return map[language] || map.en || '';
  }

  function renderHero(animate) {
    if (!SLIDES.length) return;
    const slide = SLIDES[heroIndex] || SLIDES[0];
    const title = slideText(slide, 'title');
    const src = slide.src || `/static/slides/${slide.id}.jpg`;
    const img = byId('hero-image');
    if (img) {
      img.src = src;
      img.alt = title;
    }
    const tag = byId('hero-tag');
    if (tag) tag.textContent = slideText(slide, 'tag');
    const titleEl = byId('hero-title');
    if (titleEl) titleEl.textContent = title;
    const subtitleEl = byId('hero-subtitle');
    if (subtitleEl) subtitleEl.textContent = slideText(slide, 'subtitle');

    const tabs = byId('hero-tabs');
    if (tabs) {
      tabs.innerHTML = SLIDES.map((s, i) => {
        const active = i === heroIndex;
        return `<button type="button" role="tab" data-slide-index="${i}" aria-selected="${active}" aria-label="Slide ${i + 1}: ${escAttr(slideText(s, 'title'))}" class="hero-tab h-2 rounded-[2px] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${active ? 'w-7 bg-[#FF6B35]' : 'w-2.5 bg-white/60 hover:bg-white'}"></button>`;
      }).join('');
    }

    const slideEl = byId('hero-slide');
    if (slideEl && animate) {
      slideEl.classList.remove('gc-slide-fade');
      void slideEl.offsetWidth;
      slideEl.classList.add('gc-slide-fade');
    }
  }

  function startHeroTimer() {
    if (heroTimerId !== null) return;
    heroTimerId = setInterval(() => {
      if (heroPaused || !SLIDES.length) return;
      heroIndex = (heroIndex + 1) % SLIDES.length;
      renderHero(true);
    }, SLIDE_INTERVAL_MS);
  }

  function renderOodModal() {
    const modal = byId('ood-modal');
    if (!modal) return;
    if (!oodWarning) {
      modal.hidden = true;
      return;
    }
    modal.hidden = false;
    const result = oodWarning.result || {};
    const title = byId('ood-warning-title');
    const message = byId('ood-warning-message');
    const detected = byId('ood-detected');
    const fileName = byId('ood-file-name');
    if (title) title.textContent = result.warningTitle || '';
    if (message) message.textContent = result.warningMessage || '';
    if (detected) detected.textContent = `Detected: ${result.documentTypeDetected || ''}`;
    if (fileName) {
      fileName.textContent = oodWarning.file ? oodWarning.file.fileName : '';
      fileName.hidden = !(oodWarning.file && oodWarning.file.fileName);
    }
  }

  function renderLayout() {
    const step1View = byId('step1-view');
    const resultView = byId('result-view');
    const hasAnalysis = Boolean(analysis);
    if (step1View) step1View.hidden = hasAnalysis;
    if (resultView) resultView.hidden = !hasAnalysis;
    renderProgressRail();
    renderMobileBar();
  }

  function handleLanguageChange(nextLang) {
    if (nextLang === language) return;
    language = nextLang;
    languageRef = nextLang;
    document.documentElement.lang = nextLang;

    applyStaticCopy();
    renderImportantLinks();
    renderHero(false);
    renderProgressRail();
    renderStep1();

    stopStep2Speech();
    renderStep2();
    renderStep3();
    renderMobileBar();
    renderOodModal();
    renderHelper();
    renderChecklistModal();
    renderToasts();
    syncFocusTrap();
  }

  function handleWipeSessionData() {
    sessionGeneration += 1;
    sessionAbortController.abort();
    sessionAbortController = new AbortController();

    stopProgressTimer();
    progressStage = 0;
    stopStep2Speech();
    stopHelperSpeech();
    stopHelperVoice();
    if (checklistCopiedTimer !== null) {
      clearTimeout(checklistCopiedTimer);
      checklistCopiedTimer = null;
    }
    checklistCopied = false;

    uploadedForm = null;
    activePresetId = null;
    analysis = null;
    isAnalyzing = false;
    verifications = {};
    unmatchedAlert = null;
    verifyingTargetId = null;
    isValidatingOodForm = false;
    oodValidatingTargetId = null;
    oodWarning = null;
    isChecklistOpen = false;
    isHelperOpen = false;
    helperMessages = [];
    toasts = [];

    helperInput = '';
    helperSending = false;
    helperListening = false;
    helperSpeakingId = null;
    helperIdCounter = 0;
    helperRequestSeq += 1;
    completedForm = null;
    completedFormReview = null;
    pendingRowId = undefined;
    isDraggingGeneral = false;
    isDraggingUpload = false;
    step2SearchQuery = '';

    renderToasts();
    renderOodModal();
    renderChecklistModal();
    renderStep2();
    renderStep3();
    renderHelper();
    renderStep1();
    renderLayout();
    syncFocusTrap();
  }

  // ---------------------------------------------------------------------------
  // Quick voice & text helper drawer
  // ---------------------------------------------------------------------------
  function openHelperDrawer() {
    isHelperOpen = true;
    renderHelper();
    syncFocusTrap();
  }

  function stopHelperVoice() {
    const recognition = recognitionRef;
    if (recognition) {
      try {
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        recognition.stop();
      } catch {
        // ignore
      }
    }
    recognitionRef = null;
    helperListening = false;
  }

  function stopHelperSpeech() {
    helperSpeechSeq += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    helperSpeakingId = null;
  }

  function handleCloseHelperDrawer() {
    stopHelperVoice();
    stopHelperSpeech();
    isHelperOpen = false;
    renderHelper();
    syncFocusTrap();
  }

  function renderHelperContext() {
    const contextTitle = byId('helper-context-title');
    if (!contextTitle) return;
    const copy = currentCopy();
    contextTitle.textContent = analysis ? analysis.formTitle : copy.helperGeneralContext;
  }

  function helperSourceBlockHtml(msg, copy) {
    const hasSources = Array.isArray(msg.sources) && msg.sources.length > 0;
    const hasSearch = Boolean(msg.searchSuggestionsHtml);
    if (!hasSources && !hasSearch) return '';

    const sourcesHtml = hasSources
      ? `<div class="space-y-1.5">
          <div class="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
            ${icon('shield-check', 'w-3.5 h-3.5 text-status-verified shrink-0')}
            <span>Verified Official Sources</span>
          </div>
          <div class="flex flex-wrap gap-1.5">
            ${msg.sources.map((source) => `<a href="${escAttr(source.url)}" target="_blank" rel="noopener noreferrer" title="${escAttr(source.title)}" class="inline-flex items-center gap-1.5 max-w-full px-2.5 py-1 rounded-full border text-[11px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${source.isOfficialGov ? 'bg-emerald-50/95 text-emerald-950 border-emerald-200 ring-1 ring-amber-300/60 hover:bg-emerald-100/80 hover:border-amber-400' : 'bg-surface-sunken/80 text-ink-muted border-border-subtle hover:border-border-strong hover:text-ink'}">
              ${source.isOfficialGov ? icon('shield-check', 'w-3 h-3 text-status-verified shrink-0') : icon('check-circle-2', 'w-3 h-3 text-ink-subtle shrink-0')}
              <span class="truncate max-w-[190px]">${esc(source.title)}</span>
              ${source.isOfficialGov ? '<span class="shrink-0 rounded bg-amber-100 px-1 py-0.2 text-[9px] font-bold uppercase tracking-wide text-amber-900">.gov.lk</span>' : ''}
              ${icon('external-link', 'w-2.5 h-2.5 shrink-0 opacity-70')}
            </a>`).join('')}
          </div>
        </div>`
      : '';

    const searchHtml = hasSearch
      ? `<details class="group ${hasSources ? 'border-t border-border-subtle/70 pt-1.5' : ''}">
          <summary class="flex items-center justify-between gap-2 text-[11px] font-medium text-ink-subtle hover:text-ink cursor-pointer list-none select-none [&::-webkit-details-marker]:hidden">
            <span>Google Search suggestions</span>
            ${icon('chevron-down', 'w-3.5 h-3.5 transition-transform duration-150 group-open:rotate-180')}
          </summary>
          <div class="mt-2 overflow-x-auto max-w-full rounded-lg bg-canvas/70 p-1.5">${msg.searchSuggestionsHtml}</div>
        </details>`
      : '';

    return `<div class="w-full mt-1 rounded-xl border border-border-subtle bg-surface/90 px-3 py-2.5 space-y-2 shadow-card">${sourcesHtml}${searchHtml}</div>`;
  }

  function helperMessageHtml(msg, copy) {
    const isUser = msg.role === 'user';
    const isSpeaking = !isUser && helperSpeakingId === msg.id;
    const bubbleContent = isUser
      ? `<p class="whitespace-pre-wrap leading-relaxed">${esc(msg.text)}</p>`
      : `<div class="max-w-none text-sm leading-7 text-ink">${renderMarkdown(msg.text)}</div>`;

    return `<div class="flex gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}">
      <span class="mt-5 flex items-center justify-center w-7 h-7 rounded-[3px] shrink-0 ${isUser ? 'bg-[#464646] text-white' : 'bg-[#015989] text-[#7accfc]'}" aria-hidden="true">
        ${icon(isUser ? 'user' : 'landmark', 'w-3.5 h-3.5')}
      </span>
      <div class="flex flex-col gap-1 max-w-[84%] ${isUser ? 'items-end' : 'items-start'}">
        <span class="px-1 text-[11px] font-semibold text-ink-subtle">${esc(isUser ? copy.you : 'Gov-Copilot')}</span>
        <div class="px-4 py-3 text-sm leading-relaxed shadow-card ${isUser ? 'bg-[#015989] text-white rounded-[3px]' : 'bg-white text-ink border border-[#dcdcdc] rounded-[3px]'}">${bubbleContent}</div>
        ${!isUser ? helperSourceBlockHtml(msg, copy) : ''}
        <div class="flex items-center gap-2 px-1 text-[11px] text-ink-subtle font-mono tabular-nums">
          <span>${esc(msg.timestamp)}</span>
          ${!isUser ? `<button type="button" data-helper-speak="${escAttr(msg.id)}" aria-label="${escAttr(isSpeaking ? copy.stopBtn : copy.listenBtn)}" class="inline-flex items-center gap-1 min-h-11 px-2.5 rounded-full text-ink-muted hover:text-brand hover:bg-surface-sunken cursor-pointer">
            ${isSpeaking ? `${icon('volume-x', 'w-3.5 h-3.5 text-accent')}<span>${esc(copy.stopBtn)}</span>` : `${icon('volume-2', 'w-3.5 h-3.5')}<span>${esc(copy.listenBtn)}</span>`}
          </button>` : ''}
        </div>
      </div>
    </div>`;
  }

  function renderHelperBody(scrollToBottom) {
    const body = byId('helper-body');
    if (!body || !isHelperOpen) return;
    const copy = currentCopy();
    const previousScrollTop = body.scrollTop;
    const activePreset = getActivePreset();
    let suggestions = null;
    if (activePreset && activePreset.suggestedQuestions && Array.isArray(activePreset.suggestedQuestions[language])) {
      suggestions = activePreset.suggestedQuestions[language];
    }
    if (suggestions == null) suggestions = DEFAULT_SUGGESTIONS[language] || [];

    if (helperMessages.length === 0) {
      const suggestionLabel = activePreset
        ? fmt(copy.helperSuggestedFor, { code: activePreset.code })
        : copy.helperQuickTitle;
      body.innerHTML = `<div class="space-y-5 py-2">
        <p class="text-sm text-ink-muted leading-relaxed">${esc(copy.helperIntro)}</p>
        <div class="space-y-2.5">
          <p class="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
            ${icon('sparkles', 'w-3.5 h-3.5 text-accent')}
            ${esc(suggestionLabel)}
          </p>
          <div class="flex flex-col gap-2">
            ${suggestions.map((q) => `<button type="button" data-helper-question="${escAttr(q)}" class="text-left text-[13px] px-4 py-3 rounded-2xl border border-border-subtle bg-surface shadow-card hover:border-accent hover:shadow-elevated text-brand transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">${esc(q)}</button>`).join('')}
          </div>
        </div>
      </div>`;
    } else {
      const sendingHtml = helperSending
        ? `<div class="flex items-center gap-2.5 pl-1" role="status">
            <span class="flex items-center justify-center w-7 h-7 rounded-[3px] bg-[#015989] text-[#7accfc]">${icon('landmark', 'w-3.5 h-3.5')}</span>
            <span class="flex items-center gap-1 px-3.5 py-3 rounded-2xl rounded-tl-md bg-surface border border-border-subtle shadow-card">
              ${[0, 1, 2].map(() => '<span class="gc-dot w-1.5 h-1.5 rounded-full bg-accent"></span>').join('')}
            </span>
            <span class="text-xs text-ink-subtle">Checking form rules…</span>
          </div>`
        : '';
      body.innerHTML = helperMessages.map((msg) => helperMessageHtml(msg, copy)).join('') + sendingHtml;
    }

    if (scrollToBottom) {
      requestAnimationFrame(() => {
        if (isHelperOpen) body.scrollTop = body.scrollHeight;
      });
    } else {
      body.scrollTop = previousScrollTop;
    }
  }

  function updateHelperForm() {
    const copy = currentCopy();
    const input = byId('helper-input');
    if (input) {
      if (input.value !== helperInput) input.value = helperInput;
      input.placeholder = helperListening ? 'Listening… speak now' : copy.helperPlaceholder;
      input.setAttribute('aria-label', copy.helperPlaceholder);
    }

    const strip = byId('helper-completed-strip');
    if (strip) {
      strip.hidden = !completedForm;
      if (completedForm) {
        const name = byId('helper-completed-name');
        const status = byId('helper-completed-status');
        if (name) name.textContent = completedForm.fileName;
        if (status) status.textContent = completedFormReview ? copy.helperReviewComplete : copy.helperReviewReady;
      }
    }

    const removeBtn = byId('helper-remove-form-btn');
    if (removeBtn) removeBtn.disabled = helperSending;
    const attachBtn = byId('helper-attach-btn');
    if (attachBtn) {
      attachBtn.disabled = helperSending;
      attachBtn.setAttribute('aria-label', copy.helperAttachForm);
      attachBtn.setAttribute('title', copy.helperAttachForm);
    }

    const voiceWrap = byId('helper-voice-wrap');
    const voiceBtn = byId('helper-voice-btn');
    if (voiceWrap && voiceBtn) {
      voiceWrap.querySelectorAll('.gc-voice-ring').forEach((el) => el.remove());
      if (helperListening) {
        voiceWrap.insertAdjacentHTML(
          'afterbegin',
          '<span aria-hidden="true" class="gc-voice-ring absolute inset-0 rounded-full bg-status-wrong/40"></span><span aria-hidden="true" class="gc-voice-ring gc-delay absolute inset-0 rounded-full bg-status-wrong/30"></span>'
        );
      }
      const voiceLabel = helperListening ? copy.voiceStop : copy.voiceStart;
      voiceBtn.setAttribute('aria-label', voiceLabel);
      voiceBtn.setAttribute('aria-pressed', String(helperListening));
      voiceBtn.setAttribute('title', voiceLabel);
      voiceBtn.className =
        'relative flex items-center justify-center w-11 h-11 rounded-full transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ' +
        (helperListening
          ? 'bg-status-wrong text-white'
          : 'bg-surface-sunken text-brand ring-1 ring-border-strong hover:bg-slate-200/70');
      voiceBtn.innerHTML = icon(helperListening ? 'mic-off' : 'mic', 'w-4 h-4');
    }

    const note = byId('helper-listening-note');
    if (note) {
      note.hidden = !helperListening;
      note.textContent = copy.helperMicActive;
    }

    const sendBtn = byId('helper-send-btn');
    if (sendBtn) {
      const disabled = ((!helperInput.trim() && !(completedForm && !completedFormReview)) || helperSending);
      sendBtn.disabled = disabled;
      sendBtn.setAttribute('aria-label', copy.sendLabel);
      sendBtn.innerHTML = helperSending
        ? icon('loader-2', 'w-4 h-4 animate-spin')
        : icon('send', 'w-4 h-4');
    }

    const voiceUnavailable = byId('helper-voice-btn');
    if (voiceUnavailable && !voiceWrap) {
      // no-op; kept for structural parity if template changes
    }
  }

  function renderHelper() {
    const drawer = byId('helper-drawer');
    const panel = byId('helper-panel');
    const body = byId('helper-body');
    if (!drawer) return;
    drawer.hidden = !isHelperOpen;
    if (isHelperOpen) {
      renderHelperContext();
      renderHelperBody(true);
      if (panel) {
        requestAnimationFrame(() => {
          if (isHelperOpen && panel) panel.classList.remove('translate-x-full');
        });
      }
    } else {
      if (panel) panel.classList.add('translate-x-full');
      if (body) body.innerHTML = '';
    }
    updateHelperForm();
  }

  function handleToggleHelperVoice() {
    if (typeof window === 'undefined') return;
    const copyAtStart = currentCopy();
    if (helperListening) {
      stopHelperVoice();
      updateHelperForm();
      return;
    }

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      pushToast('error', copyAtStart.voiceUnavailableTitle, copyAtStart.voiceUnavailableMsg);
      return;
    }

    const langMeta = getLangMeta(language);
    const recognition = new SpeechRec();
    recognition.lang = langMeta.speechLang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = (event.results && event.results[0] && event.results[0][0] && event.results[0][0].transcript) || '';
      if (transcript.trim()) {
        helperInput = helperInput ? `${helperInput} ${transcript}` : transcript;
        updateHelperForm();
      }
    };
    recognition.onerror = (event) => {
      if (recognitionRef === recognition) recognitionRef = null;
      helperListening = false;
      if (event && event.error === 'not-allowed') {
        pushToast('error', copyAtStart.micBlockedTitle, copyAtStart.micBlockedMsg);
      }
      updateHelperForm();
    };
    recognition.onend = () => {
      if (recognitionRef === recognition) recognitionRef = null;
      helperListening = false;
      updateHelperForm();
    };

    recognitionRef = recognition;
    helperListening = true;
    updateHelperForm();
    try {
      recognition.start();
    } catch {
      if (recognitionRef === recognition) recognitionRef = null;
      helperListening = false;
      updateHelperForm();
    }
  }

  function handleSpeakHelperMessage(msgId) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const msg = helperMessages.find((m) => m.id === msgId);
    if (!msg) return;

    if (helperSpeakingId === msgId) {
      helperSpeechSeq += 1;
      window.speechSynthesis.cancel();
      helperSpeakingId = null;
      renderHelperBody(false);
      return;
    }

    window.speechSynthesis.cancel();
    const langMeta = getLangMeta(language);
    const utterance = new SpeechSynthesisUtterance(String(msg.text || '').replace(/[*#_`]/g, ''));
    utterance.lang = langMeta.speechLang;
    const seq = ++helperSpeechSeq;
    const onDone = () => {
      if (seq !== helperSpeechSeq) return;
      helperSpeakingId = null;
      if (isHelperOpen) renderHelperBody(false);
    };
    utterance.onend = onDone;
    utterance.onerror = onDone;

    helperSpeakingId = msgId;
    renderHelperBody(false);
    window.speechSynthesis.speak(utterance);
  }

  async function handleCompletedFormSelection(file) {
    if (!file) return;
    const gen = sessionGeneration;
    try {
      const encoded = await encodeUploadedFile(file);
      if (gen !== sessionGeneration) return;
      completedForm = encoded;
      completedFormReview = null;
      updateHelperForm();
    } catch (err) {
      if (gen !== sessionGeneration) return;
      pushToast(
        'error',
        'Could not add completed form',
        err instanceof Error ? err.message : 'Please select a valid JPG, PNG, WebP, or PDF file.'
      );
    }
  }

  async function submitHelper(questionOverride) {
    const copyAtStart = currentCopy();
    const questionText =
      String(questionOverride != null ? questionOverride : helperInput).trim() ||
      (completedForm && !completedFormReview ? copyAtStart.helperReviewPrompt : '');
    if (!questionText || helperSending) return;

    const formToReview = completedForm && !completedFormReview ? completedForm : null;
    const langAtStart = language;
    const signal = sessionAbortController.signal;
    const analysisAtStart = analysis;
    const verificationsAtStart = verifications;
    const reviewAtStart = completedFormReview;
    const history = helperMessages.slice(-4).map((m) => ({
      id: m.id,
      role: m.role,
      text: m.text,
      timestamp: m.timestamp,
    }));

    helperIdCounter += 1;
    const userMsg = {
      id: `user-${helperIdCounter}`,
      role: 'user',
      text: questionText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    helperMessages = [...helperMessages, userMsg];
    helperInput = '';
    helperSending = true;
    const token = ++helperRequestSeq;
    renderHelperBody(true);
    updateHelperForm();

    try {
      const res = await fetch('/api/ask-helper', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({
          question: questionText,
          language: langAtStart,
          formContext: analysisAtStart,
          verifications: verificationsAtStart,
          completedForm: formToReview
            ? {
                fileData: formToReview.base64Data,
                mimeType: formToReview.mimeType,
              }
            : undefined,
          completedFormReview: reviewAtStart ?? undefined,
          history,
        }),
      });

      const data = await res.json();
      if (signal.aborted) return;
      if (!res.ok || !data.answer) {
        throw new Error(data.error || 'Could not get a response from Gov-Copilot.');
      }

      if (formToReview) {
        completedFormReview = data.reviewSummary || data.answer;
      }

      const normalizedSources = Array.isArray(data.sources)
        ? data.sources.filter((s) => Boolean(s && typeof s.url === 'string' && typeof s.title === 'string'))
        : [];

      helperIdCounter += 1;
      helperMessages = [
        ...helperMessages,
        {
          id: `assistant-${helperIdCounter}`,
          role: 'assistant',
          text: data.answer,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          sources: normalizedSources,
          searchSuggestionsHtml:
            typeof data.searchSuggestionsHtml === 'string' && data.searchSuggestionsHtml.trim()
              ? data.searchSuggestionsHtml
              : null,
        },
      ];
    } catch (err) {
      if (signal.aborted) return;
      pushToast(
        'error',
        copyAtStart.helperFailTitle,
        err instanceof Error ? err.message : 'Please try again in a moment.'
      );
    } finally {
      if (token === helperRequestSeq) {
        helperSending = false;
        if (isHelperOpen) {
          renderHelperBody(true);
          updateHelperForm();
        }
      }
    }
  }

  function openChecklistModal() {
    if (!analysis) return;
    isChecklistOpen = true;
    renderChecklistModal();
    syncFocusTrap();
  }

  // ---------------------------------------------------------------------------
  // Event wiring
  // ---------------------------------------------------------------------------
  function isStep1Busy() {
    return isAnalyzing || isValidatingOodForm;
  }

  function findStep3Dropzone(target) {
    return target && typeof target.closest === 'function'
      ? target.closest('[data-auto-dropzone]')
      : null;
  }

  function setGeneralDragVisual(active) {
    const zone = document.querySelector('[data-auto-dropzone]');
    if (!zone) return;
    zone.classList.toggle('border-[#0178ba]', active);
    zone.classList.toggle('bg-[#e6f3fa]', active);
    zone.classList.toggle('border-[#cccccc]', !active);
    zone.classList.toggle('bg-[#fafafa]', !active);
    zone.classList.toggle('hover:border-[#015989]', !active);
    zone.classList.toggle('hover:bg-[#f2f8fc]', !active);
  }

  function onDocumentClick(event) {
    const raw = event.target;
    const target = raw instanceof Element ? raw : raw && raw.parentElement;
    if (!target) return;

    const langBtn = target.closest('[data-lang]');
    if (langBtn) {
      handleLanguageChange(langBtn.getAttribute('data-lang'));
      return;
    }

    const toastDismiss = target.closest('[data-toast-dismiss]');
    if (toastDismiss) {
      dismissToast(toastDismiss.getAttribute('data-toast-dismiss'));
      return;
    }

    if (target.closest('#wipe-session-btn')) {
      handleWipeSessionData();
      return;
    }

    if (
      target.closest('#open-helper-btn') ||
      target.closest('#helper-cta-btn') ||
      target.closest('#mobile-helper-btn')
    ) {
      openHelperDrawer();
      return;
    }

    if (
      target.closest('#helper-close-btn') ||
      target.closest('#helper-backdrop')
    ) {
      handleCloseHelperDrawer();
      return;
    }

    if (target.closest('#helper-voice-btn')) {
      handleToggleHelperVoice();
      return;
    }

    if (target.closest('#helper-attach-btn')) {
      if (helperSending) return;
      const input = byId('helper-completed-input');
      if (input) input.click();
      return;
    }

    if (target.closest('#helper-remove-form-btn')) {
      completedForm = null;
      completedFormReview = null;
      updateHelperForm();
      return;
    }

    const helperQuestion = target.closest('[data-helper-question]');
    if (helperQuestion) {
      void submitHelper(helperQuestion.getAttribute('data-helper-question'));
      return;
    }

    const helperSpeak = target.closest('[data-helper-speak]');
    if (helperSpeak) {
      handleSpeakHelperMessage(helperSpeak.getAttribute('data-helper-speak'));
      return;
    }

    if (
      target.closest('#ood-close-btn') ||
      target.closest('#ood-backdrop') ||
      target.closest('#ood-upload-gov-btn')
    ) {
      handleOodUploadGovernmentDoc();
      return;
    }

    if (target.closest('#ood-analyze-anyway-btn')) {
      handleOodAnalyzeAnyway();
      return;
    }

    const checklistBtn = target.closest('[data-checklist-action]');
    if (checklistBtn) {
      const action = checklistBtn.getAttribute('data-checklist-action');
      if (action === 'copy') void handleChecklistCopy();
      else if (action === 'download') handleChecklistDownload();
      else if (action === 'print') window.print();
      else if (action === 'close') closeChecklistModal();
      return;
    }

    const presetBtn = target.closest('[data-preset-button]');
    if (presetBtn) {
      if (isStep1Busy()) return;
      const presetId = presetBtn.getAttribute('data-preset-button');
      const preset = PRESETS.find((p) => p.id === presetId);
      if (preset) void handleAnalyzePreset(preset);
      return;
    }

    if (target.closest('#upload-drop-btn')) {
      if (isStep1Busy() || uploadedForm) return;
      const input = byId('form-file-input');
      if (input) input.click();
      return;
    }

    if (target.closest('#choose-another-btn')) {
      if (isStep1Busy()) return;
      const input = byId('form-file-input');
      if (input) input.click();
      return;
    }

    if (target.closest('#remove-form-btn')) {
      if (isStep1Busy()) return;
      handleSelectFormFile(null);
      return;
    }

    if (target.closest('#analyze-uploaded-btn')) {
      if (isStep1Busy() || !uploadedForm) return;
      void handleAnalyzeUploaded();
      return;
    }

    if (target.closest('#step2-speak-btn')) {
      handleToggleStep2Speak();
      return;
    }

    if (target.closest('#step2-start-over-btn')) {
      handleSwitchForm();
      return;
    }

    const step3Action = target.closest('[data-step3-action]');
    if (step3Action) {
      const action = step3Action.getAttribute('data-step3-action');
      const docId = step3Action.getAttribute('data-doc-id');
      if (action === 'open-checklist') {
        openChecklistModal();
      } else if (action === 'auto-drop') {
        if (verifyingTargetId !== null || oodValidatingTargetId !== null) return;
        pendingRowId = undefined;
        const input = byId('step3-general-input');
        if (input) input.click();
      } else if (action === 'row-pick' && docId) {
        if (verifyingTargetId !== null || oodValidatingTargetId !== null) return;
        openRowPicker(docId, step3Action.getAttribute('data-camera') === 'true');
      } else if (action === 'remove-verification' && docId) {
        if (verifyingTargetId !== null || oodValidatingTargetId !== null) return;
        handleRemoveVerification(docId);
      } else if (action === 'dismiss-unmatched') {
        unmatchedAlert = null;
        renderStep3();
      } else if (action === 'sample') {
        if (verifyingTargetId !== null || oodValidatingTargetId !== null) return;
        const kind = step3Action.getAttribute('data-kind');
        if (kind) void handleRunSample(kind);
      }
      return;
    }

    const slideTab = target.closest('[data-slide-index]');
    if (slideTab) {
      const idx = Number(slideTab.getAttribute('data-slide-index'));
      if (Number.isFinite(idx) && idx >= 0 && idx < SLIDES.length) {
        heroIndex = idx;
        renderHero(true);
      }
      return;
    }

    const progressBtn = target.closest('[data-step]');
    if (progressBtn) {
      const n = Number(progressBtn.getAttribute('data-step'));
      if (n === 1) {
        handleSwitchForm();
      } else if (n === 2 && analysis) {
        const el = byId('step2-container');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (n === 3 && analysis) {
        const el = byId('step3-container');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }

    if (target.closest('#mobile-score-btn')) {
      const el = byId('step3-container');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    if (target.closest('#mobile-checklist-btn')) {
      openChecklistModal();
      return;
    }
  }

  function wireEvents() {
    document.addEventListener('keydown', onGlobalKeydown, true);
    document.addEventListener('click', onDocumentClick);

    // Step 1 file input and drag/drop
    const formInput = byId('form-file-input');
    if (formInput) {
      formInput.addEventListener('change', (event) => {
        const el = event.target;
        const files = el && el.files ? Array.from(el.files) : [];
        if (el) el.value = '';
        if (isStep1Busy()) return;
        void handleFormUploadFiles(files);
      });
    }

    const uploadEmpty = byId('upload-empty');
    if (uploadEmpty) {
      uploadEmpty.addEventListener('dragenter', (event) => {
        event.preventDefault();
        if (isStep1Busy() || uploadedForm) return;
        isDraggingUpload = true;
        updateUploadDropzoneDragState();
      });
      uploadEmpty.addEventListener('dragover', (event) => {
        event.preventDefault();
        if (isStep1Busy() || uploadedForm) return;
        if (!isDraggingUpload) {
          isDraggingUpload = true;
          updateUploadDropzoneDragState();
        }
      });
      uploadEmpty.addEventListener('dragleave', (event) => {
        if (event.relatedTarget && uploadEmpty.contains(event.relatedTarget)) return;
        if (!isDraggingUpload) return;
        isDraggingUpload = false;
        updateUploadDropzoneDragState();
      });
      uploadEmpty.addEventListener('drop', (event) => {
        event.preventDefault();
        const wasDragging = isDraggingUpload;
        isDraggingUpload = false;
        if (wasDragging) updateUploadDropzoneDragState();
        if (isStep1Busy() || uploadedForm) return;
        const files = event.dataTransfer && event.dataTransfer.files
          ? Array.from(event.dataTransfer.files)
          : [];
        void handleFormUploadFiles(files);
      });
    }

    // Step 2 search and delegated buttons
    const step2Container = byId('step2-container');
    if (step2Container) {
      step2Container.addEventListener('input', (event) => {
        const el = event.target;
        if (el && el.id === 'step2-search-input') {
          step2SearchQuery = el.value;
          updateStep2Fields();
        }
      });
    }

    // Step 3 file inputs and drag/drop
    const step3Container = byId('step3-container');
    if (step3Container) {
      step3Container.addEventListener('change', (event) => {
        const el = event.target;
        if (!el || !el.id) return;
        if (el.id === 'step3-general-input') {
          const files = el.files ? Array.from(el.files) : [];
          el.value = '';
          pendingRowId = undefined;
          if (verifyingTargetId !== null || oodValidatingTargetId !== null) return;
          void handleSelectedFiles(files, undefined);
        } else if (el.id === 'step3-row-input' || el.id === 'step3-camera-input') {
          const files = el.files ? Array.from(el.files) : [];
          el.value = '';
          const targetId = pendingRowId;
          pendingRowId = undefined;
          if (verifyingTargetId !== null || oodValidatingTargetId !== null) return;
          void handleSelectedFiles(files, targetId);
        }
      });

      step3Container.addEventListener('dragenter', (event) => {
        if (!findStep3Dropzone(event.target)) return;
        event.preventDefault();
        if (verifyingTargetId !== null || oodValidatingTargetId !== null) return;
        if (!isDraggingGeneral) {
          isDraggingGeneral = true;
          setGeneralDragVisual(true);
        }
      });
      step3Container.addEventListener('dragover', (event) => {
        if (!findStep3Dropzone(event.target)) return;
        event.preventDefault();
        if (verifyingTargetId !== null || oodValidatingTargetId !== null) return;
        if (!isDraggingGeneral) {
          isDraggingGeneral = true;
          setGeneralDragVisual(true);
        }
      });
      step3Container.addEventListener('dragleave', (event) => {
        const zone = findStep3Dropzone(event.target);
        if (!zone) return;
        if (event.relatedTarget && zone.contains(event.relatedTarget)) return;
        if (!isDraggingGeneral) return;
        isDraggingGeneral = false;
        setGeneralDragVisual(false);
      });
      step3Container.addEventListener('drop', (event) => {
        const zone = findStep3Dropzone(event.target);
        if (!zone) return;
        event.preventDefault();
        if (isDraggingGeneral) {
          isDraggingGeneral = false;
          setGeneralDragVisual(false);
        }
        if (verifyingTargetId !== null || oodValidatingTargetId !== null) return;
        pendingRowId = undefined;
        const files = event.dataTransfer && event.dataTransfer.files
          ? Array.from(event.dataTransfer.files)
          : [];
        void handleSelectedFiles(files, undefined);
      });
    }

    // Helper form
    const helperForm = byId('helper-form');
    if (helperForm) {
      helperForm.addEventListener('submit', (event) => {
        event.preventDefault();
        void submitHelper();
      });
    }

    const helperInputEl = byId('helper-input');
    if (helperInputEl) {
      helperInputEl.addEventListener('input', (event) => {
        helperInput = event.target.value || '';
        updateHelperForm();
      });
    }

    const helperCompletedInput = byId('helper-completed-input');
    if (helperCompletedInput) {
      helperCompletedInput.addEventListener('change', (event) => {
        const el = event.target;
        const file = el && el.files && el.files[0];
        if (el) el.value = '';
        if (file) void handleCompletedFormSelection(file);
      });
    }

    // Hero carousel hover/focus pause + tab delegation
    const hero = byId('hero-slider');
    if (hero) {
      hero.addEventListener('mouseenter', () => {
        heroPaused = true;
      });
      hero.addEventListener('mouseleave', () => {
        heroPaused = false;
      });
      hero.addEventListener('focusin', () => {
        heroPaused = true;
      });
      hero.addEventListener('focusout', (event) => {
        if (event.relatedTarget && hero.contains(event.relatedTarget)) return;
        heroPaused = false;
      });
    }
  }

  function init() {
    wireEvents();
    applyStaticCopy();
    renderImportantLinks();
    renderHero(false);
    startHeroTimer();

    renderOodModal();
    renderChecklistModal();
    renderHelper();
    renderToasts();
    renderStep1();
    renderStep2();
    renderStep3();
    renderLayout();

    // Initial helper form state (send disabled, etc.)
    updateHelperForm();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
