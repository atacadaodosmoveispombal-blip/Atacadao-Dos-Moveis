(() => {
  'use strict';

  const url = 'https://ejcmuygnfrmytdqlyhjr.supabase.co';
  const key = 'sb_publishable__J4jaeMvdcVL9EguRpCApw_nV2ymCUP';
  if (!window.supabase?.createClient) {
    // Nunca mantenha o catálogo demonstrativo quando o cliente do banco não
    // estiver disponível. Produtos, preço e estoque devem ter uma única
    // fonte: o catálogo publicado no Supabase.
    products.splice(0, products.length);
    render();
    console.warn('Não foi possível iniciar o catálogo do Supabase.');
    return;
  }
  const cms = window.supabase.createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  window.atacarejoDb = cms;
  const imageFallback = 'assets/logo-atacarejo-2026-v2.png';
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const safeNavigationUrl = value => {
    try {
      const target = new URL(String(value || ''), location.href);
      return ['http:', 'https:', 'mailto:', 'tel:'].includes(target.protocol) ? target.href : '#catalogo';
    } catch { return '#catalogo'; }
  };
  function navigateCmsTarget(value) {
    if (String(value || '').trim() === 'whatsapp') {
      window.openWhatsApp?.();
      return;
    }
    location.href = safeNavigationUrl(value);
  }
  function applyHeroSlideCopy(item) {
    if (!item) return;
    const hero = document.querySelector('.hero');
    const title = hero?.querySelector('h1');
    const subtitle = hero?.querySelector('.hero-copy>p:not(.eyebrow)');
    const button = hero?.querySelector('.hero-copy .btn');
    if (title && item.title) title.textContent = item.title;
    if (subtitle && item.subtitle) subtitle.textContent = item.subtitle;
    if (button) {
      button.hidden = !item.buttonText;
      if (item.buttonText) button.firstChild.textContent = `${item.buttonText} `;
      if (item.buttonUrl) button.onclick = () => navigateCmsTarget(item.buttonUrl);
    }
  }
  document.querySelector('.hero-carousel')?.addEventListener('atacarejo:hero-slide-change', event => applyHeroSlideCopy(event.detail));
  const storefrontBrl = value => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  let deepLinkOpened = false;
  let bootTimer;
  let bootRevision = 0;

  function campaignMeta(banner, prefix) {
    const entry = (banner?.display_locations || []).find(item => String(item).startsWith(`${prefix}:`));
    if (entry) return entry.slice(prefix.length + 1);
    const parameter = ({ preset: 'campaign_template', layout: 'campaign_layout', style: 'campaign_style', theme: 'campaign_theme', image: 'campaign_image', rule: 'campaign_rule', duration: 'campaign_duration', end: 'campaign_end', countdown: 'campaign_countdown' })[prefix];
    if (!parameter || !banner?.button_url) return '';
    try { return new URL(banner.button_url, location.href).searchParams.get(parameter) || ''; }
    catch { return ''; }
  }
  function applyCampaignLook(element, banner) {
    if (!element) return;
    ['campaignPreset','campaignStyle','campaignTheme','campaignLayout'].forEach(key => { delete element.dataset[key]; });
    element.classList.remove('campaign-countdown');
    if (!banner) return;
    const preset = campaignMeta(banner, 'preset');
    const style = campaignMeta(banner, 'style');
    const theme = campaignMeta(banner, 'theme');
    const layout = campaignMeta(banner, 'layout');
    if (preset) element.dataset.campaignPreset = preset;
    if (style) element.dataset.campaignStyle = style;
    if (theme) element.dataset.campaignTheme = theme;
    if (layout) element.dataset.campaignLayout = layout;
    element.classList.toggle('campaign-countdown', campaignMeta(banner, 'countdown') === 'true');
  }

  function storefrontProductImage(product) {
    const images = [...(product?.product_images || [])].filter(item => item.media_type !== 'video').sort((a, b) => Number(Boolean(b.is_cover)) - Number(Boolean(a.is_cover)) || Number(a.sort_order || 0) - Number(b.sort_order || 0));
    return images[0]?.image_url || '';
  }
  function campaignVisualProductRows(banner, productRows, promotions) {
    const promotion = promotions.find(item => item.id === banner?.promotion_id);
    const linked = new Set((promotion?.promotion_products || []).map(item => String(item.product_id)));
    let rows = productRows.filter(item => linked.has(String(item.id)));
    if (!rows.length && banner?.category_id) rows = productRows.filter(item => String(item.category_id) === String(banner.category_id));
    return rows.filter(item => storefrontProductImage(item));
  }
  function campaignVisualProducts(banner, productRows, promotions) {
    const selected = campaignVisualProductRows(banner, productRows, promotions);
    const focusCategory = banner?.category_id || selected[0]?.category_id;
    const related = focusCategory ? productRows.filter(item => String(item.category_id) === String(focusCategory)) : productRows;
    return [...selected, ...related].map(storefrontProductImage).filter(Boolean).filter((url, index, list) => list.indexOf(url) === index).slice(0, 4);
  }
  function campaignCountdown(endAt) {
    if (!endAt) return 'POR POUCO TEMPO';
    const remaining = Math.max(0, new Date(endAt).getTime() - Date.now());
    const days = Math.floor(remaining / 86400000);
    const hours = Math.floor((remaining % 86400000) / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000);
    return days ? `${days}D ${String(hours).padStart(2, '0')}H ${String(minutes).padStart(2, '0')}M` : `${String(hours).padStart(2, '0')} : ${String(minutes).padStart(2, '0')}`;
  }
  function renderCampaignDecor(container, banner, productRows, promotions) {
    container?.querySelectorAll(':scope > .cms-banner-catalog,:scope > .cms-campaign-badge,:scope > .cms-campaign-offer,:scope > .cms-campaign-price,:scope > .cms-banner-second,:scope > .cms-campaign-logo,:scope > .cms-banner-countdown,:scope > .cms-banner-benefits').forEach(item => item.remove());
    if (!container || !banner) return;
    const preset = campaignMeta(banner, 'preset');
    const layout = campaignMeta(banner, 'layout');
    const identities = {
      month: { badge: 'OFERTAS DO MÊS', offer: 'PREÇO BAIXO' },
      super_offer: { badge: 'SUPER OFERTA', offer: 'IMPERDÍVEL' },
      special_week: { badge: 'SEMANA ESPECIAL', offer: '7 DIAS DE OFERTAS' },
      liquidation: { badge: 'ATÉ 50% OFF', offer: '50% OFF' },
      flash: { badge: '⚡ ÚLTIMAS HORAS', offer: '40% OFF' },
      weekend: { badge: 'SEX • SÁB • DOM', offer: 'POR POUCOS DIAS' },
      stock_clearance: { badge: 'ÚLTIMAS UNIDADES', offer: '60% OFF' },
      black_friday: { badge: 'BLACK DE VERDADE', offer: 'ATÉ 70% OFF' },
      product_spotlight: { badge: 'PRODUTO EM DESTAQUE', offer: 'OFERTA ESPECIAL' }
    };
    const identity = identities[preset] || {};
    const productRowsForCampaign = campaignVisualProductRows(banner, productRows, promotions);
    const discountPercent = productRowsForCampaign.reduce((highest, product) => { const regular = Number(product.price || 0); const offer = Number(product.promotional_price ?? regular); return regular > 0 && offer >= 0 && offer < regular ? Math.max(highest, Math.round((1 - offer / regular) * 100)) : highest; }, 0);
    const actualDiscount = discountPercent ? `ATÉ ${discountPercent}% OFF` : 'PREÇO ESPECIAL';
    const badge = /\d+% OFF/i.test(identity.badge || '') ? actualDiscount : identity.badge;
    if (badge) container.insertAdjacentHTML('beforeend', `<span class="cms-campaign-badge">${escapeHtml(badge)}</span>`);
    const images = campaignVisualProducts(banner, productRows, promotions);
    const branded = ['month','super_offer','special_week','liquidation','flash','weekend','stock_clearance','complete'].includes(preset);
    if (branded) container.insertAdjacentHTML('beforeend', '<img class="cms-campaign-logo" src="assets/logo-atacarejo-2026-v2.png" alt="" loading="lazy">');
    if (layout === 'dual-scene' && images[1]) container.insertAdjacentHTML('beforeend', `<div class="cms-banner-second"><img src="${escapeHtml(images[1])}" alt="" loading="lazy"></div>`);
    if (layout === 'catalog-offer' && images.length >= 2) {
      const labels = preset === 'complete' ? ['SALA','QUARTO','COZINHA','ESCRITÓRIO'] : preset === 'weekend' ? ['MESA DE JANTAR','SOFÁ RETRÁTIL','OFERTA ESPECIAL'] : ['DESTAQUE','OFERTA','IMPERDÍVEL','ESCOLHA'];
      container.insertAdjacentHTML('beforeend', `<div class="cms-banner-catalog">${images.map((url, index) => `<span><img src="${escapeHtml(url)}" alt="" loading="lazy"><i>${escapeHtml(labels[index] || 'OFERTA')}</i></span>`).join('')}</div>`);
    }
    const focus = productRowsForCampaign[0];
    const regularPrice = Number(focus?.price || 0);
    const sellingPrice = focus ? campaignPrice(focus, campaignPromotionFor(focus, promotions)) : 0;
    const showOffer = Boolean(identity.offer) || ['product-cutout','centered-product','discount-impact','price-stage'].includes(layout);
    if (showOffer) container.insertAdjacentHTML('beforeend', `<span class="cms-campaign-offer"><small>${sellingPrice && layout === 'price-stage' ? 'A PARTIR DE' : 'CONDIÇÃO ESPECIAL'}</small><b>${escapeHtml(sellingPrice && layout === 'price-stage' ? storefrontBrl(sellingPrice) : /\d+% OFF/i.test(identity.offer || '') ? actualDiscount : identity.offer || 'OFERTA ESPECIAL')}</b></span>`);
    if (layout === 'price-stage' && sellingPrice) container.insertAdjacentHTML('beforeend', `<span class="cms-campaign-price"><small>A PARTIR DE</small><b>${escapeHtml(storefrontBrl(sellingPrice))}</b>${regularPrice > sellingPrice ? `<del>${escapeHtml(storefrontBrl(regularPrice))}</del>` : ''}</span>`);
    if (campaignMeta(banner, 'countdown') === 'true') container.insertAdjacentHTML('beforeend', `<span class="cms-banner-countdown"><small>TERMINA EM</small><b>${escapeHtml(campaignCountdown(banner.end_at))}</b></span>`);
    const benefits = preset === 'weekend' ? [['QUALIDADE','QUE SUA CASA MERECE'],['PARCELE','EM ATÉ 12X'],['TUDO PARA','SUA CASA']] : preset === 'stock_clearance' ? [['ESTOQUE','LIMITADO'],['ENTREGA','RÁPIDA'],['COMPRA','SEGURA']] : [];
    if (benefits.length) container.insertAdjacentHTML('beforeend', `<div class="cms-banner-benefits">${benefits.map(([title, subtitle]) => `<span><b>${title}</b><small>${subtitle}</small></span>`).join('')}</div>`);
  }

  function sessionKey() {
    let value = sessionStorage.getItem('storefront-session');
    if (!value) { value = crypto.randomUUID(); sessionStorage.setItem('storefront-session', value); }
    return value;
  }
  function setMeta(name, value, property = false) {
    if (!value) return;
    let element = document.head.querySelector(`meta[${property ? 'property' : 'name'}="${name}"]`);
    if (!element) { element = document.createElement('meta'); element.setAttribute(property ? 'property' : 'name', name); document.head.append(element); }
    element.content = value;
  }
  function applySettings(settings) {
    if (!settings) return;
    window.setStorefrontCommerceSettings?.(settings);
    if (settings.default_meta_title) document.title = settings.default_meta_title;
    setMeta('description', settings.default_meta_description);
    setMeta('og:title', settings.default_meta_title, true);
    setMeta('og:description', settings.default_meta_description, true);
    setMeta('og:image', settings.default_og_image_url, true);
    if (settings.primary_color) document.documentElement.style.setProperty('--blue', settings.primary_color);
    if (settings.accent_color) document.documentElement.style.setProperty('--yellow', settings.accent_color);
    if (settings.logo_url) document.querySelectorAll('.brand img,.footer-brand img').forEach(img => { img.src = settings.logo_url; });
    if (settings.favicon_url) document.querySelector('link[rel="icon"]')?.setAttribute('href', settings.favicon_url);
    if (settings.instagram) {
      document.querySelectorAll('.instagram').forEach(link => { link.textContent = settings.instagram; });
      const footerInstagram = document.querySelector('[data-footer-instagram]');
      if (footerInstagram) footerInstagram.href = /^https?:\/\//i.test(settings.instagram) ? settings.instagram : `https://www.instagram.com/${String(settings.instagram).replace(/^@/, '')}`;
    }
    if (settings.facebook) {
      const facebook = document.querySelector('.social-facebook');
      if (facebook) facebook.href = settings.facebook;
    }
    if (settings.map_url) document.querySelectorAll('.maps-button').forEach(link => { link.href = settings.map_url; });
    const address = document.querySelector('.footer-store address');
    if (address && (settings.address || settings.city || settings.state || settings.postal_code)) {
      address.innerHTML = [settings.address, [settings.city, settings.state].filter(Boolean).join(' - '), settings.postal_code ? `CEP ${settings.postal_code}` : ''].filter(Boolean).map(escapeHtml).join('<br>');
    }
    if (settings.footer_text) {
      const footer = document.querySelector('.footer-copyright');
      if (footer) footer.textContent = settings.footer_text;
    }
    if (settings.whatsapp) {
      const phone = document.querySelector('.whatsapp-button strong');
      if (phone) phone.textContent = settings.phone || settings.whatsapp;
    }
  }
  function applyHero(banners, productRows = [], promotions = []) {
    const hero = document.querySelector('.hero');
    if (!hero) return;
    // A Hero possui conteúdo de reserva no HTML e é uma região estrutural da
    // Home. Uma consulta vazia/temporária do CMS nunca pode ocultá-la.
    hero.removeAttribute('hidden');
    const slides = (Array.isArray(banners) ? banners : banners ? [banners] : []).filter(item => item.position === 'home_hero');
    const banner = slides[0] || null;
    if (!banner) {
      window.atacarejoHero?.setCmsMode(false);
      return;
    }
    const cleanHeroUrl = value => /editorial-room(?:-clean)?\.(?:jpg|png)/i.test(value || '') ? 'assets/editorial-room-clean.png?v=caption-removed-1' : value || '';
    const mediaSlides = slides.map((item, index) => {
      const video = item.media_type === 'video';
      const desktopUrl = cleanHeroUrl(video ? item.video_desktop_url || item.video_mobile_url : item.image_desktop_url || item.image_mobile_url);
      const mobileUrl = cleanHeroUrl(video ? item.video_mobile_url || item.video_desktop_url : item.image_mobile_url || item.image_desktop_url);
      return {
        type: video ? 'video' : 'image', desktopUrl, mobileUrl,
        posterUrl: cleanHeroUrl(item.poster_url || item.image_desktop_url || item.image_mobile_url),
        internalTitle: item.internal_title || item.title || `slide ${index + 1}`,
        alt: item.internal_title || item.title || '',
        title: item.title || '', subtitle: item.subtitle || '', buttonText: item.button_text || '', buttonUrl: item.button_url || '',
        link: item.button_url && item.button_url !== 'whatsapp' ? safeNavigationUrl(item.button_url) : '',
        linkLabel: item.internal_title || item.title ? `Abrir ${item.internal_title || item.title}` : `Abrir slide ${index + 1}`
      };
    }).filter(item => item.desktopUrl);
    if (!mediaSlides.length) {
      window.atacarejoHero?.setCmsMode(false);
      return;
    }
    const art = hero.querySelector('.hero-art');
    let activeItem = mediaSlides[0];
    if (window.atacarejoHero?.setSlides) {
      activeItem = window.atacarejoHero.setSlides(mediaSlides);
      if (!activeItem) return;
    } else if (art && mediaSlides[0]?.desktopUrl) {
      art.style.backgroundImage = `url("${mediaSlides[0].desktopUrl.replace(/"/g, '%22')}")`;
    }
    applyCampaignLook(hero, banner);
    renderCampaignDecor(hero, banner, productRows, promotions);
    applyHeroSlideCopy(activeItem);
    hero.dataset.cmsHasBanner = 'true';
    hero.removeAttribute('hidden');
  }
  function applySecondaryBanners(banners, productRows = [], promotions = []) {
    const strip = document.querySelector('.banner-strip');
    const slots = [...document.querySelectorAll('.banner-strip .promo')];
    const secondary = banners.filter(item => item.position !== 'home_hero');
    if (strip) strip.dataset.cmsHasBanner = String(Boolean(secondary.length));
    slots.forEach((slot, index) => {
      const banner = secondary[index];
      slot.hidden = !banner;
      if (!banner) { applyCampaignLook(slot, null); slot.style.removeProperty('background-image'); renderCampaignDecor(slot, null, productRows, promotions); return; }
      applyCampaignLook(slot, banner);
      renderCampaignDecor(slot, banner, productRows, promotions);
      const title = slot.querySelector('strong');
      const subtitle = slot.querySelector('small');
      const button = slot.querySelector('button');
      if (title && banner.title) title.textContent = banner.title;
      if (subtitle && banner.subtitle) subtitle.textContent = banner.subtitle;
      if (banner.image_desktop_url) slot.style.backgroundImage = `url("${banner.image_desktop_url.replace(/"/g, '%22')}")`;
      if (button && banner.button_text) button.textContent = `${banner.button_text} →`;
      if (button && banner.button_url) button.onclick = () => navigateCmsTarget(banner.button_url);
    });
  }
  function campaignPromotionFor(row, promotions) {
    return promotions.filter(promotion => {
      const linked = (promotion.promotion_products || []).some(item => item.product_id === row.id);
      const automatic = promotion.auto_include_category && promotion.category_id && promotion.category_id === row.category_id;
      return linked || automatic;
    });
  }
  function campaignPrice(row, promotions) {
    const regular = Number(row.price || 0);
    const native = row.promotional_price == null ? regular : Number(row.promotional_price);
    const prices = promotions.map(promotion => {
      const value = Number(promotion.discount_value || 0);
      if (promotion.promotion_type === 'percentage') return Math.max(0, regular * (1 - value / 100));
      if (promotion.promotion_type === 'fixed') return Math.max(0, regular - value);
      return native;
    });
    return Math.min(native, ...prices.filter(Number.isFinite));
  }
  function renderCampaignSections(banners, productRows, promotions) {
    document.querySelectorAll('.cms-campaign-section').forEach(section => section.remove());
    // A Home possui uma única vitrine de produtos: os quatro itens escolhidos
    // pelo administrador. As campanhas continuam nos banners já existentes,
    // sem criar linhas automáticas adicionais de produtos.
  }
  function renderInspirations(rows) {
    let section = document.querySelector('#inspiracoes');
    if (!rows.length) { section?.remove(); return; }
    if (!section) {
      section = document.createElement('section');
      section.id = 'inspiracoes';
      section.className = 'section inspirations-cms';
      document.querySelector('main')?.append(section);
    }
    section.innerHTML = `<div class="section-head"><div><p class="eyebrow">IDEIAS PARA A SUA CASA</p><h2>Inspire-se com nossos <em>ambientes</em></h2><p>Conteúdos publicados diretamente pelo painel administrativo.</p></div></div><div class="inspiration-grid">${rows.map(item => {
      const images = [...(item.inspiration_images || [])].sort((a, b) => a.sort_order - b.sort_order);
      const cover = item.cover_image || images[0]?.image_url || imageFallback;
      return `<article class="inspiration-card"><img src="${escapeHtml(cover)}" alt="${escapeHtml(item.title)}" loading="lazy" width="800" height="560"><div><small>${escapeHtml(item.environments?.name || 'Inspiração')}</small><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.description || '')}</p></div></article>`;
    }).join('')}</div>`;
  }
  function applyAmbientSection(section, element) {
    if (!element) return;
    const content = section.content && typeof section.content === 'object' ? section.content : {};
    const eyebrow = element.querySelector('.ambient-copy>p');
    const title = element.querySelector('.ambient-copy>h2');
    const text = element.querySelector('.ambient-copy>span');
    const button = element.querySelector('.ambient-copy>button');
    const media = element.querySelector('.ambient-image');
    if (eyebrow && content.eyebrow) eyebrow.textContent = content.eyebrow;
    if (title && section.title) title.textContent = section.title;
    if (text && (content.text || section.subtitle)) text.textContent = content.text || section.subtitle;
    if (button) {
      button.hidden = content.show_button === false;
      if (content.button_text) button.textContent = `${content.button_text} →`;
      button.onclick = () => navigateCmsTarget(content.button_url || '#catalogo');
    }
    if (!media) return;
    media.querySelector('video')?.remove();
    const mediaType = content.media_type === 'video' ? 'video' : 'image';
    const desktopImage = content.image_desktop_url || 'assets/hero-sofa.png';
    const mobileImage = content.image_mobile_url || desktopImage;
    const poster = content.poster_url || desktopImage;
    media.style.setProperty('--ambient-desktop-image', `url("${String(desktopImage).replace(/"/g, '%22')}")`);
    media.style.setProperty('--ambient-mobile-image', `url("${String(mobileImage).replace(/"/g, '%22')}")`);
    if (mediaType === 'video' && content.video_desktop_url) {
      const video = document.createElement('video');
      video.autoplay = true; video.muted = true; video.loop = true; video.playsInline = true;
      video.preload = 'metadata'; video.poster = poster;
      if (content.video_mobile_url) {
        const mobileSource = document.createElement('source');
        mobileSource.media = '(max-width: 720px)'; mobileSource.src = content.video_mobile_url;
        video.append(mobileSource);
      }
      const desktopSource = document.createElement('source');
      desktopSource.src = content.video_desktop_url;
      video.append(desktopSource);
      video.addEventListener('error', () => { video.hidden = true; }, { once: true });
      media.append(video);
      video.play().catch(() => {});
    }
  }
  function applySections(sections) {
    const map = {
      environments: document.querySelector('#categorias'), promotions: document.querySelector('#ofertas'),
      best_sellers: document.querySelector('#mais-vendidos'), featured_products: document.querySelector('#catalogo'),
      hero: document.querySelector('.hero'), office: document.querySelector('#escritorio'),
      inspirations: document.querySelector('#inspiracoes'), benefits: document.querySelector('.reference-benefits'),
      ambient: document.querySelector('.ambient-promo'), promo_banners: document.querySelector('.banner-strip')
    };
    const placeholderTitles = new Set(['Hero','Ambientes','Produtos em destaque','Promoções','Mais vendidos','Lançamentos','Inspirações','Institucional']);
    sections.forEach(section => {
      const element = map[section.section_key];
      if (!element) return;
      if (section.section_key === 'ambient') applyAmbientSection(section, element);
      const needsBanner = ['hero', 'promo_banners'].includes(section.section_key);
      const legacyProductRow = ['promotions', 'best_sellers'].includes(section.section_key);
      // A Hero é permanente: o carrossel padrão continua visível mesmo sem
      // resposta, configuração ou banner válido do CMS.
      element.hidden = section.section_key === 'hero'
        ? false
        : legacyProductRow || !section.active || (needsBanner && element.dataset.cmsHasBanner !== 'true');
      const title = element.querySelector('h2');
      const subtitle = element.querySelector('.section-head>div>p:not(.eyebrow):last-child');
      if (title && section.title && !placeholderTitles.has(section.title)) title.textContent = section.title;
      if (subtitle && section.subtitle) subtitle.textContent = section.subtitle;
      element.dataset.cmsOrder = section.sort_order;
    });
    const main = document.querySelector('main');
    if (!main) return;
    ['promo_banners'].forEach(key => {
      const element = map[key];
      if (element && element.dataset.cmsHasBanner !== 'true') element.hidden = true;
    });
    map.hero?.removeAttribute('hidden');
    const defaults = { hero: 10, environments: 20, office: 25, featured_products: 30, benefits: 40, promo_banners: 50, ambient: 60, inspirations: 70, promotions: 90, best_sellers: 91 };
    const configured = new Map(sections.map(section => [section.section_key, Number(section.sort_order)]));
    const requiredHomeOrder = new Set(['hero','environments','office','featured_products','benefits','promo_banners','ambient']);
    const orderFor = key => requiredHomeOrder.has(key) ? defaults[key] : (configured.get(key) ?? defaults[key] ?? 999);
    Object.entries(map).filter(([, element]) => element).sort(([a], [b]) => orderFor(a) - orderFor(b)).forEach(([, element]) => main.append(element));
  }
  function stableProductId(uuid) {
    let hash = 2166136261;
    for (const char of String(uuid)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    return 100000 + (hash >>> 0);
  }
  function mapProduct(row, index, campaignPromotions = []) {
    const productMedia = [...(row.product_images || [])];
    const mainOriginal = productMedia
      .filter(item => item.media_type !== 'video' && item.image_role !== 'dimensions')
      .sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || Number(a.sort_order || 0) - Number(b.sort_order || 0))[0];
    const orderedMedia = productMedia.sort((a, b) => {
      const rank = item => item === mainOriginal ? 0 : item.image_role === 'dimensions' ? 1 : 2;
      return rank(a) - rank(b) || Number(a.sort_order || 0) - Number(b.sort_order || 0);
    });
    const orderedImages = orderedMedia.filter(item => item.media_type !== 'video');
    const dimensionsImage = orderedImages.find(item => item.image_role === 'dimensions')?.image_url || '';
    const baseMedia = orderedMedia.map(item => ({ type: item.media_type === 'video' ? 'video' : 'image', url: item.image_url, poster: item.poster_url || '' }));
    const regularCandidate = Number(row.price);
    const regularPrice = Number.isFinite(regularCandidate) && regularCandidate > 0 ? regularCandidate : null;
    const sellingCandidate = campaignPromotions.length ? campaignPrice(row, campaignPromotions) : Number(row.promotional_price ?? row.price);
    const sellingPrice = regularPrice && Number.isFinite(sellingCandidate) && sellingCandidate > 0 && sellingCandidate <= regularPrice ? sellingCandidate : regularPrice;
    const discount = regularPrice && sellingPrice < regularPrice ? Math.round((1 - sellingPrice / regularPrice) * 100) : 0;
    const installments = Number(row.max_installments);
    const variants = [...(row.product_variants || [])].filter(item => item.active !== false).sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0)).map(item => {
      const images = [...(item.variant_images || [])].sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
      const primaryColor = item.primary_color || null, secondaryColor = item.secondary_color || null;
      const explicitPrice = Number(item.price);
      const adjustment = Number(item.price_adjustment || 0);
      const price = item.price != null && Number.isFinite(explicitPrice) ? explicitPrice : (sellingPrice == null ? null : sellingPrice + adjustment);
      const old = item.price != null && Number.isFinite(explicitPrice) ? null : (regularPrice == null ? null : regularPrice + adjustment);
      const catalogName = [primaryColor?.name, secondaryColor?.name].filter(Boolean).join(' / ');
      return { id: item.id, name: item.name || item.color_name || catalogName || 'Variação', type: item.type || 'color', sku: item.sku || '', colorId: item.color_id || '', colorName: item.color_name || catalogName || item.name || '', colorHex: primaryColor?.hex || item.color_hex || '', secondaryColorHex: secondaryColor?.hex || item.secondary_color_hex || '', swatchMode: secondaryColor ? 'composite' : (item.swatch_mode || 'simple'), swatchImage: item.swatch_image || '', swatchType: primaryColor?.type || 'solid', secondarySwatchType: secondaryColor?.type || '', price, old: old > price ? old : null, stock: Number(item.stock || 0), active: item.active !== false, isDefault: Boolean(item.default_variant), isOrigin: Boolean(row.origin_color_id && !item.combination_color_id && String(item.color_id) === String(row.origin_color_id)), order: Number(item.display_order || 0), img: images[0]?.image_url || '', images: [dimensionsImage, ...images.slice(1).map(image => image.image_url)].filter(Boolean) };
    });
    const defaultVariant = row.variants_enabled && variants.length ? (variants.find(item => item.isOrigin) || variants.find(item => item.isDefault) || variants[0]) : null;
    const variantStockTotal = variants.reduce((total, item) => total + Math.max(0, Number(item.stock || 0)), 0);
    const productOptions = [...(row.product_option_groups || [])]
      .filter(group => group.active !== false && !['espelho', 'ripado'].includes(String(group.slug || '').toLowerCase()))
      .sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0)).map(group => ({
      id: group.id, name: group.name, slug: group.slug,
      values: [...(group.product_option_values || [])].filter(value => value.active !== false).sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0)).map(value => ({ id: value.id, label: value.label, slug: value.slug }))
    })).filter(group => group.values.length);
    const dimensionText = row.dimensions?.description || ['largura', 'altura', 'profundidade']
      .filter(key => row.dimensions?.[key] != null)
      .map(key => `${String(row.dimensions[key]).replace('.', ',')} cm ${key}`)
      .join(' × ');
    return {
      id: stableProductId(row.id), dbId: row.id, n: row.name, cat: row.categories?.name || 'Móveis',
      environment: row.environments?.name || '', subcategory: row.categories?.name || '', typeId: row.type_id || '', type: '', categoryIconKey: row.categories?.icon_key || '', brand: row.brands?.name || '', keywords: row.categories?.search_keywords || '',
      price: defaultVariant?.price ?? sellingPrice, old: defaultVariant?.old ?? (sellingPrice < regularPrice ? regularPrice : null), discount,
      img: orderedImages[0]?.image_url || row.og_image_url || imageFallback,
      images: orderedImages.slice(1).map(image => image.image_url),
      media: baseMedia,
      baseImg: orderedImages[0]?.image_url || row.og_image_url || imageFallback, baseImages: orderedImages.slice(1).map(image => image.image_url), baseMedia, hasVideo: baseMedia.some(item => item.type === 'video'), best: row.best_seller ? 1 : 0,
      badge: campaignPromotions.length && sellingPrice < regularPrice ? 'Campanha' : row.new_arrival ? 'Novidade' : row.on_sale ? 'Oferta' : row.featured ? 'Destaque' : '',
      description: row.short_description || row.description || '', fullDescription: row.description || row.short_description || '',
      specifications: row.specifications && typeof row.specifications === 'object' ? row.specifications : {},
      dimensions: dimensionText, material: row.material || '', mirrorFeature: row.mirror_feature || '', ribbedFeature: row.ribbed_feature || '', color: row.color || '', warranty: row.warranty || '',
      installmentCount: row.installment_enabled && Number.isInteger(installments) && installments > 0 && sellingPrice ? installments : null,
      installmentValue: row.installment_enabled && Number.isInteger(installments) && installments > 0 && (defaultVariant?.price ?? sellingPrice) ? Math.round(Math.round((defaultVariant?.price ?? sellingPrice) * 100) * 1.1) / 100 / installments : null, sku: defaultVariant?.sku || row.sku || '', baseSku: row.sku || '',
      stock: row.variants_enabled && variants.length ? variantStockTotal : Number(row.stock_quantity || 0), baseStock: row.variants_enabled && variants.length ? variantStockTotal : Number(row.stock_quantity || 0), basePrice: sellingPrice, baseOld: sellingPrice < regularPrice ? regularPrice : null, originColorId: row.origin_color_id || '', originColor: row.origin_color || null, variantsEnabled: Boolean(row.variants_enabled && variants.length), variationType: row.variation_type || '', variants, campaign: Boolean(row.is_campaign || campaignPromotions.length),
      productOptions,
      whatsappEnabled: row.whatsapp_enabled !== false, cartEnabled: row.cart_enabled !== false,
      freeCityShipping: Boolean(row.free_city_shipping), freeAssembly: Boolean(row.free_assembly),
      homeFeatured: Boolean(row.home_featured), featured: Boolean(row.featured), createdAt: row.created_at || ''
    };
  }
  async function loadStorefrontCategories() {
    const extended = await cms.from('categories').select('id,name,slug,description,image_url,icon_key,sort_order,show_on_homepage,show_in_menu,environment_id,search_keywords,active').eq('active', true).order('sort_order');
    if (!extended.error) return extended;
    if (extended.error.code !== '42703' && !/show_on_homepage|show_in_menu|environment_id|search_keywords|icon_key/i.test(extended.error.message || '')) return extended;
    const withoutIcons = await cms.from('categories').select('id,name,slug,description,image_url,sort_order,show_on_homepage,show_in_menu,environment_id,search_keywords,active').eq('active', true).order('sort_order');
    if (!withoutIcons.error) return withoutIcons;
    const legacy = await cms.from('categories').select('id,name,slug,description,image_url,sort_order,show_on_homepage,show_in_menu,active').eq('active', true).order('sort_order');
    if (legacy.error && (legacy.error.code === '42703' || /show_on_homepage|show_in_menu/i.test(legacy.error.message || ''))) {
      const minimal = await cms.from('categories').select('id,name,slug,description,image_url,sort_order,active').eq('active', true).order('sort_order');
      if (minimal.data) minimal.data = minimal.data.map(item => ({ ...item, show_on_homepage: true, show_in_menu: true, environment_id: null, search_keywords: '' }));
      return minimal;
    }
    if (legacy.data) legacy.data = legacy.data.map(item => ({ ...item, show_on_homepage: item.show_on_homepage !== false, show_in_menu: item.show_in_menu !== false, environment_id: null, search_keywords: '' }));
    return legacy;
  }
  async function loadStorefrontProducts() {
    const compatibleProductFields = 'id,name,sku,short_description,description,category_id,type_id,price,promotional_price,stock_quantity,best_seller,featured,new_arrival,on_sale,created_at,og_image_url,installment_enabled,max_installments,dimensions,material,color,specifications,warranty,whatsapp_enabled,cart_enabled,free_city_shipping,free_assembly,is_campaign,variants_enabled,variation_type';
    const publicProductFields = `${compatibleProductFields},mirror_feature,ribbed_feature,home_featured`;
    const variantRelation = 'product_variants(id,name,type,sku,color_name,color_hex,secondary_color_hex,swatch_mode,swatch_image,price,price_adjustment,stock,active,default_variant,display_order,variant_images(image_url,is_cover,sort_order))';
    const catalogVariantRelation = 'product_variants(id,name,type,sku,color_name,color_hex,secondary_color_hex,swatch_mode,swatch_image,price,price_adjustment,stock,active,default_variant,display_order,color_id,combination_color_id,primary_color:product_colors!product_variants_color_id_fkey(name,hex,secondary_hex,type),secondary_color:product_colors!product_variants_combination_color_id_fkey(name,hex,secondary_hex,type),variant_images(image_url,is_cover,sort_order))';
    const optionRelation = 'product_option_groups(id,name,slug,display_order,active,product_option_values(id,label,slug,display_order,active))';
    const withOrigin = await cms.from('products').select(`${publicProductFields},origin_color_id,origin_color:product_colors!products_origin_color_id_fkey(id,name,slug,hex,secondary_hex,type),categories(name,search_keywords,icon_key),environments(name),brands(name),product_images(image_url,media_type,poster_url,is_cover,sort_order,image_role,color_id),${catalogVariantRelation},${optionRelation}`).eq('active', true).is('deleted_at', null).order('sort_order').order('created_at', { ascending: false });
    if (!withOrigin.error) return withOrigin;
    const withOptions = await cms.from('products').select(`${publicProductFields},categories(name,search_keywords,icon_key),environments(name),brands(name),product_images(image_url,media_type,poster_url,is_cover,sort_order,image_role),${catalogVariantRelation},${optionRelation}`).eq('active', true).is('deleted_at', null).order('sort_order').order('created_at', { ascending: false });
    if (!withOptions.error) return withOptions;
    if (withOptions.error.code === '42703' || /mirror_feature|ribbed_feature/i.test(withOptions.error.message || '')) {
      const compatibleWithOptions = await cms.from('products').select(`${compatibleProductFields},categories(name,search_keywords,icon_key),environments(name),brands(name),product_images(image_url,media_type,poster_url,is_cover,sort_order,image_role),${catalogVariantRelation},${optionRelation}`).eq('active', true).is('deleted_at', null).order('sort_order').order('created_at', { ascending: false });
      if (!compatibleWithOptions.error) return compatibleWithOptions;
    }
    const withCatalog = await cms.from('products').select(`${compatibleProductFields},categories(name,search_keywords,icon_key),environments(name),brands(name),product_images(image_url,media_type,poster_url,is_cover,sort_order,image_role),${catalogVariantRelation}`).eq('active', true).is('deleted_at', null).order('sort_order').order('created_at', { ascending: false });
    if (!withCatalog.error) return withCatalog;
    const withVariants = await cms.from('products').select(`${compatibleProductFields},categories(name,search_keywords,icon_key),environments(name),brands(name),product_images(image_url,media_type,poster_url,is_cover,sort_order,image_role),${variantRelation}`).eq('active', true).is('deleted_at', null).order('sort_order').order('created_at', { ascending: false });
    if (!withVariants.error) return withVariants;
    const legacyProductFields = compatibleProductFields.replace(',variants_enabled,variation_type', '');
    const withIcons = await cms.from('products').select(`${legacyProductFields},categories(name,search_keywords,icon_key),environments(name),brands(name),product_images(image_url,media_type,poster_url,is_cover,sort_order,image_role)`).eq('active', true).is('deleted_at', null).order('sort_order').order('created_at', { ascending: false });
    if (!withIcons.error) return withIcons;
    if (withIcons.error.code !== '42703' && !/search_keywords|icon_key/i.test(withIcons.error.message || '')) return withIcons;
    const modern = await cms.from('products').select(`${legacyProductFields},categories(name,search_keywords),environments(name),brands(name),product_images(image_url,media_type,poster_url,is_cover,sort_order,image_role)`).eq('active', true).is('deleted_at', null).order('sort_order').order('created_at', { ascending: false });
    if (!modern.error) return modern;
    if (modern.error.code !== '42703' && !/search_keywords/i.test(modern.error.message || '')) return modern;
    return cms.from('products').select(`${legacyProductFields},categories(name),environments(name),brands(name),product_images(image_url,media_type,poster_url,is_cover,sort_order,image_role)`).eq('active', true).is('deleted_at', null).order('sort_order').order('created_at', { ascending: false });
  }
  async function loadStorefrontEnvironments() {
    const withIcons = await cms.from('environments').select('id,name,slug,description,image_url,icon_key,sort_order,active').eq('active', true).order('sort_order');
    return withIcons.error?.code === '42703' ? cms.from('environments').select('id,name,slug,description,image_url,sort_order,active').eq('active', true).order('sort_order') : withIcons;
  }
  async function loadStorefrontTypes() {
    const withIcons = await cms.from('category_types').select('id,category_id,name,slug,icon_key,active,sort_order').eq('active', true).order('sort_order');
    return withIcons.error?.code === '42703' ? cms.from('category_types').select('id,category_id,name,slug,active,sort_order').eq('active', true).order('sort_order') : withIcons;
  }
  async function loadOnlineSalesSettings() {
    const result = await cms.from('online_sales_settings').select('*').eq('id', true).maybeSingle();
    if (result.error && (['42P01', 'PGRST205'].includes(result.error.code) || /online_sales_settings|schema cache/i.test(result.error.message || ''))) return { data: null, error: null };
    return result;
  }
  async function boot() {
    const revision = ++bootRevision;
    const now = new Date().toISOString();

    // Remove imediatamente o catálogo demonstrativo definido no app.js. A
    // vitrine só é preenchida novamente pela resposta do mesmo banco usado
    // pelo painel administrativo.
    products.splice(0, products.length);
    render();
    const [productResult, categoryResult, environmentResult, typeResult, assignmentResult, bannerResult, promotionResult, sectionResult, settingResult, inspirationResult, onlineSalesResult] = await Promise.all([
      loadStorefrontProducts(),
      loadStorefrontCategories(),
      loadStorefrontEnvironments(),
      loadStorefrontTypes(),
      cms.from('product_category_types').select('product_id,category_type_id'),
      cms.from('banners').select('*').eq('active', true).eq('draft', false).eq('paused', false).or(`start_at.is.null,start_at.lte.${now}`).or(`end_at.is.null,end_at.gt.${now}`).order('sort_order'),
      cms.from('promotions').select('*,promotion_products(product_id)').eq('active', true).or(`start_at.is.null,start_at.lte.${now}`).or(`end_at.is.null,end_at.gt.${now}`),
      cms.from('site_sections').select('*').order('sort_order'),
      cms.from('store_settings').select('*').eq('id', true).maybeSingle(),
      cms.from('inspirations').select('*,environments(name),inspiration_images(image_url,sort_order)').eq('active', true).order('sort_order'),
      loadOnlineSalesSettings()
    ]);
    // Uma falha de conteúdo complementar não pode impedir a carga do
    // catálogo. Somente a consulta de produtos define se a vitrine pode ser
    // montada; os demais blocos assumem dados vazios até a próxima atualização.
    if (productResult.error) throw productResult.error;
    if (revision !== bootRevision) return;
    applySettings(settingResult.data);
    window.applyOnlineSalesSettings?.(onlineSalesResult.data || {});
    applyHero((bannerResult.data || []).filter(item => item.position === 'home_hero'), productResult.data || [], promotionResult.data || []);
    applySecondaryBanners(bannerResult.data || [], productResult.data || [], promotionResult.data || []);
    renderInspirations(inspirationResult.data || []);
    const campaignPromotions = promotionResult.data || [];
    const typeNames = new Map((typeResult.data || []).map(item => [String(item.id), item.name]));
    const assignments = new Map();
    for (const row of assignmentResult.data || []) {
      const ids = assignments.get(String(row.product_id)) || [];
      ids.push(row.category_type_id);
      assignments.set(String(row.product_id), ids);
    }
    products.splice(0, products.length, ...(productResult.data || []).map((row, index) => {
      const product = mapProduct(row, index, campaignPromotionFor(row, campaignPromotions));
      product.typeIds = [...new Set([...(assignments.get(String(row.id)) || []), row.type_id].filter(Boolean))];
      product.type = product.typeIds.map(id => typeNames.get(String(id))).filter(Boolean).join(', ');
      return product;
    }));
    {
      const categories = categoryResult.data || [];
      const environments = environmentResult.data || [];
      cats.splice(0, cats.length, ...categories.map(item => [item.name, item.image_url || imageFallback]));
      const homepageEnvironments = environments.filter(item => item.active !== false);
      environmentCats.splice(0, environmentCats.length, ...homepageEnvironments.map(item => ({ label: item.name, category: item.name, img: item.image_url || imageFallback })));
      window.setStoreNavigationData?.(environments, categories.filter(item => item.show_in_menu !== false), typeResult.data || []);
      renderCats();
    }
    // Mantém o item na sacola para que alterações de estoque/preço sejam
    // apresentadas ao cliente, em vez de removê-lo silenciosamente.
    cart = cart.filter(item => products.some(product => product.id === item.id));
    favs = favs.filter(id => products.some(product => product.id === id));
    save();
    render();
    applySections(sectionResult.data || []);
    renderCampaignSections(bannerResult.data || [], productResult.data || [], campaignPromotions);
    const requestedParams = new URLSearchParams(location.search);
    const requestedEnvironment = requestedParams.get('environment');
    const requestedCategory = requestedParams.get('subcategory') || requestedParams.get('category');
    const requestedType = requestedParams.get('type');
    if (requestedEnvironment || requestedCategory) {
      const category = (categoryResult.data || []).find(item => item.slug === requestedCategory);
      const environment = (environmentResult.data || []).find(item => item.slug === requestedEnvironment || String(item.id) === String(category?.environment_id));
      requestAnimationFrame(() => {
        if (environment && category && requestedType && (typeResult.data || []).some(item => item.slug === requestedType && String(item.category_id) === String(category.id))) window.filterType?.(environment.name, category.name, (typeResult.data || []).find(item => item.slug === requestedType && String(item.category_id) === String(category.id)).id);
        else if (environment && category) window.filterSubcategory?.(environment.name, category.name);
        else if (environment) window.filterEnvironment?.(environment.name);
        else if (category) window.filterCategory?.(category.name);
      });
    }
    const requestedProduct = requestedParams.get('product');
    if (requestedProduct && !deepLinkOpened) {
      const product = products.find(item => item.dbId === requestedProduct);
      if (product) { deepLinkOpened = true; requestAnimationFrame(() => openProduct(product.id)); }
    }
  }

  const originalOpenProduct = window.openProduct;
  window.openProduct = id => {
    const product = products.find(item => item.id === id);
    if (product?.dbId) cms.rpc('record_product_view_event', { target_product_id: product.dbId, visitor_session: sessionKey() }).then(() => {});
    return originalOpenProduct(id);
  };
  function scheduleBoot() {
    clearTimeout(bootTimer);
    bootTimer = setTimeout(() => boot().catch(error => console.warn('Não foi possível sincronizar o CMS.', error)), 180);
  }
  const sync = 'BroadcastChannel' in window ? new BroadcastChannel('atacarejo-cms') : null;
  sync?.addEventListener('message', scheduleBoot);
  window.addEventListener('storage', event => { if (event.key === 'atacarejo-cms-sync') scheduleBoot(); });
  const realtime = cms.channel('storefront-cms');
  ['products','product_images','product_variants','variant_images','product_colors','product_option_groups','product_option_values','categories','category_types','product_category_types','environments','brands','banners','promotions','promotion_products','site_sections','store_settings','online_sales_settings','inspirations','inspiration_images'].forEach(table => {
    realtime.on('postgres_changes', { event: '*', schema: 'public', table }, scheduleBoot);
  });
  realtime.subscribe();
  boot().catch(error => console.warn('CMS indisponível; exibindo conteúdo de reserva.', error));
})();
