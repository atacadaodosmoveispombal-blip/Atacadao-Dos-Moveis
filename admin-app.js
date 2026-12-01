(() => {
  'use strict';

  const SUPABASE_URL = 'https://ejcmuygnfrmytdqlyhjr.supabase.co';
  const SUPABASE_KEY = 'sb_publishable__J4jaeMvdcVL9EguRpCApw_nV2ymCUP';
  const ROLES = new Set(['super_admin', 'admin', 'editor', 'viewer']);
  const WRITE_ROLES = new Set(['super_admin', 'admin', 'editor']);
  const HOME_FEATURED_LIMIT = 4;
  const HOME_FEATURED_LIMIT_MESSAGE = 'Você já selecionou o limite de 4 produtos para a Home. Desmarque um produto para selecionar outro.';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const titles = {
    dashboard: 'Visão geral', products: 'Produtos', categories: 'Subcategorias', 'category-types': 'Tipos', environments: 'Ambientes',
    brands: 'Marcas', stock: 'Estoque', promotions: 'Promoções', coupons: 'Cupons', banners: 'Editar Home',
    sections: 'Página inicial', inspirations: 'Inspirações', leads: 'Leads / Orçamentos', store: 'Loja e WhatsApp', assistant: 'Assistente Virtual',
    orders: 'Pedidos', 'online-sales': 'Vendas online',
    seo: 'SEO', users: 'Usuários ADM', settings: 'Configurações', audit: 'Auditoria'
  };
  const viewMeta = {
    dashboard: ['⌂', 'Acompanhe o desempenho da sua loja em tempo real.'],
    products: ['▦', 'Gerencie seus produtos, preços, fotos e disponibilidade.'],
    categories: ['▦', 'Organize as subcategorias dentro de cada ambiente.'],
    'category-types': ['◧', 'Crie e organize tipos dentro de cada subcategoria.'],
    environments: ['⌂', 'Organize os ambientes apresentados no catálogo.'],
    brands: ['◇', 'Gerencie as marcas vinculadas aos produtos.'],
    stock: ['▤', 'Acompanhe e atualize o estoque da loja.'],
    promotions: ['%', 'Crie campanhas e ofertas para o catálogo.'],
    coupons: ['◇', 'Configure cupons e regras de desconto.'],
    banners: ['▣', 'Troque as imagens, vídeos e textos que aparecem na página inicial.'],
    sections: ['☷', 'Organize o conteúdo da página inicial.'],
    inspirations: ['◎', 'Publique ambientes e ideias para os clientes.'],
    leads: ['✉', 'Acompanhe contatos e solicitações de orçamento.'],
    store: ['⌖', 'Atualize os dados da loja e do WhatsApp.'],
    assistant: ['✦', 'Configure o assistente gratuito de navegação da loja.'],
    orders: ['▧', 'Acompanhe pagamentos, separação, retirada e entrega dos pedidos.'],
    'online-sales': ['⚙', 'Prepare entrega, pagamento e regras comerciais do checkout.'],
    seo: ['⌕', 'Defina os dados padrão para buscadores e compartilhamento.'],
    users: ['♙', 'Gerencie os usuários e níveis de acesso do ADM.'],
    settings: ['⚙', 'Atualize a identidade e as configurações gerais.'],
    audit: ['☷', 'Consulte o histórico de alterações do painel.']
  };
  let db;
  let profile;
  let current = 'dashboard';
  let busy = false;
  let authRevision = 0;
  let viewRevision = 0;
  let toastTimer;
  let editorState;
  const productViewState = {
    page: 1, pageSize: 10, view: 'list', selected: new Set(), search: '',
    category: '', status: '', stock: '', sort: 'newest', featuredOnly: false, promotionOnly: false
  };
  const storefrontSync = 'BroadcastChannel' in window ? new BroadcastChannel('atacarejo-cms') : null;

  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const brl = value => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const dateTime = value => value ? new Date(value).toLocaleString('pt-BR') : '—';
  const ORDER_STATUS_LABELS = { received: 'Pedido recebido', awaiting_payment: 'Aguardando pagamento', payment_approved: 'Pagamento aprovado', preparing: 'Preparando', ready_for_pickup: 'Pronto para retirada', out_for_delivery: 'Saiu para entrega', completed: 'Concluído', cancelled: 'Cancelado', refunded: 'Reembolsado' };
  const PAYMENT_STATUS_LABELS = { pending: 'Aguardando pagamento', approved: 'Aprovado', declined: 'Recusado', cancelled: 'Cancelado', refunded: 'Reembolsado' };
  const slugify = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const actionIcon = name => {
    const paths = {
      view: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
      edit: '<path d="M4 20l4.2-1 10.5-10.5a2.1 2.1 0 0 0-3-3L5.2 16 4 20Z"/><path d="m14.5 6.8 3 3"/>',
      copy: '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
      trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
      pause: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6m4-6v6"/>',
      play: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4V8Z"/>',
      save: '<path d="M5 4h12l2 2v14H5V4Z"/><path d="M8 4v6h8V4M8 20v-6h8v6"/>',
      more: '<circle cx="12" cy="5" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.5" fill="currentColor" stroke="none"/>',
      check: '<path d="m5 12 4 4L19 6"/>',
      close: '<path d="m6 6 12 12M18 6 6 18"/>',
      info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
      truck: '<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
      tools: '<path d="m14.5 6.5 3-3a4 4 0 0 1-5 5l-7 7a2 2 0 1 1-3-3l7-7a4 4 0 0 1 5-5l-3 3 3 3Z"/><path d="m14 14 6 6"/>',
      filter: '<path d="M4 5h16l-6.5 7.2V19l-3 1v-7.8L4 5Z"/>',
      list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="5" cy="6" r="1"/><circle cx="5" cy="12" r="1"/><circle cx="5" cy="18" r="1"/>',
      grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
      up: '<path d="m6 14 6-6 6 6"/><path d="M12 8v11"/>',
      down: '<path d="m6 10 6 6 6-6"/><path d="M12 5v11"/>'
    };
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || ''}</svg>`;
  };
  const actionAttributes = attributes => Object.entries(attributes || {}).map(([name, value]) => ` ${name}="${esc(value)}"`).join('');
  function ActionMenu({ id, label, primary, actions = [] }) {
    const safeId = esc(id);
    const primaryMarkup = primary ? `<button class="action-menu-primary" type="button" aria-label="${esc(primary.ariaLabel || `${primary.label} ${label}`)}" title="${esc(primary.label)}"${actionAttributes(primary.attributes)}>${actionIcon(primary.icon || 'edit')}<span>${esc(primary.label)}</span></button>` : '';
    const menuActions = actions.map(action => {
      if (action.separator) return '<span class="action-menu-separator" role="separator"></span>';
      return `<button class="action-menu-item ${action.danger ? 'is-danger' : ''}" type="button" role="menuitem" tabindex="-1"${actionAttributes(action.attributes)}>${actionIcon(action.icon)}<span>${esc(action.label)}</span></button>`;
    }).join('');
    if (!menuActions) return `<div class="action-menu is-single" data-action-menu-root="${safeId}">${primaryMarkup}</div>`;
    return `<div class="action-menu" data-action-menu-root="${safeId}">${primaryMarkup}<button class="action-menu-trigger" type="button" data-action-menu-trigger="${safeId}" aria-label="Mais ações para ${esc(label)}" aria-haspopup="menu" aria-expanded="false" title="Mais ações">${actionIcon('more')}</button><div class="action-menu-popover" data-action-menu-popover="${safeId}" role="menu" aria-label="Ações de ${esc(label)}" hidden>${menuActions}<button class="action-menu-cancel" type="button" data-action-menu-close>Cancelar</button></div></div>`;
  }
  let activeActionTrigger = null;
  function closeActionMenus({ restoreFocus = false } = {}) {
    $$('.action-menu-popover:not([hidden])').forEach(menu => {
      menu.hidden = true;
      menu.classList.remove('is-sheet');
      menu.removeAttribute('style');
    });
    $$('[data-action-menu-trigger][aria-expanded="true"]').forEach(button => button.setAttribute('aria-expanded', 'false'));
    $('#actionMenuBackdrop').hidden = true;
    document.body.classList.remove('action-menu-open');
    if (restoreFocus) activeActionTrigger?.focus();
    activeActionTrigger = null;
  }
  function positionActionMenu(trigger, menu) {
    const mobile = window.matchMedia('(max-width: 620px)').matches;
    menu.hidden = false;
    activeActionTrigger = trigger;
    trigger.setAttribute('aria-expanded', 'true');
    if (mobile) {
      menu.classList.add('is-sheet');
      $('#actionMenuBackdrop').hidden = false;
      document.body.classList.add('action-menu-open');
      return;
    }
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(224, window.innerWidth - 24);
    menu.style.width = `${width}px`;
    const height = menu.offsetHeight;
    const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12));
    const below = window.innerHeight - rect.bottom >= height + 12;
    const top = below ? rect.bottom + 7 : Math.max(12, rect.top - height - 7);
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
  }
  function bindActionMenus(root = document) {
    $$('[data-action-menu-trigger]', root).forEach(trigger => {
      if (trigger.dataset.actionMenuBound) return;
      trigger.dataset.actionMenuBound = 'true';
      trigger.addEventListener('click', event => {
        event.stopPropagation();
        const menu = document.querySelector(`[data-action-menu-popover="${CSS.escape(trigger.dataset.actionMenuTrigger)}"]`);
        const opening = menu?.hidden;
        closeActionMenus();
        if (opening && menu) positionActionMenu(trigger, menu);
      });
      trigger.addEventListener('keydown', event => {
        if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
        event.preventDefault();
        trigger.click();
        const items = $$('[role="menuitem"]', document.querySelector(`[data-action-menu-popover="${CSS.escape(trigger.dataset.actionMenuTrigger)}"]`));
        (event.key === 'ArrowUp' ? items.at(-1) : items[0])?.focus();
      });
    });
    $$('.action-menu-popover', root).forEach(menu => {
      if (menu.dataset.actionMenuBound) return;
      menu.dataset.actionMenuBound = 'true';
      menu.addEventListener('click', event => {
        event.stopPropagation();
        if (event.target.closest('[data-action-menu-close]')) closeActionMenus({ restoreFocus: true });
        else if (event.target.closest('[role="menuitem"]')) requestAnimationFrame(() => closeActionMenus());
      });
      menu.addEventListener('keydown', event => {
        const items = $$('[role="menuitem"]', menu).filter(item => !item.disabled);
        const index = items.indexOf(document.activeElement);
        if (event.key === 'Escape') { event.preventDefault(); closeActionMenus({ restoreFocus: true }); return; }
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) || !items.length) return;
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : event.key === 'ArrowDown' ? (index + 1) % items.length : (index - 1 + items.length) % items.length;
        items[next].focus();
      });
    });
    const backdrop = $('#actionMenuBackdrop');
    if (!backdrop.dataset.actionMenuBound) {
      backdrop.dataset.actionMenuBound = 'true';
      backdrop.addEventListener('click', () => closeActionMenus({ restoreFocus: true }));
    }
  }
  async function runAction(button, operation) {
    if (!button || button.dataset.processing === 'true') return;
    const root = button.closest('.action-menu') || button.parentElement;
    const controls = $$('button', root);
    button.dataset.processing = 'true';
    button.classList.add('is-loading');
    button.setAttribute('aria-busy', 'true');
    controls.forEach(control => { control.disabled = true; });
    try { await operation(); }
    catch (error) { toast(explain(error), 'error'); }
    finally {
      if (button.isConnected) {
        delete button.dataset.processing;
        button.classList.remove('is-loading');
        button.removeAttribute('aria-busy');
        controls.forEach(control => { control.disabled = false; });
      }
    }
  }
  function confirmAction({ title = 'Confirmar ação?', message = 'Revise antes de continuar.', confirmLabel = 'Confirmar', tone = 'default' } = {}) {
    const dialog = $('#confirmDialog');
    if (dialog.open) dialog.close('cancel');
    dialog.classList.remove('has-alternate');
    $('#confirmTitle').textContent = title;
    $('#confirmMessage').textContent = message;
    const cancel = $('#confirmCancel');
    const accept = $('#confirmAccept');
    const alternate = $('#confirmAlternate');
    cancel.textContent = 'Cancelar';
    accept.textContent = confirmLabel;
    accept.classList.toggle('is-danger', tone === 'danger');
    alternate.hidden = true;
    dialog.returnValue = 'cancel';
    return new Promise(resolve => {
      dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true });
      dialog.addEventListener('cancel', () => { dialog.returnValue = 'cancel'; }, { once: true });
      dialog.showModal();
      requestAnimationFrame(() => $('#confirmCancel').focus());
    });
  }
  function chooseMassDraftAction() {
    const dialog = $('#confirmDialog');
    if (dialog.open) dialog.close('cancel');
    dialog.classList.add('has-alternate');
    $('#confirmTitle').textContent = 'Cadastro em massa não finalizado';
    $('#confirmMessage').textContent = 'Existe um rascunho salvo. Escolha continuar, sair mantendo o rascunho ou apagar tudo para começar novamente.';
    const cancel = $('#confirmCancel');
    const accept = $('#confirmAccept');
    const alternate = $('#confirmAlternate');
    cancel.textContent = 'Sair';
    accept.textContent = 'Continuar cadastro';
    accept.classList.remove('is-danger');
    alternate.textContent = 'Apagar rascunho e iniciar do zero';
    alternate.hidden = false;
    dialog.returnValue = 'cancel';
    return new Promise(resolve => {
      dialog.addEventListener('close', () => {
        const action = dialog.returnValue === 'confirm' ? 'continue' : dialog.returnValue === 'alternate' ? 'restart' : 'exit';
        dialog.classList.remove('has-alternate');
        alternate.hidden = true;
        resolve(action);
      }, { once: true });
      dialog.addEventListener('cancel', () => { dialog.returnValue = 'cancel'; }, { once: true });
      dialog.showModal();
      requestAnimationFrame(() => cancel.focus());
    });
  }
  const dashboardIcon = name => {
    const paths = {
      products: '<path d="m5 7 7-4 7 4v10l-7 4-7-4V7Z"/><path d="m5 7 7 4 7-4M12 11v10"/>',
      empty: '<path d="M4 7.5 12 3l8 4.5V17l-8 4-8-4V7.5Z"/><path d="m4 7.5 8 4 8-4M12 11.5V21M8.5 5l8 4.5"/>',
      warning: '<path d="M10.3 4.1 2.6 18a2 2 0 0 0 1.8 3h15.2a2 2 0 0 0 1.8-3L13.7 4.1a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 4h.01"/>',
      leads: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19v-1.5A4.5 4.5 0 0 1 8 13h2a4.5 4.5 0 0 1 4.5 4.5V19M16 4.5a3 3 0 0 1 0 6M17 13a4.5 4.5 0 0 1 3.5 4.4V19"/>',
      views: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
      promotion: '<path d="M20 13 13 20 4 11V4h7l9 9Z"/><circle cx="8.5" cy="8.5" r="1.2"/>',
      coupon: '<path d="M4 7a2 2 0 0 0 2-2h12v4a3 3 0 0 0 0 6v4H6a2 2 0 0 0-2-2V7Z"/><path d="M12 7v2m0 2v2m0 2v2"/>',
      banner: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m4 17 5-5 3 3 2-2 6 5"/>',
      clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      fire: '<path d="M12 22c4.1 0 7-2.7 7-6.5 0-3.1-1.8-5.6-4.2-8 .1 2-1 3.1-2 3.7.3-3.3-1.4-6.3-4.7-8.7.3 4.4-3.1 6.6-3.1 11.2C5 18.4 8 22 12 22Z"/><path d="M9.7 18.7c-1.2-1.6-.6-3.3.8-4.7.1 1.2.8 2 1.6 2.5.5-1.2.5-2.4.1-3.6 1.7 1.2 2.7 2.8 2.4 4.5-.3 1.5-1.4 2.6-2.8 2.6-.9 0-1.6-.4-2.1-1.3Z"/>',
      calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>'
    };
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || ''}</svg>`;
  };
  const canWrite = () => WRITE_ROLES.has(profile?.role);
  const canAdmin = () => ['super_admin', 'admin'].includes(profile?.role);

  function message(text = '', error = false) {
    $('#error').textContent = text;
    $('#error').classList.toggle('is-error', error);
  }
  function setBusy(value, text) {
    busy = value;
    $('#loginForm').setAttribute('aria-busy', String(value));
    $('#loginSubmit').disabled = value;
    $('#loginSubmit').textContent = value ? (text || 'Entrando…') : 'Entrar';
  }
  function showLogin(text = '', error = false) {
    profile = null;
    viewRevision++;
    $('#app').hidden = true;
    $('#login').hidden = false;
    $('#content').replaceChildren();
    $('#who').textContent = '';
    $('#whoTop').textContent = 'Administrador';
    $('#profileInitials').textContent = 'AD';
    message(text, error);
  }
  function explain(error) {
    const text = String(error?.message || '');
    if (error?.code === 'invalid_credentials' || /invalid login credentials/i.test(text)) return 'E-mail ou senha incorretos.';
    if (error?.code === 'email_not_confirmed') return 'Confirme seu e-mail antes de entrar.';
    if (error?.code === '42501' || /row-level security|permission denied/i.test(text)) return 'Seu perfil não possui permissão para esta ação.';
    if (error?.code === '23505') return 'Já existe um registro com esses dados.';
    if (error?.code === '23503') return 'Este registro ainda está vinculado a outros dados.';
    if (/Reatribua os produtos antes de mover este tipo/i.test(text)) return text;
    if (error?.code === '23514' || error?.code === '22001') return 'Revise os dados informados e tente novamente.';
    if (/fetch|network|timeout|timed out/i.test(text)) return 'Falha de conexão. Verifique a internet.';
    if (/^(?:Seu perfil não tem acesso ativo|A data final precisa|Formato inválido|A imagem deve|Não foi possível processar esta imagem|Não foi possível otimizar esta imagem|Envie no máximo|O conteúdo JSON|Especificação inválida|“[^”]+” não é JPG|“[^”]+” ultrapassa o limite)/.test(text)) return text;
    return 'Não foi possível concluir a operação. Tente novamente ou contate o suporte.';
  }
  async function timedFetch(input, init = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try { return await fetch(input, { ...init, signal: controller.signal }); }
    finally { clearTimeout(timer); }
  }
  function initialize() {
    if (db) return;
    if (!window.supabase?.createClient) throw new Error('Não foi possível carregar o acesso seguro.');
    db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }, global: { fetch: timedFetch }
    });
    db.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT') { authRevision++; showLogin(); }
      if (['SIGNED_IN', 'TOKEN_REFRESHED', 'USER_UPDATED'].includes(event)) setTimeout(() => { if (!busy) restore(); }, 0);
    });
  }
  async function authorize(session, revision) {
    if (!session) { if (revision === authRevision) showLogin(); return; }
    const { data: userData, error: userError } = await db.auth.getUser();
    if (userError) throw userError;
    const { data, error } = await db.from('profiles').select('*').eq('id', userData.user.id).maybeSingle();
    if (revision !== authRevision) return;
    if (error) throw error;
    if (!data || !data.active || data.access_approved === false || !ROLES.has(data.role)) throw new Error('Seu perfil não tem acesso ativo ao painel.');
    profile = data;
    $('#who').textContent = `${data.full_name || data.email} · ${data.role}`;
    $('#whoTop').textContent = data.full_name || data.role;
    $('#profileInitials').textContent = String(data.full_name || data.email || 'AD').split(/\s+|@/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
    $('#login').hidden = true;
    $('#app').hidden = false;
    $('#password').value = '';
    message();
    await render(current);
  }
  async function restore() {
    if (busy) return;
    setBusy(true, 'Verificando acesso…');
    const revision = ++authRevision;
    try {
      initialize();
      const { data, error } = await db.auth.getSession();
      if (error) throw error;
      await authorize(data?.session, revision);
    } catch (error) { if (revision === authRevision) showLogin(explain(error), true); }
    finally { setBusy(false); }
  }
  async function login(event) {
    event.preventDefault();
    if (busy || !$('#loginForm').reportValidity()) return;
    setBusy(true);
    const revision = ++authRevision;
    try {
      initialize();
      const { data, error } = await db.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#password').value });
      if (error) throw error;
      await authorize(data?.session, revision);
    } catch (error) { if (revision === authRevision) showLogin(explain(error), true); }
    finally { setBusy(false); }
  }
  async function logout() {
    ++authRevision;
    const { error } = await db.auth.signOut({ scope: 'local' });
    showLogin(error ? explain(error) : 'Você saiu do painel.', Boolean(error));
  }
  function toast(text, type = 'success') {
    clearTimeout(toastTimer);
    const element = $('#toast');
    if (type === 'success' && /erro|falha|não foi possível|incorret|permissão|execute a migration/i.test(String(text))) type = 'error';
    element.dataset.type = type;
    element.innerHTML = `${actionIcon(type === 'error' ? 'close' : type === 'info' ? 'info' : 'check')}<span>${esc(text)}</span>`;
    element.classList.add('show');
    toastTimer = setTimeout(() => element.classList.remove('show'), 3500);
  }
  function notifyStorefront(entity = 'content') {
    const detail = { entity, changedAt: Date.now() };
    storefrontSync?.postMessage(detail);
    localStorage.setItem('atacarejo-cms-sync', JSON.stringify(detail));
  }

  async function count(table, filter) {
    let query = db.from(table).select('id', { count: 'exact', head: true });
    if (filter) query = filter(query);
    const { count: total, error } = await query;
    if (error) throw error;
    return total || 0;
  }
  async function lowStock() {
    const { data, error } = await db.from('products').select('stock_quantity,low_stock_threshold').is('deleted_at', null).gt('stock_quantity', 0);
    if (error) throw error;
    return data.filter(item => item.stock_quantity <= item.low_stock_threshold).length;
  }
  async function profilesMap(ids) {
    const unique = [...new Set(ids.filter(Boolean))];
    if (!unique.length) return {};
    const { data } = await db.from('profiles').select('id,full_name,email').in('id', unique);
    return Object.fromEntries((data || []).map(item => [item.id, item.full_name || item.email]));
  }
  async function dashboard(revision) {
    const metrics = [
      { label: 'Produtos cadastrados', icon: 'products', tone: 'blue', note: 'itens no catálogo', view: 'products', load: () => count('products', q => q.is('deleted_at', null)) },
      { label: 'Sem estoque', icon: 'empty', tone: 'green', note: 'produtos indisponíveis', view: 'stock', load: () => count('products', q => q.is('deleted_at', null).eq('stock_quantity', 0)) },
      { label: 'Estoque baixo', icon: 'warning', tone: 'orange', note: 'atenção necessária', view: 'stock', load: lowStock },
      { label: 'Leads novos', icon: 'leads', tone: 'purple', note: 'aguardando atendimento', view: 'leads', load: () => count('leads', q => q.eq('status', 'novo')) },
      { label: 'Visualizações', icon: 'views', tone: 'blue', note: 'acessos registrados', view: 'products', load: () => count('product_views') },
      { label: 'Promoções ativas', icon: 'promotion', tone: 'red', note: 'ofertas no ar', view: 'promotions', load: () => count('promotions', q => q.eq('active', true)) },
      { label: 'Cupons ativos', icon: 'coupon', tone: 'green', note: 'cupons disponíveis', view: 'coupons', load: () => count('coupons', q => q.eq('active', true)) },
      { label: 'Banners ativos', icon: 'banner', tone: 'purple', note: 'conteúdos em destaque', view: 'banners', load: () => count('banners', q => q.eq('active', true)) }
    ];
    const [totals, auditResult, productResult] = await Promise.all([
      Promise.allSettled(metrics.map(item => item.load())),
      db.from('audit_logs').select('action,entity,record_id,user_id,created_at').order('created_at', { ascending: false }).limit(8),
      db.rpc('top_viewed_products', { limit_count: 5 })
    ]);
    const people = await profilesMap((auditResult.data || []).map(item => item.user_id));
    if (revision !== viewRevision) return;
    const actionLabels = { insert: 'criado', update: 'atualizado', delete: 'excluído' };
    const entityLabels = { products: 'Produto', product_images: 'Imagem', categories: 'Categoria', leads: 'Lead', banners: 'Banner', promotions: 'Promoção', coupons: 'Cupom', store_settings: 'Configuração' };
    const auditRows = (auditResult.data || []).map(item => {
      const entity = entityLabels[item.entity] || 'Registro';
      const actionKey = String(item.action || '').toLowerCase();
      const action = actionLabels[actionKey] || String(item.action || 'alterado').toLowerCase();
      const friendlyTitles = {
        product_images: { insert: 'Imagem adicionada', update: 'Imagem atualizada', delete: 'Imagem removida' },
        categories: { insert: 'Categoria criada', update: 'Categoria atualizada', delete: 'Categoria excluída' },
        promotions: { insert: 'Promoção criada', update: 'Promoção atualizada', delete: 'Promoção excluída' },
        store_settings: { insert: 'Configuração criada', update: 'Configuração atualizada', delete: 'Configuração excluída' }
      };
      const title = friendlyTitles[item.entity]?.[actionKey] || `${entity} ${action}`;
      const tone = item.entity === 'product_images' || item.entity === 'banners' ? 'image' : item.action === 'delete' ? 'danger' : 'product';
      return `<li><span class="dashboard-activity-icon ${tone}" aria-hidden="true">${dashboardIcon(item.entity === 'product_images' || item.entity === 'banners' ? 'banner' : item.action === 'delete' ? 'warning' : 'products')}</span><div><b>${esc(title)}</b><small>${esc(item.action)} em ${esc(item.entity)}</small></div><time>${esc(people[item.user_id] || 'Sistema')}<span>${dateTime(item.created_at)}</span></time></li>`;
    }).join('') || '<li class="dashboard-empty-state">Nenhuma alteração registrada.</li>';
    const productRows = (productResult.data || []).map((item, index) => {
      const image = item.image_url;
      const views = Number(item.view_count || 0);
      return `<li><span class="dashboard-rank">${index + 1}</span>${image ? `<img src="${esc(image)}" alt="">` : '<span class="dashboard-product-placeholder" aria-hidden="true">▦</span>'}<div><b>${esc(item.name)}</b><small>SKU: ${esc(item.sku || 'não informado')}</small></div><strong>${views}<small>${views === 1 ? 'visualização' : 'visualizações'}</small></strong></li>`;
    }).join('') || '<li class="dashboard-empty-state">Nenhuma visualização registrada ainda.</li>';
    const formattedDate = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).format(new Date());
    const today = formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);
    $('#content').innerHTML = `<div class="dashboard-overview">
      <div class="dashboard-date"><span aria-hidden="true">${dashboardIcon('calendar')}</span><div><b>${esc(today)}</b><small>Hoje</small></div></div>
      <div class="dashboard-metrics">${metrics.map((item, index) => `<button class="dashboard-stat ${item.tone}" type="button" data-view="${item.view}" aria-label="Abrir ${esc(item.label)}"><span class="dashboard-stat-copy"><small>${esc(item.label)}</small><b>${totals[index].status === 'fulfilled' ? totals[index].value : '—'}</b><em>${esc(item.note)}</em></span><span class="dashboard-stat-icon" aria-hidden="true">${dashboardIcon(item.icon)}</span></button>`).join('')}</div>
      <div class="dashboard-panels">
        <section class="dashboard-panel dashboard-activity"><header><span class="dashboard-panel-icon" aria-hidden="true">${dashboardIcon('clock')}</span><div><h2>Últimas alterações</h2><p>Veja as últimas atividades realizadas no painel.</p></div><button type="button" data-view="audit">Ver todas</button></header><ul>${auditRows}</ul></section>
        <section class="dashboard-panel dashboard-popular"><header><span class="dashboard-panel-icon hot" aria-hidden="true">${dashboardIcon('fire')}</span><div><h2>Produtos mais acessados</h2><p>Os produtos que mais recebem visualizações.</p></div><button type="button" data-view="products">Ver produtos</button></header><ol>${productRows}</ol></section>
      </div>
    </div>`;
    bindNav($('#content'));
  }

  const configs = {
    categories: { table: 'categories', singular: 'Subcategoria', plural: 'subcategorias', bucket: 'categories', fields: [
      ['environment_id', 'Ambiente', 'relation', true, 'environments'], ['name', 'Nome', 'text', true], ['slug', 'URL amigável', 'slug', true], ['description', 'Descrição', 'textarea'], ['search_keywords', 'Palavras relacionadas para busca', 'text'], ['image_url', 'Imagem', 'file'], ['sort_order', 'Ordem', 'number'], ['active', 'Ativa', 'checkbox'], ['show_on_homepage', 'Mostrar na página inicial', 'checkbox'], ['show_in_menu', 'Mostrar no menu de ambientes', 'checkbox'] ] },
    'category-types': { table: 'category_types', singular: 'Tipo', plural: 'tipos', fields: [
      ['category_id', 'Subcategoria', 'relation', true, 'categories'], ['name', 'Nome do tipo', 'text', true], ['slug', 'Identificação', 'slug', true], ['icon_key', 'Ícone do tipo', 'iconpicker'], ['sort_order', 'Ordem', 'number'], ['active', 'Ativo', 'checkbox'] ] },
    environments: { table: 'environments', singular: 'Ambiente', plural: 'ambientes', bucket: 'environments', fields: [
      ['name', 'Nome', 'text', true], ['slug', 'URL amigável', 'slug', true], ['description', 'Descrição', 'textarea'], ['icon_key', 'Ícone do ambiente', 'select', false, [['', 'Automático pelo nome'], ...CategoryIcons.keys.map(key => [key, key.replaceAll('-', ' ')])]], ['image_url', 'Imagem', 'file'], ['sort_order', 'Ordem', 'number'], ['active', 'Ativo', 'checkbox'] ] },
    brands: { table: 'brands', singular: 'Marca', plural: 'marcas', bucket: 'brands', fields: [
      ['name', 'Nome', 'text', true], ['slug', 'URL amigável', 'slug', true], ['logo_url', 'Logotipo', 'file'], ['active', 'Ativa', 'checkbox'] ] },
    promotions: { table: 'promotions', singular: 'Promoção', plural: 'promoções', bucket: 'banners', fields: [
      ['title', 'Título', 'text', true], ['description', 'Descrição', 'textarea'], ['label', 'Selo da oferta', 'text'],
      ['promotion_type', 'Tipo de desconto', 'select', true, [['display_only', 'Somente exibição'], ['percentage', 'Percentual'], ['fixed', 'Valor fixo']]],
      ['discount_value', 'Valor do desconto', 'number'], ['category_id', 'Categoria vinculada', 'relation', false, 'categories'],
      ['selection_mode', 'Seleção de produtos', 'select', true, [['manual', 'Produtos selecionados'], ['all_category', 'Todos da categoria']]],
      ['auto_include_category', 'Incluir automaticamente os produtos da categoria', 'checkbox'],
      ['start_at', 'Início', 'datetime-local'], ['end_at', 'Término', 'datetime-local'], ['banner_url', 'Imagem', 'file'], ['active', 'Ativa', 'checkbox'] ] },
    coupons: { table: 'coupons', singular: 'Cupom', plural: 'cupons', fields: [
      ['code', 'Código', 'text', true], ['description', 'Descrição', 'textarea'], ['discount_type', 'Tipo', 'select', true, [['percent', 'Percentual'], ['fixed', 'Valor fixo']]], ['discount_value', 'Desconto', 'number', true], ['minimum_order', 'Pedido mínimo', 'number'], ['max_uses', 'Limite de usos', 'number'], ['start_at', 'Início', 'datetime-local'], ['end_at', 'Término', 'datetime-local'], ['active', 'Ativo', 'checkbox'] ] },
    banners: { table: 'banners', singular: 'Banner', plural: 'banners', bucket: 'banners', fields: [
      ['title', 'Título', 'text', true], ['subtitle', 'Subtítulo', 'textarea'], ['image_desktop_url', 'Imagem desktop', 'file'], ['image_mobile_url', 'Imagem mobile', 'file'], ['button_text', 'Texto do botão', 'text'], ['button_url', 'Link do botão', 'text'], ['position', 'Posição', 'select', true, [['home_hero', 'Hero principal'], ['home_middle', 'Faixa intermediária'], ['home_bottom', 'Rodapé da home']]], ['sort_order', 'Ordem', 'number'], ['start_at', 'Início', 'datetime-local'], ['end_at', 'Término', 'datetime-local'], ['active', 'Ativo', 'checkbox'] ] },
    inspirations: { table: 'inspirations', singular: 'Inspiração', plural: 'inspirações', bucket: 'inspirations', fields: [
      ['title', 'Título', 'text', true], ['slug', 'URL amigável', 'slug', true], ['description', 'Descrição', 'textarea'], ['environment_id', 'Ambiente', 'relation', false, 'environments'], ['cover_image', 'Capa', 'file'], ['sort_order', 'Ordem', 'number'], ['meta_title', 'Título SEO', 'text'], ['meta_description', 'Descrição SEO', 'textarea'], ['active', 'Ativa', 'checkbox'], ['gallery', 'Galeria — até 4 fotos', 'multifile'] ] },
    sections: { table: 'site_sections', singular: 'Seção', plural: 'seções', fields: [
      ['section_key', 'Chave', 'text', true], ['title', 'Título', 'text'], ['subtitle', 'Subtítulo', 'textarea'], ['content_text', 'Conteúdo JSON', 'textarea'], ['sort_order', 'Ordem', 'number'], ['active', 'Visível', 'checkbox'] ] }
  };
  async function options(table) {
    const { data, error } = await db.from(table).select('id,name').order('name');
    if (error) throw error;
    return data || [];
  }
  function iconPickerMarkup(value = '') {
    const selected = String(value || '');
    const groups = CategoryIcons.gallery.map((group, index) => `<details class="category-icon-picker-group" data-icon-group="${index}" ${index === 0 || group.items.some(([key]) => key === selected) ? 'open' : ''}><summary>${esc(group.title)} <span>${group.items.length}</span></summary><div class="category-icon-picker-grid">${group.items.map(([key, label]) => `<button type="button" data-icon-choice="${esc(key)}" aria-pressed="${selected === key}" title="${esc(label)}">${CategoryIcons.icon(key,{size:34})}<small>${esc(label)}</small></button>`).join('')}</div></details>`).join('');
    return `<div class="category-icon-picker" role="group" aria-label="Escolha o ícone"><input type="hidden" name="icon_key" value="${esc(selected)}"><p>Escolha um desenho vetorial para o menu. A opção automática acompanha o nome.</p><div class="category-icon-picker-toolbar"><button type="button" data-icon-choice="" aria-pressed="${!selected}"><span aria-hidden="true">✦</span> Automático</button><input type="search" data-icon-search aria-label="Buscar desenho" placeholder="Buscar desenho"></div>${groups}</div>`;
  }
  function bindIconPicker(root, onSelect = () => {}) {
    const picker = root.querySelector('.category-icon-picker');
    if (!picker) return;
    picker.addEventListener('click', event => {
      const button = event.target.closest('[data-icon-choice]');
      if (!button || !picker.contains(button)) return;
      picker.querySelector('[name="icon_key"]').value = button.dataset.iconChoice;
      picker.querySelectorAll('[data-icon-choice]').forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
      onSelect();
    });
    picker.querySelector('[data-icon-search]')?.addEventListener('input', event => {
      const query = String(event.target.value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
      picker.querySelectorAll('.category-icon-picker-group').forEach(group => {
        let matches = 0;
        group.querySelectorAll('[data-icon-choice]').forEach(button => {
          const label = String(button.title || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
          button.hidden = Boolean(query && !label.includes(query));
          if (!button.hidden) matches++;
        });
        group.hidden = Boolean(query && !matches);
        if (query && matches) group.open = true;
      });
    });
  }
  async function fieldHtml(field, record = {}) {
    const [key, label, type, required, choices] = field;
    const value = record[key] ?? '';
    if (type === 'iconpicker') return `<div class="field full"><span class="product-type-label">${esc(label)}</span>${iconPickerMarkup(value)}</div>`;
    if (type === 'producttypes') {
      const result = await db.from('category_types').select('id,name,category_id,active').order('sort_order').order('name');
      if (result.error) throw result.error;
      const selected = new Set(editorState?.typeIds || []);
      return `<div class="field full product-type-field"><span class="product-type-label">Tipos (opcional)</span><input type="hidden" name="type_id" value="${esc(value)}"><div class="product-type-options">${(result.data || []).filter(row => row.active !== false || selected.has(String(row.id))).map(row => `<label data-category-id="${esc(row.category_id)}" hidden><input type="checkbox" value="${esc(row.id)}" ${selected.has(String(row.id)) ? 'checked' : ''}> ${esc(row.name)}${row.active === false ? ' (inativo)' : ''}</label>`).join('')}</div><div class="product-type-add"><input type="text" aria-label="Nome do novo tipo" placeholder="Novo tipo"><button type="button">+ Adicionar novo tipo</button></div><small>Selecione todos os tipos que descrevem o produto.</small></div>`;
    }
    if (type === 'dimensions') return productDimensionsEditorHtml(record);
    if (type === 'materials') return productMaterialsEditorHtml(record);
    if (type === 'productcharacteristics') return productCharacteristicsEditorHtml(record);
    if (type === 'checkbox') return `<label class="check-field"><input name="${key}" type="checkbox" ${value ? 'checked' : ''}> ${esc(label)}</label>`;
    if (type === 'textarea') return `<div class="field full"><label for="f-${key}">${esc(label)}</label><textarea id="f-${key}" name="${key}" ${required ? 'required' : ''}>${esc(value)}</textarea></div>`;
    if (type === 'select') return `<div class="field"><label for="f-${key}">${esc(label)}</label><select id="f-${key}" name="${key}">${choices.map(([v, text]) => `<option value="${v}" ${value === v ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select></div>`;
    if (type === 'relation') {
      let rows;
      if (key === 'category_id') {
        const result = await db.from('categories').select('id,name,environment_id,active,environments(name)').order('sort_order').order('name');
        if (result.error) throw result.error;
        rows = (result.data || []).filter(row => row.active !== false || String(row.id) === String(value));
      } else if (key === 'type_id') {
        const result = await db.from('category_types').select('id,name,category_id,active').order('sort_order').order('name');
        if (result.error) throw result.error;
        rows = result.data || [];
      } else rows = await options(choices);
      return `<div class="field"><label for="f-${key}">${esc(label)}</label><select id="f-${key}" name="${key}" ${required ? 'required' : ''}><option value="">${required ? 'Selecione' : 'Nenhum'}</option>${rows.map(row => `<option value="${row.id}" ${row.environment_id ? `data-environment-id="${row.environment_id}"` : ''} ${row.category_id ? `data-category-id="${row.category_id}"` : ''} ${value === row.id ? 'selected' : ''}>${esc(key === 'category_id' && editorState?.view === 'category-types' ? `${row.environments?.name || 'Sem ambiente'} → ${row.name}` : row.name + (key === 'type_id' && row.active === false ? ' (inativo)' : ''))}</option>`).join('')}</select></div>`;
    }
    if (type === 'file') return `<div class="field"><label for="f-${key}">${esc(label)}</label><input id="f-${key}" name="${key}" type="file" accept="image/jpeg,image/png,image/webp">${value ? `<img class="image-preview" src="${esc(value)}" alt="Imagem atual">` : ''}</div>`;
    if (type === 'multifile') return `<div class="field full"><label for="f-${key}">${esc(label)}</label><input id="f-${key}" name="${key}" type="file" accept="image/jpeg,image/png,image/webp" multiple></div><div id="existingGallery" class="multi-images"></div>`;
    if (type === 'productmedia') return `<div class="field full product-media-uploader" aria-labelledby="productMediaUploaderTitle"><div class="product-media-uploader-copy"><b id="productMediaUploaderTitle">${esc(label)}</b><small>Combine fotos e vídeos e organize tudo antes de salvar.</small></div><div class="product-media-buttons"><label class="product-media-add">＋ Adicionar fotos<input id="f-${key}" name="${key}" type="file" accept="image/jpeg,image/png,image/webp" multiple></label><label class="product-media-add is-video">▶ Adicionar vídeo<input id="f-gallery-video" name="gallery_video" type="file" accept="video/mp4,video/webm" multiple></label></div><p>Fotos: JPG, PNG ou WebP, até 8 MB. Vídeos: MP4 ou WebM, até 50 MB. Máximo de 10 mídias por produto.</p></div><div id="existingGallery" class="multi-images product-media-grid"></div>`;
    const formatted = type === 'datetime-local' && value ? new Date(value).toISOString().slice(0, 16) : value;
    return `<div class="field"><label for="f-${key}">${esc(label)}</label><input id="f-${key}" name="${key}" type="${type === 'slug' ? 'text' : type}" value="${esc(formatted)}" ${required ? 'required' : ''} ${type === 'number' ? 'step="any"' : ''}></div>`;
  }
  function resetEditorChrome() {
    $('#editorDialog').classList.remove('category-editor-dialog', 'simple-category-dialog', 'banner-editor-dialog', 'quick-campaign-dialog', 'product-editor-dialog', 'mass-product-dialog', 'visual-home-dialog');
    $('#editorForm>header').classList.remove('quick-library-header');
    $('#editorForm>header .quick-library-heading-subtitle')?.remove();
    $('#editorForm>header .quick-library-heading-search')?.remove();
    $('#dialogEyebrow').classList.remove('is-live', 'is-draft');
    $('#editorForm>footer').hidden = false;
    $('#saveDraftCategory').hidden = true;
    $('#viewBannerSite').hidden = true;
    $('#saveEditor').textContent = 'Salvar alterações';
    $('#productUnsavedStatus')?.remove();
    $('#editorForm').oninput = null;
    $('#editorForm').onchange = null;
  }
  function categoryPreviewImage(url) {
    const images = $$('[data-category-live-image]');
    images.forEach(image => {
      image.hidden = !url;
      if (url) image.src = url;
    });
    $$('[data-category-image-placeholder]').forEach(placeholder => { placeholder.hidden = Boolean(url); });
  }
  function syncCategoryPreview() {
    const name = $('[name="name"]')?.value.trim() || 'Nome da categoria';
    const description = $('[name="description"]')?.value.trim() || 'Uma descrição curta ajuda o cliente a entender o que encontrará aqui.';
    const slug = $('[name="slug"]')?.value.trim() || slugify(name) || 'categoria';
    const activeInput = $('[name="active"]');
    const active = activeInput?.type === 'checkbox' ? activeInput.checked : activeInput?.value === 'true';
    $('#categoryPreviewName').textContent = name;
    $('#categoryPreviewDescription').textContent = description;
    $('#categoryAddressText').textContent = `/categoria/${slug}`;
    const iconSelect = $('[name="icon_key"]');
    const environmentName = $('[name="environment_id"]')?.selectedOptions?.[0]?.textContent || editorState?.selectedEnvironmentName || '';
    const iconKey = iconSelect?.value || CategoryIcons.keyFor(name, environmentName);
    const iconPreview = $('#categoryPreviewIcon');
    if (iconPreview) iconPreview.innerHTML = CategoryIcons.icon(iconKey, { size: 28 });
    if (iconSelect?.tagName === 'SELECT' && !iconSelect.value) iconSelect.options[0].textContent = 'Automático: ' + iconKey.replaceAll('-', ' ');
    const status = $('#dialogEyebrow');
    status.classList.toggle('is-draft', !active);
    status.classList.toggle('is-live', active);
    status.textContent = active ? '● Publicada no site' : '● Não publicada';
  }
  async function openSimpleCategoryCreate() {
    resetEditorChrome();
    const [categoryResult, environmentResult] = await Promise.all([
      db.from('categories').select('id,name,sort_order,environment_id,image_url,icon_key').order('sort_order').order('created_at'),
      db.from('environments').select('id,name,slug,active,sort_order').eq('active', true).order('sort_order').order('name')
    ]);
    if (categoryResult.error) return toast(explain(categoryResult.error));
    if (environmentResult.error) return toast(explain(environmentResult.error));
    const categories = categoryResult.data || [];
    const environments = environmentResult.data || [];
    if (!environments.length) return toast('Cadastre pelo menos um ambiente ativo antes de criar uma categoria.', 'error');
    const storedImages = [...new Map(categories.filter(item => item.image_url).map(item => [item.image_url, {
      type: 'image', url: item.image_url, iconKey: item.icon_key || '', label: item.name
    }])).values()];
    const visualChoices = [
      ...storedImages,
      ...CategoryIcons.keys.map(key => ({ type: 'icon', key, label: CategoryIcons.labelFor(key) }))
    ];
    const positionOptions = environmentId => {
      if (!environmentId) return '<option value="">Escolha o ambiente primeiro</option>';
      const count = categories.filter(item => String(item.environment_id) === String(environmentId)).length + 1;
      return Array.from({ length: Math.max(1, count) }, (_, index) => `<option value="${index + 1}" ${index === count - 1 ? 'selected' : ''}>${index + 1}ª</option>`).join('');
    };
    editorState = {
      view: 'categories', config: configs.categories, record: null, saveMode: 'publish', simpleCreate: true,
      categories, environments, selectedEnvironmentName: '', removeImage: false, previewObjectUrl: null
    };
    $('#editorDialog').classList.add('category-editor-dialog', 'simple-category-dialog');
    $('#dialogEyebrow').textContent = 'NOVA CATEGORIA';
    $('#dialogEyebrow').className = 'is-live';
    $('#dialogTitle').textContent = 'Cadastrar nova categoria';
    $('#saveDraftCategory').hidden = true;
    $('#saveEditor').textContent = 'Salvar e publicar';
    $('#editorFields').innerHTML = `<div class="simple-category-layout">
      <section class="simple-category-form">
        <label>1. Ambiente<select name="environment_id" required><option value="">Selecione o ambiente</option>${environments.map(environment => `<option value="${environment.id}">${esc(environment.name)}</option>`).join('')}</select></label>
        <label>2. Nome da categoria/subcategoria<input name="name" type="text" required autocomplete="off" placeholder="Ex.: Poltronas"></label>
        <label>3. Descrição curta<textarea name="description" maxlength="180" placeholder="Descreva em poucas palavras o que o cliente encontrará."></textarea></label>
        <fieldset class="simple-category-images"><legend>4. Escolher imagem</legend><p>Clique em uma imagem ou ícone que já existe no projeto.</p><div>${visualChoices.map((choice, index) => `<button type="button" data-simple-category-image="${index}" aria-pressed="false">${choice.type === 'image' ? `<img src="${esc(choice.url)}" alt="">` : `<b class="simple-category-choice-icon" aria-hidden="true">${CategoryIcons.icon(choice.key, { size: 42 })}</b>`}<span>${esc(choice.label)}</span><i aria-hidden="true">✓</i></button>`).join('')}</div></fieldset>
        <div class="simple-category-row"><label>Posição<select name="position_index" required>${positionOptions('')}</select></label><label>Categoria ativa<select name="active"><option value="true" selected>Sim</option><option value="false">Não</option></select></label></div>
        <input name="preset_image_url" type="hidden" value=""><input name="visual_selected" type="hidden" value="false"><input name="slug" type="hidden" value=""><input name="search_keywords" type="hidden" value=""><input name="icon_key" type="hidden" value=""><input name="show_on_homepage" type="checkbox" checked hidden><input name="show_in_menu" type="checkbox" checked hidden>
      </section>
      <aside class="category-live-preview simple-category-preview"><div class="category-preview-heading"><span>PRÉVIA</span><b>Como aparecerá no site</b></div><div class="category-site-card"><div class="category-site-image simple-category-preview-visual" id="simpleCategoryPreviewVisual"><div>Escolha uma imagem ou ícone</div></div><div class="category-site-card-footer"><span id="categoryPreviewIcon" aria-hidden="true">${CategoryIcons.icon('categoria',{size:28})}</span><div><strong id="categoryPreviewName">Nome da categoria</strong><small id="categoryPreviewDescription">A descrição curta aparecerá aqui.</small></div><i aria-hidden="true">→</i></div></div><p>A prévia é atualizada enquanto você preenche o formulário.</p></aside>
    </div>`;
    const nameInput = $('[name="name"]');
    const descriptionInput = $('[name="description"]');
    const environmentInput = $('[name="environment_id"]');
    const imageInput = $('[name="preset_image_url"]');
    const iconInput = $('[name="icon_key"]');
    const visualSelectedInput = $('[name="visual_selected"]');
    const positionInput = $('[name="position_index"]');
    const syncSimplePreview = () => {
      $('[name="slug"]').value = slugify(nameInput.value);
      $('#categoryPreviewName').textContent = nameInput.value.trim() || 'Nome da categoria';
      $('#categoryPreviewDescription').textContent = descriptionInput.value.trim() || 'A descrição curta aparecerá aqui.';
      const previewKey = iconInput.value || CategoryIcons.keyFor(nameInput.value, editorState.selectedEnvironmentName);
      $('#categoryPreviewIcon').innerHTML = CategoryIcons.icon(previewKey, { size: 28 });
      const isActive = $('[name="active"]').value === 'true';
      $('#dialogEyebrow').textContent = isActive ? '● SERÁ PUBLICADA' : '● FICARÁ INATIVA';
      $('#dialogEyebrow').className = isActive ? 'is-live' : 'is-draft';
    };
    nameInput.addEventListener('input', syncSimplePreview);
    descriptionInput.addEventListener('input', syncSimplePreview);
    $('[name="active"]').addEventListener('change', syncSimplePreview);
    environmentInput.addEventListener('change', () => {
      editorState.selectedEnvironmentName = environmentInput.selectedOptions[0]?.textContent || '';
      positionInput.innerHTML = positionOptions(environmentInput.value);
      syncSimplePreview();
    });
    $$('[data-simple-category-image]').forEach(button => button.onclick = () => {
      const choice = visualChoices[Number(button.dataset.simpleCategoryImage)];
      if (!choice) return;
      $$('[data-simple-category-image]').forEach(item => { const selected = item === button; item.classList.toggle('is-selected', selected); item.setAttribute('aria-pressed', String(selected)); });
      imageInput.value = choice.type === 'image' ? choice.url : '';
      iconInput.value = choice.type === 'icon' ? choice.key : choice.iconKey || CategoryIcons.keyFor(nameInput.value, editorState.selectedEnvironmentName);
      visualSelectedInput.value = 'true';
      $('#simpleCategoryPreviewVisual').innerHTML = choice.type === 'image'
        ? `<img src="${esc(choice.url)}" alt="${esc(choice.label)}">`
        : `<b class="simple-category-preview-icon" aria-hidden="true">${CategoryIcons.icon(choice.key, { size: 64 })}</b>`;
      syncSimplePreview();
    });
    syncSimplePreview();
    $('#editorDialog').showModal();
  }
  async function openCategoryEditor(record = null) {
    if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.');
    if (!record) return openSimpleCategoryCreate();
    const [categoryResult, environmentResult, productResult] = await Promise.all([
      db.from('categories').select('id,name,sort_order,environment_id').order('sort_order').order('created_at'),
      db.from('environments').select('id,name,active,sort_order').order('sort_order').order('name'),
      record ? db.from('products').select('id,name,sku,product_images(image_url,is_cover,sort_order)', { count: 'exact' }).eq('category_id', record.id).is('deleted_at', null).order('created_at', { ascending: false }).limit(5) : Promise.resolve({ data: [], count: 0 })
    ]);
    if (categoryResult.error) return toast(explain(categoryResult.error));
    if (environmentResult.error) return toast(explain(environmentResult.error));
    if (productResult.error) return toast(explain(productResult.error));
    const categories = categoryResult.data || [];
    const environments = (environmentResult.data || []).filter(item => item.active !== false || String(item.id) === String(record?.environment_id));
    const selectedEnvironmentId = record?.environment_id || environments[0]?.id || '';
    const products = productResult.data || [];
    const orderedWithoutCurrent = categories.filter(item => String(item.id) !== String(record?.id) && String(item.environment_id) === String(selectedEnvironmentId));
    const currentIndex = record ? Math.max(0, categories.findIndex(item => String(item.id) === String(record.id))) : categories.length;
    const totalPositions = Math.max(1, orderedWithoutCurrent.length + 1);
    const positionOptions = Array.from({ length: totalPositions }, (_, index) => {
      const position = index + 1;
      const previous = orderedWithoutCurrent[index - 1];
      const context = position === 1 ? ' — primeira categoria' : previous ? ` — depois de ${previous.name}` : ' — última categoria';
      return `<option value="${position}" ${position === currentIndex + 1 ? 'selected' : ''}>${position}ª posição${esc(context)}</option>`;
    }).join('');
    const imageUrl = record?.image_url || '';
    const productThumbs = products.map(product => {
      const image = [...(product.product_images || [])].sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || Number(a.sort_order) - Number(b.sort_order))[0]?.image_url;
      return `<li>${image ? `<img src="${esc(image)}" alt="">` : '<span aria-hidden="true">▦</span>'}<div><b>${esc(product.name)}</b><small>${product.sku ? esc(product.sku) : 'SKU não informado'}</small></div></li>`;
    }).join('');
    editorState = { view: 'categories', config: configs.categories, record, saveMode: 'publish', removeImage: false, slugManual: Boolean(record), previewObjectUrl: null };
    $('#editorDialog').classList.add('category-editor-dialog');
    $('#dialogEyebrow').textContent = record?.active ? '● Publicada no site' : '● Não publicada';
    $('#dialogEyebrow').className = record?.active ? 'is-live' : 'is-draft';
    $('#dialogTitle').textContent = record ? `Editar categoria — ${record.name}` : 'Nova categoria';
    $('#saveDraftCategory').hidden = false;
    $('#saveEditor').textContent = 'Salvar e publicar';
    $('#editorFields').innerHTML = `<div class="category-editor-layout">
      <section class="category-editor-section category-info-section">
        <header><span>1</span><div><h3>Informações da categoria</h3><p>Conte aos clientes o que eles encontram nesta seção.</p></div></header>
        <div class="category-editor-fields"><label>Ambiente<select name="environment_id" required><option value="">Selecione</option>${environments.map(environment => `<option value="${environment.id}" ${String(environment.id) === String(selectedEnvironmentId) ? 'selected' : ''}>${esc(environment.name)}</option>`).join('')}</select></label><label>Nome da subcategoria<input name="name" type="text" required value="${esc(record?.name || '')}" placeholder="Ex.: Sofá"></label><label>Descrição<textarea name="description" placeholder="Apresente a subcategoria em poucas palavras.">${esc(record?.description || '')}</textarea></label><label>Palavras relacionadas para busca<input name="search_keywords" type="text" value="${esc(record?.search_keywords || '')}" placeholder="Ex.: sofá retrátil, estofado, 3 lugares"></label><div class="category-icon-field"><b>Ícone da subcategoria</b>${iconPickerMarkup(record?.icon_key)}</div></div>
        <div class="category-address"><span>Endereço da página</span><code id="categoryAddressText">/categoria/${esc(record?.slug || 'categoria')}</code><button id="editCategorySlug" type="button">Editar endereço</button></div>
        <label class="category-slug-editor" id="categorySlugEditor" hidden>Final do endereço<input name="slug" type="text" required value="${esc(record?.slug || '')}" placeholder="sala"><small>Use letras, números e hífens.</small></label>
      </section>
      <section class="category-editor-section category-image-section">
        <header><span>2</span><div><h3>Imagem da categoria</h3><p>Usada no card da página inicial e nas áreas de navegação da loja.</p></div></header>
        <div class="category-image-workspace"><div class="category-image-frame">${imageUrl ? `<img data-category-live-image src="${esc(imageUrl)}" alt="Imagem atual da categoria">` : '<img data-category-live-image alt="Prévia da categoria" hidden>'}<div data-category-image-placeholder ${imageUrl ? 'hidden' : ''}><b>▧</b><span>Adicione uma imagem horizontal</span><small>Recomendado: 1200 × 800 px</small></div></div><div class="category-image-actions"><input id="categoryImageInput" name="image_url" type="file" accept="image/jpeg,image/png,image/webp" hidden><button id="changeCategoryImage" type="button">Trocar imagem</button><button id="viewCategoryImage" class="secondary" type="button" ${imageUrl ? '' : 'disabled'}>Visualizar</button><button id="removeCategoryImage" class="danger" type="button" ${imageUrl ? '' : 'disabled'}>Remover</button></div></div>
      </section>
      <aside class="category-live-preview">
        <div class="category-preview-heading"><span>PRÉVIA NO SITE</span><b>Atualização em tempo real</b></div>
        <div class="category-site-card"><div class="category-site-image">${imageUrl ? `<img data-category-live-image src="${esc(imageUrl)}" alt="">` : '<img data-category-live-image alt="" hidden>'}<div data-category-image-placeholder ${imageUrl ? 'hidden' : ''}>Sua imagem aparecerá aqui</div></div><div class="category-site-card-footer"><span id="categoryPreviewIcon" aria-hidden="true">${CategoryIcons.icon(record?.icon_key||record?.name||'sofa',{size:28})}</span><div><strong id="categoryPreviewName">${esc(record?.name || 'Nome da categoria')}</strong><small id="categoryPreviewDescription">${esc(record?.description || 'Uma descrição curta ajuda o cliente a entender o que encontrará aqui.')}</small></div><i aria-hidden="true">→</i></div></div>
        <p>Esta é uma representação fiel do card usado na loja. O enquadramento pode variar levemente conforme a tela.</p>
      </aside>
      <section class="category-editor-section category-position-section">
        <header><span>3</span><div><h3>Posição no ambiente</h3><p>Define em qual posição esta subcategoria aparece dentro do ambiente.</p></div></header>
        <label class="category-position-control">Posição da subcategoria<select name="position_index">${positionOptions}</select></label><small class="category-drag-note">💡 Você também pode arrastar os cards na página de subcategorias para reorganizar.</small>
      </section>
      <section class="category-editor-section category-visibility-section">
        <header><span>4</span><div><h3>Exibição</h3><p>Escolha onde esta categoria ficará disponível.</p></div></header>
        <div class="category-switch-list"><label><span><b>Subcategoria ativa</b><small>Permite publicar esta subcategoria para os clientes.</small></span><input name="active" type="checkbox" ${record?.active !== false ? 'checked' : ''}><i></i></label><label><span><b>Mostrar na página inicial</b><small>Disponibiliza esta classificação para destaques da home.</small></span><input name="show_on_homepage" type="checkbox" ${record?.show_on_homepage !== false ? 'checked' : ''}><i></i></label><label><span><b>Mostrar no menu do ambiente</b><small>Inclui esta opção no mega menu e no painel mobile.</small></span><input name="show_in_menu" type="checkbox" ${record?.show_in_menu !== false ? 'checked' : ''}><i></i></label></div>
      </section>
      <section class="category-editor-section category-products-section">
        <header><span>5</span><div><h3>Produtos desta categoria</h3><p><b>${productResult.count || 0}</b> produto${productResult.count === 1 ? '' : 's'} cadastrado${productResult.count === 1 ? '' : 's'}.</p></div></header>
        ${record ? `<ul class="category-product-thumbs">${productThumbs || '<li class="is-empty">Nenhum produto vinculado a esta categoria.</li>'}</ul><div class="category-product-actions"><button id="viewCategoryProducts" type="button" class="secondary">Ver todos os produtos</button><button id="addCategoryProduct" type="button">+ Adicionar produto</button></div>` : '<div class="category-products-empty">Salve a categoria para começar a adicionar produtos.</div>'}
      </section>
      ${record ? `<section class="category-danger-zone"><div><b>Excluir categoria</b><p>Os produtos não serão excluídos, mas ficarão sem categoria.</p></div><button id="deleteCategoryFromEditor" class="danger" type="button">Excluir categoria</button></section>` : ''}
    </div>`;
    const nameInput = $('[name="name"]');
    const slugInput = $('[name="slug"]');
    nameInput.addEventListener('input', () => {
      if (!editorState.slugManual) slugInput.value = slugify(nameInput.value);
      syncCategoryPreview();
      $('#dialogTitle').textContent = record ? `Editar categoria — ${nameInput.value.trim() || record.name}` : (nameInput.value.trim() ? `Nova categoria — ${nameInput.value.trim()}` : 'Nova categoria');
    });
    $('[name="description"]').addEventListener('input', syncCategoryPreview);
    $('[name="environment_id"]').addEventListener('change', syncCategoryPreview);
    bindIconPicker($('#editorFields'), syncCategoryPreview);
    syncCategoryPreview();
    $('[name="active"]').addEventListener('change', syncCategoryPreview);
    $('#editCategorySlug').onclick = () => { editorState.slugManual = true; $('#categorySlugEditor').hidden = false; slugInput.focus(); };
    slugInput.addEventListener('input', () => { editorState.slugManual = true; slugInput.value = slugify(slugInput.value); syncCategoryPreview(); });
    $('#changeCategoryImage').onclick = () => $('#categoryImageInput').click();
    $('#categoryImageInput').onchange = () => {
      const file = $('#categoryImageInput').files?.[0];
      if (!file) return;
      if (editorState.previewObjectUrl) URL.revokeObjectURL(editorState.previewObjectUrl);
      editorState.previewObjectUrl = URL.createObjectURL(file);
      editorState.removeImage = false;
      categoryPreviewImage(editorState.previewObjectUrl);
      $('#viewCategoryImage').disabled = false;
      $('#removeCategoryImage').disabled = false;
    };
    $('#viewCategoryImage').onclick = () => {
      const url = editorState.previewObjectUrl || (editorState.removeImage ? '' : imageUrl);
      if (url) window.open(url, '_blank', 'noopener');
    };
    $('#removeCategoryImage').onclick = () => {
      $('#categoryImageInput').value = '';
      editorState.removeImage = true;
      categoryPreviewImage('');
      $('#viewCategoryImage').disabled = true;
      $('#removeCategoryImage').disabled = true;
    };
    $('#saveDraftCategory').onclick = () => { editorState.saveMode = 'draft'; $('#editorForm').requestSubmit(); };
    $('#viewCategoryProducts')?.addEventListener('click', () => { productViewState.category = record.name; $('#editorDialog').close(); render('products'); });
    $('#addCategoryProduct')?.addEventListener('click', async () => { $('#editorDialog').close(); await productEditor(); $('[name="category_id"]').value = record.id; });
    $('#deleteCategoryFromEditor')?.addEventListener('click', event => runAction(event.currentTarget, async () => {
      if (!await deleteCategorySafely(record)) return;
      $('#editorDialog').close();
      render('categories');
    }));
    syncCategoryPreview();
    $('#editorDialog').showModal();
  }
  const QUICK_CAMPAIGN_PRESETS = {
    month: { icon: '🎉', label: 'Promoção do mês', group: 'promotions', imageIndex: 0, campaignType: 'promotion', titles: ['Renove Sua Casa', 'O Mês Inteiro com Ofertas', 'Condições Especiais do Mês', 'Ofertas para Renovar Sua Casa', 'Seu Mês com Preço Baixo'], subtitles: ['com qualidade e economia', 'Ofertas escolhidas para você', 'Aproveite nossas condições do mês', 'Móveis e eletros com condições especiais'], ctas: ['Ver ofertas', 'Conferir ofertas', 'Aproveitar', 'Comprar agora'], rule: 'promotional', visual: 'offer', theme: 'brand', duration: 'month' },
    super_offer: { icon: '🚀', label: 'Super Oferta', group: 'promotions', imageIndex: 0, campaignType: 'promotion', titles: ['Super Oferta Atacarejo', 'Preço de Verdade é Aqui', 'A Oferta que Faltava', 'Renove Pagando Menos', 'Super Condição para sua Casa'], subtitles: ['Produtos selecionados com condições imperdíveis', 'Economia para transformar sua casa hoje', 'Escolhas especiais com preço de atacarejo'], ctas: ['Quero aproveitar', 'Ver super ofertas', 'Conferir agora'], rule: 'promotional', visual: 'offer', theme: 'yellow', duration: '7days' },
    special_week: { icon: '🗓️', label: 'Semana especial', group: 'promotions', imageIndex: 10, campaignType: 'promotion', titles: ['Semana Especial Atacarejo', 'Uma Semana para Renovar', 'Sete Dias de Oportunidades', 'Semana da Casa Nova', 'Condições Especiais da Semana'], subtitles: ['Ofertas selecionadas durante toda a semana', 'Cada ambiente com uma oportunidade diferente', 'Aproveite antes do fim da semana'], ctas: ['Ver a seleção', 'Aproveitar a semana', 'Conferir ofertas'], rule: 'promotional', visual: 'duo', theme: 'brand', duration: '7days' },
    complete: { icon: '🏠', label: 'Casa completa', group: 'rooms', imageIndex: 5, campaignType: 'custom', titles: ['Sua Casa Completa', 'Transforme Cada Ambiente', 'Sua Casa Merece Mais', 'Tudo que Seu Lar Precisa', 'Renove sua Casa com Estilo'], subtitles: ['Sala, quarto, cozinha e muito mais', 'Móveis para todos os momentos', 'Conforto e qualidade para sua casa', 'Encontre tudo em um só lugar'], ctas: ['Explorar ambientes', 'Ver produtos', 'Conhecer coleção', 'Comprar agora'], rule: 'all', visual: 'classic', theme: 'premium', duration: '15days' },
    living: { icon: '🛋️', label: 'Sala', group: 'rooms', imageIndex: 1, campaignType: 'category', category: /^sala$/i, titles: ['Sua Sala Mais Aconchegante', 'Renove sua Sala', 'Conforto para Receber Bem', 'Sala Completa do Seu Jeito', 'Estilo que Abraça'], subtitles: ['Sofás, racks, painéis e poltronas para você', 'Conforto e design para todos os momentos', 'Escolhas especiais para o coração da casa'], ctas: ['Ver sala', 'Explorar produtos', 'Renovar agora'], rule: 'all', visual: 'classic', theme: 'brand', duration: '15days' },
    bedrooms: { icon: '🛏️', label: 'Quarto', group: 'rooms', imageIndex: 2, campaignType: 'category', category: /quarto|colch/i, titles: ['Quartos com Estilo', 'Seu Quarto Renovado', 'Conforto para Descansar', 'Um Quarto para Sonhar', 'Seu Refúgio Mais Bonito'], subtitles: ['Camas, guarda-roupas e cômodas para transformar', 'Seu descanso merece o melhor', 'Conforto e organização no mesmo ambiente'], ctas: ['Ver quartos', 'Conhecer produtos', 'Renovar agora'], rule: 'all', visual: 'elegant', theme: 'premium', duration: '15days' },
    mattresses: { icon: '☁️', label: 'Colchões', group: 'rooms', imageIndex: 2, campaignType: 'category', category: /colch[aã]o|cama box/i, product: /colch[aã]o|cama box/i, titles: ['Seu Melhor Descanso Começa Aqui', 'Noites Melhores, Dias Mais Leves', 'Conforto para Dormir Bem', 'Escolha o Colchão Ideal', 'Seu Sono Merece Mais'], subtitles: ['Colchões e camas para todos os jeitos de descansar', 'Conforto e suporte para uma noite completa', 'Encontre a medida e o conforto ideais'], ctas: ['Ver colchões', 'Escolher meu colchão', 'Conhecer opções'], rule: 'all', visual: 'minimal', theme: 'clean', duration: '15days' },
    kitchen: { icon: '🍳', label: 'Cozinha', group: 'rooms', imageIndex: 3, campaignType: 'category', category: /cozinha|jantar/i, titles: ['Uma Cozinha para Viver Melhor', 'Cozinha Prática e Bonita', 'Seu Sabor, Seu Espaço', 'Renove o Coração da Casa', 'Tudo para sua Cozinha'], subtitles: ['Armários, mesas e soluções para o dia a dia', 'Organização e estilo para todos os momentos', 'Escolhas que deixam sua rotina mais gostosa'], ctas: ['Ver cozinha', 'Explorar produtos', 'Conhecer coleção'], rule: 'all', visual: 'elegant', theme: 'clean', duration: '15days' },
    appliances: { icon: '🔌', label: 'Eletrodomésticos', group: 'products', imageIndex: 4, campaignType: 'category', category: /eletro/i, titles: ['Tecnologia para sua Casa', 'Eletros que Facilitam sua Vida', 'Sua Casa Mais Completa', 'Praticidade Todo Dia', 'Eletros em Destaque'], subtitles: ['Geladeiras, fogões, lavadoras e muito mais', 'Tecnologia, economia e praticidade', 'Escolhas inteligentes para sua rotina'], ctas: ['Ver eletros', 'Conferir produtos', 'Comprar agora'], rule: 'all', visual: 'product', theme: 'brand', duration: '15days' },
    liquidation: { icon: '💥', label: 'Liquidação', group: 'promotions', imageIndex: 6, campaignType: 'clearance', titles: ['Liquidação', 'Preços Despencaram', 'Descontos de Verdade', 'É Hora de Economizar', 'Liquida Atacarejo'], subtitles: ['Preços especiais em produtos selecionados', 'Aproveite enquanto durarem os estoques', 'Sua casa renovada pagando menos'], ctas: ['Aproveitar agora', 'Ver descontos', 'Comprar'], rule: 'promotional', visual: 'clearance', theme: 'yellow', duration: '7days' },
    news: { icon: '✨', label: 'Novidades', group: 'products', imageIndex: 7, campaignType: 'new_arrivals', titles: ['Novidades na Loja', 'Acabou de Chegar', 'Novos Jeitos de Renovar', 'Lançamentos para sua Casa', 'Conheça o que Há de Novo'], subtitles: ['Conheça os últimos lançamentos', 'Novidades escolhidas para sua casa', 'Design novo para transformar ambientes'], ctas: ['Ver novidades', 'Conhecer produtos', 'Conferir'], rule: 'new', visual: 'minimal', theme: 'clean', duration: '15days' },
    best: { icon: '⭐', label: 'Mais vendidos', group: 'products', imageIndex: 8, campaignType: 'best_sellers', titles: ['Os Mais Vendidos', 'Favoritos dos Clientes', 'Sucesso na Sua Casa', 'Escolhas que Todo Mundo Ama', 'Campeões de Venda'], subtitles: ['Os produtos que todo mundo está escolhendo', 'Seleção campeã de vendas', 'Escolhas aprovadas pelos nossos clientes'], ctas: ['Ver mais vendidos', 'Conferir', 'Comprar agora'], rule: 'best', visual: 'classic', theme: 'brand', duration: 'always' },
    flash: { icon: '⚡', label: 'Oferta relâmpago', group: 'promotions', imageIndex: 9, campaignType: 'promotion', titles: ['Oferta Relâmpago', 'Só por Pouco Tempo', 'Corre que Está Acabando', 'Preço Baixo Agora', 'Últimas Horas'], subtitles: ['Por tempo limitado', 'Preços que você não pode perder', 'Aproveite antes que termine'], ctas: ['Aproveitar agora', 'Ver ofertas', 'Comprar agora'], rule: 'promotional', visual: 'offer', theme: 'yellow', duration: 'today', countdown: true },
    weekend: { icon: '📅', label: 'Fim de semana', group: 'promotions', imageIndex: 10, campaignType: 'promotion', titles: ['Ofertas de Fim de Semana', 'Só Neste Fim de Semana', 'Sábado e Domingo com Preço Baixo', 'Festival de Fim de Semana', 'Aproveite até Domingo'], subtitles: ['Condições especiais por poucos dias', 'Seu fim de semana começa com economia', 'Aproveite antes de segunda-feira'], ctas: ['Ver ofertas', 'Aproveitar agora', 'Conferir'], rule: 'promotional', visual: 'offer', theme: 'yellow', duration: 'weekend' },
    stock_clearance: { icon: '📦', label: 'Queima de estoque', group: 'promotions', imageIndex: 11, campaignType: 'clearance', titles: ['Queima de Estoque', 'Última Chance', 'Preços para Liberar Espaço', 'Tudo Tem que Sair', 'Estoque Final'], subtitles: ['Últimas unidades', 'Aproveite antes que termine', 'Produtos selecionados com preços especiais'], ctas: ['Aproveitar', 'Ver ofertas', 'Comprar agora'], rule: 'low', visual: 'clearance', theme: 'yellow', duration: '7days' },
    installment: { icon: '💳', label: 'Parcelamento', group: 'institutional', imageIndex: 12, campaignType: 'institutional', titles: ['Sua Casa Nova Cabe no Bolso', 'Parcele sem Complicar', 'Condições que Facilitam', 'Compre Hoje, Pague aos Poucos', 'Facilidade para Renovar'], subtitles: ['Escolha seus móveis e parcele com tranquilidade', 'Condições especiais para realizar seus planos', 'Mais conforto com parcelas que cabem no bolso'], ctas: ['Ver condições', 'Escolher produtos', 'Comprar agora'], rule: 'all', visual: 'minimal', theme: 'brand', duration: 'always' },
    delivery: { icon: '🚚', label: 'Frete / entrega', group: 'institutional', imageIndex: 13, campaignType: 'institutional', titles: ['Da Nossa Loja para sua Casa', 'Entrega Fácil e Segura', 'Seu Móvel Chega até Você', 'Comprar Ficou Mais Fácil', 'A Gente Leva o Conforto'], subtitles: ['Compre com praticidade e receba em casa', 'Cuidado em cada etapa da entrega', 'Facilidade do pedido à sua porta'], ctas: ['Saiba mais', 'Ver produtos', 'Comprar agora'], rule: 'all', visual: 'minimal', theme: 'blue', duration: 'always' },
    back_school: { icon: '📚', label: 'Volta às aulas', group: 'dates', imageIndex: 14, campaignType: 'category', category: /escrit[oó]rio|organiza/i, titles: ['Volta às Aulas com Tudo', 'Seu Espaço de Estudos Renovado', 'Foco, Conforto e Organização', 'Estudar Ficou Mais Gostoso', 'Prepare seu Cantinho'], subtitles: ['Escrivaninhas, cadeiras e organização', 'Tudo para uma rotina mais produtiva', 'Conforto para estudar todos os dias'], ctas: ['Ver seleção', 'Montar meu espaço', 'Conferir'], rule: 'all', visual: 'product', theme: 'brand', duration: 'month' },
    mothers: { icon: '💐', label: 'Dia das Mães', group: 'dates', imageIndex: 15, campaignType: 'promotion', titles: ['Um Presente para Todos os Momentos', 'Casa de Mãe Tem Mais Amor', 'Dia das Mães Especial', 'Conforto para Quem Cuida', 'Presenteie com Carinho'], subtitles: ['Escolhas especiais para deixar a casa ainda mais acolhedora', 'Celebre com conforto, beleza e carinho', 'Presentes que fazem parte da vida'], ctas: ['Ver presentes', 'Conhecer seleção', 'Comprar agora'], rule: 'promotional', visual: 'elegant', theme: 'clean', duration: '15days' },
    fathers: { icon: '👔', label: 'Dia dos Pais', group: 'dates', imageIndex: 16, campaignType: 'promotion', titles: ['O Cantinho que Ele Merece', 'Dia dos Pais com Mais Conforto', 'Presente para Curtir em Casa', 'Para o Pai de Todos os Momentos', 'Conforto é um Grande Presente'], subtitles: ['Poltronas, escritórios e escolhas para relaxar', 'Um presente para aproveitar todos os dias', 'Celebre com estilo e conforto'], ctas: ['Ver presentes', 'Conhecer seleção', 'Comprar agora'], rule: 'promotional', visual: 'elegant', theme: 'premium', duration: '15days' },
    black_friday: { icon: '🏷️', label: 'Black Friday', group: 'dates', imageIndex: 17, campaignType: 'clearance', titles: ['Black Friday Atacarejo', 'O Menor Preço do Ano', 'Descontos que Impressionam', 'Black de Verdade', 'É Agora ou Nunca'], subtitles: ['Ofertas especiais por tempo limitado', 'Prepare-se para renovar pagando menos', 'Os preços mais esperados chegaram'], ctas: ['Ver ofertas', 'Aproveitar agora', 'Comprar'], rule: 'promotional', visual: 'clearance', theme: 'premium', duration: 'weekend', countdown: true },
    christmas: { icon: '🎄', label: 'Natal', group: 'dates', imageIndex: 18, campaignType: 'promotion', titles: ['Natal para Viver Juntos', 'Sua Casa Pronta para Celebrar', 'Um Lar Cheio de Momentos', 'Conforto para Reunir Quem Importa', 'Presentes para sua Casa'], subtitles: ['Renove os ambientes para celebrar em família', 'Escolhas especiais para um Natal inesquecível', 'Mais beleza, conforto e união'], ctas: ['Ver especial de Natal', 'Conhecer seleção', 'Comprar agora'], rule: 'promotional', visual: 'elegant', theme: 'premium', duration: 'month' },
    new_year: { icon: '🥂', label: 'Ano novo', group: 'dates', imageIndex: 19, campaignType: 'promotion', titles: ['Casa Nova para um Novo Ano', 'Comece o Ano Renovando', 'Novos Ambientes, Novos Momentos', 'Seu Ano Começa em Casa', 'Renove para Recomeçar'], subtitles: ['Transforme os ambientes e comece uma nova fase', 'Mais conforto para todos os planos do ano', 'Escolhas novas para viver melhor'], ctas: ['Começar renovação', 'Ver produtos', 'Conhecer coleção'], rule: 'promotional', visual: 'minimal', theme: 'clean', duration: 'month' },
    summer: { icon: '☀️', label: 'Verão', group: 'dates', imageIndex: 20, campaignType: 'promotion', titles: ['Verão Leve, Casa Renovada', 'Mais Frescor para seus Ambientes', 'A Estação de Viver Bem', 'Casa Pronta para o Verão', 'Leveza em Cada Detalhe'], subtitles: ['Cores, conforto e praticidade para a estação', 'Renove com escolhas leves e funcionais', 'Sua casa mais gostosa para aproveitar o verão'], ctas: ['Ver coleção', 'Explorar produtos', 'Renovar agora'], rule: 'all', visual: 'minimal', theme: 'clean', duration: 'month' },
    comfort: { icon: '🧡', label: 'Conforto para sua casa', group: 'institutional', imageIndex: 21, campaignType: 'institutional', titles: ['Conforto para Todos os Momentos', 'Sua Casa, Seu Lugar Favorito', 'Bem-Estar Mora Aqui', 'Mais Aconchego Todo Dia', 'Conforto que Faz Diferença'], subtitles: ['Móveis escolhidos para viver melhor', 'Ambientes acolhedores para sua rotina', 'Seu lar merece esse cuidado'], ctas: ['Inspirar-se', 'Ver produtos', 'Conhecer coleção'], rule: 'all', visual: 'elegant', theme: 'brand', duration: 'always' },
    renew: { icon: '🪄', label: 'Renove sua casa', group: 'institutional', imageIndex: 22, campaignType: 'institutional', titles: ['Renove sua Casa com Estilo', 'Um Novo Olhar para seus Ambientes', 'Transforme sem Complicar', 'Sua Casa em uma Nova Fase', 'Mudar Faz Bem'], subtitles: ['Escolhas para transformar cada espaço', 'Design, conforto e praticidade para renovar', 'Comece hoje a casa que você imagina'], ctas: ['Começar agora', 'Ver ambientes', 'Explorar produtos'], rule: 'all', visual: 'classic', theme: 'brand', duration: 'always' },
    full_environment: { icon: '🪟', label: 'Ambiente completo', group: 'rooms', imageIndex: 23, campaignType: 'category', titles: ['Um Ambiente Completo para Você', 'Tudo Combina, Tudo Acolhe', 'Seu Espaço Pronto para Viver', 'Composição Completa', 'Um Novo Ambiente em Poucos Cliques'], subtitles: ['Móveis que conversam entre si', 'Uma seleção pronta para transformar seu espaço', 'Harmonia, conforto e praticidade'], ctas: ['Ver composição', 'Conhecer produtos', 'Montar ambiente'], rule: 'all', visual: 'classic', theme: 'premium', duration: '15days' },
    product_spotlight: { icon: '🎯', label: 'Produto em destaque', group: 'products', imageIndex: 24, campaignType: 'products', titles: ['Destaque da Semana', 'Uma Escolha que Vale a Pena', 'Produto em Evidência', 'Feito para sua Casa', 'Conheça este Destaque'], subtitles: ['Qualidade, conforto e condição especial', 'Um produto escolhido para transformar seu ambiente', 'Confira todos os detalhes'], ctas: ['Ver produto', 'Conhecer detalhes', 'Comprar agora'], rule: 'single', visual: 'product', theme: 'brand', duration: '7days' }
  };
  const QUICK_LAYOUTS = [
    { id: 'split-right', name: 'Imagem à direita', visual: 'classic', theme: 'brand' },
    { id: 'split-left', name: 'Imagem à esquerda', visual: 'reverse', theme: 'blue' },
    { id: 'full-overlay', name: 'Foto em tela cheia', visual: 'overlay', theme: 'brand' },
    { id: 'product-cutout', name: 'Produto em destaque', visual: 'product', theme: 'yellow' },
    { id: 'floating-card', name: 'Card flutuante', visual: 'elegant', theme: 'premium' },
    { id: 'dual-scene', name: 'Dois ambientes', visual: 'duo', theme: 'brand' },
    { id: 'centered-product', name: 'Produto central', visual: 'centered', theme: 'blue' },
    { id: 'premium-minimal', name: 'Premium minimalista', visual: 'minimal', theme: 'clean' },
    { id: 'discount-impact', name: 'Desconto em destaque', visual: 'clearance', theme: 'yellow' },
    { id: 'environment-carousel', name: 'Carrossel de ambientes', visual: 'carousel', theme: 'premium' },
    { id: 'catalog-offer', name: 'Catálogo de ofertas', visual: 'catalog', theme: 'brand' },
    { id: 'price-stage', name: 'Produto + preço gigante', visual: 'price', theme: 'yellow' }
  ];
  const QUICK_VARIATION_MAP = {
    month: ['split-right','full-overlay','product-cutout','floating-card','catalog-offer'],
    super_offer: ['discount-impact','price-stage','centered-product','catalog-offer','full-overlay'],
    special_week: ['dual-scene','environment-carousel','catalog-offer','split-right','floating-card'],
    complete: ['catalog-offer','dual-scene','full-overlay','floating-card','environment-carousel'],
    living: ['split-right','product-cutout','full-overlay','floating-card','catalog-offer'],
    bedrooms: ['split-left','full-overlay','floating-card','premium-minimal','catalog-offer'],
    mattresses: ['premium-minimal','floating-card','centered-product','split-left','full-overlay'],
    kitchen: ['floating-card','split-right','full-overlay','dual-scene','catalog-offer'],
    appliances: ['product-cutout','centered-product','price-stage','catalog-offer','full-overlay'],
    liquidation: ['discount-impact','price-stage','product-cutout','catalog-offer','full-overlay'],
    news: ['premium-minimal','split-right','floating-card','centered-product','catalog-offer'],
    best: ['centered-product','catalog-offer','product-cutout','full-overlay','split-left'],
    flash: ['price-stage','discount-impact','product-cutout','full-overlay','catalog-offer'],
    weekend: ['catalog-offer','full-overlay','dual-scene','split-right','floating-card'],
    stock_clearance: ['discount-impact','product-cutout','price-stage','catalog-offer','full-overlay'],
    installment: ['centered-product','split-right','catalog-offer','floating-card','premium-minimal'],
    delivery: ['split-left','full-overlay','floating-card','dual-scene','catalog-offer'],
    back_school: ['catalog-offer','split-right','product-cutout','full-overlay','centered-product'],
    mothers: ['floating-card','full-overlay','split-right','premium-minimal','catalog-offer'],
    fathers: ['product-cutout','floating-card','full-overlay','catalog-offer','split-left'],
    black_friday: ['discount-impact','price-stage','product-cutout','catalog-offer','full-overlay'],
    christmas: ['full-overlay','floating-card','catalog-offer','dual-scene','premium-minimal'],
    new_year: ['premium-minimal','full-overlay','split-right','floating-card','catalog-offer'],
    summer: ['split-left','full-overlay','catalog-offer','floating-card','premium-minimal'],
    comfort: ['full-overlay','floating-card','split-right','dual-scene','premium-minimal'],
    renew: ['split-right','full-overlay','product-cutout','catalog-offer','floating-card'],
    full_environment: ['dual-scene','environment-carousel','full-overlay','catalog-offer','floating-card'],
    product_spotlight: ['price-stage','centered-product','product-cutout','full-overlay','catalog-offer']
  };
  const QUICK_TEMPLATE_IMAGES = {
    month: 'https://images.unsplash.com/photo-1618220179428-22790b461013?auto=format&fit=crop&w=1600&q=82',
    super_offer: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=1600&q=82',
    special_week: 'https://images.unsplash.com/photo-1618220048045-10a6dbdf83e0c?auto=format&fit=crop&w=1600&q=82',
    complete: 'assets/editorial-room-clean.png?v=caption-removed-1',
    living: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=1600&q=82',
    bedrooms: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1600&q=82',
    mattresses: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1600&q=82',
    kitchen: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1600&q=82',
    appliances: 'https://images.unsplash.com/photo-1626806819282-2c1dc01a5e0c?auto=format&fit=crop&w=1600&q=82',
    liquidation: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1600&q=82',
    news: 'https://images.unsplash.com/photo-1713810958247-01dbd76b4a61?auto=format&fit=crop&w=1600&q=82',
    best: 'https://images.unsplash.com/photo-1593784991095-a205069470b6?auto=format&fit=crop&w=1600&q=82',
    flash: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=1600&q=82',
    weekend: 'https://images.unsplash.com/photo-1618220048045-10a6dbdf83e0c?auto=format&fit=crop&w=1600&q=82',
    stock_clearance: 'https://images.unsplash.com/photo-1628152371231-936cf45eb8f3?auto=format&fit=crop&w=1600&q=82',
    installment: 'https://images.unsplash.com/photo-1615873968403-89e068629265?auto=format&fit=crop&w=1600&q=82',
    delivery: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=82',
    back_school: 'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1600&q=82',
    mothers: 'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=1600&q=82',
    fathers: 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=1600&q=82',
    black_friday: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=1600&q=82',
    christmas: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1600&q=82',
    new_year: 'https://images.unsplash.com/photo-1497215842964-222b430dc094?auto=format&fit=crop&w=1600&q=82',
    summer: 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1600&q=82',
    comfort: 'https://images.unsplash.com/photo-1600585154526-990dced4db0c?auto=format&fit=crop&w=1600&q=82',
    renew: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1600&q=82',
    full_environment: 'assets/editorial-room-clean.png?v=caption-removed-1',
    product_spotlight: 'https://images.unsplash.com/photo-1580480055273-228ff5388ef8?auto=format&fit=crop&w=1600&q=82'
  };
  const QUICK_VISUALS = QUICK_LAYOUTS.map(item => [item.visual, item.name]);
  const QUICK_THEMES = [['brand','Azul + amarelo da marca'],['blue','Azul'],['yellow','Amarelo promocional'],['clean','Branco clean'],['premium','Escuro premium']];
  const QUICK_DURATIONS = [['today','Somente hoje'],['tomorrow','Até amanhã'],['weekend','Este fim de semana'],['3days','3 dias'],['7days','7 dias'],['15days','15 dias'],['month','Até o fim do mês'],['always','Sempre'],['custom','Escolher data']];
  const QUICK_GROUPS = [['all','Todos'],['promotions','Promoções'],['rooms','Ambientes'],['products','Produtos'],['dates','Datas especiais'],['institutional','Institucional']];
  const QUICK_FAVORITES_KEY = 'movel-banner-template-favorites';
  const QUICK_RECENTS_KEY = 'movel-banner-template-recents';

  function quickStoredList(key) {
    try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; }
    catch { return []; }
  }
  function quickSaveList(key, values) { localStorage.setItem(key, JSON.stringify(values)); }
  function quickVariationsForPreset(presetKey, limit = 5) {
    const layoutIds = QUICK_VARIATION_MAP[presetKey] || QUICK_LAYOUTS.slice(0, 5).map(item => item.id);
    return layoutIds.slice(0, limit).map((layoutId, index) => ({ ...(QUICK_LAYOUTS.find(item => item.id === layoutId) || QUICK_LAYOUTS[index]), number: index + 1 }));
  }
  function quickLayoutForState(state) {
    return QUICK_LAYOUTS.find(item => item.id === state.layout) || quickVariationsForPreset(state.presetKey)[0];
  }
  function quickRememberTemplate(presetKey) {
    const recent = quickStoredList(QUICK_RECENTS_KEY).filter(item => item !== presetKey);
    quickSaveList(QUICK_RECENTS_KEY, [presetKey, ...recent].slice(0, 10));
  }

  function quickMetaValue(record, prefix) {
    const entry = (record?.display_locations || []).find(item => String(item).startsWith(`${prefix}:`));
    if (entry) return entry.slice(prefix.length + 1);
    const parameter = ({ preset: 'campaign_template', layout: 'campaign_layout', style: 'campaign_style', theme: 'campaign_theme', image: 'campaign_image', rule: 'campaign_rule', duration: 'campaign_duration', end: 'campaign_end', countdown: 'campaign_countdown' })[prefix];
    if (!parameter || !record?.button_url) return '';
    try { return new URL(record.button_url, location.href).searchParams.get(parameter) || ''; }
    catch { return ''; }
  }
  function quickPresetForRecord(record) {
    const saved = quickMetaValue(record, 'preset');
    if (saved && QUICK_CAMPAIGN_PRESETS[saved]) return saved;
    const map = { best_sellers: 'best', new_arrivals: 'news', clearance: 'liquidation', promotion: 'flash', products: 'product_spotlight' };
    return map[record?.campaign_type] || (record?.category_id ? 'living' : 'complete');
  }
  function quickDurationRange(key) {
    const now = new Date();
    const end = new Date(now);
    if (key === 'always') return { startAt: null, endAt: null };
    if (key === 'today') end.setHours(23, 59, 59, 999);
    if (key === 'tomorrow') { end.setDate(end.getDate() + 1); end.setHours(23, 59, 59, 999); }
    if (key === 'weekend') { const days = (7 - end.getDay()) % 7; end.setDate(end.getDate() + days); end.setHours(23, 59, 59, 999); }
    if (key === '3days') end.setDate(end.getDate() + 3);
    if (key === '7days') end.setDate(end.getDate() + 7);
    if (key === '15days') end.setDate(end.getDate() + 15);
    if (key === 'month') { end.setMonth(end.getMonth() + 1, 0); end.setHours(23, 59, 59, 999); }
    return { startAt: now.toISOString(), endAt: end.toISOString() };
  }
  function quickCategoryForPreset(state) {
    const preset = QUICK_CAMPAIGN_PRESETS[state.presetKey];
    if (state.categoryId) return state.categories.find(item => String(item.id) === String(state.categoryId)) || null;
    if (state.productRule === 'promotion') return null;
    return preset.category ? state.categories.find(item => preset.category.test(item.name)) || null : null;
  }
  function quickEligibleProducts(state) {
    const preset = QUICK_CAMPAIGN_PRESETS[state.presetKey];
    if (state.productRule === 'promotion') {
      const selected = state.promotions.find(item => String(item.id) === String(state.selectedPromotionId));
      if (!selected) return [];
      const linked = new Set((selected.promotion_products || []).map(item => String(item.product_id)));
      return state.products.filter(item => item.active !== false && (linked.has(String(item.id)) || (selected.auto_include_category && selected.category_id && String(item.category_id) === String(selected.category_id))));
    }
    const category = quickCategoryForPreset(state);
    const base = state.products.filter(item => item.active !== false && (!category || String(item.category_id) === String(category.id)) && (!preset.product || preset.product.test(item.name)));
    if (state.productRule === 'single') return base.filter(item => String(item.id) === String(state.focusProductId)).slice(0, 1);
    if (state.productRule === 'manual') return base.filter(item => state.manualProducts.has(String(item.id)));
    if (state.productRule === 'all') return base;
    const sellable = base.filter(item => Number(item.stock_quantity || 0) > 0 && productCover(item));
    if (state.productRule === 'available') return sellable;
    if (state.productRule === 'promotional') return sellable.filter(item => item.promotional_price != null || item.on_sale);
    if (state.productRule === 'best') return sellable.filter(item => item.best_seller);
    if (state.productRule === 'new') return sellable.filter(item => item.new_arrival);
    if (state.productRule === 'low') return sellable.filter(item => Number(item.stock_quantity) <= Number(item.low_stock_threshold || 5));
    return sellable;
  }
  function quickCampaignCandidates(state) {
    const preset = QUICK_CAMPAIGN_PRESETS[state.presetKey];
    const category = quickCategoryForPreset(state);
    const productPatterns = {
      month: /sof[aá]|poltrona|mesa|rack|painel/i,
      super_offer: /sof[aá]|poltrona|mesa|rack|painel|cama/i,
      special_week: /sof[aá]|mesa|cama|arm[aá]rio|poltrona/i,
      mattresses: /colch[aã]o|cama box/i,
      liquidation: /sof[aá]|guarda-roupa|mesa|cama|arm[aá]rio/i,
      flash: /painel|rack|smart tv|televis|tv|sof[aá]/i,
      weekend: /sof[aá]|poltrona|mesa|rack|painel/i,
      stock_clearance: /arm[aá]rio|guarda-roupa|sof[aá]|cama|mesa/i,
      installment: /sof[aá]|guarda-roupa|mesa|cama/i,
      delivery: /sof[aá]|mesa|arm[aá]rio|guarda-roupa/i,
      black_friday: /sof[aá]|geladeira|lavadora|guarda-roupa|mesa/i,
      christmas: /mesa|sof[aá]|poltrona|rack/i,
      new_year: /sof[aá]|mesa|poltrona|rack/i,
      summer: /poltrona|sof[aá]|mesa|cadeira/i,
      comfort: /sof[aá]|poltrona|cama|colch[aã]o/i,
      renew: /sof[aá]|mesa|rack|painel|poltrona/i,
      complete: /sof[aá]|mesa|cama|arm[aá]rio/i,
      full_environment: /sof[aá]|mesa|rack|painel|poltrona/i
    };
    const activeWithImage = state.products.filter(item => item.active !== false && productCover(item));
    let candidates = activeWithImage.filter(item => (!category || String(item.category_id) === String(category.id)) && (!preset.product || preset.product.test(item.name)));
    const pattern = productPatterns[state.presetKey];
    if (pattern) {
      const related = activeWithImage.filter(item => pattern.test(item.name));
      if (related.length) candidates = related;
    }
    const priorities = {
      month: [/sof[aá]/i,/mesa/i,/poltrona/i,/rack|painel/i],
      liquidation: [/guarda-roupa/i,/cama/i,/sof[aá]/i,/mesa/i],
      flash: [/painel/i,/rack/i,/smart tv|televis|\btv\b/i,/sof[aá]/i],
      weekend: [/sof[aá]/i,/mesa/i,/poltrona/i,/rack|painel/i],
      stock_clearance: [/arm[aá]rio/i,/guarda-roupa/i,/mesa/i,/cama/i],
      black_friday: [/geladeira/i,/lavadora/i,/sof[aá]/i,/guarda-roupa/i]
    }[state.presetKey];
    if (priorities) {
      const rank = item => { const index = priorities.findIndex(regex => regex.test(item.name)); return index < 0 ? priorities.length : index; };
      candidates = [...candidates].sort((a, b) => rank(a) - rank(b));
    }
    return candidates.length ? candidates : activeWithImage;
  }
  function quickImage(state, products) {
    if (state.record && state.imageMode === 'existing') return state.record.image_desktop_url || state.record.image_mobile_url || '';
    const category = quickCategoryForPreset(state);
    const preset = QUICK_CAMPAIGN_PRESETS[state.presetKey];
    const layout = quickLayoutForState(state);
    const variationIndex = Math.max(0, quickVariationsForPreset(state.presetKey).findIndex(item => item.id === layout.id));
    const candidates = quickCampaignCandidates(state);
    const campaignOffset = ({ month: 0, liquidation: 1, flash: 0, weekend: 0, stock_clearance: 1, black_friday: 0 })[state.presetKey];
    const imageOffset = campaignOffset == null ? Number(preset.imageIndex || 0) : campaignOffset;
    const fallbackProduct = candidates[(imageOffset + variationIndex) % Math.max(1, candidates.length)] || state.products.filter(productCover)[(imageOffset + variationIndex) % Math.max(1, state.products.filter(productCover).length)];
    const productForward = ['month','super_offer','special_week','mattresses','appliances','liquidation','best','flash','weekend','stock_clearance','installment','back_school','black_friday','product_spotlight'].includes(state.presetKey);
    const useCampaignProduct = productForward && !['manual','single'].includes(state.productRule) && fallbackProduct;
    const productImage = useCampaignProduct ? productCover(fallbackProduct) : products[0] ? productCover(products[0]) : fallbackProduct ? productCover(fallbackProduct) : '';
    if (state.imageMode === 'category') return category?.image_url || productImage || '';
    if (state.imageMode === 'library' || state.imageMode === 'selected' || state.imageMode === 'upload') return state.selectedImage || productImage || category?.image_url || '';
    if (state.productRule === 'promotion' && products[0] && productCover(products[0])) return productCover(products[0]);
    if (state.categoryId && (category?.image_url || productImage)) return category?.image_url || productImage;
    if (state.productRule === 'single' && productImage) return productImage;
    return productForward ? productImage || QUICK_TEMPLATE_IMAGES[state.presetKey] || category?.image_url || '' : QUICK_TEMPLATE_IMAGES[state.presetKey] || productImage || category?.image_url || state.record?.image_desktop_url || '';
  }
  function quickPosition(state) {
    if (state.position !== 'auto') return state.position;
    const occupiedHero = state.banners.some(item => item.active && item.position === 'home_hero' && String(item.id) !== String(state.record?.id));
    return occupiedHero ? 'home_middle' : 'home_hero';
  }
  function quickDurationLabel(value) { return QUICK_DURATIONS.find(item => item[0] === value)?.[1] || value; }
  function quickPositionLabel(value) { return ({ auto: 'O sistema decide', home_hero: 'Destaque principal', home_middle: 'Meio da página', home_bottom: 'Área de ofertas', category: 'Categoria', recommended: 'Todos os locais recomendados' })[value] || value; }
  function quickCountdownText(state) {
    const end = state.publishMode === 'schedule' ? new Date(state.scheduleEnd || '') : new Date(quickDurationRange(state.duration).endAt || '');
    if (!Number.isFinite(end.getTime())) return 'POR POUCO TEMPO';
    const remaining = Math.max(0, end.getTime() - Date.now());
    const days = Math.floor(remaining / 86400000);
    const hours = Math.floor((remaining % 86400000) / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000);
    return days ? `${days}D ${String(hours).padStart(2, '0')}H ${String(minutes).padStart(2, '0')}M` : `${String(hours).padStart(2, '0')} : ${String(minutes).padStart(2, '0')}`;
  }

  function quickPreviewState(state, presetKey, layout) {
    const preset = QUICK_CAMPAIGN_PRESETS[presetKey];
    return { ...state, presetKey, layout: layout.id, visual: layout.visual, theme: layout.theme, title: preset.titles[0], subtitle: preset.subtitles[0], cta: preset.ctas[0], productRule: preset.rule, categoryId: '', imageMode: 'auto', selectedImage: '', duration: preset.duration, publishMode: 'now', countdown: Boolean(preset.countdown) };
  }
  function quickThumbUrl(url) { return String(url || '').replace(/([?&])w=\d+/i, '$1w=640').replace(/([?&])q=\d+/i, '$1q=72'); }
  function quickBannerMarkup(state, image, compact = false) {
    const preset = QUICK_CAMPAIGN_PRESETS[state.presetKey];
    const layout = quickLayoutForState(state);
    const products = quickEligibleProducts(state);
    const campaignProducts = quickCampaignCandidates(state);
    const focus = products[0] || null;
    const regularPrice = focus ? Number(focus.price || 0) : 0;
    const price = focus ? Number(focus.promotional_price ?? focus.price ?? 0) : 0;
    const priceText = price ? brl(price) : '';
    const discountPercent = products.reduce((highest, product) => { const regular = Number(product.price || 0); const offer = Number(product.promotional_price ?? regular); return regular > 0 && offer >= 0 && offer < regular ? Math.max(highest, Math.round((1 - offer / regular) * 100)) : highest; }, 0);
    const campaignIdentity = ({
      month: { kicker: 'PROMOÇÃO DO MÊS', offer: 'PREÇO BAIXO', seal: 'MÊS INTEIRO' },
      super_offer: { kicker: 'SUPER OFERTA', offerLabel: 'CONDIÇÃO ESPECIAL', offer: 'IMPERDÍVEL', seal: 'PREÇO DE ATACAREJO' },
      special_week: { kicker: 'SEMANA ESPECIAL', offer: '7 DIAS DE OFERTAS', seal: 'UMA OPORTUNIDADE POR AMBIENTE' },
      liquidation: { kicker: 'MÓVEIS COM ATÉ', offerLabel: 'MÓVEIS COM ATÉ', offer: '50% OFF', seal: 'QUALIDADE COM PREÇOS IMPERDÍVEIS' },
      flash: { kicker: '⚡ POR TEMPO LIMITADO', offerLabel: 'DESCONTOS DE ATÉ', offer: '40% OFF', seal: 'APROVEITE ANTES QUE ACABE!' },
      weekend: { kicker: 'CONDIÇÕES ESPECIAIS', offerLabel: 'SOMENTE', offer: 'POR POUCOS DIAS', seal: 'SEXTA • SÁBADO • DOMINGO' },
      stock_clearance: { kicker: 'ÚLTIMAS UNIDADES', offerLabel: 'ATÉ', offer: '60% OFF', seal: 'ESTOQUE LIMITADO' },
      complete: { kicker: 'SALA • QUARTO • COZINHA', offer: 'AMBIENTES COMPLETOS', seal: 'TUDO PARA TODOS OS MOMENTOS' },
      black_friday: { kicker: 'BLACK DE VERDADE', offer: 'ATÉ 70% OFF', seal: 'MENOR PREÇO DO ANO' },
      appliances: { kicker: 'TECNOLOGIA PARA SUA CASA', offer: 'OFERTA ESPECIAL', seal: 'ELETROS' },
      best: { kicker: 'ESCOLHAS DOS CLIENTES', offer: 'MAIS VENDIDO', seal: 'CAMPEÃO DE VENDAS' },
      product_spotlight: { kicker: 'PRODUTO EM DESTAQUE', offer: priceText || 'OFERTA ESPECIAL', seal: 'DESTAQUE DA SEMANA' }
    })[state.presetKey] || { kicker: preset.label.toUpperCase(), offer: preset.group === 'products' ? 'MAIS DESEJADO' : 'PARA SUA CASA', seal: preset.group === 'dates' ? 'EDIÇÃO ESPECIAL' : 'ESCOLHA COMPLETA' };
    const offerLabel = state.productRule === 'single' && priceText ? 'A PARTIR DE' : campaignIdentity.offerLabel || campaignIdentity.kicker;
    const offerValue = state.productRule === 'single' && priceText ? priceText : /\d+% OFF/i.test(campaignIdentity.offer || '') ? discountPercent ? `ATÉ ${discountPercent}% OFF` : 'PREÇO ESPECIAL' : campaignIdentity.offer;
    const imageUrls = [image, ...campaignProducts.map(productCover)].filter(Boolean).filter((url, index, list) => list.indexOf(url) === index);
    const second = imageUrls[1] || imageUrls[0] || '';
    const catalogImages = imageUrls.slice(0, state.presetKey === 'complete' ? 4 : 3);
    const catalogLabels = state.presetKey === 'complete'
      ? ['SALA', 'QUARTO', 'COZINHA', 'ESCRITÓRIO']
      : state.presetKey === 'weekend'
        ? ['MESA DE JANTAR', 'SOFÁ RETRÁTIL', 'OFERTA ESPECIAL']
        : ['DESTAQUE', 'OFERTA', 'IMPERDÍVEL'];
    const brandedCampaign = ['month','super_offer','special_week','liquidation','flash','weekend','stock_clearance','complete'].includes(state.presetKey);
    const benefitRows = ({
      weekend: [['▣','QUALIDADE','QUE SUA CASA MERECE'],['▤','PARCELE','EM ATÉ 12X'],['⌂','TUDO PARA','SUA CASA']],
      stock_clearance: [['▣','ESTOQUE','LIMITADO'],['▤','ENTREGA','RÁPIDA'],['✓','COMPRA','SEGURA']]
    })[state.presetKey] || [];
    const alwaysShowOffer = ['month','super_offer','special_week','liquidation','flash','weekend','stock_clearance','black_friday'].includes(state.presetKey);
    const showOffer = alwaysShowOffer || ['product-cutout','centered-product','discount-impact','price-stage'].includes(layout.id);
    const showPrice = layout.id === 'price-stage' && priceText;
    return `<div class="quick-preview-banner campaign-${esc(state.presetKey)} layout-${esc(layout.id)} theme-${esc(state.theme || layout.theme)} ${image ? 'has-image' : ''} ${compact ? 'is-compact' : ''}">
      <div class="quick-banner-photo">${image ? `<img src="${esc(quickThumbUrl(image))}" alt="" ${compact ? 'loading="lazy"' : ''}>` : '<span>Imagem sugerida</span>'}</div>
      ${brandedCampaign ? '<img class="quick-banner-logo" src="assets/logo-atacarejo-2026-v2.png" alt="Atacarejo dos Móveis" loading="lazy">' : ''}
      ${layout.id === 'dual-scene' && second ? `<div class="quick-banner-photo quick-banner-photo-alt"><img src="${esc(quickThumbUrl(second))}" alt="" loading="lazy"></div>` : ''}
      ${layout.id === 'catalog-offer' ? `<div class="quick-banner-catalog">${catalogImages.map((url, index) => `<span><img src="${esc(quickThumbUrl(url))}" alt="" loading="lazy"><i>${esc(catalogLabels[index] || 'OFERTA')}</i></span>`).join('')}</div>` : ''}
      <div class="quick-banner-copy"><small>${esc(campaignIdentity.kicker)}</small><strong data-quick-preview-title>${esc(state.title)}</strong><p data-quick-preview-subtitle>${esc(state.subtitle)}</p>${compact ? `<span class="quick-banner-cta">${esc(state.cta)} →</span>` : `<button type="button" tabindex="-1" data-quick-preview-cta>${esc(state.cta)} →</button>`}</div>
      <div class="quick-campaign-seal">${esc(campaignIdentity.seal)}</div>
      ${showOffer ? `<div class="quick-banner-offer"><small>${esc(offerLabel)}</small><b>${esc(offerValue)}</b></div>` : ''}
      ${showPrice ? `<div class="quick-banner-price"><small>A PARTIR DE</small><b>${esc(priceText)}</b>${regularPrice > price ? `<del>${esc(brl(regularPrice))}</del>` : ''}</div>` : ''}
      ${state.countdown ? `<div class="quick-banner-countdown"><span>TERMINA EM</span><b>${esc(quickCountdownText(state))}</b></div>` : ''}
      ${benefitRows.length ? `<div class="quick-banner-benefits">${benefitRows.map(([icon, title, subtitle]) => `<span><i>${icon}</i><b>${title}</b><small>${subtitle}</small></span>`).join('')}</div>` : ''}
    </div>`;
  }

  function renderQuickCampaignWizard() {
    const state = editorState.quick;
    const dialogHeader = $('#editorForm>header');
    dialogHeader.classList.remove('quick-library-header');
    dialogHeader.querySelector('.quick-library-heading-subtitle')?.remove();
    dialogHeader.querySelector('.quick-library-heading-search')?.remove();
    if (state.step === 'templates') {
      const favorites = quickStoredList(QUICK_FAVORITES_KEY);
      const recent = quickStoredList(QUICK_RECENTS_KEY);
      const query = String(state.librarySearch || '').trim().toLowerCase();
      const featuredOrder = ['month','super_offer','liquidation','flash','special_week','weekend','stock_clearance','complete','mattresses'];
      const entries = Object.entries(QUICK_CAMPAIGN_PRESETS).filter(([key, item]) => {
        const tabMatch = state.libraryTab === 'favorites' ? favorites.includes(key) : state.libraryTab === 'recent' ? recent.includes(key) : true;
        const groupMatch = state.libraryGroup === 'all' || item.group === state.libraryGroup;
        const searchMatch = !query || `${item.label} ${item.titles.join(' ')} ${item.subtitles.join(' ')}`.toLowerCase().includes(query);
        return tabMatch && groupMatch && searchMatch;
      }).sort(([left], [right]) => {
        const leftIndex = featuredOrder.indexOf(left); const rightIndex = featuredOrder.indexOf(right);
        return (leftIndex < 0 ? featuredOrder.length : leftIndex) - (rightIndex < 0 ? featuredOrder.length : rightIndex);
      });
      $('#dialogEyebrow').textContent = 'BIBLIOTECA PROFISSIONAL';
      $('#dialogTitle').textContent = 'Modelos prontos';
      dialogHeader.classList.add('quick-library-header');
      $('#dialogTitle').insertAdjacentHTML('afterend', '<p class="quick-library-heading-subtitle">Escolha um modelo, personalize se quiser e publique em segundos.</p>');
      dialogHeader.querySelector('[data-close]').insertAdjacentHTML('beforebegin', `<label class="quick-library-heading-search"><span aria-hidden="true">⌕</span><input id="quickLibrarySearch" type="search" autocomplete="off" value="${esc(state.librarySearch || '')}" placeholder="Buscar modelo (ex.: sala, promoção, cozinha...)"></label>`);
      $('#editorFields').innerHTML = `<div class="quick-library-screen">
        <div class="quick-library-filterbar"><div class="quick-library-filters">${QUICK_GROUPS.map(([value, label]) => `<button type="button" data-library-group="${value}" class="${state.libraryTab === 'all' && state.libraryGroup === value ? 'is-active' : ''}">${label}</button>`).join('')}</div><div class="quick-library-tabs"><button type="button" data-library-tab="favorites" class="${state.libraryTab === 'favorites' ? 'is-active' : ''}">♡ Meus favoritos</button><button type="button" data-library-tab="recent" class="${state.libraryTab === 'recent' ? 'is-active' : ''}">◷ Usados recentemente</button></div></div>
        <div class="quick-template-gallery">${entries.map(([key, item]) => { const layout = quickVariationsForPreset(key)[0]; const previewState = quickPreviewState(state, key, layout); const image = quickImage(previewState, quickEligibleProducts(previewState)); return `<article class="quick-template-card"><div class="quick-template-thumb">${quickBannerMarkup(previewState, image, true)}<button type="button" class="quick-favorite ${favorites.includes(key) ? 'is-active' : ''}" data-quick-favorite="${key}" aria-label="${favorites.includes(key) ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}">${favorites.includes(key) ? '♥' : '♡'}</button></div><div class="quick-template-meta"><div class="quick-template-info"><span>${esc(item.group === 'dates' ? 'DATA ESPECIAL' : item.group === 'rooms' ? 'AMBIENTE' : item.group === 'promotions' ? 'PROMOÇÃO' : item.group === 'products' ? 'PRODUTO' : 'INSTITUCIONAL')}</span><h3>${esc(item.label)}</h3><p>5 variações profissionais</p></div><button type="button" data-quick-template="${key}">Usar este modelo</button></div></article>`; }).join('') || '<div class="quick-library-empty"><b>Nenhum modelo encontrado</b><p>Tente outra busca ou escolha “Todos”.</p></div>'}</div>
        <p class="quick-performance-note">As miniaturas são carregadas progressivamente. As imagens em alta resolução só abrem na prévia.</p>
      </div>`;
      $$('[data-library-tab]').forEach(button => button.onclick = () => { state.libraryTab = button.dataset.libraryTab; state.libraryGroup = 'all'; renderQuickCampaignWizard(); });
      $$('[data-library-group]').forEach(button => button.onclick = () => { state.libraryTab = 'all'; state.libraryGroup = button.dataset.libraryGroup; renderQuickCampaignWizard(); });
      $('#quickLibrarySearch').oninput = event => { const value = event.target.value; state.librarySearch = value; window.clearTimeout(state.searchTimer); state.searchTimer = window.setTimeout(() => { renderQuickCampaignWizard(); const input = $('#quickLibrarySearch'); input?.focus(); input?.setSelectionRange(value.length, value.length); }, 180); };
      $$('[data-quick-favorite]').forEach(button => button.onclick = () => { const key = button.dataset.quickFavorite; const values = quickStoredList(QUICK_FAVORITES_KEY); quickSaveList(QUICK_FAVORITES_KEY, values.includes(key) ? values.filter(item => item !== key) : [...values, key]); renderQuickCampaignWizard(); });
      $$('[data-quick-template]').forEach(button => button.onclick = () => { const key = button.dataset.quickTemplate; const preset = QUICK_CAMPAIGN_PRESETS[key]; const layout = quickVariationsForPreset(key)[0]; Object.assign(state, { step: 'variations', presetKey: key, layout: layout.id, visual: layout.visual, theme: layout.theme, title: preset.titles[0], subtitle: preset.subtitles[0], cta: preset.ctas[0], productRule: preset.rule, duration: preset.duration, position: 'auto', imageMode: 'auto', categoryId: '', selectedImage: '', countdown: Boolean(preset.countdown) }); quickRememberTemplate(key); renderQuickCampaignWizard(); });
      return;
    }
    if (state.step === 'fast-goal') {
      const fastKeys = ['month','super_offer','living','bedrooms','mattresses','kitchen','complete','liquidation'];
      $('#dialogEyebrow').textContent = '⚡ MODO SUPER RÁPIDO'; $('#dialogTitle').textContent = 'O que você quer divulgar?';
      $('#editorFields').innerHTML = `<div class="quick-fast-screen"><p>Escolha uma opção. Textos, imagem, produtos e duração serão preenchidos automaticamente.</p><div>${fastKeys.map(key => `<button type="button" data-fast-goal="${key}"><span>${QUICK_CAMPAIGN_PRESETS[key].icon}</span><b>${esc(QUICK_CAMPAIGN_PRESETS[key].label)}</b></button>`).join('')}</div><button id="fastBack" type="button" class="secondary">← Voltar para modelos prontos</button></div>`;
      $$('[data-fast-goal]').forEach(button => button.onclick = () => { const key = button.dataset.fastGoal; const preset = QUICK_CAMPAIGN_PRESETS[key]; const layout = quickVariationsForPreset(key, 4)[0]; Object.assign(state, { step: 'fast-variations', presetKey: key, layout: layout.id, visual: layout.visual, theme: layout.theme, title: preset.titles[0], subtitle: preset.subtitles[0], cta: preset.ctas[0], productRule: preset.rule, duration: preset.duration, position: 'auto', imageMode: 'auto', categoryId: '', selectedImage: '', countdown: Boolean(preset.countdown) }); quickRememberTemplate(key); renderQuickCampaignWizard(); });
      $('#fastBack').onclick = () => { state.step = 'templates'; renderQuickCampaignWizard(); };
      return;
    }
    if (state.step === 'variations' || state.step === 'fast-variations') {
      const preset = QUICK_CAMPAIGN_PRESETS[state.presetKey]; const fast = state.step === 'fast-variations'; const variations = quickVariationsForPreset(state.presetKey, fast ? 4 : 5);
      if (!state.layout) { state.layout = variations[0].id; state.visual = variations[0].visual; state.theme = variations[0].theme; }
      $('#dialogEyebrow').textContent = preset.label.toUpperCase(); $('#dialogTitle').textContent = 'Escolha uma variação';
      $('#editorFields').innerHTML = `<div class="quick-variation-screen"><header><button id="variationBackTop" type="button" class="secondary">← Voltar para modelos</button><div><b>${esc(preset.label)}</b><p>${fast ? 'Escolha um estilo' : 'Escolha uma das 5 variações profissionais.'}</p></div><span>${variations.length} opções</span></header><div class="quick-variation-grid">${variations.map(layout => { const previewState = quickPreviewState(state, state.presetKey, layout); const image = quickImage(previewState, quickEligibleProducts(previewState)); return `<button type="button" data-quick-layout="${layout.id}" class="${state.layout === layout.id ? 'is-active' : ''}">${quickBannerMarkup(previewState, image, true)}<span><i>VARIAÇÃO ${String(layout.number).padStart(2,'0')}</i><b>${esc(layout.name)}</b><small>${state.layout === layout.id ? '✓ Variação selecionada' : 'Usar esta variação'}</small></span></button>`; }).join('')}</div><footer><button id="variationBack" type="button" class="secondary">← Voltar</button>${fast ? '<button id="fastPublish" type="button">Publicar banner</button>' : '<button id="variationContinue" type="button">Ver prévia e personalizar →</button>'}</footer></div>`;
      $$('[data-quick-layout]').forEach(button => button.onclick = () => { const layout = QUICK_LAYOUTS.find(item => item.id === button.dataset.quickLayout); Object.assign(state, { layout: layout.id, visual: layout.visual, theme: layout.theme, selectedImage: '' }); renderQuickCampaignWizard(); });
      $('#variationBack').onclick = () => { state.step = fast ? 'fast-goal' : 'templates'; state.layout = ''; renderQuickCampaignWizard(); };
      $('#variationBackTop').onclick = $('#variationBack').onclick;
      $('#variationContinue')?.addEventListener('click', () => { state.step = 'ready'; renderQuickCampaignWizard(); });
      $('#fastPublish')?.addEventListener('click', () => saveQuickCampaign(false));
      return;
    }
    const preset = QUICK_CAMPAIGN_PRESETS[state.presetKey];
    const category = quickCategoryForPreset(state);
    const products = quickEligibleProducts(state);
    const image = quickImage(state, products);
    const position = quickPosition(state);
    const titles = [state.record?.title, ...preset.titles].filter((item, index, list) => item && list.indexOf(item) === index);
    const subtitles = [state.record?.subtitle, ...preset.subtitles].filter((item, index, list) => item && list.indexOf(item) === index);
    const ctas = [state.record?.button_text, ...preset.ctas].filter((item, index, list) => item && list.indexOf(item) === index);
    const phraseSuggestions = titles.slice(0, 4).map((title, index) => ({ title, subtitle: subtitles[index % subtitles.length], cta: ctas[index % ctas.length] }));
    const matchingProducts = state.products.filter(item => (!category || String(item.category_id) === String(category.id)) && (!preset.product || preset.product.test(item.name)));
    const libraryCategories = [['all','Todas'], ...state.categories.map(item => [String(item.id), item.name])];
    const libraryProducts = state.products.filter(item => productCover(item) && (state.imageLibraryFilter === 'all' || String(item.category_id) === String(state.imageLibraryFilter))).slice(0, 30);
    const layout = quickLayoutForState(state);
    $('#dialogEyebrow').textContent = state.record ? '✦ EDIÇÃO RÁPIDA' : 'PASSO 3 DE 4';
    $('#dialogTitle').textContent = state.record ? `Editar — ${state.record.title}` : `${preset.label} · ${layout.name}`;
    $('#editorFields').innerHTML = `<div class="quick-ready-screen"><section class="quick-preview-panel"><div class="quick-preview-toolbar"><b>PRÉVIA DO BANNER</b><div><button class="${state.previewDevice === 'desktop' ? 'is-active' : ''}" type="button" data-quick-device="desktop">🖥 Desktop</button><button class="${state.previewDevice === 'tablet' ? 'is-active' : ''}" type="button" data-quick-device="tablet">Tablet</button><button class="${state.previewDevice === 'mobile' ? 'is-active' : ''}" type="button" data-quick-device="mobile">📱 Mobile</button></div></div><div class="quick-preview-canvas ${esc(state.previewDevice || 'desktop')}">${quickBannerMarkup(state, image)}</div><dl class="quick-summary"><div><dt>Modelo</dt><dd>${esc(preset.label)}</dd></div><div><dt>Variação</dt><dd>${esc(layout.name)}</dd></div><div><dt>Produtos</dt><dd>${products.length} produto${products.length === 1 ? '' : 's'}</dd></div><div><dt>Local</dt><dd>${esc(quickPositionLabel(position))}</dd></div></dl></section>
      <section class="quick-options-panel"><div class="quick-option-block"><header><span>1</span><div><b>Frases prontas</b><small>Clique em uma sugestão. Título, subtítulo e botão são preenchidos juntos.</small></div></header><div class="quick-phrase-grid">${phraseSuggestions.map((phrase, index) => `<button type="button" data-quick-phrase="${index}" class="${state.title === phrase.title && state.subtitle === phrase.subtitle ? 'is-active' : ''}"><b>${esc(phrase.title)}</b><small>${esc(phrase.subtitle)}</small><em>${esc(phrase.cta)} →</em></button>`).join('')}</div><label>Texto do botão<select id="quickCta">${ctas.map(text => `<option ${state.cta === text ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select></label><details class="quick-custom-copy"><summary>Editar texto manualmente (opcional)</summary><label>Título<input id="quickCustomTitle" value="${esc(state.title)}"></label><label>Subtítulo<textarea id="quickCustomSubtitle">${esc(state.subtitle)}</textarea></label></details></div>
      <div class="quick-option-block"><header><span>2</span><div><b>Produto, categoria ou promoção</b><small>Nome, preço, foto e link vêm do banco da loja</small></div></header><label>Categoria<select id="quickCategory"><option value="" ${!state.categoryId ? 'selected' : ''}>✨ Categoria sugerida pelo modelo</option>${state.categories.map(item => `<option value="${item.id}" ${String(state.categoryId) === String(item.id) ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select></label><label>O que divulgar?<select id="quickProductRule"><option value="${preset.rule}" ${state.productRule === preset.rule ? 'selected' : ''}>✨ Seleção automática recomendada</option><option value="single" ${state.productRule === 'single' ? 'selected' : ''}>Um produto da loja</option><option value="all" ${state.productRule === 'all' ? 'selected' : ''}>Todos da categoria</option><option value="promotional" ${state.productRule === 'promotional' ? 'selected' : ''}>Produtos com preço promocional</option><option value="promotion" ${state.productRule === 'promotion' ? 'selected' : ''}>Uma promoção já cadastrada</option><option value="available" ${state.productRule === 'available' ? 'selected' : ''}>Somente disponíveis</option><option value="manual" ${state.productRule === 'manual' ? 'selected' : ''}>Escolher vários produtos</option></select></label>${state.productRule === 'promotion' ? `<label>Promoção<select id="quickPromotion"><option value="">Escolha uma promoção</option>${state.promotions.map(item => `<option value="${item.id}" ${String(state.selectedPromotionId) === String(item.id) ? 'selected' : ''}>${esc(item.title)}</option>`).join('')}</select></label>` : ''}${state.productRule === 'single' ? `<label>Produto<select id="quickFocusProduct"><option value="">Escolha um produto</option>${matchingProducts.map(item => `<option value="${item.id}" ${String(state.focusProductId) === String(item.id) ? 'selected' : ''}>${esc(item.name)} · ${esc(brl(item.promotional_price ?? item.price))}</option>`).join('')}</select></label>` : ''}${state.productRule === 'manual' ? `<div class="quick-manual-products">${matchingProducts.map(item => `<label><input type="checkbox" value="${item.id}" ${state.manualProducts.has(String(item.id)) ? 'checked' : ''}><span>${productCover(item) ? `<img src="${esc(productCover(item))}" alt="" loading="lazy">` : '<i>▦</i>'}<b>${esc(item.name)}</b><small>Estoque ${Number(item.stock_quantity || 0)}</small></span></label>`).join('')}</div>` : ''}</div>
      <div class="quick-option-block"><header><span>3</span><div><b>Imagem</b><small>Cada modelo já recebe uma foto diferente e coerente</small></div></header><div class="quick-image-mode"><label><input type="radio" name="quickImageMode" value="auto" ${state.imageMode === 'auto' ? 'checked' : ''}><span>✨ Usar imagem sugerida</span></label><label><input type="radio" name="quickImageMode" value="library" ${['library','selected'].includes(state.imageMode) ? 'checked' : ''}><span>Escolher da biblioteca</span></label><label><input type="radio" name="quickImageMode" value="upload" ${state.imageMode === 'upload' ? 'checked' : ''}><span>Enviar minha imagem</span></label></div>${['library','selected'].includes(state.imageMode) ? `<div class="quick-image-library"><nav>${libraryCategories.map(([id, name]) => `<button type="button" data-image-category="${esc(id)}" class="${String(state.imageLibraryFilter) === id ? 'is-active' : ''}">${esc(name)}</button>`).join('')}</nav><div>${libraryProducts.map(item => `<button type="button" data-quick-image="${esc(productCover(item))}" class="${state.selectedImage === productCover(item) ? 'is-active' : ''}"><img src="${esc(quickThumbUrl(productCover(item)))}" alt="${esc(item.name)}" loading="lazy"><span>${esc(item.name)}</span></button>`).join('')}</div></div>` : ''}${state.imageMode === 'upload' ? '<label class="quick-upload">Imagem do banner<input id="quickImageUpload" type="file" accept="image/jpeg,image/png,image/webp"></label>' : ''}</div>
      <div class="quick-option-block"><header><span>4</span><div><b>Publicação</b><small>Publique agora ou agende com término automático</small></div></header><div class="quick-publish-mode"><label><input type="radio" name="quickPublishMode" value="now" ${state.publishMode === 'now' ? 'checked' : ''}><span>Publicar agora</span></label><label><input type="radio" name="quickPublishMode" value="schedule" ${state.publishMode === 'schedule' ? 'checked' : ''}><span>Agendar campanha</span></label></div>${state.publishMode === 'schedule' ? `<div class="quick-schedule-grid"><label>Começa<input id="quickStartAt" type="datetime-local" value="${esc(state.scheduleStart || '')}"></label><label>Termina<input id="quickEndAt" type="datetime-local" value="${esc(state.scheduleEnd || '')}"></label><label>Quando terminar<select id="quickEndAction"><option value="previous" ${state.endAction === 'previous' ? 'selected' : ''}>Voltar ao banner anterior</option><option value="next" ${state.endAction === 'next' ? 'selected' : ''}>Ativar outro banner</option><option value="remove" ${state.endAction === 'remove' ? 'selected' : ''}>Remover o banner</option></select></label></div>` : `<label>Duração rápida<select id="quickDuration">${QUICK_DURATIONS.map(([value, label]) => `<option value="${value}" ${state.duration === value ? 'selected' : ''}>${value === preset.duration ? '✨ ' : ''}${label}</option>`).join('')}</select></label>`}<label>Posição<select id="quickPosition"><option value="auto" ${state.position === 'auto' ? 'selected' : ''}>✨ O sistema decide</option><option value="home_hero" ${state.position === 'home_hero' ? 'selected' : ''}>Destaque principal</option><option value="home_middle" ${state.position === 'home_middle' ? 'selected' : ''}>Meio da página</option><option value="home_bottom" ${state.position === 'home_bottom' ? 'selected' : ''}>Área de ofertas</option></select></label>${preset.countdown ? `<label class="quick-countdown-toggle"><input id="quickCountdown" type="checkbox" ${state.countdown ? 'checked' : ''}> Mostrar contador regressivo</label>` : ''}</div>
      <details class="quick-advanced"><summary>Configurações avançadas</summary><div><button id="changeVariation" type="button" class="secondary">Trocar variação visual</button><button id="openFullBannerEditor" type="button" class="secondary">Abrir editor técnico completo</button></div></details></section>
      <footer class="quick-actions"><button id="quickBack" type="button" class="secondary">← Voltar</button><button id="quickSave" type="button" class="secondary">Salvar rascunho</button><button id="quickPublish" type="button">${state.publishMode === 'schedule' ? 'Agendar campanha' : 'Publicar agora'}</button></footer></div>`;
    $$('[data-quick-phrase]').forEach(button => button.onclick = () => { const phrase = phraseSuggestions[Number(button.dataset.quickPhrase)]; if (!phrase) return; Object.assign(state, phrase); renderQuickCampaignWizard(); });
    $('#quickCta')?.addEventListener('change', event => { state.cta = event.target.value; renderQuickCampaignWizard(); });
    $('#quickProductRule').onchange = event => { state.productRule = event.target.value; if (state.productRule === 'single' && !state.focusProductId) state.focusProductId = matchingProducts[0]?.id || ''; renderQuickCampaignWizard(); };
    $('#quickCategory').onchange = event => { state.categoryId = event.target.value; state.focusProductId = ''; renderQuickCampaignWizard(); };
    $('#quickPromotion')?.addEventListener('change', event => { state.selectedPromotionId = event.target.value; const promotion = state.promotions.find(item => String(item.id) === String(state.selectedPromotionId)); if (promotion) { state.title = promotion.title; state.subtitle = promotion.description || preset.subtitles[0]; state.categoryId = promotion.category_id || ''; if (promotion.banner_url) { state.imageMode = 'selected'; state.selectedImage = promotion.banner_url; } } renderQuickCampaignWizard(); });
    $('#quickFocusProduct')?.addEventListener('change', event => { state.focusProductId = event.target.value; const product = state.products.find(item => String(item.id) === String(state.focusProductId)); if (product) { state.selectedImage = productCover(product); state.imageMode = 'library'; if (state.presetKey === 'product_spotlight') { state.title = product.name; state.subtitle = `${brl(product.promotional_price ?? product.price)} · confira todos os detalhes`; } } renderQuickCampaignWizard(); });
    $$('[name="quickImageMode"]').forEach(input => input.onchange = () => { state.imageMode = input.value; renderQuickCampaignWizard(); });
    $$('[data-image-category]').forEach(button => button.onclick = () => { state.imageLibraryFilter = button.dataset.imageCategory; renderQuickCampaignWizard(); });
    $$('[data-quick-image]').forEach(button => button.onclick = () => { state.selectedImage = button.dataset.quickImage; state.imageMode = 'library'; renderQuickCampaignWizard(); });
    $('#quickDuration')?.addEventListener('change', event => { state.duration = event.target.value; renderQuickCampaignWizard(); });
    $('#quickPosition').onchange = event => { state.position = event.target.value; renderQuickCampaignWizard(); };
    $$('[name="quickPublishMode"]').forEach(input => input.onchange = () => { state.publishMode = input.value; renderQuickCampaignWizard(); });
    $('#quickStartAt')?.addEventListener('change', event => { state.scheduleStart = event.target.value; }); $('#quickEndAt')?.addEventListener('change', event => { state.scheduleEnd = event.target.value; }); $('#quickEndAction')?.addEventListener('change', event => { state.endAction = event.target.value; });
    $$('[data-quick-device]').forEach(button => button.onclick = () => { state.previewDevice = button.dataset.quickDevice; renderQuickCampaignWizard(); });
    $$('.quick-manual-products input').forEach(input => input.onchange = () => { input.checked ? state.manualProducts.add(input.value) : state.manualProducts.delete(input.value); renderQuickCampaignWizard(); });
    $('#quickImageUpload')?.addEventListener('change', event => {
      const file = event.target.files?.[0] || null;
      if (file && !allowedImageTypes.has(file.type)) { event.target.value = ''; return toast('Formato inválido. Envie uma imagem JPG, PNG ou WebP.'); }
      if (file && file.size > maxImageBytes) { event.target.value = ''; return toast('A imagem deve ter no máximo 8 MB.'); }
      state.uploadFile = file;
      if (state.uploadObjectUrl) URL.revokeObjectURL(state.uploadObjectUrl);
      state.uploadObjectUrl = state.uploadFile ? URL.createObjectURL(state.uploadFile) : '';
      state.selectedImage = state.uploadObjectUrl;
      renderQuickCampaignWizard();
    });
    $('#quickCustomTitle').oninput = event => { state.title = event.target.value; $('[data-quick-preview-title]').textContent = state.title; };
    $('#quickCustomSubtitle').oninput = event => { state.subtitle = event.target.value; $('[data-quick-preview-subtitle]').textContent = state.subtitle; };
    $('#quickCountdown')?.addEventListener('change', event => { state.countdown = event.target.checked; renderQuickCampaignWizard(); });
    $('#changeVariation').onclick = () => { state.step = 'variations'; renderQuickCampaignWizard(); };
    $('#quickBack').onclick = () => { if (state.record) $('#editorDialog').close(); else { state.step = 'variations'; renderQuickCampaignWizard(); } };
    $('#quickSave').onclick = () => saveQuickCampaign(true); $('#quickPublish').onclick = () => saveQuickCampaign(false);
    $('#openFullBannerEditor').onclick = () => { $('#editorDialog').close(); openBannerEditor(state.record); };
  }

  async function openQuickCampaign(record = null, presetKey = '', oneClick = false) {
    if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.');
    resetEditorChrome();
    const [categoryResult, productResult, bannerResult, selectedResult, promotionResult] = await Promise.all([
      db.from('categories').select('id,name,slug,image_url').eq('active', true).order('sort_order'),
      db.from('products').select('id,name,sku,category_id,price,promotional_price,stock_quantity,low_stock_threshold,featured,best_seller,new_arrival,on_sale,active,created_at,product_images(image_url,is_cover,sort_order)').is('deleted_at', null).eq('active', true).order('name'),
      db.from('banners').select('*').order('sort_order'),
      record?.promotion_id ? db.from('promotion_products').select('product_id').eq('promotion_id', record.promotion_id) : Promise.resolve({ data: [] }),
      db.from('promotions').select('id,title,description,banner_url,category_id,auto_include_category,promotion_products(product_id)').eq('active', true).order('created_at', { ascending: false }).limit(100)
    ]);
    const loadError = categoryResult.error || productResult.error || bannerResult.error || selectedResult.error || promotionResult.error;
    if (loadError) return toast(explain(loadError));
    const resolvedPreset = presetKey && QUICK_CAMPAIGN_PRESETS[presetKey] ? presetKey : record ? quickPresetForRecord(record) : 'living';
    const preset = QUICK_CAMPAIGN_PRESETS[resolvedPreset];
    const savedLayout = quickMetaValue(record, 'layout');
    const initialLayout = QUICK_LAYOUTS.find(item => item.id === savedLayout) || quickVariationsForPreset(resolvedPreset)[0];
    const savedProducts = new Set((selectedResult.data || []).map(item => String(item.product_id)));
    editorState = { view: 'banners', record, quick: { step: record || oneClick ? 'ready' : 'templates', record, presetKey: resolvedPreset, layout: initialLayout.id, title: record?.title || preset.titles[0], subtitle: record?.subtitle || preset.subtitles[0], cta: record?.button_text || preset.ctas[0], productRule: quickMetaValue(record, 'rule') || (savedProducts.size ? 'manual' : preset.rule), visual: quickMetaValue(record, 'style') || initialLayout.visual, theme: quickMetaValue(record, 'theme') || initialLayout.theme, duration: quickMetaValue(record, 'duration') || (record?.start_at || record?.end_at ? 'custom' : preset.duration), position: record?.position || 'auto', imageMode: record ? 'existing' : 'auto', selectedImage: '', manualProducts: savedProducts, focusProductId: [...savedProducts][0] || '', selectedPromotionId: '', categoryId: record?.category_id || '', categories: categoryResult.data || [], products: productResult.data || [], promotions: promotionResult.data || [], banners: bannerResult.data || [], uploadFile: null, uploadObjectUrl: '', libraryTab: 'all', libraryGroup: 'all', librarySearch: '', imageLibraryFilter: 'all', previewDevice: 'desktop', publishMode: record?.start_at ? 'schedule' : 'now', scheduleStart: record?.start_at ? new Date(record.start_at).toISOString().slice(0,16) : '', scheduleEnd: record?.end_at ? new Date(record.end_at).toISOString().slice(0,16) : '', endAction: quickMetaValue(record, 'end') || 'previous', countdown: record ? quickMetaValue(record, 'countdown') === 'true' : Boolean(preset.countdown), searchTimer: 0 } };
    $('#editorDialog').classList.add('quick-campaign-dialog');
    $('#editorForm>footer').hidden = true;
    renderQuickCampaignWizard();
    $('#editorDialog').showModal();
  }

  async function saveQuickCampaign(asDraft) {
    const state = editorState?.quick;
    if (!state) return;
    const preset = QUICK_CAMPAIGN_PRESETS[state.presetKey];
    const products = quickEligibleProducts(state);
    if (state.productRule === 'promotion' && !state.selectedPromotionId) return toast('Escolha uma promoção para continuar.');
    if (!asDraft && !products.length && ['promotion','clearance','category','products','best_sellers','new_arrivals'].includes(preset.campaignType)) return toast('Nenhum produto corresponde à seleção. Escolha outra categoria, produto ou promoção antes de publicar.');
    const category = quickCategoryForPreset(state);
    const position = quickPosition(state) === 'recommended' ? 'home_middle' : quickPosition(state);
    let duration;
    if (state.publishMode === 'schedule') {
      if (!state.scheduleStart || !state.scheduleEnd) return toast('Informe o início e o término da campanha.');
      const startAt = new Date(state.scheduleStart); const endAt = new Date(state.scheduleEnd);
      if (!Number.isFinite(startAt.getTime()) || !Number.isFinite(endAt.getTime()) || endAt <= startAt) return toast('A data final precisa ser posterior à data inicial.');
      duration = { startAt: startAt.toISOString(), endAt: endAt.toISOString() };
    } else duration = state.duration === 'custom' ? { startAt: state.record?.start_at || null, endAt: state.record?.end_at || null } : quickDurationRange(state.duration);
    const image = quickImage(state, products);
    const actionLabel = state.publishMode === 'schedule' ? `Agendar “${state.title}”?` : `Publicar “${state.title}” agora?`;
    if (!asDraft && !await confirmAction({ title: actionLabel, message: `${state.publishMode === 'schedule' ? `${dateTime(duration.startAt)} → ${dateTime(duration.endAt)} · ` : ''}${products.length} produto(s) · ${quickPositionLabel(position)}`, confirmLabel: state.publishMode === 'schedule' ? 'Agendar' : 'Publicar' })) return;
    const actionButtons = $$('.quick-actions button'); const publishButton = $('#quickPublish'); const previousPublishText = publishButton?.textContent; actionButtons.forEach(button => { button.disabled = true; }); if (publishButton) publishButton.textContent = asDraft ? 'Salvando rascunho…' : state.publishMode === 'schedule' ? 'Agendando…' : 'Publicando…';
    let rollbackPromotionId = null;
    let uploadedImage = null;
    let persisted = false;
    try {
      const [bannerSchema, promotionSchema] = await Promise.all([db.from('banners').select('campaign_type,content_mode,display_locations,promotion_id').limit(1), db.from('promotions').select('promotion_type,category_id,selection_mode').limit(1)]);
      const extendedSchema = !bannerSchema.error && !promotionSchema.error;
      let imageUrl = image;
      if (state.imageMode === 'upload' && state.uploadFile) { uploadedImage = await upload('banners', state.uploadFile, state.record?.id || 'rapidas'); imageUrl = uploadedImage.url; }
      let promotionId = extendedSchema ? state.record?.promotion_id || null : null;
      const automaticCategory = state.productRule === 'all' && Boolean(category?.id);
      const promotionValues = { title: state.title, description: state.subtitle, start_at: duration.startAt, end_at: duration.endAt, active: !asDraft, banner_url: imageUrl || null, promotion_type: 'display_only', discount_value: null, category_id: category?.id || null, selection_mode: automaticCategory ? 'all_category' : 'manual', auto_include_category: automaticCategory };
      if (extendedSchema && (products.length || ['promotion','clearance','category','best_sellers','new_arrivals'].includes(preset.campaignType))) {
        const promotionSave = promotionId ? await db.from('promotions').update(promotionValues).eq('id', promotionId).select().single() : await db.from('promotions').insert(promotionValues).select().single();
        if (promotionSave.error) throw promotionSave.error;
        promotionId = promotionSave.data.id;
        if (!state.record?.promotion_id) rollbackPromotionId = promotionId;
        const clear = await db.from('promotion_products').delete().eq('promotion_id', promotionId); if (clear.error) throw clear.error;
        if (products.length) { const links = await db.from('promotion_products').insert(products.map(item => ({ promotion_id: promotionId, product_id: item.id }))); if (links.error) throw links.error; }
      }
      const realLocations = position === 'home_hero' ? ['home_hero'] : position === 'home_bottom' ? ['home_bottom','offers'] : ['home_middle'];
      const productDestination = state.productRule === 'single' && state.focusProductId ? `?product=${encodeURIComponent(state.focusProductId)}` : '';
      const promotionDestination = state.productRule === 'promotion' && promotionId ? `?promotion=${encodeURIComponent(promotionId)}#ofertas` : '';
      const categoryDestination = category?.slug ? `?category=${encodeURIComponent(category.slug)}#catalogo` : '';
      const destination = productDestination || promotionDestination || categoryDestination || '#catalogo';
      const savedRule = state.productRule === 'promotion' ? 'manual' : state.productRule;
      const marker = new URLSearchParams({ campaign_template: state.presetKey, campaign_layout: state.layout, campaign_style: state.visual, campaign_theme: state.theme, campaign_image: state.imageMode, campaign_rule: savedRule, campaign_duration: state.publishMode === 'schedule' ? 'custom' : state.duration, campaign_end: state.endAction, campaign_countdown: String(Boolean(state.countdown)) }).toString();
      const hashIndex = destination.indexOf('#'); const destinationBase = hashIndex >= 0 ? destination.slice(0, hashIndex) : destination; const destinationHash = hashIndex >= 0 ? destination.slice(hashIndex) : '';
      const buttonUrl = `${destinationBase}${destinationBase.includes('?') ? '&' : '?'}${marker}${destinationHash}`;
      const values = { title: state.title.trim(), subtitle: state.subtitle.trim() || null, image_desktop_url: imageUrl || state.record?.image_desktop_url || null, image_mobile_url: imageUrl || state.record?.image_mobile_url || null, button_text: state.cta || null, button_url: buttonUrl, position, sort_order: state.record?.sort_order || Math.max(0, ...state.banners.map(item => Number(item.sort_order || 0))) + 10, active: !asDraft, start_at: duration.startAt, end_at: duration.endAt };
      if (extendedSchema) Object.assign(values, { campaign_type: preset.campaignType, content_mode: products.length ? 'banner_products' : 'banner', category_id: category?.id || null, promotion_id: promotionId, link_type: state.productRule === 'single' ? 'product' : state.productRule === 'promotion' ? 'promotion' : category ? 'category' : 'link', alignment: ['minimal','centered'].includes(state.visual) ? 'center' : state.visual === 'reverse' ? 'right' : 'left', display_locations: [...realLocations, `preset:${state.presetKey}`, `layout:${state.layout}`, `style:${state.visual}`, `theme:${state.theme}`, `image:${state.imageMode}`, `rule:${savedRule}`, `duration:${state.publishMode === 'schedule' ? 'custom' : state.duration}`, `end:${state.endAction}`, `countdown:${Boolean(state.countdown)}`], draft: asDraft, paused: false, auto_include_category: automaticCategory, deactivate_on_end: state.publishMode === 'schedule' || state.duration !== 'always', keep_products_after_end: true });
      const saved = state.record ? await db.from('banners').update(values).eq('id', state.record.id) : await db.from('banners').insert(values);
      if (saved.error) throw saved.error;
      persisted = true;
      if (uploadedImage && state.record) {
        const previousUrls = new Set([state.record.image_desktop_url, state.record.image_mobile_url].filter(url => url && url !== uploadedImage.url));
        for (const previousUrl of previousUrls) await removeUnusedBannerImage(previousUrl);
      }
      rollbackPromotionId = null;
      quickRememberTemplate(state.presetKey); notifyStorefront('banners'); $('#editorDialog').close(); toast(asDraft ? 'Campanha salva como rascunho.' : state.publishMode === 'schedule' ? 'Campanha agendada e sincronizada com a loja.' : 'Campanha publicada e sincronizada com a loja.'); render('banners');
    } catch (error) {
      if (uploadedImage && !persisted) await db.storage.from(uploadedImage.bucket).remove([uploadedImage.path]);
      if (rollbackPromotionId) await db.from('promotions').delete().eq('id', rollbackPromotionId);
      toast(explain(error)); actionButtons.forEach(button => { button.disabled = false; }); if (publishButton) publishButton.textContent = previousPublishText;
    }
  }

  const bannerPositionLabels = { home_hero: 'Hero principal da Home', home_middle: 'Meio da página', home_bottom: 'Banner promocional' };
  const bannerPositionShort = { home_hero: 'Hero principal', home_middle: 'Meio da página', home_bottom: 'Promoções' };
  function bannerDestination(url = '') {
    const value = String(url).trim();
    if (!value) return { type: 'Sem ação', label: 'Nenhum destino configurado', key: 'link' };
    if (/produto|product/i.test(value)) return { type: 'Produto', label: value, key: 'product' };
    if (/categoria|category/i.test(value)) return { type: 'Categoria', label: value, key: 'category' };
    if (/oferta|promoc/i.test(value)) return { type: 'Promoção', label: value, key: 'promotion' };
    return { type: value.startsWith('#') ? 'Seção da página' : 'Link', label: value, key: 'link' };
  }
  function bannerSchedule(row, now = new Date()) {
    const start = row.start_at ? new Date(row.start_at) : null;
    const end = row.end_at ? new Date(row.end_at) : null;
    if (row.draft) return { key: 'draft', label: 'Rascunho', detail: 'Ainda não foi publicado' };
    if (row.paused) return { key: 'paused', label: 'Pausado', detail: 'Campanha pausada manualmente' };
    if (!row.active) return { key: 'draft', label: 'Rascunho', detail: 'Ainda não foi publicado' };
    if (start && start > now) return { key: 'scheduled', label: 'Agendado', detail: `Começa em ${dateTime(row.start_at)}` };
    if (end && end <= now) return { key: 'ended', label: 'Encerrado', detail: `Encerrou em ${dateTime(row.end_at)}` };
    const detail = !start && !end ? 'Sempre ativo' : `${start ? dateTime(row.start_at) : 'Agora'} até ${end ? dateTime(row.end_at) : 'sem data final'}`;
    return { key: 'active', label: 'Ativo', detail };
  }
  function bannerLivePreviewImage(url) {
    const stage = $('#bannerPreviewStage');
    if (!stage) return;
    const video = $('#bannerPreviewVideo');
    if (video) { video.pause(); video.hidden = true; video.removeAttribute('src'); video.load(); }
    stage.style.backgroundImage = url ? `linear-gradient(90deg,rgba(3,32,82,.82),rgba(3,32,82,.12)),url("${String(url).replace(/"/g, '%22')}")` : '';
    stage.classList.toggle('has-image', Boolean(url));
  }
  function bannerLivePreviewVideo(url, poster = '') {
    const stage = $('#bannerPreviewStage'), video = $('#bannerPreviewVideo');
    if (!stage || !video) return;
    stage.style.backgroundImage = poster ? `linear-gradient(90deg,rgba(3,32,82,.5),rgba(3,32,82,.08)),url("${String(poster).replace(/"/g, '%22')}")` : '';
    stage.classList.toggle('has-image', Boolean(url || poster));
    video.poster = poster;
    video.hidden = !url;
    if (url && video.src !== new URL(url, location.href).href) { video.src = url; video.load(); }
    if (url) video.play().catch(() => {});
  }
  function syncBannerPreview() {
    const title = $('[name="title"]')?.value.trim() || 'Título do banner';
    const subtitle = $('[name="subtitle"]')?.value.trim() || 'A mensagem principal aparecerá aqui para seus clientes.';
    const buttonText = $('[name="button_text"]')?.value.trim() || 'Ver produtos';
    const position = $('[name="position"]')?.value || 'home_hero';
    const alignment = $('[name="alignment"]')?.value || 'left';
    const mediaType = $('[name="media_type"]')?.value || editorState?.record?.media_type || 'image';
    const mode = editorState?.bannerPreviewMode || 'desktop';
    const desktopUrl = editorState?.desktopPreviewUrl || editorState?.record?.image_desktop_url || '';
    const mobileUrl = editorState?.mobilePreviewUrl || editorState?.record?.image_mobile_url || desktopUrl;
    const desktopVideoUrl = editorState?.desktopVideoPreviewUrl || editorState?.record?.video_desktop_url || '';
    const mobileVideoUrl = editorState?.mobileVideoPreviewUrl || editorState?.record?.video_mobile_url || desktopVideoUrl;
    const posterUrl = editorState?.posterPreviewUrl || editorState?.record?.poster_url || desktopUrl || mobileUrl;
    $('#bannerPreviewTitle').textContent = title;
    $('#bannerPreviewSubtitle').textContent = subtitle;
    $('#bannerPreviewButton').textContent = `${buttonText} →`;
    $('#bannerPreviewPosition').textContent = bannerPositionLabels[position] || position;
    $('#bannerPreviewStage')?.setAttribute('data-alignment', alignment);
    const selectedCount = $$('[name="campaign_products"]:checked').length;
    const productCount = $('#bannerPreviewProductCount');
    if (productCount) { productCount.textContent = selectedCount ? `${selectedCount} produto${selectedCount === 1 ? '' : 's'} selecionado${selectedCount === 1 ? '' : 's'}` : 'Produtos definidos pela categoria ou campanha'; }
    if (mediaType === 'video') bannerLivePreviewVideo(mode === 'mobile' ? mobileVideoUrl : desktopVideoUrl, posterUrl);
    else bannerLivePreviewImage(mode === 'mobile' ? mobileUrl : desktopUrl);
    const isExistingBanner = Boolean(editorState?.record);
    const isActiveBanner = Boolean($('[name="active"]')?.checked);
    $('#dialogEyebrow').textContent = !isExistingBanner ? '● Nova campanha' : (isActiveBanner ? '● Publicada no site' : '● Banner inativo');
    $('#dialogEyebrow').className = isExistingBanner && isActiveBanner ? 'is-live' : 'is-draft';
  }
  async function openBannerEditor(record = null) {
    if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.');
    resetEditorChrome();
    const [categoryResult, productResult, promotionResult, selectedResult, promotionOptionsResult] = await Promise.all([
      db.from('categories').select('id,name,slug').eq('active', true).order('sort_order'),
      db.from('products').select('id,name,sku,category_id,price,promotional_price,product_images(image_url,is_cover,sort_order)').is('deleted_at', null).eq('active', true).order('name'),
      record?.promotion_id ? db.from('promotions').select('*').eq('id', record.promotion_id).maybeSingle() : Promise.resolve({ data: null }),
      record?.promotion_id ? db.from('promotion_products').select('product_id').eq('promotion_id', record.promotion_id) : Promise.resolve({ data: [] }),
      db.from('promotions').select('id,title').order('title')
    ]);
    if (categoryResult.error) return toast(explain(categoryResult.error));
    if (productResult.error) return toast(explain(productResult.error));
    if (promotionResult.error) return toast(explain(promotionResult.error));
    if (selectedResult.error) return toast(explain(selectedResult.error));
    if (promotionOptionsResult.error) return toast(explain(promotionOptionsResult.error));
    const categories = categoryResult.data || [];
    const products = productResult.data || [];
    const promotion = promotionResult.data || null;
    const promotionOptions = promotionOptionsResult.data || [];
    const selectedProducts = new Set((selectedResult.data || []).map(item => String(item.product_id)));
    const campaignType = record?.campaign_type || (record?.position === 'home_hero' ? 'institutional' : 'custom');
    const categoryOptions = categories.map(item => `<option value="${item.id}" ${String(record?.category_id || promotion?.category_id || '') === String(item.id) ? 'selected' : ''}>${esc(item.name)}</option>`).join('');
    const productOptions = products.map(product => {
      const cover = productCover(product);
      return `<label class="banner-product-option" data-product-category="${esc(product.category_id || '')}" data-product-search="${esc(`${product.name} ${product.sku || ''}`.toLowerCase())}"><input type="checkbox" name="campaign_products" value="${product.id}" ${selectedProducts.has(String(product.id)) ? 'checked' : ''}><span>${cover ? `<img src="${esc(cover)}" alt="">` : '<i>▦</i>'}<span><b>${esc(product.name)}</b><small>${product.sku ? esc(product.sku) : 'SKU não informado'} · ${brl(product.promotional_price ?? product.price)}</small></span></span></label>`;
    }).join('');
    editorState = { view: 'banners', config: configs.banners, record, promotion, promotionOptions, saveMode: 'publish', bannerPreviewMode: 'desktop', desktopPreviewUrl: '', mobilePreviewUrl: '', desktopVideoPreviewUrl: '', mobileVideoPreviewUrl: '', posterPreviewUrl: '', previewObjectUrls: [], products, categories };
    $('#editorDialog').classList.add('banner-editor-dialog');
    $('#dialogEyebrow').textContent = record ? (record.active === false ? '● Banner inativo' : '● Publicada no site') : '● Nova campanha';
    $('#dialogEyebrow').className = record && record.active !== false ? 'is-live' : 'is-draft';
    $('#dialogTitle').textContent = record ? `Editar banner — ${record.title}` : 'Novo banner';
    $('#saveDraftCategory').hidden = false;
    $('#saveDraftCategory').textContent = 'Salvar rascunho';
    $('#viewBannerSite').hidden = false;
    $('#viewBannerSite').onclick = () => window.open('index.html', '_blank', 'noopener');
    $('#saveEditor').textContent = 'Salvar e publicar';
    const permanent = !record?.start_at && !record?.end_at;
    const dateValue = value => value ? new Date(value).toISOString().slice(0, 16) : '';
    const destination = bannerDestination(record?.button_url);
    $('#editorFields').innerHTML = `<div class="banner-editor-layout">
      <div class="banner-editor-settings">
        <section class="banner-editor-section banner-campaign-setup"><header><span>1</span><div><h3>O que você quer divulgar?</h3><p>Escolha uma opção simples. O painel cuida dos detalhes técnicos.</p></div></header><div class="campaign-type-grid">
          ${[['promotion','Promoção','%'],['category','Categoria','▦'],['products','Produtos específicos','▤'],['new_arrivals','Novidades','✦'],['best_sellers','Mais vendidos','★'],['clearance','Liquidação','↓'],['institutional','Institucional','⌂'],['custom','Personalizado','✎']].map(([value,label,icon]) => `<label><input type="radio" name="campaign_type" value="${value}" ${campaignType === value ? 'checked' : ''}><span><i>${icon}</i><b>${label}</b></span></label>`).join('')}
        </div><div class="campaign-source-fields"><label>Categoria relacionada<select name="category_id"><option value="">Todas as categorias</option>${categoryOptions}</select></label><label>Formato da campanha<select name="content_mode"><option value="banner" ${record?.content_mode === 'banner' || !record?.content_mode ? 'selected' : ''}>Apenas banner</option><option value="banner_products" ${record?.content_mode === 'banner_products' ? 'selected' : ''}>Banner + produtos</option><option value="products" ${record?.content_mode === 'products' ? 'selected' : ''}>Apenas seção de produtos</option></select></label></div><label class="banner-switch-row"><span><b>Incluir automaticamente novos produtos da categoria</b><small>Produtos cadastrados depois também entram nesta campanha enquanto ela estiver ativa.</small></span><input name="auto_include_category" type="checkbox" ${record?.auto_include_category || promotion?.auto_include_category ? 'checked' : ''}><i></i></label>
        <div class="campaign-products"><div class="campaign-products-toolbar"><div><b>Produtos da campanha</b><small id="campaignProductCount">${selectedProducts.size} selecionado${selectedProducts.size === 1 ? '' : 's'}</small></div><label><span>⌕</span><input id="campaignProductSearch" type="search" placeholder="Pesquisar produto ou SKU"></label><button id="selectAllCampaignProducts" type="button" class="secondary">Selecionar todos</button></div><div class="campaign-product-list">${productOptions || '<p>Nenhum produto disponível.</p>'}</div></div>
        <div class="campaign-promotion-fields"><label>Tipo da promoção<select name="promotion_type"><option value="display_only" ${promotion?.promotion_type === 'display_only' || !promotion ? 'selected' : ''}>Apenas divulgar produtos</option><option value="percentage" ${promotion?.promotion_type === 'percentage' ? 'selected' : ''}>Desconto percentual</option><option value="fixed" ${promotion?.promotion_type === 'fixed' ? 'selected' : ''}>Desconto em valor</option><option value="individual" ${promotion?.promotion_type === 'individual' ? 'selected' : ''}>Preços promocionais individuais</option></select></label><label>Valor do desconto<input name="discount_value" type="number" min="0" step="0.01" value="${esc(promotion?.discount_value ?? '')}" placeholder="Ex.: 15"><small>Não altera o preço original do produto.</small></label></div></section>
        <section class="banner-editor-section"><header><span>2</span><div><h3>Mídia do slide</h3><p>Escolha imagem ou vídeo. A mídia mobile é opcional e usa automaticamente a versão desktop quando vazia.</p></div></header><div class="banner-fields banner-media-type"><label>Tipo de mídia<select name="media_type"><option value="image" ${record?.media_type !== 'video' ? 'selected' : ''}>Imagem</option><option value="video" ${record?.media_type === 'video' ? 'selected' : ''}>Vídeo</option></select></label><label>Título interno<input name="internal_title" type="text" value="${esc(record?.internal_title || record?.title || '')}" placeholder="Ex.: Hero sala de estar"></label></div><div class="banner-image-pickers" data-banner-image-fields>
          <label><b>Imagem para desktop</b><span class="banner-upload-box" id="desktopBannerBox">${record?.image_desktop_url ? `<img src="${esc(record.image_desktop_url)}" alt="Imagem desktop atual">` : '<i>▣</i><strong>Selecionar imagem</strong><small>Recomendado: 1920 × 760 px</small>'}</span><input name="image_desktop_url" type="file" accept="image/jpeg,image/png,image/webp"></label>
          <label><b>Imagem para mobile</b><span class="banner-upload-box" id="mobileBannerBox">${record?.image_mobile_url ? `<img src="${esc(record.image_mobile_url)}" alt="Imagem mobile atual">` : '<i>▯</i><strong>Selecionar imagem</strong><small>Opcional · recomendado: 750 × 920 px</small>'}</span><input name="image_mobile_url" type="file" accept="image/jpeg,image/png,image/webp"></label>
        </div><div class="banner-image-pickers banner-video-pickers" data-banner-video-fields hidden>
          <label><b>Vídeo para desktop</b><span class="banner-upload-box" id="desktopVideoBox">${record?.video_desktop_url ? `<video src="${esc(record.video_desktop_url)}" poster="${esc(record.poster_url || '')}" muted playsinline preload="metadata"></video>` : '<i>▶</i><strong>Selecionar vídeo</strong><small>MP4 ou WebM · até 50 MB</small>'}</span><input name="video_desktop_url" type="file" accept="video/mp4,video/webm"></label>
          <label><b>Vídeo para mobile</b><span class="banner-upload-box" id="mobileVideoBox">${record?.video_mobile_url ? `<video src="${esc(record.video_mobile_url)}" poster="${esc(record.poster_url || '')}" muted playsinline preload="metadata"></video>` : '<i>▯</i><strong>Selecionar vídeo mobile</strong><small>Opcional · usa o desktop se vazio</small>'}</span><input name="video_mobile_url" type="file" accept="video/mp4,video/webm"></label>
          <label><b>Imagem de capa / poster</b><span class="banner-upload-box" id="posterBannerBox">${record?.poster_url ? `<img src="${esc(record.poster_url)}" alt="Poster atual do vídeo">` : '<i>▣</i><strong>Selecionar poster</strong><small>Obrigatório para fallback</small>'}</span><input name="poster_url" type="file" accept="image/jpeg,image/png,image/webp"></label>
        </div></section>
        <section class="banner-editor-section"><header><span>3</span><div><h3>Conteúdo</h3><p>Edite a mensagem que o cliente verá sobre a mídia.</p></div></header><div class="banner-fields"><label class="full">Título visível<input name="title" type="text" required value="${esc(record?.title || '')}" placeholder="Ex.: Sua casa com mais conforto"></label><label class="full">Subtítulo<textarea name="subtitle" placeholder="Explique a oferta em uma frase curta.">${esc(record?.subtitle || '')}</textarea></label><label>Texto do botão<input name="button_text" type="text" value="${esc(record?.button_text || '')}" placeholder="Ex.: Ver ofertas"></label><label>Alinhamento<select name="alignment"><option value="left" ${record?.alignment !== 'center' && record?.alignment !== 'right' ? 'selected' : ''}>À esquerda</option><option value="center" ${record?.alignment === 'center' ? 'selected' : ''}>Centralizado</option><option value="right" ${record?.alignment === 'right' ? 'selected' : ''}>À direita</option></select></label></div></section>
        <section class="banner-editor-section"><header><span>4</span><div><h3>Onde aparecerá?</h3><p>Escolha uma posição compreensível. Os códigos internos ficam ocultos.</p></div></header><div class="banner-fields"><label>Posição principal<select name="position" required><option value="home_hero" ${record?.position === 'home_hero' || !record ? 'selected' : ''}>Hero principal</option><option value="home_middle" ${record?.position === 'home_middle' ? 'selected' : ''}>Banner abaixo das categorias</option><option value="home_bottom" ${record?.position === 'home_bottom' ? 'selected' : ''}>Banner entre produtos / promoções</option></select></label><label>Ordem de exibição<input name="sort_order" type="number" min="0" step="1" value="${Number(record?.sort_order || 10)}"></label></div><div class="banner-location-checks"><label><input type="checkbox" name="display_location" value="home" checked> Página inicial</label><label><input type="checkbox" name="display_location" value="offers" ${(record?.display_locations || []).includes('offers') ? 'checked' : ''}> Página de ofertas</label><label><input type="checkbox" name="display_location" value="category" ${(record?.display_locations || []).includes('category') ? 'checked' : ''}> Página de categoria</label></div><label class="banner-switch-row"><span><b>Campanha publicada</b><small>Pode aparecer quando estiver dentro do período programado.</small></span><input name="active" type="checkbox" ${record?.active !== false ? 'checked' : ''}><i></i></label></section>
        <section class="banner-editor-section"><header><span>5</span><div><h3>Botão e destino</h3><p>Defina o que acontece quando o cliente clica no botão.</p></div></header><div class="banner-fields"><label>Destino<select name="link_type"><option value="link" ${(record?.link_type || destination.key) === 'link' ? 'selected' : ''}>Página ou link personalizado</option><option value="category" ${(record?.link_type || destination.key) === 'category' ? 'selected' : ''}>Categoria</option><option value="product" ${(record?.link_type || destination.key) === 'product' ? 'selected' : ''}>Produto</option><option value="promotion" ${(record?.link_type || destination.key) === 'promotion' ? 'selected' : ''}>Promoção</option></select></label><label id="bannerDestinationTargetWrap" hidden>Destino específico<select id="bannerDestinationTarget"><option value="">Selecione uma opção</option></select><small>O endereço é preenchido automaticamente.</small></label><label class="full">Endereço de destino<input name="button_url" type="text" value="${esc(record?.button_url || '')}" placeholder="#catalogo, ?product=... ou URL completa"><small id="bannerDestinationHelp">Use uma seção como #catalogo ou cole o endereço completo.</small></label></div></section>
        <section class="banner-editor-section"><header><span>6</span><div><h3>Quando essa campanha deve aparecer?</h3><p>Publique agora ou programe um período específico.</p></div></header><label class="banner-switch-row"><span><b>Publicar continuamente</b><small>Sem data de início ou encerramento.</small></span><input name="permanent" type="checkbox" ${permanent ? 'checked' : ''}><i></i></label><div class="banner-fields banner-schedule-fields"><label>Data e hora de início<input name="start_at" type="datetime-local" value="${esc(dateValue(record?.start_at))}" ${permanent ? 'disabled' : ''}></label><label>Data e hora de término<input name="end_at" type="datetime-local" value="${esc(dateValue(record?.end_at))}" ${permanent ? 'disabled' : ''}></label></div><label class="banner-switch-row"><span><b>Desativar automaticamente ao terminar</b><small>O site deixa de exibir a campanha após a data final.</small></span><input name="deactivate_on_end" type="checkbox" ${record?.deactivate_on_end !== false ? 'checked' : ''}><i></i></label><label class="banner-switch-row"><span><b>Manter produtos no catálogo depois da campanha</b><small>A campanha termina sem ocultar ou excluir nenhum produto.</small></span><input name="keep_products_after_end" type="checkbox" ${record?.keep_products_after_end !== false ? 'checked' : ''}><i></i></label></section>
      </div>
      <aside class="banner-live-preview"><div class="banner-preview-heading"><div><span>PRÉ-VISUALIZAÇÃO</span><b id="bannerPreviewPosition">${esc(bannerPositionLabels[record?.position] || 'Hero principal da Home')}</b></div><div class="banner-device-tabs" role="group" aria-label="Tamanho da prévia"><button class="is-active" type="button" data-banner-device="desktop">Desktop</button><button type="button" data-banner-device="tablet">Tablet</button><button type="button" data-banner-device="mobile">Celular</button></div></div><div class="banner-preview-canvas desktop" id="bannerPreviewCanvas"><div class="banner-preview-stage" id="bannerPreviewStage" data-alignment="${esc(record?.alignment || 'left')}"><video id="bannerPreviewVideo" muted playsinline loop controls hidden></video><div><small>ATACAREJO DOS MÓVEIS</small><strong id="bannerPreviewTitle">${esc(record?.title || 'Título do banner')}</strong><p id="bannerPreviewSubtitle">${esc(record?.subtitle || 'A mensagem principal aparecerá aqui para seus clientes.')}</p><em id="bannerPreviewProductCount">${selectedProducts.size ? `${selectedProducts.size} produto${selectedProducts.size === 1 ? '' : 's'} selecionado${selectedProducts.size === 1 ? '' : 's'}` : 'Produtos definidos pela categoria ou campanha'}</em><button id="bannerPreviewButton" type="button">${esc(record?.button_text || 'Ver produtos')} →</button></div></div></div><p>A prévia é atualizada enquanto você edita. O enquadramento final acompanha o tamanho da tela do cliente.</p></aside>
    </div>`;
    const permanentInput = $('[name="permanent"]');
    const syncSchedule = () => { $$('[name="start_at"], [name="end_at"]').forEach(input => { input.disabled = permanentInput.checked; if (permanentInput.checked) input.value = ''; }); };
    permanentInput.onchange = syncSchedule;
    $$('[name="title"], [name="subtitle"], [name="button_text"], [name="position"], [name="alignment"], [name="active"]').forEach(input => input.addEventListener(input.type === 'checkbox' ? 'change' : 'input', syncBannerPreview));
    const updateCampaignProducts = () => {
      const categoryId = $('[name="category_id"]').value;
      const term = $('#campaignProductSearch').value.trim().toLowerCase();
      $$('.banner-product-option').forEach(option => { option.hidden = Boolean((categoryId && option.dataset.productCategory !== categoryId) || (term && !option.dataset.productSearch.includes(term))); });
      const count = $$('[name="campaign_products"]:checked').length;
      $('#campaignProductCount').textContent = `${count} selecionado${count === 1 ? '' : 's'}`;
      syncBannerPreview();
    };
    $('[name="category_id"]').onchange = updateCampaignProducts;
    $('#campaignProductSearch').oninput = updateCampaignProducts;
    $$('[name="campaign_products"]').forEach(input => input.onchange = updateCampaignProducts);
    $('#selectAllCampaignProducts').onclick = () => {
      const visible = $$('.banner-product-option').filter(option => !option.hidden);
      const shouldSelect = visible.some(option => !option.querySelector('input').checked);
      visible.forEach(option => { option.querySelector('input').checked = shouldSelect; });
      updateCampaignProducts();
    };
    const linkTypeInput = $('[name="link_type"]');
    const destinationTarget = $('#bannerDestinationTarget');
    const destinationTargetWrap = $('#bannerDestinationTargetWrap');
    const destinationUrlInput = $('[name="button_url"]');
    const syncDestinationOptions = () => {
      const type = linkTypeInput.value;
      const optionGroups = {
        category: categories.map(item => ({ value: `?category=${encodeURIComponent(item.slug)}#catalogo`, label: item.name })),
        product: products.map(item => ({ value: `?product=${encodeURIComponent(item.id)}`, label: item.sku ? `${item.name} · ${item.sku}` : item.name })),
        promotion: promotionOptions.map(item => ({ value: `?promotion=${encodeURIComponent(item.id)}#ofertas`, label: item.title }))
      };
      const choices = optionGroups[type] || [];
      destinationTargetWrap.hidden = type === 'link';
      destinationTarget.innerHTML = `<option value="">Selecione uma opção</option>${choices.map(item => `<option value="${esc(item.value)}">${esc(item.label)}</option>`).join('')}`;
      const current = destinationUrlInput.value.trim();
      const matched = choices.find(item => item.value === current);
      if (matched) destinationTarget.value = matched.value;
      $('#bannerDestinationHelp').textContent = type === 'link' ? 'Use uma seção como #catalogo ou cole o endereço completo.' : 'Escolha acima para preencher o destino automaticamente; o endereço ainda pode ser ajustado.';
    };
    linkTypeInput.onchange = syncDestinationOptions;
    destinationTarget.onchange = () => { if (destinationTarget.value) destinationUrlInput.value = destinationTarget.value; };
    syncDestinationOptions();
    $$('[name="campaign_type"]').forEach(input => input.onchange = () => { $('.campaign-promotion-fields').hidden = !['promotion', 'clearance'].includes(input.value); });
    const chosenCampaignType = $('[name="campaign_type"]:checked')?.value;
    $('.campaign-promotion-fields').hidden = !['promotion', 'clearance'].includes(chosenCampaignType);
    $('#saveDraftCategory').onclick = () => { editorState.saveMode = 'draft'; $('#editorForm').requestSubmit(); };
    $$('[data-banner-device]').forEach(button => button.onclick = () => {
      $$('[data-banner-device]').forEach(item => item.classList.toggle('is-active', item === button));
      editorState.bannerPreviewMode = button.dataset.bannerDevice;
      $('#bannerPreviewCanvas').className = `banner-preview-canvas ${button.dataset.bannerDevice}`;
      syncBannerPreview();
    });
    const bindImagePreview = (name, boxId, stateKey) => {
      const input = $(`[name="${name}"]`);
      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) return;
        const url = URL.createObjectURL(file);
        editorState.previewObjectUrls.push(url);
        editorState[stateKey] = url;
        $(`#${boxId}`).innerHTML = `<img src="${esc(url)}" alt="Nova imagem selecionada">`;
        syncBannerPreview();
      };
    };
    bindImagePreview('image_desktop_url', 'desktopBannerBox', 'desktopPreviewUrl');
    bindImagePreview('image_mobile_url', 'mobileBannerBox', 'mobilePreviewUrl');
    bindImagePreview('poster_url', 'posterBannerBox', 'posterPreviewUrl');
    const bindVideoPreview = (name, boxId, stateKey) => {
      const input = $(`[name="${name}"]`);
      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) return;
        if (!allowedVideoTypes.has(file.type)) { input.value = ''; return toast('Formato inválido. Envie um vídeo MP4 ou WebM.', 'error'); }
        if (file.size > maxVideoBytes) { input.value = ''; return toast('O vídeo deve ter no máximo 50 MB.', 'error'); }
        const url = URL.createObjectURL(file);
        editorState.previewObjectUrls.push(url);
        editorState[stateKey] = url;
        $(`#${boxId}`).innerHTML = `<video src="${esc(url)}" muted playsinline controls preload="metadata"></video>`;
        syncBannerPreview();
      };
    };
    bindVideoPreview('video_desktop_url', 'desktopVideoBox', 'desktopVideoPreviewUrl');
    bindVideoPreview('video_mobile_url', 'mobileVideoBox', 'mobileVideoPreviewUrl');
    const syncMediaFields = () => {
      const hero = $('[name="position"]').value === 'home_hero';
      const mediaType = $('[name="media_type"]');
      const videoOption = mediaType.querySelector('option[value="video"]');
      videoOption.disabled = !hero;
      if (!hero && mediaType.value === 'video') mediaType.value = 'image';
      $('[data-banner-image-fields]').hidden = mediaType.value !== 'image';
      $('[data-banner-video-fields]').hidden = mediaType.value !== 'video';
      syncBannerPreview();
    };
    $('[name="media_type"]').onchange = syncMediaFields;
    $('[name="position"]').addEventListener('change', syncMediaFields);
    $('[name="internal_title"]').addEventListener('input', syncBannerPreview);
    syncMediaFields();
    syncBannerPreview();
    $('#editorDialog').showModal();
  }
  async function saveBanner(event) {
    event.preventDefault();
    if (!editorState || !event.currentTarget.reportValidity()) return;
    const { record } = editorState;
    const form = event.currentTarget;
    const button = $('#saveEditor');
    let rollbackPromotionId = null;
    const uploadedImages = [];
    let persisted = false;
    button.disabled = true;
    button.textContent = 'Salvando…';
    try {
      const [bannerSchema, promotionSchema] = await Promise.all([
        db.from('banners').select('campaign_type,content_mode,display_locations,promotion_id,internal_title,media_type,video_desktop_url,video_mobile_url,poster_url').limit(1),
        db.from('promotions').select('promotion_type,discount_value,category_id,selection_mode').limit(1)
      ]);
      const schemaError = bannerSchema.error || promotionSchema.error;
      if (schemaError) throw schemaError;
      const permanent = form.elements.permanent.checked;
      const saveMode = editorState.saveMode || 'publish';
      const selectedProductIds = [...form.querySelectorAll('[name="campaign_products"]:checked')].map(input => input.value);
      const campaignType = form.querySelector('[name="campaign_type"]:checked')?.value || 'custom';
      const categoryId = form.elements.category_id.value || null;
      const position = form.elements.position.value;
      const mediaType = position === 'home_hero' ? form.elements.media_type.value : 'image';
      const desktopImageFile = form.elements.image_desktop_url.files?.[0] || null;
      const mobileImageFile = form.elements.image_mobile_url.files?.[0] || null;
      const desktopVideoFile = form.elements.video_desktop_url.files?.[0] || null;
      const mobileVideoFile = form.elements.video_mobile_url.files?.[0] || null;
      const posterFile = form.elements.poster_url.files?.[0] || null;
      if (mediaType === 'image' && !desktopImageFile && !record?.image_desktop_url && !record?.image_mobile_url) throw new Error('Selecione a imagem desktop do slide.');
      if (mediaType === 'video' && !desktopVideoFile && !record?.video_desktop_url) throw new Error('Selecione o vídeo desktop do slide.');
      if (mediaType === 'video' && !posterFile && !record?.poster_url) throw new Error('Selecione uma imagem de capa para o fallback do vídeo.');
      const startAt = permanent || !form.elements.start_at.value ? null : new Date(form.elements.start_at.value).toISOString();
      const endAt = permanent || !form.elements.end_at.value ? null : new Date(form.elements.end_at.value).toISOString();
      if (startAt && endAt && new Date(endAt) <= new Date(startAt)) throw new Error('A data final precisa ser posterior à data inicial.');
      if (saveMode === 'publish') {
        const categoryName = editorState.categories.find(item => String(item.id) === String(categoryId))?.name || 'Todas as categorias';
        const summary = `${form.elements.title.value.trim()}\n\n${selectedProductIds.length} produto(s) selecionado(s)\n${categoryName}\n${startAt ? dateTime(startAt) : 'Publicar agora'} → ${endAt ? dateTime(endAt) : 'sem data final'}`;
        if (!await confirmAction({ title: 'Confirmar publicação?', message: summary, confirmLabel: 'Salvar e publicar' })) { button.disabled = false; button.textContent = 'Salvar e publicar'; return; }
      }
      const values = {
        title: form.elements.title.value.trim(), internal_title: form.elements.internal_title.value.trim() || form.elements.title.value.trim(), subtitle: form.elements.subtitle.value.trim() || null,
        button_text: form.elements.button_text.value.trim() || null, button_url: form.elements.button_url.value.trim() || null,
        position, media_type: mediaType, sort_order: Number(form.elements.sort_order.value || 0), active: saveMode === 'publish' && form.elements.active.checked,
        start_at: startAt, end_at: endAt, campaign_type: campaignType, content_mode: form.elements.content_mode.value,
        category_id: categoryId, link_type: form.elements.link_type.value, alignment: form.elements.alignment.value,
        display_locations: [...form.querySelectorAll('[name="display_location"]:checked')].map(input => input.value),
        draft: saveMode === 'draft', paused: false, auto_include_category: form.elements.auto_include_category.checked,
        deactivate_on_end: form.elements.deactivate_on_end.checked, keep_products_after_end: form.elements.keep_products_after_end.checked
      };
      if (mediaType === 'image') {
        values.video_desktop_url = null; values.video_mobile_url = null; values.poster_url = null;
        for (const [key, file] of [['image_desktop_url', desktopImageFile], ['image_mobile_url', mobileImageFile]]) {
          if (!file) continue;
          const saved = await upload('banners', file, record?.id || 'novos');
          uploadedImages.push({ key, ...saved });
          values[key] = saved.url;
        }
      } else {
        values.image_desktop_url = null; values.image_mobile_url = null;
        for (const [key, file] of [['video_desktop_url', desktopVideoFile], ['video_mobile_url', mobileVideoFile]]) {
          if (!file) continue;
          const saved = await uploadBannerVideo(file, record?.id || 'novos');
          uploadedImages.push({ key, ...saved });
          values[key] = saved.url;
        }
        if (posterFile) {
          const saved = await upload('banners', posterFile, `${record?.id || 'novos'}/posters`);
          uploadedImages.push({ key: 'poster_url', ...saved });
          values.poster_url = saved.url;
        }
      }
      const needsPromotion = ['promotion', 'category', 'products', 'new_arrivals', 'best_sellers', 'clearance'].includes(campaignType) || selectedProductIds.length > 0;
      let promotionId = record?.promotion_id || null;
      if (needsPromotion) {
        const promotionValues = {
          title: values.title, description: values.subtitle, start_at: startAt, end_at: endAt, active: values.active,
          banner_url: values.image_desktop_url || values.poster_url || record?.image_desktop_url || record?.poster_url || null,
          promotion_type: form.elements.promotion_type.value, discount_value: form.elements.discount_value.value === '' ? null : Number(form.elements.discount_value.value),
          category_id: categoryId, selection_mode: form.elements.auto_include_category.checked ? 'all_category' : 'manual', auto_include_category: form.elements.auto_include_category.checked
        };
        const promotionSave = promotionId ? await db.from('promotions').update(promotionValues).eq('id', promotionId).select().single() : await db.from('promotions').insert(promotionValues).select().single();
        if (promotionSave.error) throw promotionSave.error;
        promotionId = promotionSave.data.id;
        if (!record?.promotion_id) rollbackPromotionId = promotionId;
        const { error: clearLinksError } = await db.from('promotion_products').delete().eq('promotion_id', promotionId);
        if (clearLinksError) throw clearLinksError;
        if (selectedProductIds.length) {
          const { error: linkError } = await db.from('promotion_products').insert(selectedProductIds.map(productId => ({ promotion_id: promotionId, product_id: productId })));
          if (linkError) throw linkError;
        }
      }
      values.promotion_id = promotionId;
      const result = record ? await db.from('banners').update(values).eq('id', record.id).select().single() : await db.from('banners').insert(values).select().single();
      if (result.error) {
        if (result.error.code === '42703' || /internal_title|media_type|video_desktop_url|video_mobile_url|poster_url/i.test(result.error.message || '')) throw new Error('Execute a migration 20261007_hero_media_carousel.sql no Supabase antes de salvar slides com vídeo.');
        if (/campaign_type|content_mode|promotion_id|display_locations/i.test(result.error.message || '')) throw new Error('Execute a migration 20260920_visual_campaign_manager.sql no Supabase antes de salvar campanhas completas.');
        throw result.error;
      }
      persisted = true;
      const mediaKeys = ['image_desktop_url','image_mobile_url','video_desktop_url','video_mobile_url','poster_url'];
      for (const key of mediaKeys) {
        const previousUrl = record?.[key];
        const currentUrl = key in values ? values[key] : previousUrl;
        if (previousUrl && previousUrl !== currentUrl) await removeUnusedBannerImage(previousUrl);
      }
      rollbackPromotionId = null;
      notifyStorefront('banners');
      $('#editorDialog').close();
      toast(saveMode === 'draft' ? 'Campanha salva como rascunho.' : 'Campanha publicada e sincronizada com o site.');
      render('banners');
    } catch (error) {
      if (!persisted) await Promise.all(uploadedImages.map(saved => db.storage.from(saved.bucket).remove([saved.path])));
      if (rollbackPromotionId) await db.from('promotions').delete().eq('id', rollbackPromotionId);
      if (/20261007_hero_media_carousel|internal_title|media_type|video_desktop_url|video_mobile_url|poster_url/i.test(error?.message || '')) toast('Execute a migration 20261007_hero_media_carousel.sql no Supabase antes de salvar slides com vídeo.', 'error');
      else if (error?.code === '42703' || /campaign_type|content_mode|promotion_id|promotion_type|display_locations/i.test(error?.message || '')) toast('Execute a migration 20260920_visual_campaign_manager.sql no Supabase antes de salvar campanhas completas.');
      else toast(explain(error));
    }
    finally { button.disabled = false; button.textContent = 'Salvar e publicar'; }
  }
  async function openEditor(view, record = null) {
    if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.');
    if (view === 'categories') return openCategoryEditor(record);
    if (view === 'banners') return openBannerEditor(record);
    resetEditorChrome();
    const config = configs[view];
    editorState = { view, config, record };
    $('#dialogEyebrow').textContent = config.singular.toUpperCase();
    $('#dialogTitle').textContent = `${record ? 'Editar' : 'Novo'} ${config.singular.toLowerCase()}`;
    $('#editorFields').innerHTML = (await Promise.all(config.fields.map(field => fieldHtml(field, record || (view === 'category-types' ? { active: true } : {}))))).join('');
    bindIconPicker($('#editorFields'));
    const source = $('[name="name"], [name="title"]', $('#editorFields'));
    const slug = $('[name="slug"]', $('#editorFields'));
    if (source && slug && !record) source.addEventListener('input', () => { slug.value = slugify(source.value); });
    if (view === 'inspirations' && record) await loadGallery(record.id, 'inspiration_images', 'inspiration_id');
    if (['promotions', 'coupons'].includes(view)) await loadProductPicker(view, record?.id);
    $('#editorDialog').showModal();
  }
  async function loadProductPicker(view, recordId) {
    const linkTable = view === 'promotions' ? 'promotion_products' : 'coupon_products';
    const ownerKey = view === 'promotions' ? 'promotion_id' : 'coupon_id';
    const [productResult, selectedResult] = await Promise.all([
      db.from('products').select('id,name,sku').is('deleted_at', null).order('name'),
      recordId ? db.from(linkTable).select('product_id').eq(ownerKey, recordId) : Promise.resolve({ data: [] })
    ]);
    if (productResult.error) throw productResult.error;
    if (selectedResult.error) throw selectedResult.error;
    const selected = new Set((selectedResult.data || []).map(item => item.product_id));
    $('#editorFields').insertAdjacentHTML('beforeend', `<div class="field full"><label for="f-participants">Produtos participantes</label><select id="f-participants" name="participant_products" multiple size="7">${(productResult.data || []).map(item => `<option value="${item.id}" ${selected.has(item.id) ? 'selected' : ''}>${esc(item.name)}${item.sku ? ` · ${esc(item.sku)}` : ''}</option>`).join('')}</select><small class="helper">Use Ctrl para selecionar mais de um produto.</small></div>`);
  }
  async function saveProductLinks(view, recordId, form) {
    if (!['promotions', 'coupons'].includes(view)) return;
    const linkTable = view === 'promotions' ? 'promotion_products' : 'coupon_products';
    const ownerKey = view === 'promotions' ? 'promotion_id' : 'coupon_id';
    const selected = [...form.elements.participant_products.selectedOptions].map(option => option.value);
    const { error: clearError } = await db.from(linkTable).delete().eq(ownerKey, recordId);
    if (clearError) throw clearError;
    if (selected.length) {
      const { error: insertError } = await db.from(linkTable).insert(selected.map(productId => ({ [ownerKey]: recordId, product_id: productId })));
      if (insertError) throw insertError;
    }
  }
  function isDimensionsProductImage(item) {
    return item?.image_role === 'dimensions';
  }
  function orderedProductMedia(items = []) {
    const rows = [...items];
    const mainOriginal = rows
      .filter(item => item.media_type !== 'video' && !isDimensionsProductImage(item))
      .sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || Number(a.sort_order || 0) - Number(b.sort_order || 0))[0];
    return rows.sort((a, b) => {
      const rank = item => item.id === mainOriginal?.id ? 0 : isDimensionsProductImage(item) ? 1 : 2;
      return rank(a) - rank(b) || Number(a.sort_order || 0) - Number(b.sort_order || 0);
    });
  }
  async function loadGallery(parentId, table, foreignKey) {
    const productGallery = table === 'product_images';
    const bucket = productGallery ? 'products' : 'inspirations';
    const { data, error } = await db.from(table).select('*').eq(foreignKey, parentId).order('sort_order');
    if (error) throw error;
    const displayRows = productGallery ? orderedProductMedia(data || []) : (data || []);
    if (productGallery && editorState?.view === 'products') {
      editorState.existingGalleryCount = displayRows.filter(item => !isDimensionsProductImage(item)).length;
      if (editorState.record) editorState.record.product_images = displayRows;
      renderDimensionsImagePreview(displayRows.find(isDimensionsProductImage));
      syncDimensionsImageTool();
    }
    const root = $('#existingGallery');
    if (!root) return;
    const movableRows = displayRows.filter(item => !isDimensionsProductImage(item));
    root.innerHTML = displayRows.map((item, index) => {
      const type = productGallery && item.media_type === 'video' ? 'video' : 'image';
      const dimensionsImage = productGallery && isDimensionsProductImage(item);
      const movableIndex = movableRows.findIndex(media => media.id === item.id);
      const preview = type === 'video'
        ? `<div class="product-media-video-preview"><video src="${esc(item.image_url)}" poster="${esc(item.poster_url || '')}" preload="metadata" muted playsinline></video><span aria-hidden="true">▶</span></div>`
        : `<img src="${esc(item.image_url)}" alt="Foto ${index + 1}">`;
      const label = dimensionsImage ? '<b>FOTO · MEDIDAS</b>' : type === 'video' ? `VÍDEO ${index + 1}` : item.is_cover ? '<b>FOTO · CAPA</b>' : `FOTO ${index + 1}`;
      return `<figure data-media-id="${item.id}" data-media-type="${type}" data-media-role="${esc(item.image_role || 'gallery')}">${preview}<figcaption>${label}</figcaption><div class="gallery-actions">${productGallery && type === 'image' && !item.is_cover && !dimensionsImage ? `<button type="button" data-media-cover="${item.id}">Capa</button>` : ''}${dimensionsImage ? '' : `<button type="button" data-media-move="up" ${movableIndex === 0 ? 'disabled' : ''} aria-label="Mover mídia para a esquerda">←</button><button type="button" data-media-move="down" ${movableIndex === movableRows.length - 1 ? 'disabled' : ''} aria-label="Mover mídia para a direita">→</button>`}<button type="button" class="danger" data-media-delete="${item.id}" aria-label="Excluir ${dimensionsImage ? 'foto com medidas' : type === 'video' ? 'vídeo' : 'foto'}">×</button></div></figure>`;
    }).join('');
    $$('[data-media-cover]', root).forEach(button => button.onclick = async () => {
      const { error: clearError } = await db.from(table).update({ is_cover: false }).eq(foreignKey, parentId);
      if (clearError) return toast(explain(clearError));
      const { error: coverError } = await db.from(table).update({ is_cover: true }).eq('id', button.dataset.mediaCover);
      if (coverError) return toast(explain(coverError));
      notifyStorefront('product_images'); toast('Imagem principal atualizada.'); await loadGallery(parentId, table, foreignKey);
    });
    $$('[data-media-move]', root).forEach(button => button.onclick = async () => {
      const figure = button.closest('figure');
      const figures = $$('figure:not([data-media-role="dimensions"])', root);
      const from = figures.indexOf(figure);
      const to = button.dataset.mediaMove === 'up' ? from - 1 : from + 1;
      if (to < 0 || to >= figures.length) return;
      const firstId = figures[from].dataset.mediaId;
      const secondId = figures[to].dataset.mediaId;
      const updates = await Promise.all([
        db.from(table).update({ sort_order: to }).eq('id', firstId),
        db.from(table).update({ sort_order: from }).eq('id', secondId)
      ]);
      const moveError = updates.find(result => result.error)?.error;
      if (moveError) return toast(explain(moveError));
      notifyStorefront(table); await loadGallery(parentId, table, foreignKey);
    });
    $$('[data-media-delete]', root).forEach(button => button.onclick = () => runAction(button, async () => {
      const item = displayRows.find(media => media.id === button.dataset.mediaDelete);
      const kind = isDimensionsProductImage(item) ? 'foto com medidas' : productGallery && item?.media_type === 'video' ? 'vídeo' : 'imagem';
      if (!await confirmAction({ title: `Remover este ${kind}?`, message: `O ${kind} será removido deste produto. Esta ação não poderá ser desfeita.`, confirmLabel: 'Remover', tone: 'danger' })) return;
      const { error: deleteError } = await db.from(table).delete().eq('id', button.dataset.mediaDelete);
      if (deleteError) return toast(explain(deleteError), 'error');
      const storedPaths = [item?.storage_path, item?.poster_storage_path].filter(Boolean);
      if (storedPaths.length && /\/storage\/v1\/object\//.test(item.image_url || '')) await db.storage.from(bucket).remove(storedPaths);
      if (productGallery && item?.is_cover) {
        const { data: next } = await db.from(table).select('id').eq(foreignKey, parentId).eq('media_type', 'image').neq('image_role', 'dimensions').order('sort_order').limit(1).maybeSingle();
        if (next) await db.from(table).update({ is_cover: true }).eq('id', next.id);
      }
      notifyStorefront(table); toast(`${kind.charAt(0).toUpperCase() + kind.slice(1)} removido.`); await loadGallery(parentId, table, foreignKey);
    }));
  }
  const imageUploadRules = {
    products: { maxDimension: 1800, quality: .84 },
    categories: { maxDimension: 1400, quality: .84 },
    banners: { maxDimension: 1920, quality: .86 },
    environments: { maxDimension: 1400, quality: .84 },
    inspirations: { maxDimension: 1800, quality: .84 },
    brands: { maxDimension: 1200, quality: .88 },
    site: { maxDimension: 1920, quality: .86 }
  };
  const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const allowedVideoTypes = new Set(['video/mp4', 'video/webm']);
  const maxImageBytes = 8 * 1024 * 1024;
  const maxVideoBytes = 50 * 1024 * 1024;
  async function optimizeImage(file, bucket) {
    const rules = imageUploadRules[bucket] || imageUploadRules.site;
    if (!allowedImageTypes.has(file.type)) throw new Error('Formato inválido. Envie uma imagem JPG, PNG ou WebP.');
    if (file.size > maxImageBytes) throw new Error('A imagem deve ter no máximo 8 MB.');
    let bitmap;
    try { bitmap = await createImageBitmap(file); }
    catch { throw new Error('Não foi possível processar esta imagem. Escolha outro arquivo.'); }
    const largestSide = Math.max(bitmap.width, bitmap.height);
    const scale = Math.min(1, rules.maxDimension / largestSide);
    if (scale === 1 && file.size <= 900 * 1024 && file.type === 'image/webp') { bitmap.close?.(); return file; }
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d', { alpha: true });
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', rules.quality));
    if (!blob) throw new Error('Não foi possível otimizar esta imagem.');
    const name = `${file.name.replace(/\.[^.]+$/, '') || 'imagem'}.webp`;
    return new File([blob], name, { type: 'image/webp', lastModified: file.lastModified });
  }
  function storageReference(url) {
    if (!url) return null;
    try {
      const parsed = new URL(url, location.href);
      const marker = '/storage/v1/object/public/';
      const index = parsed.pathname.indexOf(marker);
      if (index < 0) return null;
      const [bucket, ...parts] = parsed.pathname.slice(index + marker.length).split('/');
      if (!bucket || !parts.length) return null;
      return { bucket: decodeURIComponent(bucket), path: parts.map(decodeURIComponent).join('/') };
    } catch { return null; }
  }
  async function removeStoredUrl(url, expectedBucket = '') {
    const reference = storageReference(url);
    if (!reference || (expectedBucket && reference.bucket !== expectedBucket)) return;
    const { error } = await db.storage.from(reference.bucket).remove([reference.path]);
    if (error) console.warn('Não foi possível remover a imagem substituída do Storage.', error);
  }
  async function removeUnusedBannerImage(url) {
    if (!storageReference(url)) return;
    const [banners, promotions] = await Promise.all([db.from('banners').select('image_desktop_url,image_mobile_url,video_desktop_url,video_mobile_url,poster_url'), db.from('promotions').select('banner_url')]);
    if (banners.error || promotions.error) return console.warn('Não foi possível verificar referências da imagem; o arquivo foi mantido por segurança.', banners.error || promotions.error);
    const usedByBanner = (banners.data || []).some(item => ['image_desktop_url','image_mobile_url','video_desktop_url','video_mobile_url','poster_url'].some(key => item[key] === url));
    const usedByPromotion = (promotions.data || []).some(item => item.banner_url === url);
    if (!usedByBanner && !usedByPromotion) await removeStoredUrl(url, 'banners');
  }
  async function upload(bucket, file, folder = '') {
    const optimized = await optimizeImage(file, bucket);
    const extension = 'webp';
    const path = `${folder ? folder + '/' : ''}${crypto.randomUUID()}.${extension}`;
    const { error } = await db.storage.from(bucket).upload(path, optimized, { cacheControl: '31536000', contentType: optimized.type, upsert: false });
    if (error) throw error;
    return { url: db.storage.from(bucket).getPublicUrl(path).data.publicUrl, path, bucket };
  }
  async function uploadBannerVideo(file, folder = '') {
    if (!allowedVideoTypes.has(file.type)) throw new Error('Formato inválido. Envie um vídeo MP4 ou WebM.');
    if (file.size > maxVideoBytes) throw new Error('O vídeo selecionado ultrapassa o tamanho máximo permitido de 50 MB.');
    const extension = file.type === 'video/webm' ? 'webm' : 'mp4';
    const path = `${folder ? folder + '/videos/' : 'videos/'}${crypto.randomUUID()}.${extension}`;
    const { error } = await db.storage.from('banners').upload(path, file, { cacheControl: '31536000', contentType: file.type, upsert: false });
    if (error) throw error;
    return { url: db.storage.from('banners').getPublicUrl(path).data.publicUrl, path, bucket: 'banners' };
  }
  async function createVideoPoster(file) {
    const source = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = source;
    try {
      await new Promise((resolve, reject) => {
        video.onloadedmetadata = resolve;
        video.onerror = () => reject(new Error('poster'));
      });
      if (Number.isFinite(video.duration) && video.duration > .1) {
        video.currentTime = Math.min(.25, video.duration / 2);
        await new Promise((resolve, reject) => {
          video.onseeked = resolve;
          video.onerror = () => reject(new Error('poster'));
        });
      }
      const largest = Math.max(video.videoWidth, video.videoHeight);
      if (!largest) return null;
      const scale = Math.min(1, 960 / largest);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', .82));
      return blob ? new File([blob], 'poster.webp', { type: 'image/webp' }) : null;
    } finally {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(source);
    }
  }
  async function uploadProductVideo(file, folder) {
    if (!allowedVideoTypes.has(file.type)) throw new Error('Formato inválido. Envie um vídeo MP4 ou WebM.');
    if (file.size > maxVideoBytes) throw new Error('O vídeo selecionado ultrapassa o tamanho máximo permitido de 50 MB.');
    const extension = file.type === 'video/webm' ? 'webm' : 'mp4';
    const path = `${folder}/videos/${crypto.randomUUID()}.${extension}`;
    const { error } = await db.storage.from('products').upload(path, file, { cacheControl: '31536000', contentType: file.type, upsert: false });
    if (error) throw error;
    let poster = null;
    try {
      const posterFile = await createVideoPoster(file);
      if (posterFile) poster = await upload('products', posterFile, `${folder}/posters`);
    } catch (posterError) { console.warn('Não foi possível gerar o poster do vídeo.', posterError); }
    return { url: db.storage.from('products').getPublicUrl(path).data.publicUrl, path, bucket: 'products', posterUrl: poster?.url || null, posterPath: poster?.path || null };
  }
  function formValues(fields, form) {
    const values = {};
    fields.forEach(([key, , type]) => {
      if (type === 'materials') { values[key] = productMaterialValueFromForm(form); return; }
      if (type === 'productcharacteristics') {
        values.mirror_feature = form.elements.mirror_feature?.value || null;
        values.ribbed_feature = form.elements.ribbed_feature?.value || null;
        return;
      }
      const input = form.elements[key];
      if (!input || ['file', 'multifile', 'productmedia'].includes(type)) return;
      if (type === 'checkbox') values[key] = input.checked;
      else if (type === 'number') values[key] = input.value === '' ? null : Number(input.value);
      else if (type === 'datetime-local') values[key] = input.value ? new Date(input.value).toISOString() : null;
      else if (type === 'relation') values[key] = input.value || null;
      else values[key] = input.value.trim();
    });
    return values;
  }
  async function saveGallery(parentId, input, view, options = {}) {
    const files = options.files ? [...options.files] : [...(input?.files || [])];
    if (!files.length) return;
    const product = view === 'products';
    const table = product ? 'product_images' : 'inspiration_images';
    const foreignKey = product ? 'product_id' : 'inspiration_id';
    const bucket = product ? 'products' : 'inspirations';
    let countQuery = db.from(table).select('id', { count: 'exact', head: true }).eq(foreignKey, parentId);
    if (product) countQuery = countQuery.neq('image_role', 'dimensions');
    const { count: total, error: countError } = await countQuery;
    if (countError) throw countError;
    const max = product ? 10 : 4;
    if ((total || 0) + files.length > max) throw new Error(`Envie no máximo ${max} ${product ? 'mídias' : 'fotos'}.`);
    const created = [];
    let previousCoverId = null;
    if (product) {
      const { data: previousCover, error: previousCoverError } = await db.from(table).select('id').eq(foreignKey, parentId).eq('is_cover', true).limit(1).maybeSingle();
      if (previousCoverError) throw previousCoverError;
      previousCoverId = previousCover?.id || null;
    }
    const coverFile = product && !previousCoverId ? (options.coverFile || files.find(file => allowedImageTypes.has(file.type)) || null) : options.coverFile;
    try {
      for (let index = 0; index < files.length; index++) {
        const file = files[index];
        const mediaType = product && allowedVideoTypes.has(file.type) ? 'video' : 'image';
        const saved = mediaType === 'video' ? await uploadProductVideo(file, parentId) : await upload(bucket, file, parentId);
        const row = { [foreignKey]: parentId, image_url: saved.url, storage_path: saved.path, sort_order: (total || 0) + index };
        if (product) Object.assign(row, { media_type: mediaType, poster_url: saved.posterUrl || null, poster_storage_path: saved.posterPath || null, is_cover: false, image_role: 'gallery', color_id: options.colorId || null });
        const { data, error } = await db.from(table).insert(row).select('id').single();
        if (error) { await db.storage.from(bucket).remove([saved.path, saved.posterPath].filter(Boolean)); throw error; }
        created.push({ id: data.id, path: saved.path, posterPath: saved.posterPath || null, file, mediaType });
      }
      if (product && coverFile) {
        const target = created.find(item => item.file === coverFile && item.mediaType === 'image');
        if (target) {
          const { error: clearCoverError } = await db.from(table).update({ is_cover: false }).eq(foreignKey, parentId);
          if (clearCoverError) throw clearCoverError;
          const { error: newCoverError } = await db.from(table).update({ is_cover: true }).eq('id', target.id);
          if (newCoverError) {
            if (previousCoverId) await db.from(table).update({ is_cover: true }).eq('id', previousCoverId);
            throw newCoverError;
          }
        }
      }
      return created;
    } catch (error) {
      for (const item of created.reverse()) {
        await db.from(table).delete().eq('id', item.id);
        await db.storage.from(bucket).remove([item.path, item.posterPath].filter(Boolean));
      }
      throw error;
    }
  }
  async function saveGeneric(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!editorState || !form?.reportValidity()) return;
    const { view, config, record } = editorState;
    const button = $('#saveEditor');
    button.disabled = true;
    button.textContent = 'Salvando…';
    const uploadedFiles = [];
    let persisted = false;
    let createdRecordId = null;
    let completed = false;
    try {
      const values = formValues(config.fields, form);
      if (view === 'category-types' && record && String(values.category_id) !== String(record.category_id)) {
        const linked = await db.from('products').select('id', { count: 'exact', head: true }).eq('type_id', record.id);
        if (linked.error) throw linked.error;
        const assigned = await db.from('product_category_types').select('product_id', { count: 'exact', head: true }).eq('category_type_id', record.id);
        if (assigned.error) throw assigned.error;
        if (linked.count || assigned.count) throw new Error('Reatribua os produtos antes de mover este tipo para outra subcategoria.');
      }
      if (view === 'environments' && !values.icon_key) values.icon_key = CategoryIcons.keyFor(values.name);
      if (view === 'category-types' && !values.icon_key) values.icon_key = null;
      if (view === 'sections') {
        try { values.content = values.content_text ? JSON.parse(values.content_text) : {}; }
        catch { throw new Error('O conteúdo JSON da seção não é válido.'); }
        delete values.content_text;
      }
      for (const [key, , type] of config.fields) {
        const file = type === 'file' ? form.elements[key]?.files?.[0] : null;
        if (file) {
          const saved = await upload(config.bucket, file, view);
          uploadedFiles.push({ key, ...saved });
          values[key] = saved.url;
        }
      }
      const result = record
        ? await db.from(config.table).update(values).eq('id', record.id).select().single()
        : await db.from(config.table).insert(values).select().single();
      if (result.error) throw result.error;
      persisted = true;
      if (!record) createdRecordId = result.data.id;
      for (const saved of uploadedFiles) {
        const previousUrl = record?.[saved.key];
        if (previousUrl && previousUrl !== saved.url) await removeStoredUrl(previousUrl, config.bucket);
      }
      await saveProductLinks(view, result.data.id, form);
      if (config.fields.some(field => field[2] === 'multifile')) await saveGallery(result.data.id, form.elements.gallery, view);
      completed = true;
      $('#editorDialog').close();
      notifyStorefront(config.table);
      toast(`${config.singular} salvo com sucesso.`);
      render(view);
    } catch (error) {
      if (createdRecordId && !completed) {
        const { error: rollbackError } = await db.from(config.table).delete().eq('id', createdRecordId);
        if (!rollbackError) await Promise.all(uploadedFiles.map(saved => db.storage.from(saved.bucket).remove([saved.path])));
      } else if (!persisted) await Promise.all(uploadedFiles.map(saved => db.storage.from(saved.bucket).remove([saved.path])));
      toast(view === 'environments' && /icon_key/i.test(error.message || '') ? 'Execute a migration 20260925_category_icon_keys.sql no Supabase antes de salvar os ícones.' : explain(error));
    }
    finally { button.disabled = false; button.textContent = 'Salvar alterações'; }
  }
  async function normalizeCategoryPosition(categoryId, position, environmentId) {
    const { data, error } = await db.from('categories').select('id,sort_order,created_at,environment_id').eq('environment_id', environmentId).order('sort_order').order('created_at');
    if (error) throw error;
    const ordered = (data || []).filter(item => String(item.id) !== String(categoryId));
    ordered.splice(Math.max(0, Math.min(ordered.length, Number(position || 1) - 1)), 0, { id: categoryId });
    const updates = await Promise.all(ordered.map((item, index) => db.from('categories').update({ sort_order: (index + 1) * 10 }).eq('id', item.id)));
    const updateError = updates.find(result => result.error)?.error;
    if (updateError) throw updateError;
  }
  async function deleteCategorySafely(record) {
    if (!record || !canWrite()) { toast('Seu perfil possui acesso somente para consulta.', 'error'); return false; }
    const { count: productCount, error: countError } = await db.from('products').select('id', { count: 'exact', head: true }).eq('category_id', record.id);
    if (countError) { toast(explain(countError), 'error'); return false; }
    if (productCount) {
      toast(`A categoria “${record.name}” possui ${productCount} produto${productCount === 1 ? '' : 's'}. Reatribua os produtos antes de excluí-la.`, 'error');
      return false;
    }
    if (!await confirmAction({ title: 'Excluir esta categoria?', message: `“${record.name}” não possui produtos vinculados e será excluída permanentemente.`, confirmLabel: 'Excluir', tone: 'danger' })) return false;
    const { error } = await db.from('categories').delete().eq('id', record.id);
    if (error) { toast(explain(error), 'error'); return false; }
    await removeStoredUrl(record.image_url, 'categories');
    notifyStorefront('categories');
    toast('Categoria excluída com sucesso.');
    return true;
  }
  async function saveCategory(event) {
    event.preventDefault();
    if (!editorState || !event.currentTarget.reportValidity()) return;
    const { record, saveMode } = editorState;
    const button = $('#saveEditor');
    const draftButton = $('#saveDraftCategory');
    button.disabled = true;
    draftButton.disabled = true;
    button.textContent = editorState.simpleCreate ? 'Salvando…' : saveMode === 'draft' ? 'Salvando rascunho…' : 'Publicando…';
    let uploadedImage = null;
    let persisted = false;
    let createdCategoryId = null;
    let completed = false;
    try {
      const form = event.currentTarget;
      if (editorState.simpleCreate && form.elements.visual_selected?.value !== 'true') {
        throw new Error('Escolha uma imagem ou ícone antes de salvar.');
      }
      const environmentId = form.elements.environment_id.value;
      const environmentName = form.elements.environment_id.selectedOptions?.[0]?.textContent
        || editorState.environments?.find(item => String(item.id) === String(environmentId))?.name
        || editorState.selectedEnvironmentName
        || '';
      const activeInput = form.elements.active;
      const values = {
        environment_id: environmentId,
        name: form.elements.name.value.trim(),
        slug: slugify(form.elements.slug.value || form.elements.name.value),
        description: form.elements.description.value.trim() || null,
        search_keywords: form.elements.search_keywords?.value.trim() || null,
        icon_key: form.elements.icon_key?.value || CategoryIcons.keyFor(form.elements.name.value, environmentName),
        active: saveMode === 'draft' ? false : (activeInput.type === 'checkbox' ? activeInput.checked : activeInput.value === 'true'),
        show_on_homepage: form.elements.show_on_homepage?.checked ?? true,
        show_in_menu: form.elements.show_in_menu?.checked ?? true
      };
      const file = form.elements.image_url?.files?.[0];
      if (file) { uploadedImage = await upload('categories', file, 'categories'); values.image_url = uploadedImage.url; }
      else if (editorState.simpleCreate && form.elements.preset_image_url?.value) values.image_url = form.elements.preset_image_url.value;
      else if (editorState.removeImage) values.image_url = null;
      const result = record
        ? await db.from('categories').update(values).eq('id', record.id).select().single()
        : await db.from('categories').insert(values).select().single();
      if (result.error) {
        if (result.error.code === '42703' && /icon_key/i.test(result.error.message || '')) throw new Error('Execute a migration 20260925_category_icon_keys.sql no Supabase antes de salvar os ícones.');
        if (result.error.code === '42703' || /show_on_homepage|show_in_menu/i.test(result.error.message || '')) throw new Error('Execute a migration 20260920_category_visibility_options.sql no Supabase antes de salvar.');
        throw result.error;
      }
      persisted = true;
      if (!record) createdCategoryId = result.data.id;
      if ((uploadedImage || editorState.removeImage) && record?.image_url && record.image_url !== values.image_url) await removeStoredUrl(record.image_url, 'categories');
      await normalizeCategoryPosition(result.data.id, form.elements.position_index.value, values.environment_id);
      completed = true;
      notifyStorefront('categories');
      $('#editorDialog').close();
      toast(saveMode === 'draft' ? 'Subcategoria salva como rascunho.' : values.active ? 'Subcategoria salva e publicada no site.' : 'Subcategoria salva como inativa.');
      render('categories');
    } catch (error) {
      if (createdCategoryId && !completed) {
        const { error: rollbackError } = await db.from('categories').delete().eq('id', createdCategoryId);
        if (!rollbackError && uploadedImage) await db.storage.from(uploadedImage.bucket).remove([uploadedImage.path]);
      } else if (uploadedImage && !persisted) await db.storage.from(uploadedImage.bucket).remove([uploadedImage.path]);
      toast(explain(error));
    }
    finally {
      if (editorState) editorState.saveMode = 'publish';
      button.disabled = false;
      draftButton.disabled = false;
      button.textContent = editorState?.view === 'categories' ? 'Salvar e publicar' : 'Salvar alterações';
    }
  }
  function categoryRow(row, productCount) {
    const countLabel = `${productCount} produto${productCount === 1 ? '' : 's'}`;
    const actions = ActionMenu({
      id: `category-${row.id}`,
      label: row.name,
      primary: { label: 'Editar', icon: 'edit', attributes: { 'data-category-edit': row.id } },
      actions: [
        { label: 'Visualizar', icon: 'view', attributes: { 'data-category-view': row.id } },
        { label: 'Editar', icon: 'edit', attributes: { 'data-category-edit': row.id } },
        { label: 'Duplicar', icon: 'copy', attributes: { 'data-category-duplicate': row.id } },
        { label: row.active ? 'Desativar' : 'Ativar', icon: row.active ? 'pause' : 'play', attributes: { 'data-category-toggle': row.id } },
        { separator: true },
        { label: 'Excluir', icon: 'trash', danger: true, attributes: { 'data-category-delete': row.id } }
      ]
    });
    return `<tr data-category-id="${row.id}" data-environment-id="${esc(row.environment_id || '')}" data-name="${esc(row.name.toLowerCase())}" data-active="${row.active}" data-order="${Number(row.sort_order || 0)}">
      <td class="category-drag-cell"><span class="category-drag" draggable="${canWrite()}" title="Arraste para reordenar" aria-label="Reordenar ${esc(row.name)}">⠿</span></td>
      <td><div class="category-identity"><span class="category-thumb-placeholder" aria-hidden="true">${CategoryIcons.icon(row.icon_key||row.name,{environment:row.environments?.name,size:32})}</span><span><b>${esc(row.name)}</b><small>${countLabel}</small></span></div></td>
      <td><span class="product-category-chip">${esc(row.environments?.name || 'Sem ambiente')}</span></td>
      <td class="category-slug">${esc(row.slug)}</td>
      <td>${Number(row.sort_order || 0)}</td>
      <td><span class="badge ${row.active ? '' : 'off'}"><i aria-hidden="true"></i>${row.active ? 'Ativo' : 'Inativo'}</span></td>
      <td class="category-actions action-cell">${actions}</td>
    </tr>`;
  }
  async function renderCategories(revision) {
    const [categoryResult, productResult] = await Promise.all([
      db.from('categories').select('*,environments(name)').order('sort_order').order('created_at', { ascending: false }),
      db.from('products').select('category_id').is('deleted_at', null)
    ]);
    if (categoryResult.error) throw categoryResult.error;
    if (productResult.error) throw productResult.error;
    if (revision !== viewRevision) return;
    const rows = categoryResult.data || [];
    const productCounts = (productResult.data || []).reduce((counts, product) => {
      if (product.category_id) counts.set(product.category_id, (counts.get(product.category_id) || 0) + 1);
      return counts;
    }, new Map());
    const active = rows.filter(row => row.active).length;
    const inactive = rows.length - active;
    $('#content').innerHTML = `<div class="category-metrics">
      <article class="category-metric total"><span class="metric-icon" aria-hidden="true">▱</span><div><b>${rows.length}</b><small>Total de subcategorias</small></div></article>
      <article class="category-metric active"><span class="metric-icon" aria-hidden="true">✓</span><div><b>${active}</b><small>Subcategorias ativas</small></div></article>
      <article class="category-metric inactive"><span class="metric-icon" aria-hidden="true">−</span><div><b>${inactive}</b><small>Subcategorias inativas</small></div></article>
    </div>
    <div class="category-toolbar card"><label class="category-search"><span aria-hidden="true">⌕</span><input id="searchList" type="search" placeholder="Pesquisar subcategoria ou ambiente..."></label><label class="inline-filter"><span>Ambiente:</span><select id="categoryEnvironment"><option value="">Todos</option>${[...new Map(rows.filter(row=>row.environment_id).map(row=>[row.environment_id,row.environments?.name||'Sem ambiente'])).entries()].map(([id,name])=>`<option value="${id}">${esc(name)}</option>`).join('')}</select></label><label class="inline-filter"><span>Status:</span><select id="categoryStatus"><option value="">Todas</option><option value="true">Ativas</option><option value="false">Inativas</option></select></label><label class="inline-filter"><span>Ordenar por:</span><select id="categorySort"><option value="order">Posição no ambiente</option><option value="name">Nome (A–Z)</option><option value="order-desc">Posição inversa</option></select></label><div class="category-view-toggle" role="group" aria-label="Modo de visualização"><button type="button" data-category-view-mode="list" aria-label="Visualização em lista">☷</button><button class="is-active" type="button" data-category-view-mode="grid" aria-label="Visualização em grade">▦</button></div></div>
    <div class="card table-wrap category-table-card grid-mode" id="categoryTableCard">${rows.length ? `<table class="data-table category-table"><thead><tr><th>#</th><th>Subcategoria</th><th>Ambiente</th><th>Identificação</th><th>Posição</th><th>Status</th><th>Ações</th></tr></thead><tbody>${rows.map(row => categoryRow(row, productCounts.get(row.id) || 0)).join('')}</tbody></table>` : '<div class="empty"><h2>Nenhuma subcategoria cadastrada</h2><p>Comece adicionando a primeira subcategoria.</p></div>'}</div>
    <div id="categoryFilterEmpty" class="card empty admin-empty" hidden><span class="admin-empty-icon" aria-hidden="true">⌕</span><h2>Nenhuma subcategoria encontrada</h2><p>Tente ajustar a busca ou os filtros.</p></div>
    <div class="category-pagination card" ${rows.length ? "" : "hidden"}><span id="categoryCount">Mostrando ${Math.min(rows.length, 20)} de ${rows.length} subcategorias</span><div><button id="categoryPrev" type="button" aria-label="Página anterior">‹</button><span id="categoryPage" aria-live="polite">Página 1</span><button id="categoryNext" type="button" aria-label="Próxima página">›</button><select id="categoryPageSize" aria-label="Itens por página"><option value="20">20 por página</option><option value="40">40 por página</option><option value="80">80 por página</option></select></div></div>`;
    const pageAction = $('#pageAction');
    pageAction.hidden = false;
    pageAction.textContent = '+  Nova categoria';
    pageAction.onclick = () => openEditor('categories');

    const rowFor = id => rows.find(row => String(row.id) === String(id));
    $$('[data-category-edit], [data-category-view]').forEach(button => button.onclick = () => openEditor('categories', rowFor(button.dataset.categoryEdit || button.dataset.categoryView)));
    $$('[data-category-toggle]').forEach(button => button.onclick = () => runAction(button, async () => {
      if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
      const record = rowFor(button.dataset.categoryToggle);
      const verb = record.active ? 'desativar' : 'ativar';
      if (!await confirmAction({ title: `${record.active ? 'Desativar' : 'Ativar'} esta categoria?`, message: `A categoria “${record.name}” será ${verb === 'desativar' ? 'ocultada da loja' : 'publicada novamente na loja'}.`, confirmLabel: record.active ? 'Desativar' : 'Ativar' })) return;
      const { error } = await db.from('categories').update({ active: !record.active }).eq('id', record.id);
      if (error) return toast(explain(error), 'error');
      notifyStorefront('categories'); toast(record.active ? 'Categoria desativada.' : 'Categoria ativada.'); render('categories');
    }));
    $$('[data-category-duplicate]').forEach(button => button.onclick = () => runAction(button, async () => {
      if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
      const record = rowFor(button.dataset.categoryDuplicate);
      const copy = { environment_id: record.environment_id, name: `${record.name} — cópia`, slug: `${record.slug}-copia-${Date.now().toString().slice(-6)}`, description: record.description, search_keywords: record.search_keywords, icon_key: record.icon_key||CategoryIcons.keyFor(record.name, record.environments?.name), image_url: record.image_url, sort_order: Number(record.sort_order || 0) + 1, active: false, show_on_homepage: record.show_on_homepage !== false, show_in_menu: record.show_in_menu !== false };
      const { error } = await db.from('categories').insert(copy);
      if (error) return toast(explain(error), 'error');
      notifyStorefront('categories'); toast('Subcategoria duplicada como inativa.'); render('categories');
    }));
    $$('[data-category-delete]').forEach(button => button.onclick = () => runAction(button, async () => {
      const record = rowFor(button.dataset.categoryDelete);
      if (await deleteCategorySafely(record)) render('categories');
    }));

    let categoryPage = 1;
    const applyCategoryFilters = (resetPage = false) => {
      if (resetPage) categoryPage = 1;
      const term = $('#searchList').value.trim().toLowerCase();
      const environmentId = $('#categoryEnvironment').value;
      const status = $('#categoryStatus').value;
      const sort = $('#categorySort').value;
      const pageSize = Number($('#categoryPageSize').value);
      const body = $('.category-table tbody');
      if (!body) return;
      const elements = $$('tr', body).sort((left, right) => {
        if (sort === 'name') return left.dataset.name.localeCompare(right.dataset.name, 'pt-BR');
        const direction = sort === 'order-desc' ? -1 : 1;
        return (Number(left.dataset.order) - Number(right.dataset.order)) * direction;
      });
      elements.forEach(row => body.append(row));
      const matches = elements.filter(row => (!term || row.textContent.toLowerCase().includes(term)) && (!environmentId || row.dataset.environmentId === environmentId) && (!status || row.dataset.active === status));
      const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
      categoryPage = Math.min(categoryPage, pageCount);
      const start = (categoryPage - 1) * pageSize;
      const visible = new Set(matches.slice(start, start + pageSize));
      elements.forEach(row => { row.hidden = !visible.has(row); });
      $('#categoryCount').textContent = matches.length ? `Mostrando ${start + 1}–${Math.min(start + pageSize, matches.length)} de ${matches.length} subcategorias` : 'Nenhuma subcategoria encontrada';
      $('#categoryFilterEmpty').hidden = matches.length > 0;
      $('#categoryPage').textContent = `Página ${categoryPage} de ${pageCount}`;
      $('#categoryPrev').disabled = categoryPage <= 1;
      $('#categoryNext').disabled = categoryPage >= pageCount;
    };
    for (const id of ['searchList', 'categoryEnvironment', 'categoryStatus', 'categorySort', 'categoryPageSize']) {
      $(`#${id}`).addEventListener(id === 'searchList' ? 'input' : 'change', () => applyCategoryFilters(true));
    }
    $('#categoryPrev').onclick = () => { categoryPage--; applyCategoryFilters(); };
    $('#categoryNext').onclick = () => { categoryPage++; applyCategoryFilters(); };
    applyCategoryFilters();
    $$('[data-category-view-mode]').forEach(button => button.onclick = () => {
      $$('[data-category-view-mode]').forEach(item => item.classList.toggle('is-active', item === button));
      $('#categoryTableCard').classList.toggle('grid-mode', button.dataset.categoryViewMode === 'grid');
    });

    $$('.category-drag').forEach(handle => handle.addEventListener('dragstart', event => {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', handle.closest('tr').dataset.categoryId);
    }));
    $$('.category-drag').forEach(handle => handle.addEventListener('dragend', () => $$('.category-table tbody tr').forEach(row => row.classList.remove('drag-over'))));
    $$('.category-table tbody tr').forEach(target => {
      target.addEventListener('dragover', event => { if (canWrite()) { event.preventDefault(); target.classList.add('drag-over'); } });
      target.addEventListener('dragleave', event => { if (!target.contains(event.relatedTarget)) target.classList.remove('drag-over'); });
      target.addEventListener('drop', async event => {
        event.preventDefault();
        target.classList.remove('drag-over');
        const sourceId = event.dataTransfer.getData('text/plain');
        const targetId = target.dataset.categoryId;
        if (!sourceId || sourceId === targetId) return;
        const source = rowFor(sourceId);
        const destination = rowFor(targetId);
        if (String(source.environment_id) !== String(destination.environment_id)) return toast('Para mover uma subcategoria para outro ambiente, use a edição.', 'error');
        const results = await Promise.all([
          db.from('categories').update({ sort_order: destination.sort_order }).eq('id', source.id),
          db.from('categories').update({ sort_order: source.sort_order }).eq('id', destination.id)
        ]);
        const error = results.find(result => result.error)?.error;
        if (error) return toast(explain(error));
        notifyStorefront('categories'); toast('Ordem das subcategorias atualizada.'); render('categories');
      });
    });
  }
  const defaultHomeHeroSlides = [
    { internal_title: 'Sala de estar', image_desktop_url: 'assets/editorial-room-clean.png?v=caption-removed-1' },
    { internal_title: 'Sala de jantar', image_desktop_url: 'https://images.unsplash.com/photo-1618220179428-22790b461013?auto=format&fit=crop&w=1600&q=82' },
    { internal_title: 'Cozinha', image_desktop_url: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1600&q=82' },
    { internal_title: 'Quarto', image_desktop_url: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1600&q=82' },
    { internal_title: 'Ambiente completo', image_desktop_url: 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1600&q=82' }
  ].map((item, index) => ({ ...item, id: `default-${index + 1}`, title: 'Sua casa com mais conforto e economia.', subtitle: 'Móveis para combinar com a sua casa, seu estilo e seu bolso.', button_text: 'Explorar produtos', button_url: '#catalogo', media_type: 'image', active: true, sort_order: (index + 1) * 10, isDefaultHomeSlide: true }));
  const homeDestinationChoices = [
    ['offers', 'Ofertas'], ['catalog', 'Catálogo'], ['sala', 'Sala'], ['quarto', 'Quarto'],
    ['cozinha', 'Cozinha'], ['escritorio', 'Escritório'], ['infantil', 'Infantil'], ['eletros', 'Eletros'],
    ['product', 'Produto específico'], ['whatsapp', 'WhatsApp'], ['custom', 'Link personalizado']
  ];
  const homeDestinationUrls = {
    offers: '#ofertas', catalog: '#catalogo', sala: '?environment=sala', quarto: '?environment=quarto',
    cozinha: '?environment=cozinha', escritorio: '?environment=escritorio', infantil: '?environment=infantil',
    eletros: '?environment=eletros', whatsapp: 'whatsapp'
  };
  function homeDestinationFromUrl(url = '') {
    const value = String(url || '').trim();
    const fixed = Object.entries(homeDestinationUrls).find(([, target]) => target === value);
    if (fixed) return { key: fixed[0], target: '' };
    const product = value.match(/[?&]product=([^&#]+)/);
    if (product) return { key: 'product', target: decodeURIComponent(product[1]) };
    return { key: 'custom', target: value };
  }
  function homeDestinationOptions(selected) {
    return homeDestinationChoices.map(([value, label]) => `<option value="${value}" ${selected === value ? 'selected' : ''}>${label}</option>`).join('');
  }
  function homeDestinationUrl(form) {
    const key = form.elements.home_destination.value;
    if (key === 'product') return form.elements.home_product_id.value ? `?product=${encodeURIComponent(form.elements.home_product_id.value)}` : '';
    if (key === 'custom') return form.elements.home_custom_url.value.trim();
    return homeDestinationUrls[key] || '#catalogo';
  }
  function bindHomeDestination(root = $('#editorFields')) {
    const select = $('[name="home_destination"]', root);
    const productWrap = $('[data-home-product-destination]', root);
    const customWrap = $('[data-home-custom-destination]', root);
    if (!select) return;
    const sync = () => {
      if (productWrap) productWrap.hidden = select.value !== 'product';
      if (customWrap) customWrap.hidden = select.value !== 'custom';
    };
    select.onchange = sync;
    sync();
  }
  function homePreviewMedia(row = {}) {
    return row.media_type === 'video' ? row.poster_url || row.image_desktop_url || '' : row.image_desktop_url || row.image_mobile_url || '';
  }
  function bindVisualHomeFile(inputName, boxId, stateKey, kind = 'image') {
    const input = $(`[name="${inputName}"]`);
    const box = $(`#${boxId}`);
    if (!input || !box) return;
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      editorState.previewObjectUrls ||= [];
      editorState.previewObjectUrls.push(url);
      editorState[stateKey] = url;
      box.innerHTML = kind === 'video'
        ? `<video src="${esc(url)}" muted playsinline autoplay loop></video>`
        : `<img src="${esc(url)}" alt="Prévia do arquivo selecionado">`;
      syncBannerPreview();
    };
  }
  async function openVisualHomeSlideEditor(record = null, position = 'home_hero') {
    if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.');
    resetEditorChrome();
    const productResult = await db.from('products').select('id,name,sku').is('deleted_at', null).eq('active', true).order('name');
    if (productResult.error) return toast(explain(productResult.error));
    const products = productResult.data || [];
    const isHero = position === 'home_hero';
    const destination = homeDestinationFromUrl(record?.button_url);
    editorState = {
      view: 'home-slide', record, homePosition: position, products,
      bannerPreviewMode: 'desktop', previewObjectUrls: [],
      desktopPreviewUrl: record?.image_desktop_url || '', mobilePreviewUrl: record?.image_mobile_url || '',
      desktopVideoPreviewUrl: record?.video_desktop_url || '', mobileVideoPreviewUrl: record?.video_mobile_url || '',
      posterPreviewUrl: record?.poster_url || ''
    };
    $('#editorDialog').classList.add('banner-editor-dialog', 'visual-home-dialog');
    $('#dialogEyebrow').textContent = record ? 'EDITANDO NA HOME' : 'NOVO SLIDE';
    $('#dialogTitle').textContent = isHero ? (record ? 'Editar slide do carrossel' : 'Adicionar slide ao carrossel') : 'Editar destaque da Home';
    $('#saveEditor').textContent = 'Salvar na Home';
    $('#editorFields').innerHTML = `<div class="visual-home-editor-layout">
      <div class="visual-home-editor-fields">
        <section class="visual-home-form-card"><h3>${isHero ? 'Slide do carrossel' : 'Destaque da Home'}</h3><p>Altere somente o que o cliente verá na página inicial.</p>
          <label>Nome para identificar no painel<input name="internal_title" type="text" value="${esc(record?.internal_title || record?.title || '')}" placeholder="Ex.: Sala de estar"></label>
          <label>Escolha o formato<select name="media_type"><option value="image" ${record?.media_type !== 'video' ? 'selected' : ''}>Usar foto</option><option value="video" ${record?.media_type === 'video' ? 'selected' : ''}>Usar vídeo</option></select></label>
          <div class="visual-home-upload-grid" data-home-image-fields>
            <label><b>Foto para computador</b><span class="visual-home-upload" id="visualDesktopImage">${record?.image_desktop_url ? `<img src="${esc(record.image_desktop_url)}" alt="Foto atual">` : '<i>＋</i><strong>Trocar foto</strong>'}</span><input name="image_desktop_url" type="file" accept="image/jpeg,image/png,image/webp"><small>Recomendado: 1600 × 650 px · JPG, JPEG, PNG ou WEBP</small></label>
            <label><b>Foto para celular</b><span class="visual-home-upload" id="visualMobileImage">${record?.image_mobile_url ? `<img src="${esc(record.image_mobile_url)}" alt="Foto mobile atual">` : '<i>＋</i><strong>Adicionar foto opcional</strong>'}</span><input name="image_mobile_url" type="file" accept="image/jpeg,image/png,image/webp"><small>Opcional. Se ficar vazio, a foto do computador será usada.</small></label>
          </div>
          <div class="visual-home-upload-grid" data-home-video-fields hidden>
            <label><b>Vídeo para computador</b><span class="visual-home-upload" id="visualDesktopVideo">${record?.video_desktop_url ? `<video src="${esc(record.video_desktop_url)}" poster="${esc(record.poster_url || '')}" muted playsinline></video>` : '<i>▶</i><strong>Escolher vídeo</strong>'}</span><input name="video_desktop_url" type="file" accept="video/mp4,video/webm"><small>MP4 ou WEBM · horizontal, curto e otimizado · até 50 MB</small></label>
            <label><b>Vídeo para celular</b><span class="visual-home-upload" id="visualMobileVideo">${record?.video_mobile_url ? `<video src="${esc(record.video_mobile_url)}" poster="${esc(record.poster_url || '')}" muted playsinline></video>` : '<i>＋</i><strong>Adicionar vídeo opcional</strong>'}</span><input name="video_mobile_url" type="file" accept="video/mp4,video/webm"><small>Opcional. Se ficar vazio, o vídeo do computador será usado.</small></label>
            <label><b>Imagem de capa do vídeo</b><span class="visual-home-upload" id="visualPosterImage">${record?.poster_url ? `<img src="${esc(record.poster_url)}" alt="Capa atual">` : '<i>＋</i><strong>Escolher imagem de capa</strong>'}</span><input name="poster_url" type="file" accept="image/jpeg,image/png,image/webp"><small>Mostrada enquanto o vídeo carrega ou se ele falhar.</small></label>
          </div>
        </section>
        <section class="visual-home-form-card"><h3>Textos e botão</h3>
          <label>Título<input name="title" type="text" required value="${esc(record?.title || '')}" placeholder="Digite o título"></label>
          <label>Texto<textarea name="subtitle" placeholder="Digite uma frase curta">${esc(record?.subtitle || '')}</textarea></label>
          <label>Texto do botão<input name="button_text" type="text" value="${esc(record?.button_text || '')}" placeholder="Ex.: Ver ofertas"></label>
          <label>Destino do botão<select name="home_destination">${homeDestinationOptions(destination.key)}</select></label>
          <label data-home-product-destination hidden>Escolha o produto<select name="home_product_id"><option value="">Selecione</option>${products.map(product => `<option value="${product.id}" ${String(product.id) === destination.target ? 'selected' : ''}>${esc(product.name)}${product.sku ? ` · ${esc(product.sku)}` : ''}</option>`).join('')}</select></label>
          <label data-home-custom-destination hidden>Link personalizado<input name="home_custom_url" type="text" value="${esc(destination.key === 'custom' ? destination.target : '')}" placeholder="https://... ou #secao"></label>
          <label class="visual-home-check"><input name="active" type="checkbox" ${record?.active !== false ? 'checked' : ''}><span>Mostrar na Home</span></label>
        </section>
      </div>
      <aside class="banner-live-preview visual-home-live-preview"><div class="banner-preview-heading"><div><span>PRÉVIA AO VIVO</span><b id="bannerPreviewPosition">${isHero ? 'Carrossel do topo' : 'Destaque da Home'}</b></div><div class="banner-device-tabs"><button class="is-active" type="button" data-banner-device="desktop">Computador</button><button type="button" data-banner-device="mobile">Celular</button></div></div><div class="banner-preview-canvas desktop" id="bannerPreviewCanvas"><div class="banner-preview-stage" id="bannerPreviewStage" data-alignment="left"><video id="bannerPreviewVideo" muted playsinline loop hidden></video><div><strong id="bannerPreviewTitle">${esc(record?.title || 'Seu título aparece aqui')}</strong><p id="bannerPreviewSubtitle">${esc(record?.subtitle || 'O texto será atualizado enquanto você digita.')}</p><button id="bannerPreviewButton" type="button">${esc(record?.button_text || 'Ver mais')} →</button></div></div></div><p>A prévia acompanha suas alterações sem mudar o desenho atual da Home.</p></aside>
      <input name="position" type="hidden" value="${esc(position)}"><input name="alignment" type="hidden" value="${esc(record?.alignment || 'left')}">
    </div>`;
    bindHomeDestination();
    const mediaType = $('[name="media_type"]');
    const syncMediaFields = () => {
      $('[data-home-image-fields]').hidden = mediaType.value !== 'image';
      $('[data-home-video-fields]').hidden = mediaType.value !== 'video';
      syncBannerPreview();
    };
    mediaType.onchange = syncMediaFields;
    bindVisualHomeFile('image_desktop_url', 'visualDesktopImage', 'desktopPreviewUrl');
    bindVisualHomeFile('image_mobile_url', 'visualMobileImage', 'mobilePreviewUrl');
    bindVisualHomeFile('video_desktop_url', 'visualDesktopVideo', 'desktopVideoPreviewUrl', 'video');
    bindVisualHomeFile('video_mobile_url', 'visualMobileVideo', 'mobileVideoPreviewUrl', 'video');
    bindVisualHomeFile('poster_url', 'visualPosterImage', 'posterPreviewUrl');
    $$('[data-banner-device]').forEach(button => button.onclick = () => {
      $$('[data-banner-device]').forEach(item => item.classList.toggle('is-active', item === button));
      editorState.bannerPreviewMode = button.dataset.bannerDevice;
      $('#bannerPreviewCanvas').className = `banner-preview-canvas ${button.dataset.bannerDevice}`;
      syncBannerPreview();
    });
    $('#editorForm').oninput = event => { if (!event.target.matches('[type="file"]')) syncBannerPreview(); };
    syncMediaFields();
    syncBannerPreview();
    $('#editorDialog').showModal();
  }
  async function saveVisualHomeSlide(event) {
    event.preventDefault();
    if (!editorState || !event.currentTarget.reportValidity()) return;
    const form = event.currentTarget;
    const { record, homePosition } = editorState;
    const button = $('#saveEditor');
    const uploaded = [];
    let persisted = false;
    button.disabled = true;
    button.textContent = 'Salvando…';
    try {
      if (!record && homePosition === 'home_hero') {
        const { count, error } = await db.from('banners').select('id', { count: 'exact', head: true }).eq('position', 'home_hero');
        if (error) throw error;
        if ((count || 0) >= 8) throw new Error('O carrossel pode ter no máximo 8 slides.');
      }
      const mediaType = form.elements.media_type.value;
      const desktopImageFile = form.elements.image_desktop_url.files?.[0] || null;
      const mobileImageFile = form.elements.image_mobile_url.files?.[0] || null;
      const desktopVideoFile = form.elements.video_desktop_url.files?.[0] || null;
      const mobileVideoFile = form.elements.video_mobile_url.files?.[0] || null;
      const posterFile = form.elements.poster_url.files?.[0] || null;
      if (mediaType === 'image' && !desktopImageFile && !record?.image_desktop_url && !record?.image_mobile_url) throw new Error('Escolha uma foto para computador.');
      if (mediaType === 'video' && !desktopVideoFile && !record?.video_desktop_url) throw new Error('Escolha um vídeo para computador.');
      if (mediaType === 'video' && !posterFile && !record?.poster_url) throw new Error('Escolha uma imagem de capa para o vídeo.');
      let sortOrder = Number(record?.sort_order || 0);
      if (!record) {
        const { data: last, error } = await db.from('banners').select('sort_order').eq('position', homePosition).order('sort_order', { ascending: false }).limit(1).maybeSingle();
        if (error) throw error;
        sortOrder = Number(last?.sort_order || 0) + 10;
      }
      const values = {
        title: form.elements.title.value.trim(),
        internal_title: form.elements.internal_title.value.trim() || form.elements.title.value.trim(),
        subtitle: form.elements.subtitle.value.trim() || null,
        button_text: form.elements.button_text.value.trim() || null,
        button_url: homeDestinationUrl(form) || null,
        position: homePosition, media_type: mediaType, sort_order: sortOrder,
        active: form.elements.active.checked, draft: false, paused: false
      };
      if (!record) Object.assign(values, {
        start_at: null, end_at: null, campaign_type: 'institutional', content_mode: 'banner',
        category_id: null, promotion_id: null, link_type: form.elements.home_destination.value === 'product' ? 'product' : 'link',
        alignment: 'left', display_locations: ['home'], auto_include_category: false,
        deactivate_on_end: false, keep_products_after_end: true
      });
      if (mediaType === 'image') {
        values.video_desktop_url = null; values.video_mobile_url = null; values.poster_url = null;
        for (const [key, file] of [['image_desktop_url', desktopImageFile], ['image_mobile_url', mobileImageFile]]) {
          if (!file) continue;
          const saved = await upload('banners', file, `${record?.id || 'home'}/images`);
          uploaded.push({ key, ...saved }); values[key] = saved.url;
        }
      } else {
        values.image_desktop_url = null; values.image_mobile_url = null;
        for (const [key, file] of [['video_desktop_url', desktopVideoFile], ['video_mobile_url', mobileVideoFile]]) {
          if (!file) continue;
          const saved = await uploadBannerVideo(file, record?.id || 'home');
          uploaded.push({ key, ...saved }); values[key] = saved.url;
        }
        if (posterFile) {
          const saved = await upload('banners', posterFile, `${record?.id || 'home'}/posters`);
          uploaded.push({ key: 'poster_url', ...saved }); values.poster_url = saved.url;
        }
      }
      const result = record
        ? await db.from('banners').update(values).eq('id', record.id).select().single()
        : await db.from('banners').insert(values).select().single();
      if (result.error) throw result.error;
      persisted = true;
      for (const key of ['image_desktop_url','image_mobile_url','video_desktop_url','video_mobile_url','poster_url']) {
        const previous = record?.[key], currentUrl = key in values ? values[key] : previous;
        if (previous && previous !== currentUrl) await removeUnusedBannerImage(previous);
      }
      notifyStorefront('banners');
      $('#editorDialog').close();
      toast(homePosition === 'home_hero' ? 'Slide salvo na Home.' : 'Destaque salvo na Home.');
      render('banners');
    } catch (error) {
      if (!persisted) await Promise.all(uploaded.map(saved => db.storage.from(saved.bucket).remove([saved.path])));
      toast(explain(error), 'error');
    } finally {
      button.disabled = false;
      button.textContent = 'Salvar na Home';
    }
  }
  function highlightContent(section) {
    const content = section?.content && typeof section.content === 'object' ? section.content : {};
    return {
      ...content,
      eyebrow: content.eyebrow || 'ESPAÇO PARA NOVOS MOMENTOS',
      title: section?.title || content.title || 'Seu cantinho merece esse aconchego.',
      text: section?.subtitle || content.text || 'Ideias para renovar a sala e aproveitar cada encontro.',
      button_text: content.button_text || 'Encontre seu sofá',
      button_url: content.button_url || '?environment=sala',
      show_button: content.show_button !== false,
      media_type: content.media_type === 'video' ? 'video' : 'image'
    };
  }
  function syncHomeHighlightPreview() {
    const mediaType = $('[name="media_type"]')?.value || 'image';
    const mode = editorState?.bannerPreviewMode || 'desktop';
    const image = mode === 'mobile' ? editorState?.mobilePreviewUrl || editorState?.desktopPreviewUrl : editorState?.desktopPreviewUrl;
    const videoUrl = mode === 'mobile' ? editorState?.mobileVideoPreviewUrl || editorState?.desktopVideoPreviewUrl : editorState?.desktopVideoPreviewUrl;
    const stage = $('#homeHighlightPreviewStage');
    const video = $('#homeHighlightPreviewVideo');
    if (!stage || !video) return;
    $('#homeHighlightPreviewEyebrow').textContent = $('[name="eyebrow"]')?.value.trim() || 'CHAMADA';
    $('#homeHighlightPreviewTitle').textContent = $('[name="title"]')?.value.trim() || 'Seu título aparece aqui';
    $('#homeHighlightPreviewText').textContent = $('[name="subtitle"]')?.value.trim() || 'Seu texto aparece aqui.';
    const button = $('#homeHighlightPreviewButton');
    button.textContent = `${$('[name="button_text"]')?.value.trim() || 'Ver mais'} →`;
    button.hidden = !$('[name="show_button"]')?.checked;
    if (mediaType === 'video') {
      stage.style.backgroundImage = editorState?.posterPreviewUrl ? `url("${String(editorState.posterPreviewUrl).replace(/"/g, '%22')}")` : '';
      video.hidden = !videoUrl; video.poster = editorState?.posterPreviewUrl || '';
      if (videoUrl && video.src !== new URL(videoUrl, location.href).href) { video.src = videoUrl; video.load(); }
      if (videoUrl) video.play().catch(() => {});
    } else {
      video.pause(); video.hidden = true; video.removeAttribute('src'); video.load();
      stage.style.backgroundImage = image ? `url("${String(image).replace(/"/g, '%22')}")` : '';
    }
  }
  async function openHomeHighlightEditor(section) {
    if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.');
    resetEditorChrome();
    const productResult = await db.from('products').select('id,name,sku').is('deleted_at', null).eq('active', true).order('name');
    if (productResult.error) return toast(explain(productResult.error));
    const content = highlightContent(section);
    const destination = homeDestinationFromUrl(content.button_url);
    editorState = {
      view: 'home-highlight', record: section, content, products: productResult.data || [], previewObjectUrls: [], bannerPreviewMode: 'desktop',
      desktopPreviewUrl: content.image_desktop_url || 'assets/hero-sofa.png', mobilePreviewUrl: content.image_mobile_url || '',
      desktopVideoPreviewUrl: content.video_desktop_url || '', mobileVideoPreviewUrl: content.video_mobile_url || '', posterPreviewUrl: content.poster_url || ''
    };
    $('#editorDialog').classList.add('banner-editor-dialog', 'visual-home-dialog');
    $('#dialogEyebrow').textContent = 'DESTAQUE DA HOME';
    $('#dialogTitle').textContent = 'Espaço para novos momentos';
    $('#saveEditor').textContent = 'Salvar na Home';
    $('#editorFields').innerHTML = `<div class="visual-home-editor-layout"><div class="visual-home-editor-fields">
      <section class="visual-home-form-card"><h3>Foto ou vídeo</h3><p>Você pode trocar esta campanha sempre que quiser.</p>
        <label>Escolha o formato<select name="media_type"><option value="image" ${content.media_type !== 'video' ? 'selected' : ''}>Usar foto</option><option value="video" ${content.media_type === 'video' ? 'selected' : ''}>Usar vídeo</option></select></label>
        <div class="visual-home-upload-grid" data-home-image-fields><label><b>Foto para computador</b><span class="visual-home-upload" id="visualDesktopImage"><img src="${esc(content.image_desktop_url || 'assets/hero-sofa.png')}" alt="Foto atual"></span><input name="image_desktop_url" type="file" accept="image/jpeg,image/png,image/webp"><small>JPG, JPEG, PNG ou WEBP</small></label><label><b>Foto para celular</b><span class="visual-home-upload" id="visualMobileImage">${content.image_mobile_url ? `<img src="${esc(content.image_mobile_url)}" alt="Foto mobile atual">` : '<i>＋</i><strong>Adicionar foto opcional</strong>'}</span><input name="image_mobile_url" type="file" accept="image/jpeg,image/png,image/webp"></label></div>
        <div class="visual-home-upload-grid" data-home-video-fields hidden><label><b>Vídeo para computador</b><span class="visual-home-upload" id="visualDesktopVideo">${content.video_desktop_url ? `<video src="${esc(content.video_desktop_url)}" muted playsinline></video>` : '<i>▶</i><strong>Escolher vídeo</strong>'}</span><input name="video_desktop_url" type="file" accept="video/mp4,video/webm"><small>MP4 ou WEBM · até 50 MB</small></label><label><b>Vídeo para celular</b><span class="visual-home-upload" id="visualMobileVideo">${content.video_mobile_url ? `<video src="${esc(content.video_mobile_url)}" muted playsinline></video>` : '<i>＋</i><strong>Adicionar vídeo opcional</strong>'}</span><input name="video_mobile_url" type="file" accept="video/mp4,video/webm"></label><label><b>Imagem de capa</b><span class="visual-home-upload" id="visualPosterImage">${content.poster_url ? `<img src="${esc(content.poster_url)}" alt="Capa atual">` : '<i>＋</i><strong>Escolher capa</strong>'}</span><input name="poster_url" type="file" accept="image/jpeg,image/png,image/webp"></label></div>
      </section>
      <section class="visual-home-form-card"><h3>Textos e botão</h3>
        <label>Chamada pequena<input name="eyebrow" type="text" value="${esc(content.eyebrow)}"></label>
        <label>Título<input name="title" type="text" required value="${esc(content.title)}"></label>
        <label>Texto<textarea name="subtitle">${esc(content.text)}</textarea></label>
        <label>Texto do botão<input name="button_text" type="text" value="${esc(content.button_text)}"></label>
        <label>Destino do botão<select name="home_destination">${homeDestinationOptions(destination.key)}</select></label>
        <label data-home-product-destination hidden>Escolha o produto<select name="home_product_id"><option value="">Selecione</option>${(productResult.data || []).map(product => `<option value="${product.id}" ${String(product.id) === destination.target ? 'selected' : ''}>${esc(product.name)}${product.sku ? ` · ${esc(product.sku)}` : ''}</option>`).join('')}</select></label>
        <label data-home-custom-destination hidden>Link personalizado<input name="home_custom_url" type="text" value="${esc(destination.key === 'custom' ? destination.target : '')}"></label>
        <label class="visual-home-check"><input name="show_button" type="checkbox" ${content.show_button ? 'checked' : ''}><span>Mostrar botão</span></label>
        <label class="visual-home-check"><input name="active" type="checkbox" ${section?.active !== false ? 'checked' : ''}><span>Mostrar este destaque na Home</span></label>
      </section></div>
      <aside class="banner-live-preview visual-home-live-preview"><div class="banner-preview-heading"><div><span>PRÉVIA AO VIVO</span><b>Espaço para novos momentos</b></div><div class="banner-device-tabs"><button class="is-active" type="button" data-highlight-device="desktop">Computador</button><button type="button" data-highlight-device="mobile">Celular</button></div></div><div class="home-highlight-preview" id="homeHighlightPreviewStage"><video id="homeHighlightPreviewVideo" muted playsinline loop hidden></video><div><small id="homeHighlightPreviewEyebrow"></small><strong id="homeHighlightPreviewTitle"></strong><p id="homeHighlightPreviewText"></p><button id="homeHighlightPreviewButton" type="button"></button></div></div><p>A prévia é atualizada enquanto você edita.</p></aside>
    </div>`;
    bindHomeDestination();
    const mediaType = $('[name="media_type"]');
    const syncMedia = () => { $('[data-home-image-fields]').hidden = mediaType.value !== 'image'; $('[data-home-video-fields]').hidden = mediaType.value !== 'video'; syncHomeHighlightPreview(); };
    mediaType.onchange = syncMedia;
    const bindings = [['image_desktop_url','visualDesktopImage','desktopPreviewUrl','image'],['image_mobile_url','visualMobileImage','mobilePreviewUrl','image'],['video_desktop_url','visualDesktopVideo','desktopVideoPreviewUrl','video'],['video_mobile_url','visualMobileVideo','mobileVideoPreviewUrl','video'],['poster_url','visualPosterImage','posterPreviewUrl','image']];
    bindings.forEach(([inputName, boxId, stateKey, kind]) => {
      const input = $(`[name="${inputName}"]`), box = $(`#${boxId}`);
      input.onchange = () => { const file = input.files?.[0]; if (!file) return; const url = URL.createObjectURL(file); editorState.previewObjectUrls.push(url); editorState[stateKey] = url; box.innerHTML = kind === 'video' ? `<video src="${esc(url)}" muted playsinline autoplay loop></video>` : `<img src="${esc(url)}" alt="Prévia">`; syncHomeHighlightPreview(); };
    });
    $$('[data-highlight-device]').forEach(button => button.onclick = () => { $$('[data-highlight-device]').forEach(item => item.classList.toggle('is-active', item === button)); editorState.bannerPreviewMode = button.dataset.highlightDevice; syncHomeHighlightPreview(); });
    $('#editorForm').oninput = event => { if (!event.target.matches('[type="file"]')) syncHomeHighlightPreview(); };
    syncMedia(); syncHomeHighlightPreview();
    $('#editorDialog').showModal();
  }
  async function saveHomeHighlight(event) {
    event.preventDefault();
    if (!editorState || !event.currentTarget.reportValidity()) return;
    const form = event.currentTarget, section = editorState.record, previous = editorState.content || {};
    const button = $('#saveEditor'), uploaded = [];
    let persisted = false;
    button.disabled = true; button.textContent = 'Salvando…';
    try {
      const mediaType = form.elements.media_type.value;
      const desktopImageFile = form.elements.image_desktop_url.files?.[0] || null;
      const mobileImageFile = form.elements.image_mobile_url.files?.[0] || null;
      const desktopVideoFile = form.elements.video_desktop_url.files?.[0] || null;
      const mobileVideoFile = form.elements.video_mobile_url.files?.[0] || null;
      const posterFile = form.elements.poster_url.files?.[0] || null;
      if (mediaType === 'video' && !desktopVideoFile && !previous.video_desktop_url) throw new Error('Escolha um vídeo para computador.');
      if (mediaType === 'video' && !posterFile && !previous.poster_url) throw new Error('Escolha uma imagem de capa para o vídeo.');
      const content = {
        ...previous, eyebrow: form.elements.eyebrow.value.trim(), text: form.elements.subtitle.value.trim(),
        button_text: form.elements.button_text.value.trim(), button_url: homeDestinationUrl(form),
        show_button: form.elements.show_button.checked, media_type: mediaType
      };
      if (mediaType === 'image') {
        content.video_desktop_url = null; content.video_mobile_url = null; content.poster_url = null;
        for (const [key, file] of [['image_desktop_url', desktopImageFile], ['image_mobile_url', mobileImageFile]]) {
          if (!file) continue; const saved = await upload('banners', file, `home-highlights/${section?.id || 'ambient'}`); uploaded.push(saved); content[key] = saved.url;
        }
      } else {
        content.image_desktop_url = null; content.image_mobile_url = null;
        for (const [key, file] of [['video_desktop_url', desktopVideoFile], ['video_mobile_url', mobileVideoFile]]) {
          if (!file) continue; const saved = await uploadBannerVideo(file, `home-highlights/${section?.id || 'ambient'}`); uploaded.push(saved); content[key] = saved.url;
        }
        if (posterFile) { const saved = await upload('banners', posterFile, `home-highlights/${section?.id || 'ambient'}/posters`); uploaded.push(saved); content.poster_url = saved.url; }
      }
      const values = { title: form.elements.title.value.trim(), subtitle: form.elements.subtitle.value.trim(), content, active: form.elements.active.checked };
      const result = section
        ? await db.from('site_sections').update(values).eq('id', section.id).select().single()
        : await db.from('site_sections').insert({ ...values, section_key: 'ambient', sort_order: 60 }).select().single();
      if (result.error) throw result.error;
      persisted = true;
      notifyStorefront('site_sections');
      $('#editorDialog').close(); toast('Destaque salvo na Home.'); render('banners');
    } catch (error) {
      if (!persisted) await Promise.all(uploaded.map(saved => db.storage.from(saved.bucket).remove([saved.path])));
      toast(explain(error), 'error');
    } finally { button.disabled = false; button.textContent = 'Salvar na Home'; }
  }
  function visualHomeSlideCard(row, index) {
    const media = homePreviewMedia(row);
    const isVideo = row.media_type === 'video';
    return `<article class="visual-home-slide" draggable="${canWrite()}" data-home-slide-id="${row.id}">
      <span class="visual-home-drag" title="Arraste para mudar a ordem" aria-hidden="true">⠿</span>
      <div class="visual-home-slide-media">${media ? `<img src="${esc(media)}" alt="">` : '<span>Sem foto</span>'}${isVideo ? '<b>▶ VÍDEO</b>' : ''}</div>
      <div class="visual-home-slide-copy"><small>SLIDE ${index + 1}</small><strong>${esc(row.internal_title || row.title || `Slide ${index + 1}`)}</strong><span>${row.active === false ? 'Oculto na Home' : 'Visível na Home'}</span></div>
      <div class="visual-home-slide-actions"><button type="button" data-visual-slide-edit="${row.id}">Editar</button><button type="button" data-visual-slide-duplicate="${row.id}">Duplicar</button><button type="button" class="danger" data-visual-slide-delete="${row.id}">Excluir</button></div>
    </article>`;
  }
  async function importDefaultHomeCarousel(button) {
    if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.');
    return runAction(button, async () => {
      const { count, error: countError } = await db.from('banners').select('id', { count: 'exact', head: true }).eq('position', 'home_hero');
      if (countError) throw countError;
      if (count) { toast('O carrossel já possui slides editáveis.'); return render('banners'); }
      const values = defaultHomeHeroSlides.map(({ id, isDefaultHomeSlide, ...item }) => ({
        ...item, image_mobile_url: null, video_desktop_url: null, video_mobile_url: null, poster_url: null,
        position: 'home_hero', start_at: null, end_at: null, campaign_type: 'institutional', content_mode: 'banner',
        category_id: null, promotion_id: null, link_type: 'link', alignment: 'left', display_locations: ['home'],
        draft: false, paused: false, auto_include_category: false, deactivate_on_end: false, keep_products_after_end: true
      }));
      const { error } = await db.from('banners').insert(values);
      if (error) throw error;
      notifyStorefront('banners');
      toast('Carrossel atual pronto para edição.');
      render('banners');
    });
  }
  async function renderVisualHomeEditor(revision) {
    const [bannerResult, sectionResult] = await Promise.all([
      db.from('banners').select('*').order('sort_order').order('created_at', { ascending: false }).limit(200),
      db.from('site_sections').select('id,section_key,title,subtitle,content,active,sort_order').eq('section_key', 'ambient').maybeSingle()
    ]);
    if (bannerResult.error) throw bannerResult.error;
    if (sectionResult.error) throw sectionResult.error;
    if (revision !== viewRevision) return;
    const rows = bannerResult.data || [];
    const heroRows = rows.filter(row => row.position === 'home_hero');
    const secondaryRows = rows.filter(row => row.position !== 'home_hero');
    const ambient = sectionResult.data || null;
    const ambientContent = highlightContent(ambient);
    const visibleHeroRows = heroRows.length ? heroRows : defaultHomeHeroSlides;
    const heroThumbs = visibleHeroRows.map((row, index) => {
      const media = homePreviewMedia(row);
      return `<figure>${media ? `<img src="${esc(media)}" alt="${esc(row.internal_title || row.title || `Slide ${index + 1}`)}">` : '<span>Sem foto</span>'}<figcaption>${index + 1}</figcaption>${row.media_type === 'video' ? '<b>▶</b>' : ''}</figure>`;
    }).join('');
    const ambientMedia = ambientContent.media_type === 'video' ? ambientContent.poster_url : ambientContent.image_desktop_url || 'assets/hero-sofa.png';
    $('#content').innerHTML = `<div class="visual-home-page">
      <section class="visual-home-intro"><div><span>EDIÇÃO VISUAL</span><h2>Edite a Home sem complicação</h2><p>Veja o que já está publicado e clique para trocar fotos, vídeos e textos.</p></div><a class="secondary" href="index.html" target="_blank" rel="noopener">Ver Home ↗</a></section>
      <section class="visual-home-card visual-home-hero-card"><header><div><small>ÁREA PRINCIPAL</small><h2>CARROSSEL DO TOPO</h2><p>${heroRows.length ? `${heroRows.length} de 8 slides adicionados` : `${defaultHomeHeroSlides.length} slides atuais · prontos para editar`}</p></div><button class="primary-action" type="button" data-home-carousel-toggle>EDITAR CARROSSEL</button></header><div class="visual-home-thumbnails">${heroThumbs}</div>
        <div class="visual-home-manager" data-home-carousel-manager hidden><div class="visual-home-manager-head"><div><h3>Slides do carrossel</h3><p>${heroRows.length ? 'Arraste para mudar a ordem. A Home é atualizada depois de salvar.' : 'As fotos atuais serão copiadas para o editor sem mudar o que já aparece no site.'}</p></div>${heroRows.length ? `<button class="secondary" type="button" data-visual-slide-add ${heroRows.length >= 8 ? 'disabled' : ''}>＋ Adicionar slide</button>` : '<button class="secondary" type="button" data-import-default-home>Começar a editar o carrossel atual</button>'}</div><div class="visual-home-slide-list">${heroRows.map(visualHomeSlideCard).join('') || '<p class="visual-home-list-empty">Clique no botão acima para tornar os slides atuais editáveis. Nada será apagado.</p>'}</div></div>
      </section>
      <section class="visual-home-card"><header><div><small>BLOCOS DA PÁGINA</small><h2>DESTAQUES DA HOME</h2><p>Edite os destaques existentes sem termos técnicos.</p></div></header><div class="visual-home-highlight-grid">
        <article class="visual-home-highlight-card"><div class="visual-home-highlight-media">${ambientMedia ? `<img src="${esc(ambientMedia)}" alt="">` : '<span>Sem foto</span>'}${ambientContent.media_type === 'video' ? '<b>▶ VÍDEO</b>' : ''}</div><div><small>DESTAQUE</small><h3>${esc(ambientContent.eyebrow)}</h3><strong>${esc(ambientContent.title)}</strong><p>${esc(ambientContent.text)}</p><button type="button" data-home-highlight-edit>Editar destaque</button></div></article>
        ${secondaryRows.map(row => `<article class="visual-home-highlight-card"><div class="visual-home-highlight-media">${homePreviewMedia(row) ? `<img src="${esc(homePreviewMedia(row))}" alt="">` : '<span>Sem foto</span>'}${row.media_type === 'video' ? '<b>▶ VÍDEO</b>' : ''}</div><div><small>DESTAQUE</small><h3>${esc(row.internal_title || row.title)}</h3><strong>${esc(row.title)}</strong><p>${esc(row.subtitle || '')}</p><button type="button" data-secondary-highlight-edit="${row.id}">Editar destaque</button></div></article>`).join('')}
      </div></section>
    </div>`;
    $('[data-home-carousel-toggle]').onclick = buttonEvent => {
      const manager = $('[data-home-carousel-manager]'); manager.hidden = !manager.hidden;
      buttonEvent.currentTarget.textContent = manager.hidden ? 'EDITAR CARROSSEL' : 'FECHAR EDIÇÃO';
      if (!manager.hidden) manager.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    $('[data-visual-slide-add]')?.addEventListener('click', () => openVisualHomeSlideEditor(null, 'home_hero'));
    $('[data-import-default-home]')?.addEventListener('click', event => importDefaultHomeCarousel(event.currentTarget));
    $$('[data-visual-slide-edit]').forEach(button => button.onclick = () => openVisualHomeSlideEditor(heroRows.find(row => row.id === button.dataset.visualSlideEdit), 'home_hero'));
    $$('[data-secondary-highlight-edit]').forEach(button => button.onclick = () => {
      const row = secondaryRows.find(item => item.id === button.dataset.secondaryHighlightEdit);
      if (row) openVisualHomeSlideEditor(row, row.position);
    });
    $('[data-home-highlight-edit]')?.addEventListener('click', () => openHomeHighlightEditor(ambient));
    $$('[data-visual-slide-duplicate]').forEach(button => button.onclick = () => runAction(button, async () => {
      if (heroRows.length >= 8) throw new Error('O carrossel pode ter no máximo 8 slides.');
      const row = heroRows.find(item => item.id === button.dataset.visualSlideDuplicate);
      if (!row) return;
      const { id, created_at, updated_at, ...copy } = row;
      copy.internal_title = `${row.internal_title || row.title} (cópia)`;
      copy.sort_order = Math.max(0, ...heroRows.map(item => Number(item.sort_order || 0))) + 10;
      const { error } = await db.from('banners').insert(copy);
      if (error) throw error;
      notifyStorefront('banners'); toast('Slide duplicado.'); render('banners');
    }));
    $$('[data-visual-slide-delete]').forEach(button => button.onclick = () => runAction(button, async () => {
      const row = heroRows.find(item => item.id === button.dataset.visualSlideDelete);
      if (!row || !await confirmAction({ title: 'Excluir este slide?', message: 'Somente este slide será removido. Os demais conteúdos da Home permanecem intactos.', confirmLabel: 'Excluir slide', tone: 'danger' })) return;
      const { error } = await db.from('banners').delete().eq('id', row.id);
      if (error) throw error;
      for (const url of [row.image_desktop_url,row.image_mobile_url,row.video_desktop_url,row.video_mobile_url,row.poster_url].filter(Boolean)) await removeUnusedBannerImage(url);
      notifyStorefront('banners'); toast('Slide excluído.'); render('banners');
    }));
    let dragged = null;
    $$('.visual-home-slide').forEach(card => {
      card.addEventListener('dragstart', () => { dragged = card; card.classList.add('is-dragging'); });
      card.addEventListener('dragend', () => { card.classList.remove('is-dragging'); dragged = null; });
      card.addEventListener('dragover', event => { event.preventDefault(); if (!dragged || dragged === card) return; const rect = card.getBoundingClientRect(); card.parentElement.insertBefore(dragged, event.clientY < rect.top + rect.height / 2 ? card : card.nextSibling); });
      card.addEventListener('drop', async event => {
        event.preventDefault();
        const cards = $$('.visual-home-slide');
        const results = await Promise.all(cards.map((item, index) => db.from('banners').update({ sort_order: (index + 1) * 10 }).eq('id', item.dataset.homeSlideId)));
        const error = results.find(result => result.error)?.error;
        if (error) return toast(explain(error), 'error');
        notifyStorefront('banners'); toast('Ordem dos slides atualizada.'); render('banners');
      });
    });
  }
  function bannerCard(row, now, productCount = 0) {
    const status = bannerSchedule(row, now);
    const destination = bannerDestination(row.button_url);
    const internalTitle = row.internal_title || row.title;
    const isVideo = row.media_type === 'video';
    const image = isVideo ? row.poster_url : row.image_desktop_url || row.image_mobile_url;
    const campaignTypes = { promotion: 'Promoção', category: 'Categoria', products: 'Produtos específicos', new_arrivals: 'Novidades', best_sellers: 'Mais vendidos', clearance: 'Liquidação', institutional: 'Institucional', custom: 'Personalizado' };
    const campaignType = campaignTypes[row.campaign_type] || (row.position === 'home_hero' ? 'Institucional' : 'Banner personalizado');
    const contentLabel = row.auto_include_category ? 'Todos os produtos da categoria' : productCount ? `${productCount} produto${productCount === 1 ? '' : 's'} selecionado${productCount === 1 ? '' : 's'}` : row.content_mode === 'products' ? 'Seção automática de produtos' : 'Apenas conteúdo visual';
    const period = status.key === 'scheduled' ? status.detail : (!row.start_at && !row.end_at ? 'Sempre ativo' : `${row.start_at ? dateTime(row.start_at) : 'Agora'} → ${row.end_at ? dateTime(row.end_at) : 'Sem término'}`);
    const actions = ActionMenu({
      id: `banner-${row.id}`,
      label: internalTitle,
      primary: { label: 'Editar', icon: 'edit', attributes: { 'data-banner-edit': row.id } },
      actions: [
        { label: 'Visualizar', icon: 'view', attributes: { 'data-banner-preview': row.id } },
        { label: 'Editar', icon: 'edit', attributes: { 'data-banner-edit': row.id } },
        { label: 'Duplicar', icon: 'copy', attributes: { 'data-banner-duplicate': row.id } },
        { label: 'Subir na ordem', icon: 'up', attributes: { 'data-banner-move': 'up', 'data-banner-id': row.id } },
        { label: 'Descer na ordem', icon: 'down', attributes: { 'data-banner-move': 'down', 'data-banner-id': row.id } },
        { label: row.paused || !row.active ? 'Ativar' : 'Desativar', icon: row.paused || !row.active ? 'play' : 'pause', attributes: { 'data-banner-toggle': row.id } },
        { separator: true },
        { label: 'Excluir', icon: 'trash', danger: true, attributes: { 'data-banner-delete': row.id } }
      ]
    });
    return `<article class="banner-card" data-banner-id="${row.id}" data-position="${esc(row.position)}" data-campaign="${esc(row.campaign_type || 'custom')}" data-status="${status.key}" data-title="${esc(String(internalTitle || '').toLowerCase())}" data-order="${Number(row.sort_order || 0)}">
      <div class="banner-card-preview" ${image ? `style="background-image:linear-gradient(90deg,rgba(3,31,78,.74),rgba(3,31,78,.08)),url(&quot;${esc(image)}&quot;)"` : ''}><span class="banner-order-handle" draggable="${canWrite()}" title="Arraste para mudar a ordem" aria-label="Reordenar ${esc(internalTitle)}">⠿</span>${isVideo ? '<span class="banner-media-badge">▶ VÍDEO</span>' : '<span class="banner-media-badge">▣ IMAGEM</span>'}<div><small>${esc(bannerPositionShort[row.position] || row.position)}</small><strong>${esc(internalTitle)}</strong><p>${esc(row.subtitle || '')}</p>${row.button_text ? `<em>${esc(row.button_text)} →</em>` : ''}</div></div>
      <div class="banner-card-body"><div class="banner-card-heading"><div><h3>${esc(internalTitle)}</h3><p>${esc(bannerPositionLabels[row.position] || 'Área personalizada do site')}</p></div><span class="banner-status ${status.key}"><i></i>${esc(status.label)}</span></div>
      <dl><div><dt>Mídia</dt><dd>${isVideo ? 'Vídeo' : 'Imagem'} · ${esc(campaignType)}</dd></div><div><dt>Período</dt><dd>${esc(period)}</dd></div><div><dt>Conteúdo</dt><dd>${esc(contentLabel)}</dd></div><div><dt>Destino</dt><dd><b>${esc(destination.type)}</b><span title="${esc(destination.label)}">${esc(destination.label)}</span></dd></div></dl>
      <div class="banner-card-actions action-cell">${actions}</div></div>
    </article>`;
  }
  async function renderBanners(revision) {
    const [bannerResult, sectionResult, quickProductResult, quickCategoryResult] = await Promise.all([
      db.from('banners').select('*').order('sort_order').order('created_at', { ascending: false }).limit(200),
      db.from('site_sections').select('id,section_key,title,active,sort_order').order('sort_order'),
      db.from('products').select('id,name,category_id,stock_quantity,low_stock_threshold,promotional_price,new_arrival,active,product_images(image_url,is_cover,sort_order)').is('deleted_at', null).eq('active', true),
      db.from('categories').select('id,name').eq('active', true)
    ]);
    const { data, error } = bannerResult;
    if (error) throw error;
    if (sectionResult.error) throw sectionResult.error;
    if (quickProductResult.error) throw quickProductResult.error;
    if (quickCategoryResult.error) throw quickCategoryResult.error;
    if (revision !== viewRevision) return;
    const rows = data || [];
    const heroRows = rows.filter(row => row.position === 'home_hero');
    const campaignRows = rows.filter(row => row.position !== 'home_hero');
    const homeSections = sectionResult.data || [];
    const sectionLabels = { hero: 'Hero principal', environments: 'Categorias', office: 'Escritório', featured_products: 'Produtos em destaque', promotions: 'Ofertas', promo_banners: 'Campanhas e banners', best_sellers: 'Mais vendidos', benefits: 'Benefícios', ambient: 'Ambientes', inspirations: 'Inspirações' };
    const homeOrderHtml = homeSections.map(section => `<div class="home-order-item ${section.active ? '' : 'is-off'}" draggable="${canWrite()}" data-home-section="${section.id}"><span>⠿</span><div><b>${esc(sectionLabels[section.section_key] || section.title || section.section_key)}</b><small>${section.active ? 'Visível no site' : 'Oculto'} · posição ${Number(section.sort_order || 0)}</small></div></div>`).join('');
    const promotionIds = rows.map(row => row.promotion_id).filter(Boolean);
    const linkResult = promotionIds.length ? await db.from('promotion_products').select('promotion_id,product_id').in('promotion_id', promotionIds) : { data: [] };
    const productCounts = (linkResult.data || []).reduce((map, item) => map.set(String(item.promotion_id), (map.get(String(item.promotion_id)) || 0) + 1), new Map());
    const now = new Date();
    const statusFor = row => bannerSchedule(row, now).key;
    const active = rows.filter(row => statusFor(row) === 'active').length;
    const scheduled = rows.filter(row => statusFor(row) === 'scheduled').length;
    const ended = rows.filter(row => statusFor(row) === 'ended').length;
    const drafts = rows.filter(row => ['draft', 'paused'].includes(statusFor(row))).length;
    const quickProducts = quickProductResult.data || [];
    const quickCategories = quickCategoryResult.data || [];
    const availableSofas = quickProducts.filter(item => /sof[aá]/i.test(item.name) && Number(item.stock_quantity || 0) > 0 && productCover(item)).length;
    const promotionalProducts = quickProducts.filter(item => item.promotional_price != null).length;
    const lowStockProducts = quickProducts.filter(item => Number(item.stock_quantity || 0) > 0 && Number(item.stock_quantity) <= Number(item.low_stock_threshold || 5)).length;
    const newProducts = quickProducts.filter(item => item.new_arrival).length;
    const suggestions = [
      { icon: '🛋️', text: `Você possui ${availableSofas} ${availableSofas === 1 ? 'sofá disponível' : 'sofás disponíveis'}.`, action: 'Criar banner para sala', preset: 'living' },
      { icon: '🔥', text: `${promotionalProducts} produto${promotionalProducts === 1 ? '' : 's'} com preço promocional.`, action: 'Divulgar ofertas', preset: 'flash' },
      { icon: '📦', text: `${lowStockProducts} produto${lowStockProducts === 1 ? '' : 's'} com estoque baixo.`, action: 'Criar queima de estoque', preset: 'stock_clearance' },
      { icon: '✨', text: `${newProducts} novidade${newProducts === 1 ? '' : 's'} cadastrada${newProducts === 1 ? '' : 's'}.`, action: 'Divulgar novidades', preset: 'news' }
    ];
    const slotBanners = position => rows.filter(row => row.position === position);
    const structureBanner = (position, emptyText) => {
      const items = slotBanners(position);
      return items.length ? items.map(item => { const thumb = item.media_type === 'video' ? item.poster_url : item.image_desktop_url || item.image_mobile_url; return `<button type="button" data-banner-edit="${item.id}"><span class="banner-structure-thumb" ${thumb ? `style="background-image:url(&quot;${esc(thumb)}&quot;)"` : ''}></span><span><b>${esc(item.internal_title || item.title)}</b><small>${item.media_type === 'video' ? 'Vídeo' : 'Imagem'} · ${esc(bannerSchedule(item, now).label)} · ordem ${Number(item.sort_order || 0)}</small></span></button>`; }).join('') : `<p>${esc(emptyText)}</p>`;
    };
    $('#content').innerHTML = `<div class="banner-summary"><article><span>▣</span><div><b>${active}</b><small>Campanhas ativas</small></div></article><article class="scheduled"><span>◷</span><div><b>${scheduled}</b><small>Agendadas</small></div></article><article class="ended"><span>✓</span><div><b>${ended}</b><small>Encerradas</small></div></article><article class="inactive"><span>−</span><div><b>${drafts}</b><small>Rascunhos / pausadas</small></div></article></div>
      <section class="hero-media-manager card"><header><div><small>BANNERS</small><h2>Hero da Home</h2><p>Gerencie imagens e vídeos do carrossel. Arraste pelo ícone ⠿ para alterar a ordem.</p></div><button type="button" data-new-hero-slide>+ Novo slide</button></header><div class="banner-card-list" id="heroBannerList">${heroRows.map(row => bannerCard(row, now, productCounts.get(String(row.promotion_id)) || 0)).join('') || '<div class="empty admin-empty"><span class="admin-empty-icon" aria-hidden="true">▣</span><h2>Nenhum slide cadastrado</h2><p>Adicione uma imagem ou vídeo para a Hero.</p></div>'}</div></section>
      <details class="quick-suggestions card admin-disclosure"><summary><span aria-hidden="true">💡</span><span><strong>Sugestões para sua loja</strong><small>Ideias criadas a partir do catálogo e estoque.</small></span><em aria-hidden="true">⌄</em></summary><div>${suggestions.map(item => `<article><span>${item.icon}</span><p>${esc(item.text)}</p><button type="button" data-quick-suggestion="${item.preset}">${esc(item.action)}</button></article>`).join('')}</div></details>
      <section class="banner-toolbar card"><label class="banner-search"><span aria-hidden="true">⌕</span><input id="searchList" type="search" placeholder="Pesquisar campanha ou banner..."></label><div class="banner-filter-tabs" role="group" aria-label="Filtrar campanhas"><button class="is-active" type="button" data-banner-filter="all">Todos</button><button type="button" data-banner-filter="campaign:promotion">Promoções</button><button type="button" data-banner-filter="campaign:category">Categorias</button><button type="button" data-banner-filter="campaign:products">Produtos</button><button type="button" data-banner-filter="status:scheduled">Agendados</button><button type="button" data-banner-filter="status:draft">Rascunhos</button><button type="button" data-banner-filter="status:ended">Encerrados</button></div><label class="banner-sort">Ordenar<select id="bannerSort"><option value="order">Ordem no site</option><option value="name">Nome (A–Z)</option><option value="order-desc">Ordem inversa</option></select></label></section>
      <div class="banner-workspace"><section><div class="banner-section-heading"><div><h2>Campanhas e banners</h2><p>Arraste pelo ícone ⠿ para reorganizar a ordem de exibição.</p></div><span id="bannerResults">${campaignRows.length} campanha${campaignRows.length === 1 ? '' : 's'}</span></div><div class="banner-card-list" id="bannerCardList">${campaignRows.map(row => bannerCard(row, now, productCounts.get(String(row.promotion_id)) || 0)).join('') || '<div class="card empty admin-empty"><span class="admin-empty-icon" aria-hidden="true">▣</span><h2>Nenhuma campanha cadastrada</h2><p>Crie o primeiro destaque comercial da loja.</p><button class="secondary" type="button" data-open-quick-campaign>Explorar modelos</button></div>'}</div></section>
      <aside class="home-structure card"><header><span>⌂</span><div><h2>Estrutura da Home</h2><p>Veja onde cada banner aparece para os clientes.</p></div></header><ol>
        <li><i>1</i><div><strong>Hero principal</strong><small>Primeira área da página</small><div class="home-slot-banners">${structureBanner('home_hero', 'Nenhum banner nesta posição.')}</div></div></li>
        <li class="fixed"><i>2</i><div><strong>Categorias</strong><small>Seção automática do catálogo</small></div></li>
        <li><i>3</i><div><strong>Banner intermediário</strong><small>Entre categorias e produtos</small><div class="home-slot-banners">${structureBanner('home_middle', 'Nenhum banner nesta posição.')}</div></div></li>
        <li class="fixed"><i>4</i><div><strong>Produtos em destaque</strong><small>Seção automática do catálogo</small></div></li>
        <li><i>5</i><div><strong>Banner promocional</strong><small>Faixa de campanha da Home</small><div class="home-slot-banners">${structureBanner('home_bottom', 'Nenhum banner nesta posição.')}</div></div></li>
      </ol><div class="home-organizer"><div><b>Organizar Home</b><small>Arraste as seções e salve a nova ordem.</small></div><div class="home-order-list" id="homeOrderList">${homeOrderHtml || '<p>Nenhuma seção configurada.</p>'}</div><button id="saveHomeOrder" type="button" ${homeSections.length ? '' : 'disabled'}>Salvar ordem</button></div></aside></div>`;
    const pageAction = $('#pageAction');
    pageAction.hidden = false;
    pageAction.textContent = '+  Modelos prontos';
    pageAction.onclick = () => openQuickCampaign();
    const rowFor = id => rows.find(row => String(row.id) === String(id));
    $('[data-new-hero-slide]')?.addEventListener('click', () => openBannerEditor());
    $$('[data-banner-edit]').forEach(button => button.onclick = () => { const row = rowFor(button.dataset.bannerEdit); return row?.position === 'home_hero' ? openBannerEditor(row) : openQuickCampaign(row); });
    $$('[data-quick-suggestion]').forEach(button => button.onclick = () => openQuickCampaign(null, button.dataset.quickSuggestion, true));
    $$('[data-open-quick-campaign]').forEach(button => button.onclick = () => openQuickCampaign());
    $$('[data-banner-preview]').forEach(button => button.onclick = () => { const row = rowFor(button.dataset.bannerPreview); const url = row?.media_type === 'video' ? row.video_desktop_url || row.video_mobile_url : row?.image_desktop_url || row?.image_mobile_url; if (url) window.open(url, '_blank', 'noopener'); else toast('Este banner ainda não possui mídia.'); });
    $$('[data-banner-duplicate]').forEach(button => button.onclick = () => runAction(button, async () => {
      const source = rowFor(button.dataset.bannerDuplicate);
      if (!source || !canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
      let promotionId = null;
      if (source.promotion_id) {
        const { data: promotionSource } = await db.from('promotions').select('*').eq('id', source.promotion_id).maybeSingle();
        if (promotionSource) {
          const { id, created_at, updated_at, ...promotionCopy } = promotionSource;
          promotionCopy.title = `${promotionCopy.title} — cópia`;
          promotionCopy.active = false;
          promotionCopy.start_at = null;
          promotionCopy.end_at = null;
          const { data: newPromotion, error: promotionError } = await db.from('promotions').insert(promotionCopy).select().single();
          if (promotionError) return toast(explain(promotionError), 'error');
          promotionId = newPromotion.id;
          const { data: links, error: linkLoadError } = await db.from('promotion_products').select('product_id').eq('promotion_id', source.promotion_id);
          if (linkLoadError) { await db.from('promotions').delete().eq('id', promotionId); return toast(explain(linkLoadError), 'error'); }
          if (links?.length) {
            const { error: linkCopyError } = await db.from('promotion_products').insert(links.map(item => ({ promotion_id: promotionId, product_id: item.product_id })));
            if (linkCopyError) { await db.from('promotions').delete().eq('id', promotionId); return toast(explain(linkCopyError), 'error'); }
          }
        }
      }
      const keys = ['internal_title','subtitle','media_type','image_desktop_url','image_mobile_url','video_desktop_url','video_mobile_url','poster_url','button_text','button_url','position','campaign_type','content_mode','category_id','link_type','alignment','display_locations','auto_include_category','deactivate_on_end','keep_products_after_end'];
      const copy = { title: `${source.title} — cópia`, active: false, draft: true, paused: false, start_at: null, end_at: null, sort_order: Number(source.sort_order || 0) + 1, promotion_id: promotionId };
      keys.forEach(key => { if (key in source) copy[key] = source[key]; });
      if (promotionId && source.promotion_id && copy.button_url) {
        const oldParam = `promotion=${encodeURIComponent(source.promotion_id)}`;
        if (copy.button_url.includes(oldParam)) copy.button_url = copy.button_url.replace(oldParam, `promotion=${encodeURIComponent(promotionId)}`);
      }
      const { error: duplicateError } = await db.from('banners').insert(copy);
      if (duplicateError) { if (promotionId) await db.from('promotions').delete().eq('id', promotionId); return toast(explain(duplicateError), 'error'); }
      notifyStorefront('banners'); toast('Campanha duplicada como rascunho.'); render('banners');
    }));
    $$('[data-banner-toggle]').forEach(button => button.onclick = () => runAction(button, async () => {
      const source = rowFor(button.dataset.bannerToggle);
      if (!source || !canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
      const resume = source.paused || !source.active;
      if (!await confirmAction({ title: `${resume ? 'Ativar' : 'Desativar'} esta campanha?`, message: `A campanha “${source.title}” será ${resume ? 'publicada novamente na loja' : 'retirada da loja até ser reativada'}.`, confirmLabel: resume ? 'Ativar' : 'Desativar' })) return;
      const { error: toggleError } = await db.from('banners').update({ active: resume, paused: !resume, draft: false }).eq('id', source.id);
      if (toggleError) return toast(explain(toggleError), 'error');
      if (source.promotion_id) await db.from('promotions').update({ active: resume }).eq('id', source.promotion_id);
      notifyStorefront('banners'); toast(resume ? 'Banner ativado.' : 'Banner desativado.'); render('banners');
    }));
    $$('[data-banner-move]').forEach(button => button.onclick = () => runAction(button, async () => {
      if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
      const selected = rowFor(button.dataset.bannerId);
      const ordered = rows.filter(item => item.position === selected?.position).sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0) || String(a.created_at || '').localeCompare(String(b.created_at || '')));
      const index = ordered.findIndex(item => String(item.id) === String(selected?.id));
      const targetIndex = button.dataset.bannerMove === 'up' ? index - 1 : index + 1;
      if (index < 0 || targetIndex < 0 || targetIndex >= ordered.length) return toast(button.dataset.bannerMove === 'up' ? 'Este banner já é o primeiro.' : 'Este banner já é o último.');
      const source = ordered[index]; const target = ordered[targetIndex];
      const results = await Promise.all([db.from('banners').update({ sort_order: target.sort_order }).eq('id', source.id), db.from('banners').update({ sort_order: source.sort_order }).eq('id', target.id)]);
      const moveError = results.find(result => result.error)?.error;
      if (moveError) return toast(explain(moveError), 'error');
      notifyStorefront('banners'); toast('Ordem dos banners atualizada.'); render('banners');
    }));
    $$('[data-banner-delete]').forEach(button => button.onclick = () => runAction(button, async () => {
      const source = rowFor(button.dataset.bannerDelete);
      if (!source || !canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
      if (!await confirmAction({ title: 'Excluir este banner?', message: `“${source.title}” será excluído. Esta ação não poderá ser desfeita e ficará registrada na auditoria.`, confirmLabel: 'Excluir', tone: 'danger' })) return;
      const { error: deleteError } = await db.from('banners').delete().eq('id', source.id);
      if (deleteError) return toast(explain(deleteError), 'error');
      if (source.promotion_id) {
        const { count, error: referenceError } = await db.from('banners').select('id', { count: 'exact', head: true }).eq('promotion_id', source.promotion_id);
        if (referenceError) console.warn('Não foi possível verificar referências da promoção.', referenceError);
        else if (!count) {
          const { error: promotionDeleteError } = await db.from('promotions').delete().eq('id', source.promotion_id);
          if (promotionDeleteError) console.warn('O banner foi removido, mas a promoção vinculada não pôde ser excluída.', promotionDeleteError);
        }
      }
      const storedUrls = new Set([source.image_desktop_url, source.image_mobile_url, source.video_desktop_url, source.video_mobile_url, source.poster_url].filter(Boolean));
      for (const url of storedUrls) await removeUnusedBannerImage(url);
      notifyStorefront('banners'); toast('Banner excluído com sucesso. Os produtos permaneceram intactos.'); render('banners');
    }));
    let activeFilter = 'all';
    const applyFilters = () => {
      const term = $('#searchList').value.trim().toLowerCase();
      const cards = $$('.banner-card', $('#bannerCardList'));
      let shown = 0;
      cards.forEach(card => {
        const filterMatch = activeFilter === 'all' || (activeFilter.startsWith('status:') ? card.dataset.status === activeFilter.split(':')[1] || (activeFilter === 'status:draft' && card.dataset.status === 'paused') : activeFilter.startsWith('campaign:') ? card.dataset.campaign === activeFilter.split(':')[1] : card.dataset.position === activeFilter);
        const visible = filterMatch && card.dataset.title.includes(term); card.hidden = !visible; if (visible) shown++;
      });
      $('#bannerResults').textContent = `${shown} campanha${shown === 1 ? '' : 's'}`;
    };
    $('#searchList').oninput = applyFilters;
    $$('[data-banner-filter]').forEach(button => button.onclick = () => { activeFilter = button.dataset.bannerFilter; $$('[data-banner-filter]').forEach(item => item.classList.toggle('is-active', item === button)); applyFilters(); });
    $('#bannerSort').onchange = event => {
      const list = $('#bannerCardList');
      const cards = $$('.banner-card', list);
      cards.sort((a, b) => event.target.value === 'name' ? a.dataset.title.localeCompare(b.dataset.title, 'pt-BR') : (Number(a.dataset.order) - Number(b.dataset.order)) * (event.target.value === 'order-desc' ? -1 : 1));
      cards.forEach(card => list.append(card));
    };
    $$('.banner-order-handle').forEach(handle => handle.addEventListener('dragstart', event => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', handle.closest('.banner-card').dataset.bannerId); handle.closest('.banner-card').classList.add('dragging'); }));
    $$('.banner-order-handle').forEach(handle => handle.addEventListener('dragend', () => $$('.banner-card').forEach(card => card.classList.remove('dragging', 'drag-over'))));
    $$('.banner-card').forEach(card => {
      card.addEventListener('dragover', event => { if (canWrite()) { event.preventDefault(); card.classList.add('drag-over'); } });
      card.addEventListener('dragleave', event => { if (!card.contains(event.relatedTarget)) card.classList.remove('drag-over'); });
      card.addEventListener('drop', async event => {
        event.preventDefault(); card.classList.remove('drag-over');
        const sourceId = event.dataTransfer.getData('text/plain');
        const targetId = card.dataset.bannerId;
        if (!sourceId || sourceId === targetId) return;
        const source = rowFor(sourceId), target = rowFor(targetId);
        if (!source || !target || source.position !== target.position) return toast('Reordene os slides somente dentro da mesma área.', 'error');
        const results = await Promise.all([db.from('banners').update({ sort_order: target.sort_order }).eq('id', source.id), db.from('banners').update({ sort_order: source.sort_order }).eq('id', target.id)]);
        const swapError = results.find(result => result.error)?.error;
        if (swapError) return toast(explain(swapError));
        notifyStorefront('banners'); toast('Ordem dos banners atualizada.'); render('banners');
      });
    });
    let draggedSectionId = '';
    $$('.home-order-item').forEach(item => {
      item.addEventListener('dragstart', event => { draggedSectionId = item.dataset.homeSection; event.dataTransfer.effectAllowed = 'move'; item.classList.add('dragging'); });
      item.addEventListener('dragend', () => { draggedSectionId = ''; $$('.home-order-item').forEach(section => section.classList.remove('dragging', 'drag-over')); });
      item.addEventListener('dragover', event => { if (canWrite()) { event.preventDefault(); item.classList.add('drag-over'); } });
      item.addEventListener('dragleave', () => item.classList.remove('drag-over'));
      item.addEventListener('drop', event => {
        event.preventDefault(); item.classList.remove('drag-over');
        const source = $(`.home-order-item[data-home-section="${draggedSectionId}"]`);
        if (!source || source === item) return;
        const list = $('#homeOrderList');
        const after = event.clientY > item.getBoundingClientRect().top + item.offsetHeight / 2;
        list.insertBefore(source, after ? item.nextSibling : item);
      });
    });
    $('#saveHomeOrder')?.addEventListener('click', async event => {
      if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.');
      event.currentTarget.disabled = true;
      const ordered = $$('.home-order-item', $('#homeOrderList'));
      const results = await Promise.all(ordered.map((item, index) => db.from('site_sections').update({ sort_order: (index + 1) * 10 }).eq('id', item.dataset.homeSection)));
      const orderError = results.find(result => result.error)?.error;
      event.currentTarget.disabled = false;
      if (orderError) return toast(explain(orderError));
      notifyStorefront('site_sections'); toast('Ordem da Home salva e sincronizada com o site.'); render('banners');
    });
  }
  async function renderSimple(view, revision) {
    const config = configs[view];
    let query = db.from(config.table).select(view === 'category-types' ? '*,categories(name,environments(name))' : '*');
    query = config.fields.some(field => field[0] === 'sort_order') ? query.order('sort_order').order('created_at', { ascending: false }) : query.order('created_at', { ascending: false });
    const { data, error } = await query.limit(200);
    if (error) throw error;
    if (revision !== viewRevision) return;
    const rows = (data || []).map(row => view === 'sections' ? { ...row, content_text: JSON.stringify(row.content || {}, null, 2) } : row);
    if (view === 'promotions') {
      const pageAction = $('#pageAction');
      pageAction.hidden = false;
      pageAction.textContent = '+ Nova promoção';
      pageAction.onclick = () => openEditor(view);
    }
    $('#content').innerHTML = `<div class="toolbar admin-list-toolbar card"><label class="admin-search-label"><span class="sr-only">Pesquisar ${config.plural}</span><input id="searchList" type="search" placeholder="Pesquisar ${config.plural}…"></label>${view === 'promotions' ? '' : `<button class="primary-action" data-new>+ Novo ${config.singular.toLowerCase()}</button>`}</div><div class="card table-wrap">${rows.length ? `<table class="data-table"><thead><tr><th>${config.singular}</th><th>Identificação</th><th>Ordem / período</th><th>Status</th><th>Ações</th></tr></thead><tbody>${rows.map(row => simpleRow(config, row)).join('')}</tbody></table>` : `<div class="empty admin-empty"><span class="admin-empty-icon" aria-hidden="true">＋</span><h2>${view === 'promotions' ? 'Nenhuma promoção cadastrada' : 'Nenhum registro cadastrado'}</h2><p>Comece adicionando ${config.singular.toLowerCase()}.</p><button class="secondary" data-new type="button">+ Novo ${config.singular.toLowerCase()}</button></div>`}</div>`;
    $$('[data-new]').forEach(button => button.onclick = () => openEditor(view));
    $$('[data-edit]').forEach(button => button.onclick = () => openEditor(view, rows.find(row => String(row.id) === button.dataset.edit)));
    $$('[data-toggle]').forEach(button => button.onclick = () => runAction(button, async () => {
      if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
      const record = rows.find(row => String(row.id) === button.dataset.toggle);
      if (!await confirmAction({ title: `${record.active ? 'Desativar' : 'Ativar'} este item?`, message: `“${record.name || record.title || record.code || config.singular}” será ${record.active ? 'desativado' : 'ativado'}.`, confirmLabel: record.active ? 'Desativar' : 'Ativar' })) return;
      const { error: toggleError } = await db.from(config.table).update({ active: !record.active }).eq('id', record.id);
      if (toggleError) return toast(explain(toggleError), 'error');
      notifyStorefront(config.table); toast(record.active ? `${config.singular} desativado.` : `${config.singular} ativado.`); render(view);
    }));
    $$('[data-duplicate]').forEach(button => button.onclick = () => runAction(button, async () => {
      if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
      const record = rows.find(row => String(row.id) === button.dataset.duplicate);
      if (!record) return;
      const clone = {};
      config.fields.forEach(([key, , type]) => { if (!['multifile'].includes(type) && key !== 'content_text') clone[key] = record[key] ?? null; });
      if ('name' in clone) clone.name = `${clone.name} — cópia`;
      if ('title' in clone) clone.title = `${clone.title} — cópia`;
      if ('slug' in clone) clone.slug = `${clone.slug || slugify(clone.name || clone.title)}-copia-${Date.now().toString().slice(-6)}`;
      if ('code' in clone) clone.code = `${clone.code}-COPIA-${Date.now().toString().slice(-4)}`;
      if ('active' in clone) clone.active = false;
      const { data: duplicate, error: duplicateError } = await db.from(config.table).insert(clone).select().single();
      if (duplicateError) return toast(explain(duplicateError), 'error');
      if (view === 'inspirations') {
        const { data: gallery } = await db.from('inspiration_images').select('*').eq('inspiration_id', record.id).order('sort_order');
        if (gallery?.length) await db.from('inspiration_images').insert(gallery.map(item => ({ inspiration_id: duplicate.id, image_url: item.image_url, storage_path: `references/${duplicate.id}/${crypto.randomUUID()}`, alt_text: item.alt_text, sort_order: item.sort_order })));
      }
      notifyStorefront(config.table); toast(`${config.singular} duplicado como inativo.`); render(view);
    }));
    $$('[data-delete]').forEach(button => button.onclick = () => runAction(button, async () => {
      if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
      const record = rows.find(row => String(row.id) === button.dataset.delete);
      let linkedProducts = 0;
      if (view === 'category-types') {
        const linked = await db.from('products').select('id', { count: 'exact', head: true }).eq('type_id', record.id);
        if (linked.error) return toast(explain(linked.error), 'error');
        const assigned = await db.from('product_category_types').select('product_id', { count: 'exact', head: true }).eq('category_type_id', record.id);
        if (assigned.error) return toast(explain(assigned.error), 'error');
        linkedProducts = Math.max(linked.count || 0, assigned.count || 0);
      }
      const deleteMessage = view === 'category-types' ? `“${record.name}” será excluído. ${linkedProducts ? 'Os produtos vinculados permanecerão cadastrados, mas perderão este tipo.' : 'Nenhum produto está vinculado a este tipo.'}` : `“${record?.name || record?.title || record?.code || config.singular}” será excluído. Esta ação não poderá ser desfeita e ficará registrada na auditoria.`;
      if (!await confirmAction({ title: 'Excluir este item?', message: deleteMessage, confirmLabel: 'Excluir', tone: 'danger' })) return;
      const storedUrls = config.fields.filter(field => field[2] === 'file').map(([key]) => record?.[key]).filter(Boolean);
      if (view === 'inspirations') {
        const { data: gallery, error: galleryError } = await db.from('inspiration_images').select('image_url').eq('inspiration_id', record.id);
        if (galleryError) return toast(explain(galleryError), 'error');
        storedUrls.push(...(gallery || []).map(item => item.image_url).filter(Boolean));
      }
      const { error: deleteError } = await db.from(config.table).delete().eq('id', button.dataset.delete);
      if (deleteError) return toast(explain(deleteError), 'error');
      for (const url of new Set(storedUrls)) await removeStoredUrl(url, config.bucket);
      notifyStorefront(config.table); toast(`${config.singular} excluído com sucesso.`); render(view);
    }));
    bindSearch();
  }
  function simpleRow(config, row) {
    const imageKey = config.fields.find(field => field[2] === 'file')?.[0];
    const title = row.name || row.title || row.code || row.section_key;
    const identity = config.table === 'category_types' ? `${row.categories?.environments?.name || 'Ambiente'} → ${row.categories?.name || 'Subcategoria'} · ${row.slug}` : row.slug || row.position || row.discount_type || row.section_key || '—';
    const timing = row.sort_order ?? (row.start_at ? dateTime(row.start_at) : '—');
    const protectedSection = config.table === 'site_sections';
    const actions = [
      { label: 'Editar', icon: 'edit', attributes: { 'data-edit': row.id } },
      { label: row.active ? 'Desativar' : 'Ativar', icon: row.active ? 'pause' : 'play', attributes: { 'data-toggle': row.id } }
    ];
    if (!protectedSection) actions.push(
      { label: 'Duplicar', icon: 'copy', attributes: { 'data-duplicate': row.id } },
      { separator: true },
      { label: 'Excluir', icon: 'trash', danger: true, attributes: { 'data-delete': row.id } }
    );
    const menu = ActionMenu({
      id: `simple-${config.table}-${row.id}`,
      label: title,
      primary: { label: 'Editar', icon: 'edit', attributes: { 'data-edit': row.id } },
      actions
    });
    return `<tr><td>${config.table === 'environments' || config.table === 'category_types' ? CategoryIcons.icon(row.icon_key||(config.table === 'category_types' ? CategoryIcons.typeKeyFor(row.name,row.categories?.slug||row.categories?.name)||row.categories?.name : row.name)||row.name,{environment:row.categories?.environments?.name,size:28}) : imageKey && row[imageKey] ? `<img class="thumb" src="${esc(row[imageKey])}" alt=""> ` : ''}<b>${esc(title)}</b></td><td>${esc(identity)}</td><td>${esc(timing)}</td><td><span class="badge ${row.active ? '' : 'off'}">${row.active ? 'Ativo' : 'Inativo'}</span></td><td class="action-cell">${menu}</td></tr>`;
  }
  function bindSearch() {
    const search = $('#searchList');
    const content = $('#content');
    if (!search || !content) return;
    const rows = $$('tbody tr', content);
    if (!rows.length) return;
    const empty = document.createElement('div');
    empty.className = 'card empty admin-empty admin-search-empty';
    empty.hidden = true;
    empty.innerHTML = '<span class="admin-empty-icon" aria-hidden="true">⌕</span><h2>Nenhum resultado encontrado</h2><p>Tente outro termo de busca.</p>';
    ($('.table-wrap', content) || content.lastElementChild)?.after(empty);
    search.addEventListener('input', event => {
      const term = event.target.value.trim().toLocaleLowerCase('pt-BR');
      let visible = 0;
      rows.forEach(row => {
        row.hidden = !row.textContent.toLocaleLowerCase('pt-BR').includes(term);
        if (!row.hidden) visible++;
      });
      empty.hidden = visible > 0;
    });
  }

  const productEditorSections = [
    { key: 'basic', label: 'Informações básicas', help: 'Nome, endereço do produto e classificação.', fields: [
      ['name', 'Nome do produto', 'text', true], ['slug', 'Slug / URL', 'slug', true],
      ['environment_id', 'Ambiente', 'relation', true, 'environments'], ['category_id', 'Subcategoria', 'relation', true, 'categories'], ['type_id', 'Tipo (opcional)', 'producttypes', false, 'category_types'],
      ['sku', 'Código / SKU (opcional)', 'text'], ['brand_id', 'Marca (opcional)', 'relation', false, 'brands']
    ] },
    { key: 'price', label: 'Preço e condições', help: 'Informe o preço à vista. No cartão, o site acrescenta 10% de juros em qualquer número de parcelas.', fields: [
      ['price', 'Preço normal', 'number', true], ['promotional_price', 'Preço promocional (opcional)', 'number'],
      ['installment_enabled', 'Permitir parcelamento', 'checkbox'], ['max_installments', 'Máximo de parcelas', 'number']
    ] },
    { key: 'photos', label: 'Mídia', help: 'Adicione a capa e a galeria principal. Essas mídias sempre pertencem à cor de origem definida na aba Cores.', fields: [
      ['gallery', 'Galeria de Mídia do Produto', 'productmedia'],
      ['og_image_url', 'Imagem de compartilhamento (opcional)', 'file']
    ] },
    { key: 'variations', label: 'Cores', help: 'Selecione acabamentos e informe estoque e fotos de cada opção.', fields: [
      ['variations_ui', 'Variações do produto']
    ] },
    { key: 'product_options', label: 'Opções do Produto', help: 'Opções realmente escolhidas pelo cliente, como pés, portas ou LED. Espelho e ripado são características informativas.', fields: [
      ['product_options_ui', 'Opções do Produto']
    ] },
    { key: 'benefits', label: 'Benefícios / Selos', help: 'Escolha nenhum, um ou os dois benefícios.', fields: [
      ['benefits', 'Benefícios e Selos'], ['free_city_shipping', 'Frete grátis', 'checkbox'], ['free_assembly', 'Armação gratuita', 'checkbox']
    ] },
    { key: 'description', label: 'Descrição', help: 'Apresente o produto e registre suas especificações.', fields: [
      ['short_description', 'Descrição curta', 'textarea'], ['description', 'Descrição completa', 'textarea'],
      ['specifications_text', 'Especificações — uma por linha (ex.: Lugares: 3)', 'textarea'],
      ['dimensions', 'Medidas do produto', 'dimensions'], ['material', 'Material', 'materials'],
      ['product_characteristics', 'Características do produto', 'productcharacteristics'], ['warranty', 'Garantia', 'text']
    ] },
    { key: 'publication', label: 'Publicação', help: 'Produtos novos são publicados ao salvar. Para ativar ou desativar um produto depois, use o menu de ações na lista.', fields: [
      ['whatsapp_enabled', 'Permitir compra pelo WhatsApp', 'checkbox'], ['cart_enabled', 'Permitir adicionar à sacola', 'checkbox'],
      ['featured', 'Produto em destaque', 'checkbox'], ['best_seller', 'Mais vendido', 'checkbox'],
      ['new_arrival', 'Lançamento', 'checkbox'], ['on_sale', 'Em oferta', 'checkbox'],
      ['is_campaign', 'Produto em campanha', 'checkbox'],
      ['sort_order', 'Ordem de exibição', 'number'], ['meta_title', 'Título SEO (opcional)', 'text'],
      ['meta_description', 'Descrição SEO (opcional)', 'textarea']
    ] }
  ];
  const productFields = productEditorSections.flatMap(section => section.fields);
  const reservedProductOptionSlugs = new Set(['espelho', 'ripado']);
  const productOptionTemplates = [];
  function newProductOptionValue(source = {}, selectedByDefault = false) {
    return {
      key: source.key || source.id || crypto.randomUUID(), id: source.id || null,
      label: source.label || '', slug: source.slug || slugify(source.label || ''),
      selected: source.selected ?? selectedByDefault
    };
  }
  function newProductOptionGroup(source = {}, persisted = false) {
    const sourceValues = source.values || source.product_option_values || [];
    return {
      key: source.key || source.id || crypto.randomUUID(), id: source.id || null,
      name: source.name || '', slug: source.slug || slugify(source.name || ''),
      custom: source.custom ?? !productOptionTemplates.some(template => template.slug === source.slug),
      values: sourceValues.map(value => newProductOptionValue(value, persisted || Boolean(source.id)))
    };
  }
  function normaliseProductOptionGroups(source = [], includeTemplates = true) {
    const incoming = [...(Array.isArray(source) ? source : [])]
      .filter(group => !reservedProductOptionSlugs.has(slugify(group.slug || group.name || '')))
      .sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0)).map(group => {
      const values = [...(group.values || group.product_option_values || [])].sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0));
      return newProductOptionGroup({ ...group, values }, Boolean(group.id || group.product_option_values));
    });
    if (!includeTemplates) return incoming;
    const groups = productOptionTemplates.map(template => {
      const saved = incoming.find(group => group.slug === template.slug);
      const values = template.values.map(value => {
        const current = saved?.values.find(item => item.slug === value.slug);
        return newProductOptionValue(current || value, Boolean(current));
      });
      for (const extra of (saved?.values || []).filter(item => !template.values.some(value => value.slug === item.slug))) values.push(extra);
      return { key: saved?.key || crypto.randomUUID(), id: saved?.id || null, name: template.name, slug: template.slug, custom: false, values };
    });
    groups.push(...incoming.filter(group => !productOptionTemplates.some(template => template.slug === group.slug)));
    return groups;
  }
  function selectedProductOptionPayload(groups, strict = true) {
    const result = [], groupSlugs = new Set();
    for (const [groupIndex, group] of (groups || []).entries()) {
      const selected = (group.values || []).filter(value => value.selected);
      if (!selected.length) continue;
      const name = String(group.name || '').trim(), slug = slugify(group.slug || name);
      if (!name || !slug) { if (strict) throw new Error(`Informe o nome da opção ${groupIndex + 1}.`); continue; }
      if (reservedProductOptionSlugs.has(slug)) throw new Error('Espelho e Ripado devem ser preenchidos em Características do Produto.');
      if (groupSlugs.has(slug)) throw new Error(`A opção “${name}” está repetida.`);
      groupSlugs.add(slug);
      const valueSlugs = new Set(), values = selected.map((value, valueIndex) => {
        const label = String(value.label || '').trim(), valueSlug = slugify(value.slug || label);
        if (!label || !valueSlug) throw new Error(`Informe a alternativa ${valueIndex + 1} de “${name}”.`);
        if (valueSlugs.has(valueSlug)) throw new Error(`A alternativa “${label}” está repetida em “${name}”.`);
        valueSlugs.add(valueSlug);
        return { label, slug: valueSlug };
      });
      result.push({ name, slug, values });
    }
    return result;
  }
  function productOptionGroupsMarkup(groups, mode = 'product') {
    const prefix = mode === 'mass' ? 'mass-option' : 'product-option';
    return `<div class="product-option-groups">${groups.map(group => {
      const values = group.values.map(value => group.custom
        ? `<div class="${value.selected ? 'is-selected' : ''}"><input type="checkbox" aria-label="Disponibilizar alternativa" data-${prefix}-value-toggle="${esc(value.key)}" data-option-group-key="${esc(group.key)}" ${value.selected ? 'checked' : ''}><input data-${prefix}-value-label="${esc(value.key)}" data-option-group-key="${esc(group.key)}" value="${esc(value.label)}" placeholder="Ex.: Com pés"><button type="button" data-${prefix}-value-remove="${esc(value.key)}" data-option-group-key="${esc(group.key)}" aria-label="Excluir alternativa">×</button></div>`
        : `<label class="${value.selected ? 'is-selected' : ''}"><input type="checkbox" data-${prefix}-value-toggle="${esc(value.key)}" data-option-group-key="${esc(group.key)}" ${value.selected ? 'checked' : ''}><b>${esc(value.label)}</b></label>`).join('');
      return `<article class="product-option-admin-card" data-option-group="${esc(group.key)}"><header>${group.custom ? `<label>Nome da opção<input data-${prefix}-group-name="${esc(group.key)}" value="${esc(group.name)}" placeholder="Ex.: Pés"></label>` : `<div><h3>${esc(group.name)}</h3><small>Opcional · independente das cores</small></div>`}${group.custom ? `<button type="button" class="danger" data-${prefix}-group-remove="${esc(group.key)}">Excluir opção</button>` : ''}</header><div class="product-option-values">${values}</div>${group.custom ? `<button type="button" class="secondary product-option-add-value" data-${prefix}-value-add="${esc(group.key)}">+ Adicionar alternativa</button>` : ''}</article>`;
    }).join('')}</div><button type="button" class="secondary product-option-add-group" data-${prefix}-group-add>+ Adicionar outra opção</button>`;
  }
  function productOptionsEditorHtml() {
    return `<div class="product-options-editor"><div class="product-options-intro"><b>Opções escolhidas pelo cliente</b><p>Use esta área somente para opções de compra, como pés, portas ou LED. Material, espelho e ripado ficam em Características do Produto.</p></div><div id="productOptionsEditorBody"></div></div>`;
  }
  function renderProductOptionsEditor() {
    const root = $('#productOptionsEditorBody');
    if (root) root.innerHTML = productOptionGroupsMarkup(editorState?.productOptions || []);
  }
  function optionGroupByKey(groups, key) { return (groups || []).find(group => group.key === key) || null; }
  function addCustomProductOption(groups) {
    groups.push(newProductOptionGroup({ custom: true, name: '', slug: '', values: [{ label: '', selected: false }, { label: '', selected: false }] }));
  }
  function bindProductOptionsEditor() {
    const root = $('#productOptionsEditorBody');
    if (!root) return;
    root.addEventListener('change', event => {
      const valueKey = event.target.dataset.productOptionValueToggle;
      if (!valueKey) return;
      const group = optionGroupByKey(editorState.productOptions, event.target.dataset.optionGroupKey);
      const value = group?.values.find(item => item.key === valueKey);
      if (value) value.selected = event.target.checked;
      renderProductOptionsEditor(); setProductEditorDirty();
    });
    root.addEventListener('input', event => {
      const groupKey = event.target.dataset.productOptionGroupName;
      if (groupKey) { const group = optionGroupByKey(editorState.productOptions, groupKey); if (group) { group.name = event.target.value; group.slug = slugify(event.target.value); } return; }
      const valueKey = event.target.dataset.productOptionValueLabel;
      if (valueKey) { const group = optionGroupByKey(editorState.productOptions, event.target.dataset.optionGroupKey); const value = group?.values.find(item => item.key === valueKey); if (value) { value.label = event.target.value; value.slug = slugify(event.target.value); } }
    });
    root.addEventListener('click', event => {
      if (event.target.closest('[data-product-option-group-add]')) { addCustomProductOption(editorState.productOptions); renderProductOptionsEditor(); setProductEditorDirty(); return; }
      const addValue = event.target.closest('[data-product-option-value-add]');
      if (addValue) { optionGroupByKey(editorState.productOptions, addValue.dataset.productOptionValueAdd)?.values.push(newProductOptionValue()); renderProductOptionsEditor(); setProductEditorDirty(); return; }
      const removeGroup = event.target.closest('[data-product-option-group-remove]');
      if (removeGroup) { editorState.productOptions = editorState.productOptions.filter(group => group.key !== removeGroup.dataset.productOptionGroupRemove); renderProductOptionsEditor(); setProductEditorDirty(); return; }
      const removeValue = event.target.closest('[data-product-option-value-remove]');
      if (removeValue) { const group = optionGroupByKey(editorState.productOptions, removeValue.dataset.optionGroupKey); if (group) group.values = group.values.filter(value => value.key !== removeValue.dataset.productOptionValueRemove); renderProductOptionsEditor(); setProductEditorDirty(); }
    });
  }
  async function saveProductOptions(productId, groups) {
    const { error } = await db.rpc('replace_product_options', { target_product_id: productId, option_groups: groups });
    if (error) throw error;
  }
  function productMaterialFlags(value) {
    const source = String(value || '').toLocaleUpperCase('pt-BR');
    return { mdf: /(^|[^A-Z0-9])MDF([^A-Z0-9]|$)/.test(source), mdp: /(^|[^A-Z0-9])MDP([^A-Z0-9]|$)/.test(source) };
  }
  function productMaterialsEditorHtml(record = {}) {
    const original = String(record.material || '');
    const selected = productMaterialFlags(original);
    const legacy = original && (selected.mdf === selected.mdp);
    return `<fieldset class="field product-material-field"><legend>Material</legend><p>Escolha uma única característica informativa.</p><div class="product-material-options"><label><input name="material_feature" value="MDF" type="radio" ${selected.mdf && !selected.mdp ? 'checked' : ''}><span class="admin-material-seal is-mdf" aria-hidden="true">MDF</span><b>MDF</b></label><label><input name="material_feature" value="MDP" type="radio" ${selected.mdp && !selected.mdf ? 'checked' : ''}><span class="admin-material-seal is-mdp" aria-hidden="true">MDP</span><b>MDP</b></label></div>${legacy ? `<small class="product-characteristic-legacy">Valor anterior “${esc(original)}” preservado. Escolha MDF ou MDP para atualizar sem perda silenciosa.</small>` : ''}<input type="hidden" name="material_original" value="${esc(original)}"></fieldset>`;
  }
  function productMaterialValueFromForm(form) {
    const original = form.elements.material_original?.value?.trim() || '';
    const selected = form.elements.material_feature?.value || '';
    return selected || original;
  }
  function productCharacteristicsEditorHtml(record = {}) {
    const mirror = record.mirror_feature || '';
    const ribbed = record.ribbed_feature || '';
    const choices = (name, current, withLabel, withoutLabel) => `<div class="product-characteristic-group"><b>${name === 'mirror_feature' ? 'Espelho' : 'Ripado'}</b><div><label><input type="radio" name="${name}" value="with" ${current === 'with' ? 'checked' : ''}> ${withLabel}</label><label><input type="radio" name="${name}" value="without" ${current === 'without' ? 'checked' : ''}> ${withoutLabel}</label><label><input type="radio" name="${name}" value="" ${!current ? 'checked' : ''}> Não informar</label></div></div>`;
    return `<fieldset class="field full product-characteristics-field"><legend>Características do produto</legend><p>Estas etiquetas são apenas informativas e não criam escolhas para o cliente.</p><div class="product-characteristics-options">${choices('mirror_feature', mirror, 'Com espelho', 'Sem espelho')}${choices('ribbed_feature', ribbed, 'Com ripado', 'Sem ripado')}</div></fieldset>`;
  }
  function formatSpecificationsText(specifications) {
    if (!specifications || typeof specifications !== 'object' || Array.isArray(specifications)) return '';
    return Object.entries(specifications).map(([key, value]) => `${key}: ${typeof value === 'string' ? value : JSON.stringify(value)}`).join('\n');
  }
  function parseSpecificationsText(value) {
    const specifications = {};
    String(value || '').split(/\r?\n/).forEach((line, index) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      const separator = trimmed.indexOf(':');
      if (separator < 1 || !trimmed.slice(separator + 1).trim()) throw new Error(`Especificação inválida na linha ${index + 1}. Use o formato Nome: valor.`);
      specifications[trimmed.slice(0, separator).trim()] = trimmed.slice(separator + 1).trim();
    });
    return specifications;
  }
  function parseProductDimension(value) {
    if (value === null || value === undefined || String(value).trim() === '') return null;
    const parsed = Number(String(value).trim().replace(',', '.'));
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }
  function productDimensionText(value) {
    return value === null || value === undefined || value === '' ? '' : String(value).replace('.', ',');
  }
  function parseLegacyProductDimensions(value) {
    const source = typeof value === 'object' && value !== null ? String(value.description || '') : String(value || '');
    const parsed = {};
    [['largura', 'largura'], ['altura', 'altura'], ['profundidade', 'profundidade']].forEach(([key, label]) => {
      const afterLabel = new RegExp(`${label}\\s*[:=\\-]?\\s*(\\d+(?:[.,]\\d+)?)`, 'i').exec(source);
      const beforeLabel = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(?:cm\\s*)?${label}`, 'i').exec(source);
      const match = afterLabel || beforeLabel;
      const number = parseProductDimension(match?.[1]);
      if (number !== null) parsed[key] = number;
    });
    return { source, ...parsed };
  }
  function normaliseProductDimensions(value) {
    const objectValue = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const legacy = parseLegacyProductDimensions(value);
    return {
      largura: parseProductDimension(objectValue.largura ?? objectValue.width) ?? legacy.largura,
      altura: parseProductDimension(objectValue.altura ?? objectValue.height) ?? legacy.altura,
      profundidade: parseProductDimension(objectValue.profundidade ?? objectValue.depth) ?? legacy.profundidade,
      description: legacy.source
    };
  }
  function formatProductDimensions(dimensions) {
    return [['largura', 'LARGURA'], ['altura', 'ALTURA'], ['profundidade', 'PROFUNDIDADE']]
      .filter(([key]) => dimensions[key] !== null && dimensions[key] !== undefined)
      .map(([key, label]) => `${productDimensionText(dimensions[key])} CM ${label}`)
      .join(' X ');
  }
  function productDimensionsEditorHtml(record = {}) {
    const dimensions = normaliseProductDimensions(record.dimensions);
    const hasLegacyValues = Boolean(dimensions.description) && [dimensions.largura, dimensions.altura, dimensions.profundidade].every(value => value === null || value === undefined);
    const generatedImage = (record.product_images || []).find(isDimensionsProductImage);
    const mainImage = productCover(record);
    const complete = ['largura', 'altura', 'profundidade'].every(key => dimensions[key] !== null && dimensions[key] !== undefined);
    const canGenerate = Boolean(record.id && mainImage && complete);
    const input = (key, label) => `<div class="product-dimension-input"><label for="f-dimension-${key}">${label}</label><div class="product-dimension-control"><input id="f-dimension-${key}" name="dimension_${key}" type="number" inputmode="decimal" min="0" step="any" value="${dimensions[key] ?? ''}" placeholder="Ex.: 45,5" aria-describedby="productDimensionsHelp"><span aria-hidden="true">cm</span></div></div>`;
    const hint = !record.id ? 'Salve o produto antes de gerar a imagem.' : !mainImage ? 'Adicione e salve uma foto principal para continuar.' : !complete ? 'Preencha largura, altura e profundidade.' : 'A foto original será preservada. As medidas atuais serão salvas ao gerar.';
    return `<fieldset class="field full product-dimensions-field"><legend>Medidas do produto</legend><p id="productDimensionsHelp">Preencha as medidas em centímetros (cm).</p><div class="product-dimensions-inputs">${input('largura', 'LARGURA')}${input('altura', 'ALTURA')}${input('profundidade', 'PROFUNDIDADE')}</div>${hasLegacyValues ? `<small class="product-dimensions-legacy">Medida antiga preservada: ${esc(dimensions.description)}</small>` : ''}<input type="hidden" name="dimensions_legacy_description" value="${hasLegacyValues ? esc(dimensions.description) : ''}"><div class="product-dimensions-photo-tool"><div class="product-dimensions-photo-copy"><b>Foto automática com medidas</b><small id="productDimensionsPhotoHint">${esc(hint)}</small></div><button id="generateDimensionsImage" class="secondary" type="button" ${canGenerate ? '' : 'disabled'}>${generatedImage ? '🔄 Regenerar Foto com Medidas' : '📐 Gerar Foto com Medidas'}</button><div id="productDimensionsPhotoPreview" class="product-dimensions-photo-preview" ${generatedImage ? '' : 'hidden'}>${generatedImage ? `<img src="${esc(generatedImage.image_url)}" alt="Foto do produto com medidas"><span>Imagem adicional da galeria</span>` : ''}</div><section id="productDimensionsMapping" class="product-dimensions-mapping" hidden aria-labelledby="productDimensionsMappingTitle"><header><div><b id="productDimensionsMappingTitle">Mapeamento visual do móvel</b><small id="productDimensionsMappingStatus">Analisando a foto principal…</small></div><span id="productDimensionsConfidence" class="product-dimensions-confidence"></span></header><p>Confira as linhas detectadas. Arraste os pontos azuis para ajustar o início e o fim de cada medida antes de salvar.</p><div class="product-dimensions-mapping-stage"><img id="productDimensionsMappingImage" alt="Foto principal usada para mapear as medidas"><svg id="productDimensionsMappingOverlay" aria-label="Pontos ajustáveis das setas de largura, altura e profundidade"></svg></div><footer><button id="cancelDimensionsMapping" class="secondary" type="button">Cancelar ajuste</button><button id="saveDimensionsMapping" type="button">Salvar foto com medidas</button></footer></section></div></fieldset>`;
  }
  function productDimensionsFromForm(form) {
    const dimensions = { ...(editorState?.record?.dimensions && typeof editorState.record.dimensions === 'object' ? editorState.record.dimensions : {}) };
    ['largura', 'altura', 'profundidade', 'width', 'height', 'depth'].forEach(key => delete dimensions[key]);
    const values = {};
    for (const key of ['largura', 'altura', 'profundidade']) {
      const raw = form.elements[`dimension_${key}`]?.value ?? '';
      const parsed = parseProductDimension(raw);
      if (raw.trim() !== '' && parsed === null) throw new Error(`A medida de ${key} deve ser um número maior ou igual a zero.`);
      if (parsed !== null) values[key] = parsed;
    }
    Object.assign(dimensions, values);
    const formatted = formatProductDimensions(values);
    const legacy = form.elements.dimensions_legacy_description?.value?.trim();
    if (formatted) dimensions.description = formatted;
    else if (legacy) dimensions.description = legacy;
    else delete dimensions.description;
    return dimensions;
  }
  function productMainImageRecord(record) {
    return [...(record?.product_images || [])]
      .filter(item => item.media_type !== 'video' && !isDimensionsProductImage(item))
      .sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || Number(a.sort_order || 0) - Number(b.sort_order || 0))[0] || null;
  }
  function currentProductDimensionValues() {
    const form = $('#editorForm');
    if (!form) return null;
    const values = {};
    for (const key of ['largura', 'altura', 'profundidade']) {
      const parsed = parseProductDimension(form.elements[`dimension_${key}`]?.value || '');
      if (parsed === null) return null;
      values[key] = parsed;
    }
    return values;
  }
  function syncDimensionsImageTool() {
    const button = $('#generateDimensionsImage');
    const hint = $('#productDimensionsPhotoHint');
    if (!button || !hint || editorState?.view !== 'products') return;
    const record = editorState.record;
    const hasMainImage = Boolean(productMainImageRecord(record));
    const complete = Boolean(currentProductDimensionValues());
    const generated = (record?.product_images || []).find(isDimensionsProductImage);
    const phase = editorState.dimensionsImagePhase || '';
    const busy = Boolean(phase);
    button.disabled = busy || !record?.id || !hasMainImage || !complete;
    button.textContent = phase === 'analyzing'
      ? 'Analisando foto…'
      : phase === 'saving'
        ? 'Salvando imagem…'
        : editorState.dimensionsMapping
          ? '🔄 Refazer análise visual'
          : generated ? '🔄 Regenerar Foto com Medidas' : '📐 Gerar Foto com Medidas';
    hint.textContent = phase === 'analyzing'
      ? 'Detectando o móvel principal, seus limites e a direção da profundidade.'
      : phase === 'saving'
        ? 'Criando e enviando a nova imagem. A foto original não será alterada.'
      : !record?.id
        ? 'Salve o produto antes de gerar a imagem.'
        : !hasMainImage
          ? 'Adicione e salve uma foto principal para continuar.'
          : !complete
            ? 'Preencha largura, altura e profundidade.'
            : editorState.dimensionsMapping
              ? 'Confira o mapeamento abaixo. Nada será gravado antes da sua confirmação.'
              : 'A foto será analisada antes de qualquer imagem ser salva.';
    if (editorState.dimensionsMapping) renderDimensionsMappingOverlay();
  }
  function drawDimensionArrow(context, x1, y1, x2, y2, scale) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const head = 12 * scale;
    const paint = (color, width) => {
      context.beginPath();
      context.moveTo(x1, y1); context.lineTo(x2, y2);
      for (const [x, y, direction] of [[x1, y1, angle + Math.PI], [x2, y2, angle]]) {
        context.moveTo(x, y);
        context.lineTo(x - head * Math.cos(direction - Math.PI / 6), y - head * Math.sin(direction - Math.PI / 6));
        context.moveTo(x, y);
        context.lineTo(x - head * Math.cos(direction + Math.PI / 6), y - head * Math.sin(direction + Math.PI / 6));
      }
      context.strokeStyle = color;
      context.lineWidth = width;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.stroke();
    };
    paint('rgba(255,255,255,.96)', 8 * scale);
    paint('#0757bd', 4 * scale);
  }
  function drawDimensionLabel(context, text, centerX, centerY, canvasWidth, canvasHeight, scale) {
    const fontSize = Math.max(15, 24 * scale);
    const horizontal = 14 * scale;
    const vertical = 9 * scale;
    const radius = 9 * scale;
    context.save();
    context.font = `800 ${fontSize}px Arial, sans-serif`;
    const width = context.measureText(text).width + horizontal * 2;
    const height = fontSize + vertical * 2;
    const left = Math.min(Math.max(6 * scale, centerX - width / 2), canvasWidth - width - 6 * scale);
    const top = Math.min(Math.max(6 * scale, centerY - height / 2), canvasHeight - height - 6 * scale);
    context.beginPath();
    context.roundRect(left, top, width, height, radius);
    context.shadowColor = 'rgba(0,20,55,.35)';
    context.shadowBlur = 12 * scale;
    context.shadowOffsetY = 3 * scale;
    context.fillStyle = 'rgba(5,50,112,.92)';
    context.fill();
    context.shadowColor = 'transparent';
    context.lineWidth = Math.max(1, 1.5 * scale);
    context.strokeStyle = 'rgba(255,255,255,.9)';
    context.stroke();
    context.fillStyle = '#fff';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, left + width / 2, top + height / 2 + scale);
    context.restore();
  }
  async function loadDimensionsImageCanvas(imageUrl, maxDimension = 2200) {
    let response;
    try { response = await fetch(imageUrl, { cache: 'no-store' }); }
    catch { throw new Error('Não foi possível carregar a foto principal para analisar as medidas.'); }
    if (!response.ok) throw new Error('Não foi possível carregar a foto principal para analisar as medidas.');
    let bitmap;
    try { bitmap = await createImageBitmap(await response.blob()); }
    catch { throw new Error('A foto principal não pôde ser processada pelo navegador.'); }
    const largest = Math.max(bitmap.width, bitmap.height);
    const resize = Math.min(1, maxDimension / largest);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * resize));
    canvas.height = Math.max(1, Math.round(bitmap.height * resize));
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    return { canvas, context };
  }
  function medianDimensionSample(values) {
    if (!values.length) return 0;
    values.sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)];
  }
  function clampDimensionPoint(value, minimum = 0, maximum = 1) {
    return Math.max(minimum, Math.min(maximum, value));
  }
  async function analyzeFurnitureForDimensions(imageUrl) {
    const { canvas, context } = await loadDimensionsImageCanvas(imageUrl, 420);
    const width = canvas.width;
    const height = canvas.height;
    const pixels = context.getImageData(0, 0, width, height).data;
    const total = width * height;
    const red = [], green = [], blue = [], borderSamples = [];
    const sampleStep = Math.max(1, Math.round(Math.min(width, height) / 110));
    const addSample = index => { borderSamples.push(index); red.push(pixels[index]); green.push(pixels[index + 1]); blue.push(pixels[index + 2]); };
    for (let x = 0; x < width; x += sampleStep) {
      addSample(x * 4); addSample(((height - 1) * width + x) * 4);
    }
    for (let y = sampleStep; y < height - sampleStep; y += sampleStep) {
      addSample((y * width) * 4); addSample((y * width + width - 1) * 4);
    }
    const background = [medianDimensionSample(red), medianDimensionSample(green), medianDimensionSample(blue)];
    let uniformSamples = 0;
    for (const offset of borderSamples) {
      if (Math.hypot(pixels[offset] - background[0], pixels[offset + 1] - background[1], pixels[offset + 2] - background[2]) < 38) uniformSamples += 1;
    }
    const borderUniformity = borderSamples.length ? uniformSamples / borderSamples.length : 0;
    const luminance = new Float32Array(total);
    for (let index = 0; index < total; index += 1) {
      const offset = index * 4;
      luminance[index] = pixels[offset] * .299 + pixels[offset + 1] * .587 + pixels[offset + 2] * .114;
    }
    let mask = new Uint8Array(total);
    const colorThreshold = borderUniformity > .58 ? 34 : 58;
    for (let y = 2; y < height - 2; y += 1) {
      for (let x = 2; x < width - 2; x += 1) {
        const index = y * width + x;
        const offset = index * 4;
        const distance = Math.hypot(pixels[offset] - background[0], pixels[offset + 1] - background[1], pixels[offset + 2] - background[2]);
        const gx = Math.abs(luminance[index + 1] - luminance[index - 1]);
        const gy = Math.abs(luminance[index + width] - luminance[index - width]);
        const edge = gx + gy;
        if (distance > colorThreshold || edge > (borderUniformity > .58 ? 45 : 70)) mask[index] = 1;
      }
    }
    for (let pass = 0; pass < 2; pass += 1) {
      const expanded = mask.slice();
      for (let y = 1; y < height - 1; y += 1) {
        for (let x = 1; x < width - 1; x += 1) {
          const index = y * width + x;
          if (!mask[index]) continue;
          expanded[index - 1] = expanded[index + 1] = expanded[index - width] = expanded[index + width] = 1;
          expanded[index - width - 1] = expanded[index - width + 1] = expanded[index + width - 1] = expanded[index + width + 1] = 1;
        }
      }
      mask = expanded;
    }
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let best = null;
    let foregroundTotal = 0;
    for (let start = 0; start < total; start += 1) {
      if (!mask[start] || visited[start]) continue;
      let head = 0, tail = 0;
      queue[tail++] = start;
      visited[start] = 1;
      let minX = width, minY = height, maxX = 0, maxY = 0;
      while (head < tail) {
        const index = queue[head++];
        const x = index % width;
        const y = Math.floor(index / width);
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        for (const neighbour of [index - 1, index + 1, index - width, index + width]) {
          if (neighbour < 0 || neighbour >= total || visited[neighbour] || !mask[neighbour]) continue;
          const neighbourX = neighbour % width;
          if (Math.abs(neighbourX - x) > 1) continue;
          visited[neighbour] = 1;
          queue[tail++] = neighbour;
        }
      }
      foregroundTotal += tail;
      if (tail < total * .0015) continue;
      const boxWidth = maxX - minX + 1;
      const boxHeight = maxY - minY + 1;
      const boxArea = boxWidth * boxHeight;
      const centerX = (minX + maxX) / 2 / width;
      const centerY = (minY + maxY) / 2 / height;
      const centerScore = 1 - Math.min(1, Math.hypot(centerX - .5, centerY - .53));
      const touches = Number(minX < 3) + Number(maxX > width - 4) + Number(minY < 3) + Number(maxY > height - 4);
      const score = tail * (.72 + centerScore * .28) + boxArea * .07 - touches * total * .025;
      if (!best || score > best.score) best = { minX, minY, maxX, maxY, count: tail, score, touches };
    }
    if (!best) throw new Error('Não foi possível identificar o móvel principal. Ajuste a foto principal e tente novamente.');
    const padding = Math.max(1, Math.round(Math.min(width, height) * .008));
    const bounds = {
      left: clampDimensionPoint((best.minX - padding) / width),
      top: clampDimensionPoint((best.minY - padding) / height),
      right: clampDimensionPoint((best.maxX + padding) / width),
      bottom: clampDimensionPoint((best.maxY + padding) / height)
    };
    const boxWidth = bounds.right - bounds.left;
    const boxHeight = bounds.bottom - bounds.top;
    const orientationBins = new Float64Array(18);
    let diagonalEnergy = 0;
    let allEdgeEnergy = 0;
    const xStart = Math.max(2, Math.floor(bounds.left * width));
    const xEnd = Math.min(width - 2, Math.ceil(bounds.right * width));
    const yStart = Math.max(2, Math.floor(bounds.top * height));
    const yEnd = Math.min(height - 2, Math.ceil(bounds.bottom * height));
    for (let y = yStart; y < yEnd; y += 2) {
      for (let x = xStart; x < xEnd; x += 2) {
        const index = y * width + x;
        const gx = luminance[index + 1] - luminance[index - 1];
        const gy = luminance[index + width] - luminance[index - width];
        const energy = Math.hypot(gx, gy);
        if (energy < 20) continue;
        allEdgeEnergy += energy;
        let lineAngle = Math.atan2(gy, gx) + Math.PI / 2;
        while (lineAngle < 0) lineAngle += Math.PI;
        while (lineAngle >= Math.PI) lineAngle -= Math.PI;
        const diagonalWeight = Math.abs(Math.sin(lineAngle * 2));
        if (diagonalWeight < .48) continue;
        const weighted = energy * diagonalWeight;
        orientationBins[Math.min(17, Math.floor(lineAngle / Math.PI * 18))] += weighted;
        diagonalEnergy += weighted;
      }
    }
    let orientationIndex = 0;
    for (let index = 1; index < orientationBins.length; index += 1) if (orientationBins[index] > orientationBins[orientationIndex]) orientationIndex = index;
    const orientationStrength = diagonalEnergy ? orientationBins[orientationIndex] / diagonalEnergy : 0;
    const detectedAngle = diagonalEnergy ? (orientationIndex + .5) / orientationBins.length * Math.PI : Math.atan2(boxHeight, boxWidth);
    const lineClusters = Array.from({ length: 28 }, () => ({ energy: 0, count: 0, minProjection: Infinity, maxProjection: -Infinity, minPoint: null, maxPoint: null }));
    const angleCos = Math.cos(detectedAngle);
    const angleSin = Math.sin(detectedAngle);
    if (diagonalEnergy) {
      for (let y = yStart; y < yEnd; y += 2) {
        for (let x = xStart; x < xEnd; x += 2) {
          const index = y * width + x;
          const gx = luminance[index + 1] - luminance[index - 1];
          const gy = luminance[index + width] - luminance[index - width];
          const energy = Math.hypot(gx, gy);
          if (energy < 20) continue;
          let lineAngle = Math.atan2(gy, gx) + Math.PI / 2;
          while (lineAngle < 0) lineAngle += Math.PI;
          while (lineAngle >= Math.PI) lineAngle -= Math.PI;
          const bin = Math.min(17, Math.floor(lineAngle / Math.PI * 18));
          const binDistance = Math.min(Math.abs(bin - orientationIndex), 18 - Math.abs(bin - orientationIndex));
          if (binDistance > 1) continue;
          const normalisedX = x / width;
          const normalisedY = y / height;
          const normal = -angleSin * normalisedX + angleCos * normalisedY;
          const projection = angleCos * normalisedX + angleSin * normalisedY;
          const clusterIndex = Math.max(0, Math.min(lineClusters.length - 1, Math.floor((normal + 1.5) / 3 * lineClusters.length)));
          const cluster = lineClusters[clusterIndex];
          cluster.energy += energy;
          cluster.count += 1;
          if (projection < cluster.minProjection) { cluster.minProjection = projection; cluster.minPoint = { x: normalisedX, y: normalisedY }; }
          if (projection > cluster.maxProjection) { cluster.maxProjection = projection; cluster.maxPoint = { x: normalisedX, y: normalisedY }; }
        }
      }
    }
    const depthCluster = lineClusters.reduce((bestCluster, cluster) => {
      const span = Math.max(0, cluster.maxProjection - cluster.minProjection);
      const score = cluster.energy * Math.sqrt(span);
      return !bestCluster || score > bestCluster.score ? { ...cluster, score, span } : bestCluster;
    }, null);
    const minimumDepthSpan = Math.min(boxWidth, boxHeight) * .12;
    const depthDetected = Boolean(depthCluster?.minPoint && depthCluster?.maxPoint && depthCluster.span >= minimumDepthSpan && depthCluster.count >= 3);
    const inset = .006;
    const point = (x, y) => ({ x: clampDimensionPoint(x, inset, 1 - inset), y: clampDimensionPoint(y, inset, 1 - inset) });
    const lines = {
      largura: [point(bounds.left, bounds.bottom), point(bounds.right, bounds.bottom)],
      altura: [point(bounds.left, bounds.bottom), point(bounds.left, bounds.top)],
      profundidade: depthDetected
        ? [point(depthCluster.minPoint.x, depthCluster.minPoint.y), point(depthCluster.maxPoint.x, depthCluster.maxPoint.y)]
        : [point(bounds.left, bounds.bottom), point(bounds.right, bounds.top)]
    };
    const boxAreaRatio = boxWidth * boxHeight;
    const fillRatio = best.count / Math.max(1, (best.maxX - best.minX + 1) * (best.maxY - best.minY + 1));
    const dominance = best.count / Math.max(1, foregroundTotal);
    const boundsScore = boxAreaRatio > .08 && boxAreaRatio < .92 ? 1 : boxAreaRatio > .035 ? .55 : .2;
    const depthScore = Math.min(1, orientationStrength * 4.2) * Math.min(1, diagonalEnergy / Math.max(1, allEdgeEnergy * .16));
    const edgePenalty = Math.max(.25, 1 - best.touches * .19);
    let confidence = clampDimensionPoint((borderUniformity * .18 + Math.min(1, dominance * 1.7) * .27 + Math.min(1, fillRatio * 2.2) * .18 + boundsScore * .17 + depthScore * .2) * edgePenalty);
    if (boxAreaRatio > .92 || best.touches >= 3) confidence = Math.min(confidence, .45);
    const furnitureBoundsReliable = confidence >= .58;
    if (!depthDetected) confidence = Math.min(confidence, .42);
    const requiredAdjustments = furnitureBoundsReliable && !depthDetected
      ? ['profundidade:0', 'profundidade:1']
      : confidence < .58
        ? ['largura:0', 'largura:1', 'altura:0', 'altura:1', 'profundidade:0', 'profundidade:1']
        : [];
    return { width, height, bounds, lines, confidence, depthDetected, manualRequired: requiredAdjustments.length > 0, requiredAdjustments, adjustedPoints: {} };
  }
  function dimensionMappingLabel(key, dimensions) {
    const labels = { largura: 'Largura', altura: 'Altura', profundidade: 'Profundidade' };
    return `${labels[key]}: ${productDimensionText(dimensions[key])} cm`;
  }
  function dimensionsMappingReady(mapping) {
    return !mapping?.manualRequired || (mapping.requiredAdjustments || []).every(key => mapping.adjustedPoints?.[key]);
  }
  function renderDimensionsMappingOverlay() {
    const mapping = editorState?.dimensionsMapping;
    const overlay = $('#productDimensionsMappingOverlay');
    if (!mapping || !overlay) return;
    const dimensions = currentProductDimensionValues();
    if (!dimensions) return;
    overlay.setAttribute('viewBox', `0 0 ${mapping.width} ${mapping.height}`);
    const radius = Math.max(5, Math.min(mapping.width, mapping.height) * .017);
    const stroke = Math.max(2.5, radius * .38);
    const mappedLine = key => {
      const [start, end] = mapping.lines[key];
      const x1 = start.x * mapping.width, y1 = start.y * mapping.height;
      const x2 = end.x * mapping.width, y2 = end.y * mapping.height;
      const middleX = (x1 + x2) / 2;
      const middleY = (y1 + y2) / 2;
      const dx = x2 - x1, dy = y2 - y1;
      const length = Math.max(1, Math.hypot(dx, dy));
      const labelOffset = radius * 2.25;
      const labelX = clampDimensionPoint(middleX - dy / length * labelOffset, 8, mapping.width - 8);
      const labelY = clampDimensionPoint(middleY + dx / length * labelOffset, 12, mapping.height - 8);
      return `<g class="dimension-map-line is-${key}"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="stroke-width:${stroke}px" marker-start="url(#dimensionMapArrow)" marker-end="url(#dimensionMapArrow)"></line><text x="${labelX}" y="${labelY}" style="font-size:${Math.max(11, radius * 1.35)}px">${esc(dimensionMappingLabel(key, dimensions))}</text><circle data-dimension-point="${key}:0" cx="${x1}" cy="${y1}" r="${radius}"></circle><circle data-dimension-point="${key}:1" cx="${x2}" cy="${y2}" r="${radius}"></circle></g>`;
    };
    overlay.innerHTML = `<defs><marker id="dimensionMapArrow" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto-start-reverse" markerUnits="strokeWidth"><path d="M 8 0 L 0 4 L 8 8" fill="none" stroke="#0757bd" stroke-width="1.5"></path></marker></defs><rect class="dimension-map-bounds" x="${mapping.bounds.left * mapping.width}" y="${mapping.bounds.top * mapping.height}" width="${(mapping.bounds.right - mapping.bounds.left) * mapping.width}" height="${(mapping.bounds.bottom - mapping.bounds.top) * mapping.height}"></rect>${mappedLine('largura')}${mappedLine('altura')}${mappedLine('profundidade')}`;
    const confidence = $('#productDimensionsConfidence');
    const status = $('#productDimensionsMappingStatus');
    const save = $('#saveDimensionsMapping');
    if (confidence) {
      confidence.textContent = mapping.manualRequired ? 'Revisão manual necessária' : `Confiança ${Math.round(mapping.confidence * 100)}%`;
      confidence.classList.toggle('is-warning', mapping.manualRequired);
    }
    const ready = dimensionsMappingReady(mapping);
    const adjusted = Object.keys(mapping.adjustedPoints || {}).length > 0;
    if (status) status.textContent = mapping.manualRequired && !ready
      ? mapping.requiredAdjustments.length === 2
        ? 'A profundidade não foi detectada com segurança. Ajuste seus dois pontos para liberar o salvamento.'
        : 'A detecção não teve confiança suficiente. Ajuste o início e o fim das três setas.'
      : adjusted
        ? 'Pontos ajustados manualmente. Confira as três linhas antes de salvar.'
        : 'Móvel principal detectado. Confira os limites e ajuste se necessário.';
    if (save) save.disabled = !ready || editorState.dimensionsImagePhase === 'saving';
  }
  function openDimensionsMappingEditor(imageUrl, mapping) {
    const section = $('#productDimensionsMapping');
    const image = $('#productDimensionsMappingImage');
    if (!section || !image) return;
    editorState.dimensionsMapping = mapping;
    image.src = imageUrl;
    section.hidden = false;
    renderDimensionsMappingOverlay();
    section.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function closeDimensionsMappingEditor() {
    const section = $('#productDimensionsMapping');
    if (section) section.hidden = true;
    if (editorState) delete editorState.dimensionsMapping;
    syncDimensionsImageTool();
  }
  function bindDimensionsMappingEditor() {
    const overlay = $('#productDimensionsMappingOverlay');
    if (!overlay) return;
    let drag = null;
    overlay.addEventListener('pointerdown', event => {
      const handle = event.target.closest?.('[data-dimension-point]');
      if (!handle || !editorState?.dimensionsMapping) return;
      const [key, pointIndex] = handle.dataset.dimensionPoint.split(':');
      drag = { key, pointIndex: Number(pointIndex), pointerId: event.pointerId };
      overlay.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    });
    overlay.addEventListener('pointermove', event => {
      if (!drag || drag.pointerId !== event.pointerId || !editorState?.dimensionsMapping) return;
      const rect = overlay.getBoundingClientRect();
      const point = editorState.dimensionsMapping.lines[drag.key]?.[drag.pointIndex];
      if (!point || !rect.width || !rect.height) return;
      point.x = clampDimensionPoint((event.clientX - rect.left) / rect.width, .006, .994);
      point.y = clampDimensionPoint((event.clientY - rect.top) / rect.height, .006, .994);
      editorState.dimensionsMapping.adjustedPoints[`${drag.key}:${drag.pointIndex}`] = true;
      renderDimensionsMappingOverlay();
      event.preventDefault();
    });
    const endDrag = event => {
      if (!drag || drag.pointerId !== event.pointerId) return;
      overlay.releasePointerCapture?.(event.pointerId);
      drag = null;
    };
    overlay.addEventListener('pointerup', endDrag);
    overlay.addEventListener('pointercancel', endDrag);
  }
  async function createDimensionsImageFile(imageUrl, dimensions, productName, mapping) {
    const { canvas, context } = await loadDimensionsImageCanvas(imageUrl, 2200);
    const width = canvas.width;
    const height = canvas.height;
    const scale = Math.max(.62, Math.min(1.9, Math.min(width, height) / 850));
    for (const key of ['largura', 'altura', 'profundidade']) {
      const [start, end] = mapping.lines[key];
      const x1 = start.x * width, y1 = start.y * height;
      const x2 = end.x * width, y2 = end.y * height;
      drawDimensionArrow(context, x1, y1, x2, y2, scale);
      const dx = x2 - x1, dy = y2 - y1;
      const length = Math.max(1, Math.hypot(dx, dy));
      const offset = 39 * scale;
      drawDimensionLabel(context, dimensionMappingLabel(key, dimensions), (x1 + x2) / 2 - dy / length * offset, (y1 + y2) / 2 + dx / length * offset, width, height, scale);
    }
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', .9));
    if (!blob) throw new Error('Não foi possível finalizar a imagem com medidas.');
    return new File([blob], `${slugify(productName || 'produto')}-medidas.webp`, { type: 'image/webp', lastModified: Date.now() });
  }
  function renderDimensionsImagePreview(image) {
    const preview = $('#productDimensionsPhotoPreview');
    if (!preview) return;
    preview.hidden = !image;
    preview.innerHTML = image ? `<img src="${esc(image.image_url)}" alt="Foto do produto com medidas"><span>Imagem adicional da galeria</span>` : '';
  }
  async function generateProductDimensionsImage() {
    if (editorState?.view !== 'products' || !editorState.record?.id || editorState.dimensionsImagePhase) return;
    const form = $('#editorForm');
    const mainImage = productMainImageRecord(editorState.record);
    let dimensions;
    try { dimensions = productDimensionsFromForm(form); }
    catch (error) { return toast(error.message, 'error'); }
    const complete = ['largura', 'altura', 'profundidade'].every(key => dimensions[key] !== null && dimensions[key] !== undefined);
    if (!mainImage) return toast('Adicione e salve uma foto principal antes de gerar a imagem.', 'error');
    if (!complete) return toast('Preencha largura, altura e profundidade antes de gerar a imagem.', 'error');
    editorState.dimensionsImagePhase = 'analyzing';
    syncDimensionsImageTool();
    try {
      const mapping = await analyzeFurnitureForDimensions(mainImage.image_url);
      openDimensionsMappingEditor(mainImage.image_url, mapping);
      toast(mapping.manualRequired ? 'Detecção incerta: ajuste os pontos manualmente antes de salvar.' : 'Mapeamento concluído. Confira os pontos antes de salvar.', mapping.manualRequired ? 'error' : undefined);
    } catch (error) {
      toast(explain(error), 'error');
    } finally {
      if (editorState) editorState.dimensionsImagePhase = '';
      syncDimensionsImageTool();
    }
  }
  async function saveProductDimensionsImage() {
    if (editorState?.view !== 'products' || !editorState.record?.id || editorState.dimensionsImagePhase || !editorState.dimensionsMapping) return;
    const mapping = editorState.dimensionsMapping;
    if (!dimensionsMappingReady(mapping)) return toast('Conclua o ajuste manual dos pontos indicados antes de salvar esta imagem.', 'error');
    const form = $('#editorForm');
    const mainImage = productMainImageRecord(editorState.record);
    let dimensions;
    try { dimensions = productDimensionsFromForm(form); }
    catch (error) { return toast(error.message, 'error'); }
    const complete = ['largura', 'altura', 'profundidade'].every(key => dimensions[key] !== null && dimensions[key] !== undefined);
    if (!mainImage) return toast('A foto principal não está mais disponível.', 'error');
    if (!complete) return toast('Preencha largura, altura e profundidade antes de salvar a imagem.', 'error');
    editorState.dimensionsImagePhase = 'saving';
    syncDimensionsImageTool();
    let uploaded = null;
    try {
      const file = await createDimensionsImageFile(mainImage.image_url, dimensions, editorState.record.name, mapping);
      const { error: dimensionsError } = await db.from('products').update({ dimensions }).eq('id', editorState.record.id);
      if (dimensionsError) throw dimensionsError;
      const existingResult = await db.from('product_images').select('*').eq('product_id', editorState.record.id).eq('image_role', 'dimensions').maybeSingle();
      if (existingResult.error) throw existingResult.error;
      uploaded = await upload('products', file, `${editorState.record.id}/dimensions`);
      const generatedStoragePath = uploaded.path;
      const row = {
        product_id: editorState.record.id,
        image_url: uploaded.url,
        storage_path: uploaded.path,
        alt_text: `${editorState.record.name || 'Produto'} com largura ${productDimensionText(dimensions.largura)} cm, altura ${productDimensionText(dimensions.altura)} cm e profundidade ${productDimensionText(dimensions.profundidade)} cm`,
        media_type: 'image', poster_url: null, poster_storage_path: null,
        is_cover: false, sort_order: 1, image_role: 'dimensions'
      };
      const savedResult = existingResult.data
        ? await db.from('product_images').update(row).eq('id', existingResult.data.id).select('*').single()
        : await db.from('product_images').insert(row).select('*').single();
      if (savedResult.error) throw savedResult.error;
      if (existingResult.data?.storage_path && existingResult.data.storage_path !== generatedStoragePath) {
        const { error: cleanupError } = await db.storage.from('products').remove([existingResult.data.storage_path]);
        if (cleanupError) console.warn('A versão anterior da foto com medidas foi mantida no Storage.', cleanupError);
      }
      uploaded = null;
      editorState.record.dimensions = dimensions;
      const mediaResult = await db.from('product_images').select('*').eq('product_id', editorState.record.id).order('sort_order');
      if (mediaResult.error) throw mediaResult.error;
      editorState.record.product_images = mediaResult.data || [];
      renderDimensionsImagePreview(savedResult.data);
      await loadGallery(editorState.record.id, 'product_images', 'product_id');
      notifyStorefront('product_images');
      closeDimensionsMappingEditor();
      toast(existingResult.data ? 'Foto com medidas regenerada com sucesso.' : 'Foto com medidas gerada com sucesso.');
    } catch (error) {
      if (uploaded?.path) await db.storage.from('products').remove([uploaded.path]);
      if (/image_role/i.test(error?.message || '')) toast('A migration da foto com medidas ainda não está disponível no Supabase.', 'error');
      else toast(explain(error), 'error');
    } finally {
      if (editorState) editorState.dimensionsImagePhase = '';
      syncDimensionsImageTool();
    }
  }
  function productBenefitBadgesMarkup(freeShipping, freeAssembly) {
    return [
      freeShipping ? '<span class="product-benefit-preview-badge is-shipping"><img src="assets/seal-free-shipping.png" alt="Frete grátis para a cidade"></span>' : '',
      freeAssembly ? '<span class="product-benefit-preview-badge is-assembly"><img src="assets/seal-free-assembly.png" alt="Armação gratuita"></span>' : ''
    ].join('');
  }
  function productBenefitsEditorHtml(record = {}) {
    const image = productCover(record) || record.og_image_url || '';
    const shipping = Boolean(record.free_city_shipping);
    const assembly = Boolean(record.free_assembly);
    return `<section class="product-benefit-editor" aria-labelledby="productBenefitTitle">
      <div class="product-benefit-settings">
        <header><span class="product-benefit-heading-icon" aria-hidden="true">${actionIcon('tools')}</span><div><h3 id="productBenefitTitle">Benefícios e Selos</h3><p>Marque os benefícios deste produto. O sistema aplica o visual automaticamente.</p></div></header>
        <div class="product-benefit-options">
          <label class="product-benefit-option"><input name="free_city_shipping" type="checkbox" ${shipping ? 'checked' : ''}><span class="product-benefit-option-art" aria-hidden="true"><img src="assets/seal-free-shipping.png" alt=""></span><span><b>Frete grátis para a cidade</b><small>Usar este selo no produto</small></span><i aria-hidden="true"></i></label>
          <label class="product-benefit-option"><input name="free_assembly" type="checkbox" ${assembly ? 'checked' : ''}><span class="product-benefit-option-art" aria-hidden="true"><img src="assets/seal-free-assembly.png" alt=""></span><span><b>Armação gratuita</b><small>Usar este selo no produto</small></span><i aria-hidden="true"></i></label>
        </div>
        <p class="product-benefit-note">Não é necessário escrever textos, escolher cores ou enviar imagens.</p>
      </div>
      <aside class="product-benefit-live-preview" aria-label="Prévia dos selos no card">
        <div class="product-benefit-preview-title"><span>PRÉ-VISUALIZAÇÃO</span><b>Atualização instantânea</b></div>
        <div class="product-benefit-preview-photo ${image ? 'has-image' : ''}" id="productBenefitPreviewPhoto">
          ${image ? `<img id="productBenefitPreviewImage" src="${esc(image)}" alt="Prévia da foto do produto">` : `<span class="product-benefit-photo-placeholder" id="productBenefitPhotoPlaceholder" aria-hidden="true">${actionIcon('grid')}</span>`}
          <div class="product-benefit-preview-badges" id="productBenefitPreviewBadges" ${shipping || assembly ? '' : 'hidden'}>${productBenefitBadgesMarkup(shipping, assembly)}</div>
        </div>
        <strong id="productBenefitPreviewName">${esc(record.name || 'Nome do produto')}</strong>
        <small id="productBenefitPreviewStatus">${shipping || assembly ? `${Number(shipping) + Number(assembly)} selo${shipping && assembly ? 's' : ''} selecionado${shipping && assembly ? 's' : ''}` : 'Nenhum selo selecionado'}</small>
      </aside>
    </section>`;
  }
  function syncProductBenefitPreview() {
    const shipping = Boolean($('[name="free_city_shipping"]')?.checked);
    const assembly = Boolean($('[name="free_assembly"]')?.checked);
    const badges = $('#productBenefitPreviewBadges');
    if (!badges) return;
    badges.innerHTML = productBenefitBadgesMarkup(shipping, assembly);
    badges.hidden = !shipping && !assembly;
    const count = Number(shipping) + Number(assembly);
    const status = $('#productBenefitPreviewStatus');
    if (status) status.textContent = count ? `${count} selo${count === 1 ? '' : 's'} selecionado${count === 1 ? '' : 's'}` : 'Nenhum selo selecionado';
  }
  function setProductBenefitPreviewImage(file) {
    if (!file) return;
    if (editorState?.previewObjectUrl) URL.revokeObjectURL(editorState.previewObjectUrl);
    editorState.previewObjectUrl = URL.createObjectURL(file);
    const photo = $('#productBenefitPreviewPhoto');
    if (!photo) return;
    let image = $('#productBenefitPreviewImage');
    if (!image) {
      $('#productBenefitPhotoPlaceholder')?.remove();
      image = document.createElement('img');
      image.id = 'productBenefitPreviewImage';
      image.alt = 'Prévia da foto do produto';
      photo.prepend(image);
    }
    image.src = editorState.previewObjectUrl;
    photo.classList.add('has-image');
  }
  function activateProductEditorTab(key, focus = false) {
    const dialog = $('#editorDialog');
    $$('[data-product-tab]', dialog).forEach(button => {
      const active = button.dataset.productTab === key;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
      if (active && focus) button.focus();
    });
    $$('[data-product-panel]', dialog).forEach(panel => { panel.hidden = panel.dataset.productPanel !== key; });
    if (editorState?.view === 'products') editorState.activeTab = key;
  }
  function setProductEditorDirty(dirty = true, message = '') {
    if (!['products', 'mass-products'].includes(editorState?.view)) return;
    editorState.dirty = dirty;
    const status = $('#productUnsavedStatus');
    if (!status) return;
    status.classList.toggle('has-changes', dirty);
    status.textContent = message || (dirty ? 'Alterações não salvas' : 'Sem alterações pendentes');
  }
  function productGalleryFileKey(file) {
    return `${file.name}:${file.size}:${file.lastModified}`;
  }
  function validatePendingProductImages(files) {
    for (const file of files) {
      if (!allowedImageTypes.has(file.type)) throw new Error(`“${file.name}” não é JPG, PNG ou WebP.`);
      if (file.size > maxImageBytes) throw new Error(`“${file.name}” ultrapassa o limite de 8 MB.`);
    }
  }
  function validatePendingProductMedia(files) {
    for (const file of files) {
      const image = allowedImageTypes.has(file.type);
      if (!image && !allowedVideoTypes.has(file.type)) throw new Error(`“${file.name}” deve ser uma foto JPG, PNG ou WebP, ou um vídeo MP4 ou WebM.`);
      if (image && file.size > maxImageBytes) throw new Error(`“${file.name}” ultrapassa o limite de 8 MB para fotos.`);
      if (!image && file.size > maxVideoBytes) throw new Error('O vídeo selecionado ultrapassa o tamanho máximo permitido de 50 MB.');
    }
  }
  function renderPendingProductGallery() {
    const root = $('#pendingGalleryPreview');
    if (!root || editorState?.view !== 'products') return;
    (editorState.previewObjectUrls || []).forEach(url => URL.revokeObjectURL(url));
    editorState.previewObjectUrls = [];
    const files = editorState.pendingGalleryFiles || [];
    if (!files.length) {
      root.innerHTML = '<p class="pending-gallery-empty">As novas fotos e vídeos aparecerão aqui antes de salvar.</p>';
      return;
    }
    root.innerHTML = files.map((file, index) => {
      const url = URL.createObjectURL(file);
      editorState.previewObjectUrls.push(url);
      const video = allowedVideoTypes.has(file.type);
      const cover = file === editorState.pendingCoverFile;
      const preview = video
        ? `<div class="product-media-video-preview"><video src="${esc(url)}" controls preload="metadata" muted playsinline></video></div>`
        : `<img src="${esc(url)}" alt="Prévia de ${esc(file.name)}">`;
      const label = video ? `NOVO VÍDEO ${index + 1}` : cover ? '<b>NOVA FOTO · CAPA</b>' : `NOVA FOTO ${index + 1}`;
      return `<figure data-pending-media="${index}" data-media-type="${video ? 'video' : 'image'}">${preview}<figcaption>${label}</figcaption><div class="gallery-actions">${!video && !cover ? `<button type="button" data-pending-cover="${index}">Capa</button>` : ''}<button type="button" data-pending-move="up" data-pending-index="${index}" ${index === 0 ? 'disabled' : ''} aria-label="Mover mídia para a esquerda">←</button><button type="button" data-pending-move="down" data-pending-index="${index}" ${index === files.length - 1 ? 'disabled' : ''} aria-label="Mover mídia para a direita">→</button><button type="button" class="danger" data-pending-delete="${index}" aria-label="Remover mídia antes de salvar">×</button></div></figure>`;
    }).join('');
    $$('[data-pending-cover]', root).forEach(button => button.onclick = () => {
      editorState.pendingCoverFile = files[Number(button.dataset.pendingCover)];
      setProductBenefitPreviewImage(editorState.pendingCoverFile);
      setProductEditorDirty();
      renderPendingProductGallery();
    });
    $$('[data-pending-move]', root).forEach(button => button.onclick = () => {
      const from = Number(button.dataset.pendingIndex);
      const to = button.dataset.pendingMove === 'up' ? from - 1 : from + 1;
      if (to < 0 || to >= files.length) return;
      [files[from], files[to]] = [files[to], files[from]];
      setProductEditorDirty();
      renderPendingProductGallery();
    });
    $$('[data-pending-delete]', root).forEach(button => button.onclick = () => {
      const [removed] = files.splice(Number(button.dataset.pendingDelete), 1);
      if (removed === editorState.pendingCoverFile) editorState.pendingCoverFile = editorState.record ? null : files.find(file => allowedImageTypes.has(file.type)) || null;
      if (editorState.pendingCoverFile) setProductBenefitPreviewImage(editorState.pendingCoverFile);
      setProductEditorDirty();
      renderPendingProductGallery();
    });
  }
  function addPendingProductMedia(fileList) {
    const incoming = [...(fileList || [])];
    if (!incoming.length || editorState?.view !== 'products') return;
    try { validatePendingProductMedia(incoming); }
    catch (error) { toast(error.message, 'error'); return; }
    const files = editorState.pendingGalleryFiles || (editorState.pendingGalleryFiles = []);
    const known = new Set(files.map(productGalleryFileKey));
    incoming.forEach(file => { if (!known.has(productGalleryFileKey(file))) files.push(file); });
    if ((editorState.existingGalleryCount || 0) + files.length > 10) {
      files.splice(Math.max(0, 10 - (editorState.existingGalleryCount || 0)));
      toast('A galeria aceita no máximo 10 mídias.', 'error');
    }
    if (!editorState.record && !editorState.pendingCoverFile) editorState.pendingCoverFile = files.find(file => allowedImageTypes.has(file.type)) || null;
    if (editorState.pendingCoverFile) setProductBenefitPreviewImage(editorState.pendingCoverFile);
    setProductEditorDirty();
    renderPendingProductGallery();
  }
  const fallbackProductColors = [
    ['Branco','branco','#F7F5EF','#E3E6E8','solid'],['Off White','off-white','#EEE7D5','#D9CFB8','solid'],['Bege','bege','#D9C6A5','#BFA989','solid'],
    ['Preto','preto','#202124','#08090A','solid'],['Cinza','cinza','#85898C','#62676B','solid'],['Marrom','marrom','#6B4423','#3F2717','solid'],
    ['Freijó','freijo','#B9723B','#7C421F','wood'],['Carvalho','carvalho','#B99B78','#806342','wood'],['Nogueira','nogueira','#694028','#3F2418','wood'],
    ['Imbuia','imbuia','#4A2B20','#281713','wood'],['Mel','mel','#C27B2B','#94541F','wood'],['Canela','canela','#A85526','#713617','wood'],
    ['Azul','azul','#164A96','#0B2D65','solid'],['Verde','verde','#1C6B55','#104638','solid'],['Rosé','rose','#EAB8C4','#D691A3','solid']
  ].map(([name,slug,hex,secondary_hex,type], index) => ({ id: `preset:${slug}`, name, slug, hex, secondary_hex, type, active: true, sort_order: (index + 1) * 10, persisted: false }));
  const normalizedColorName = value => slugify(String(value || '').replace(/\//g, ' '));
  async function loadProductColorCatalog() {
    const result = await db.from('product_colors').select('*').order('sort_order').order('name');
    if (!result.error) return { colors: result.data || [], available: true };
    if (['42P01','PGRST205'].includes(result.error.code) || /product_colors|schema cache/i.test(result.error.message || '')) return { colors: fallbackProductColors.map(color => ({ ...color })), available: false };
    throw result.error;
  }
  function catalogColor(id) { return (editorState?.colors || []).find(color => color.id === id) || null; }
  function colorSwatchBackground(primary, secondary = null) {
    const first = primary?.hex || '#ffffff', second = secondary?.hex || first;
    const base = secondary ? `linear-gradient(90deg,${first} 0 50%,${second} 50% 100%)` : `linear-gradient(${first},${first})`;
    const hasWood = primary?.type === 'wood' || secondary?.type === 'wood';
    return `${hasWood ? 'repeating-linear-gradient(105deg,transparent 0 5px,rgba(70,35,12,.18) 6px 7px,transparent 8px 12px),' : ''}${base}`;
  }
  function newVariantDraft(source = {}) {
    const explicitPrice = source.price ?? '';
    const adjustment = source.price_adjustment ?? '';
    return {
      key: source.key || crypto.randomUUID(), id: source.id || null, name: source.name || source.color_name || '',
      type: source.type || 'color', sku: source.sku || '', color_name: source.color_name || source.name || '',
      color_id: source.color_id || null, combination_color_id: source.combination_color_id || null,
      swatch_mode: source.swatch_mode || 'simple', color_hex: source.color_hex || '#ffffff',
      secondary_color_hex: source.secondary_color_hex || '#f2f2f2', swatch_image: source.swatch_image || '',
      swatch_storage_path: source.swatch_storage_path || '', price: explicitPrice, price_adjustment: adjustment,
      priceMode: source.priceMode || (explicitPrice !== '' && explicitPrice != null ? 'specific' : (Number(adjustment || 0) ? 'adjustment' : 'main')),
      stock: Number(source.stock || 0), low_stock_threshold: Number(source.low_stock_threshold || 0),
      active: source.active !== false, default_variant: Boolean(source.default_variant), display_order: Number(source.display_order || 0),
      variant_images: [...(source.variant_images || [])].sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0)),
      swatchFile: null, galleryFiles: [], removedImageIds: []
    };
  }
  function draftCatalogColors(draft) {
    let primary = catalogColor(draft.color_id), secondary = catalogColor(draft.combination_color_id);
    if (!primary) {
      const parts = String(draft.color_name || draft.name || '').split(/\s*[\/+]+\s*/);
      primary = (editorState?.colors || []).find(color => normalizedColorName(color.name) === normalizedColorName(parts[0]));
      if (!secondary && parts[1]) secondary = (editorState?.colors || []).find(color => normalizedColorName(color.name) === normalizedColorName(parts[1]));
    }
    return { primary, secondary };
  }
  function variantFromColors(primary, secondary = null) {
    return newVariantDraft({
      name: `${primary.name}${secondary ? ` / ${secondary.name}` : ''}`,
      color_name: `${primary.name}${secondary ? ` / ${secondary.name}` : ''}`,
      color_id: primary.id, combination_color_id: secondary?.id || null,
      swatch_mode: secondary ? 'composite' : 'simple', color_hex: primary.hex,
      secondary_color_hex: secondary?.hex || primary.secondary_hex || primary.hex,
      stock: 0, active: true, default_variant: !(editorState?.variants || []).length,
      display_order: (editorState?.variants || []).length
    });
  }
  function variantSwatchPreview(draft) {
    if (draft.swatchFile) {
      const url = URL.createObjectURL(draft.swatchFile);
      editorState.variantPreviewUrls.push(url);
      return `style="background-image:url('${esc(url)}')"`;
    }
    if (draft.swatch_mode === 'image' && draft.swatch_image) return `style="background-image:url('${esc(draft.swatch_image)}')"`;
    const { primary, secondary } = draftCatalogColors(draft);
    if (primary) return `style="background:${colorSwatchBackground(primary, secondary)}"`;
    const first = draft.color_hex || '#ffffff', second = draft.secondary_color_hex || first;
    return draft.swatch_mode === 'composite' ? `style="background:linear-gradient(90deg,${first} 0 50%,${second} 50% 100%)"` : `style="background:${first}"`;
  }
  function productOriginColorOptions(selected = '') {
    return `<option value="">Selecione a cor real das fotos principais</option>${(editorState?.colors || []).filter(color => color.active !== false && color.type !== 'combination').map(color => `<option value="${esc(color.id)}" ${String(color.id) === String(selected || '') ? 'selected' : ''}>${esc(color.name)}</option>`).join('')}`;
  }
  function isOriginVariant(draft) {
    return Boolean(editorState?.originColorId) && !draft?.combination_color_id && String(draft?.color_id || '') === String(editorState.originColorId);
  }
  function ensureOriginVariant() {
    const color = catalogColor(editorState?.originColorId);
    if (!color) return null;
    let origin = (editorState.variants || []).find(item => !item.combination_color_id && String(item.color_id || '') === String(color.id));
    if (!origin) {
      origin = (editorState.variants || []).find(item => !item.combination_color_id && !item.color_id && slugify(item.color_name || item.name || '') === color.slug);
      if (origin) origin.color_id = color.id;
    }
    if (!origin) { origin = variantFromColors(color); editorState.variants.unshift(origin); }
    origin.active = true;
    editorState.variants = [origin, ...editorState.variants.filter(item => item !== origin)];
    editorState.variants.forEach((item, index) => { item.default_variant = index === 0; item.display_order = index; });
    return origin;
  }
  function productVariationsEditorHtml(record = {}) {
    const legacyWarning = record.id && !record.origin_color_id ? '<div class="origin-color-warning" role="alert"><b>Produto antigo sem cor de origem</b><span>Confirme manualmente a cor real mostrada nas fotos principais antes de salvar. Nenhuma cor foi atribuída automaticamente.</span></div>' : '';
    return `<section class="variation-editor"><input id="productHasVariants" name="variants_enabled" type="checkbox" checked hidden><div class="origin-color-panel"><div><small>COR PRINCIPAL / COR DE ORIGEM</small><h3>Qual é a cor real das fotos da aba Mídia?</h3><p>A capa e toda a galeria principal pertencem a esta cor. Essa escolha é obrigatória e não será substituída pelas variações.</p></div><label>Cor de origem *<select id="productOriginColor" required>${productOriginColorOptions(editorState?.originColorId)}</select></label>${legacyWarning}</div><aside class="variant-stock-summary" aria-live="polite"><div><small>ESTOQUE TOTAL DO PRODUTO</small><b><output id="productVariantStockTotal">0</output> unidade(s)</b></div><p>Calculado automaticamente pela soma do estoque de todas as cores.</p></aside><div id="variationWorkspace"><div class="variation-enable-row"><div><h3>Outras cores do produto</h3><p>Selecione somente cores adicionais. As fotos enviadas abaixo permanecem secundárias e vinculadas à variação.</p></div></div><div id="productColorCatalog" class="product-color-catalog"></div><div class="color-builder-actions"><button id="showCustomColor" type="button">+ Adicionar outra cor</button><button id="showColorCombination" type="button">+ Criar combinação de duas cores</button></div><div id="customColorBuilder" class="color-builder" hidden><label>Nome da cor<input id="customColorName" maxlength="50" placeholder="Ex.: Champagne"></label><label>Acabamento<select id="customColorType"><option value="solid">Cor lisa</option><option value="wood">Madeira</option></select></label><label>Cor principal<input id="customColorHex" type="color" value="#d8c7a7"></label><label>Tom secundário<input id="customColorSecondary" type="color" value="#aa8861"></label><button id="confirmCustomColor" type="button">Adicionar cor</button></div><div id="combinationBuilder" class="color-builder combination-builder" hidden><label>Cor 1<select id="combinationColorOne"></select></label><label>Cor 2<select id="combinationColorTwo"></select></label><button id="confirmColorCombination" type="button">Adicionar combinação</button></div><div class="selected-colors-heading"><b id="selectedColorsCount">Cores do produto (0)</b><small>A cor de origem usa a galeria principal; as demais usam fotos próprias opcionais.</small></div><div id="productVariantList" class="variant-admin-list"></div></div></section>`;
  }
  function syncVariantDraftsFromDom() {
    if (editorState?.view !== 'products') return;
    $$('[data-variant-card]').forEach(card => {
      const draft = editorState.variants.find(item => item.key === card.dataset.variantCard);
      if (!draft) return;
      ['sku','price','price_adjustment','stock','priceMode'].forEach(name => {
        const input = card.querySelector(`[data-variant-field="${name}"]`);
        if (!input) return;
        draft[name] = name === 'stock' ? Number(input.value || 0) : input.value;
      });
      draft.active = true;
      if (draft.priceMode === 'main') { draft.price = ''; draft.price_adjustment = ''; }
      if (draft.priceMode === 'specific') draft.price_adjustment = '';
      if (draft.priceMode === 'adjustment') draft.price = '';
    });
  }
  function colorIsSelected(color) {
    return (editorState?.variants || []).some(draft => { const colors = draftCatalogColors(draft); return !colors.secondary && colors.primary?.id === color.id; });
  }
  function renderColorCatalog() {
    const root = $('#productColorCatalog');
    if (!root) return;
    const colors = (editorState.colors || []).filter(color => color.active !== false && color.type !== 'combination');
    root.innerHTML = colors.map(color => { const selected = colorIsSelected(color), origin = String(color.id) === String(editorState.originColorId || ''); return `<button type="button" class="product-color-option ${selected ? 'is-selected' : ''} ${origin ? 'is-origin' : ''}" data-color-option="${esc(color.id)}" aria-pressed="${selected}" ${origin ? 'disabled title="Cor de origem — não pode ser removida"' : ''}><span style="background:${colorSwatchBackground(color)}"></span><b>${esc(color.name)}</b>${origin ? '<i>ORIGEM</i>' : selected ? '<i>✓</i>' : ''}</button>`; }).join('');
    const options = colors.map(color => `<option value="${esc(color.id)}">${esc(color.name)}</option>`).join('');
    const first = $('#combinationColorOne'), second = $('#combinationColorTwo');
    if (first) first.innerHTML = options;
    if (second) { second.innerHTML = options; if (second.options.length > 1) second.selectedIndex = 1; }
    if ($('#selectedColorsCount')) $('#selectedColorsCount').textContent = `Cores do produto (${editorState.variants.length})`;
  }
  function variantFallbackImage() {
    const images = [...(editorState?.record?.product_images || [])].sort((a,b) => Number(b.is_cover) - Number(a.is_cover) || Number(a.sort_order || 0) - Number(b.sort_order || 0));
    return images[0]?.image_url || '';
  }
  function updateVariantStockSummary() {
    const total = (editorState?.variants || []).reduce((sum, draft) => sum + Math.max(0, Number(draft.stock || 0)), 0);
    const output = $('#productVariantStockTotal');
    if (output) output.textContent = String(total);
    return total;
  }
  function renderVariantEditor() {
    const root = $('#productVariantList');
    if (!root || editorState?.view !== 'products') return;
    (editorState.variantPreviewUrls || []).forEach(url => URL.revokeObjectURL(url));
    editorState.variantPreviewUrls = [];
    renderColorCatalog();
    const variants = editorState.variants || [];
    if (!variants.length) { root.innerHTML = '<div class="variant-empty"><b>Nenhuma cor selecionada</b><p>Toque nas opções acima. Cada cor vira uma variação automaticamente.</p></div>'; return; }
    root.innerHTML = variants.map((draft, index) => {
      const existingImages = draft.variant_images.filter(image => !draft.removedImageIds.includes(image.id));
      const gallery = [...existingImages.map((image, imageIndex) => ({ url: image.image_url, label: `Foto da cor ${imageIndex + 1}`, id: image.id })), ...draft.galleryFiles.map((file, fileIndex) => { const url = URL.createObjectURL(file); editorState.variantPreviewUrls.push(url); return { url, label: `Nova foto da cor ${existingImages.length + fileIndex + 1}`, fileIndex }; })];
      const fallback = variantFallbackImage(), cover = gallery[0]?.url || fallback;
      const available = Number(draft.stock || 0) > 0;
      return `<article class="variant-admin-card compact-variant-card ${available ? '' : 'is-out-of-stock'}" data-variant-card="${draft.key}"><header><span class="variant-admin-swatch" ${variantSwatchPreview(draft)}></span><div><b>${esc(draft.color_name || draft.name || `Cor ${index + 1}`)}</b><small>${draft.default_variant ? 'Cor padrão · ' : ''}${available ? `${Number(draft.stock)} em estoque` : 'Indisponível — estoque 0'}</small></div><button class="variant-remove" type="button" data-variant-delete aria-label="Remover ${esc(draft.color_name || draft.name)}">×</button></header><div class="variant-compact-body"><div class="variant-cover-preview">${cover ? `<img src="${esc(cover)}" alt="Prévia de ${esc(draft.color_name || draft.name)}">` : '<span>Sem foto</span>'}${!gallery.length && fallback ? '<small>Galeria principal</small>' : ''}</div><label class="variant-stock-field">Estoque<input data-variant-field="stock" type="number" min="0" step="1" value="${Number(draft.stock || 0)}"></label><label>Preço<select data-variant-field="priceMode"><option value="main" ${draft.priceMode === 'main' ? 'selected' : ''}>Usar preço principal</option><option value="specific" ${draft.priceMode === 'specific' ? 'selected' : ''}>Preço específico</option><option value="adjustment" ${draft.priceMode === 'adjustment' ? 'selected' : ''}>Acréscimo ao principal</option></select></label>${draft.priceMode === 'specific' ? `<label>Valor específico<input data-variant-field="price" type="number" min="0" step="0.01" value="${esc(draft.price)}" placeholder="R$ 0,00"></label>` : ''}${draft.priceMode === 'adjustment' ? `<label>Acréscimo<input data-variant-field="price_adjustment" type="number" min="0" step="0.01" value="${esc(draft.price_adjustment)}" placeholder="R$ 0,00"></label>` : ''}<label class="variant-gallery-add">+ Enviar fotos<input data-variant-gallery type="file" accept="image/jpeg,image/png,image/webp" multiple></label></div><div class="variant-gallery-grid compact-gallery">${gallery.map(image => `<figure><img src="${esc(image.url)}" alt=""><figcaption>${esc(image.label)}</figcaption><button type="button" ${image.id ? `data-variant-image-delete="${image.id}"` : `data-variant-new-image-delete="${image.fileIndex}"`}>×</button></figure>`).join('') || '<p>Nenhuma foto específica — será usada a galeria principal.</p>'}</div><details class="variant-advanced"><summary>Configurações avançadas</summary><div><label>SKU da variação<input data-variant-field="sku" value="${esc(draft.sku)}" placeholder="Gerado automaticamente ao salvar"></label><button type="button" data-variant-default ${draft.default_variant ? 'disabled' : ''}>${draft.default_variant ? 'Cor padrão atual' : 'Definir como padrão'}</button><small>Código da cor: ${esc(draft.color_id || 'legado')} ${draft.combination_color_id ? `+ ${esc(draft.combination_color_id)}` : ''}</small></div></details></article>`;
    }).join('');
    variants.forEach(draft => {
      if (!isOriginVariant(draft)) return;
      const card = root.querySelector(`[data-variant-card="${CSS.escape(draft.key)}"]`);
      if (!card) return;
      card.classList.add('is-origin-variant');
      card.querySelector('[data-variant-delete]')?.remove();
      card.querySelector('.variant-gallery-add')?.remove();
      card.querySelector('[data-variant-default]')?.remove();
      const status = card.querySelector('header small');
      if (status) status.textContent = `Cor de origem · Galeria principal · ${Number(draft.stock || 0) > 0 ? `${Number(draft.stock)} em estoque` : 'Indisponível — estoque 0'}`;
      card.querySelector('header')?.insertAdjacentHTML('beforeend', '<span class="origin-variant-lock">ORIGEM</span>');
      card.querySelector('.variant-gallery-grid')?.insertAdjacentHTML('afterbegin', '<p class="origin-gallery-note"><b>Galeria principal / capa</b><br>As fotos desta cor são gerenciadas exclusivamente na aba Mídia.</p>');
    });
    updateVariantStockSummary();
  }
  function bindVariantEditor() {
    const toggle = $('#productHasVariants'), workspace = $('#variationWorkspace');
    if (!toggle || !workspace) return;
    const originSelect = $('#productOriginColor');
    if (originSelect) originSelect.onchange = () => {
      syncVariantDraftsFromDom();
      const next = originSelect.value;
      const existing = editorState.variants.find(item => !item.combination_color_id && String(item.color_id || '') === String(next));
      const hasSecondaryPhotos = existing && ((existing.galleryFiles || []).length || (existing.variant_images || []).some(image => !existing.removedImageIds.includes(image.id)));
      if (hasSecondaryPhotos) { originSelect.value = editorState.originColorId || ''; return toast('Remova primeiro as fotos secundárias desta cor antes de defini-la como cor de origem.', 'error'); }
      editorState.originColorId = next;
      ensureOriginVariant();
      renderVariantEditor(); setProductEditorDirty();
    };
    workspace.addEventListener('change', event => {
      const card = event.target.closest('[data-variant-card]'), draft = card && editorState.variants.find(item => item.key === card.dataset.variantCard);
      if (!draft) return;
      syncVariantDraftsFromDom();
      if (event.target.matches('[data-variant-gallery]') && event.target.files?.length) { try { validatePendingProductImages([...event.target.files]); draft.galleryFiles.push(...event.target.files); } catch (error) { return toast(error.message, 'error'); } renderVariantEditor(); }
      if (event.target.matches('[data-variant-field="priceMode"]')) renderVariantEditor();
      setProductEditorDirty();
    });
    workspace.addEventListener('input', event => { if (event.target.matches('[data-variant-field]')) { syncVariantDraftsFromDom(); updateVariantStockSummary(); setProductEditorDirty(); } });
    workspace.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.matches('[data-color-option]')) {
        syncVariantDraftsFromDom(); const color = catalogColor(button.dataset.colorOption); if (!color) return;
        const existing = editorState.variants.findIndex(draft => !draft.combination_color_id && draftCatalogColors(draft).primary?.id === color.id);
        if (existing >= 0) editorState.variants.splice(existing, 1); else editorState.variants.push(variantFromColors(color));
        if (editorState.variants.length && !editorState.variants.some(item => item.default_variant)) editorState.variants[0].default_variant = true;
        renderVariantEditor(); setProductEditorDirty(); return;
      }
      if (button.id === 'showCustomColor') { $('#customColorBuilder').hidden = !$('#customColorBuilder').hidden; $('#combinationBuilder').hidden = true; return; }
      if (button.id === 'showColorCombination') { $('#combinationBuilder').hidden = !$('#combinationBuilder').hidden; $('#customColorBuilder').hidden = true; return; }
      if (button.id === 'confirmCustomColor') {
        const name = $('#customColorName').value.trim(), slug = slugify(name), type = $('#customColorType').value;
        if (!name) return toast('Informe o nome da nova cor.', 'error');
        if (editorState.colors.some(color => color.slug === slug)) return toast('Essa cor já existe no catálogo.', 'error');
        const color = { id: `local:${crypto.randomUUID()}`, name, slug, type, hex: $('#customColorHex').value, secondary_hex: $('#customColorSecondary').value, active: true, sort_order: editorState.colors.length * 10 + 10, persisted: false };
        editorState.colors.push(color);
        if (!editorState.originColorId) { editorState.originColorId = color.id; ensureOriginVariant(); }
        else editorState.variants.push(variantFromColors(color));
        const originSelect = $('#productOriginColor'); if (originSelect) originSelect.innerHTML = productOriginColorOptions(editorState.originColorId);
        ensureOriginVariant();
        renderVariantEditor(); setProductEditorDirty(); return;
      }
      if (button.id === 'confirmColorCombination') {
        syncVariantDraftsFromDom(); const primary = catalogColor($('#combinationColorOne').value), secondary = catalogColor($('#combinationColorTwo').value);
        if (!primary || !secondary) return toast('Selecione as duas cores da combinação.', 'error');
        if (primary.id === secondary.id) return toast('Escolha duas cores diferentes.', 'error');
        if (editorState.variants.some(draft => draft.color_id === primary.id && draft.combination_color_id === secondary.id)) return toast('Essa combinação já foi adicionada.', 'error');
        editorState.variants.push(variantFromColors(primary, secondary));
        if (!editorState.variants.some(item => item.default_variant)) editorState.variants[0].default_variant = true;
        renderVariantEditor(); setProductEditorDirty(); return;
      }
      const card = button.closest('[data-variant-card]'), index = card ? editorState.variants.findIndex(item => item.key === card.dataset.variantCard) : -1;
      if (index < 0) return; syncVariantDraftsFromDom(); const draft = editorState.variants[index];
      if (button.matches('[data-variant-default]')) editorState.variants.forEach((item, itemIndex) => { item.default_variant = itemIndex === index; });
      else if (button.matches('[data-variant-delete]')) editorState.variants.splice(index, 1);
      else if (button.matches('[data-variant-image-delete]')) draft.removedImageIds.push(button.dataset.variantImageDelete);
      else if (button.matches('[data-variant-new-image-delete]')) draft.galleryFiles.splice(Number(button.dataset.variantNewImageDelete), 1);
      else return;
      if (editorState.variants.length && !editorState.variants.some(item => item.default_variant)) editorState.variants[0].default_variant = true;
      renderVariantEditor(); setProductEditorDirty();
    });
  }
  function generatedVariantSku(draft, index) {
    const productPart = slugify($('[name="sku"]')?.value || $('[name="name"]')?.value || 'produto').replace(/-/g, '').slice(0, 18).toUpperCase() || 'PRODUTO';
    const colorPart = slugify(draft.color_name || draft.name || `cor-${index + 1}`).replace(/-/g, '').slice(0, 14).toUpperCase() || `COR${index + 1}`;
    const uniquePart = String(draft.id || draft.key).replace(/-/g, '').slice(0, 6).toUpperCase();
    return `${productPart}-${colorPart}-${uniquePart}`;
  }
  function validatedProductVariants() {
    syncVariantDraftsFromDom();
    const originColorId = editorState?.originColorId || $('#productOriginColor')?.value || '';
    if (!originColorId || !catalogColor(originColorId)) throw new Error('Selecione a COR PRINCIPAL / COR DE ORIGEM do produto.');
    editorState.originColorId = originColorId;
    const origin = ensureOriginVariant();
    if (!origin) throw new Error('A cor de origem selecionada não foi encontrada no catálogo.');
    const variants = editorState?.variants || [];
    const seen = new Set();
    variants.forEach((draft, index) => {
      draft.name = String(draft.color_name || draft.name || '').trim(); draft.color_name = draft.name; draft.display_order = index;
      if (!draft.name) throw new Error(`Informe o nome da cor ${index + 1}.`);
      if (!String(draft.sku || '').trim()) draft.sku = generatedVariantSku(draft, index);
      draft.active = true;
      const sku = draft.sku.trim().toLowerCase(); if (seen.has(sku)) throw new Error(`O SKU “${draft.sku}” está repetido.`); seen.add(sku);
      if (!Number.isInteger(Number(draft.stock)) || Number(draft.stock) < 0) throw new Error(`Revise o estoque de “${draft.name}”.`);
      if (draft.price !== '' && (!Number.isFinite(Number(draft.price)) || Number(draft.price) < 0)) throw new Error(`Revise o preço de “${draft.name}”.`);
      if (draft.price_adjustment !== '' && (!Number.isFinite(Number(draft.price_adjustment)) || Number(draft.price_adjustment) < 0)) throw new Error(`Revise o acréscimo de “${draft.name}”.`);
    });
    variants.forEach((item, index) => { item.default_variant = index === 0; item.display_order = index; });
    return { enabled: true, type: 'color', originColorId, variants };
  }
  async function persistPendingVariantColors(settings) {
    if (!settings.enabled) return;
    settings.variants.forEach(draft => {
      const { primary, secondary } = draftCatalogColors(draft);
      if (!draft.color_id && primary) draft.color_id = primary.id;
      if (!draft.combination_color_id && secondary) draft.combination_color_id = secondary.id;
    });
    const pendingIds = new Set([settings.originColorId, ...settings.variants.flatMap(draft => [draft.color_id, draft.combination_color_id])].filter(id => String(id || '').startsWith('local:') || String(id || '').startsWith('preset:')));
    if (!pendingIds.size) return;
    if (!editorState.colorsAvailable) throw new Error('Execute a migração 20261001_product_color_catalog.sql antes de cadastrar cores.');
    for (const pendingId of pendingIds) {
      const color = catalogColor(pendingId);
      if (!color) continue;
      const values = { name: color.name, slug: color.slug, hex: color.hex, secondary_hex: color.secondary_hex || null, type: color.type || 'solid', active: true, sort_order: Number(color.sort_order || 0) };
      const { data, error } = await db.from('product_colors').upsert(values, { onConflict: 'slug' }).select().single();
      if (error) throw error;
      settings.variants.forEach(draft => {
        if (draft.color_id === pendingId) draft.color_id = data.id;
        if (draft.combination_color_id === pendingId) draft.combination_color_id = data.id;
      });
      if (settings.originColorId === pendingId) settings.originColorId = data.id;
      if (editorState.originColorId === pendingId) editorState.originColorId = data.id;
      Object.assign(color, data, { persisted: true });
    }
  }
  async function saveProductVariants(productId, settings) {
    if (!settings.enabled) return;
    await persistPendingVariantColors(settings);
    const { data: persisted, error: loadError } = await db.from('product_variants').select('id,swatch_image,swatch_storage_path,variant_images(id,image_url,storage_path,is_cover)').eq('product_id', productId);
    if (loadError) throw loadError;
    const keepIds = new Set(settings.variants.map(item => item.id).filter(Boolean));
    for (const stale of (persisted || []).filter(item => !keepIds.has(item.id))) {
      const paths = [...(stale.variant_images || []).map(image => image.storage_path), stale.swatch_storage_path].filter(Boolean);
      const { error } = await db.from('product_variants').delete().eq('id', stale.id); if (error) throw error;
      if (paths.length) await db.storage.from('products').remove(paths);
    }
    await db.from('product_variants').update({ default_variant: false }).eq('product_id', productId);
    let defaultId = null;
    for (const [index, draft] of settings.variants.entries()) {
      let swatch = draft.swatch_image || null, swatchPath = draft.swatch_storage_path || null;
      if (draft.swatchFile) { const saved = await upload('products', draft.swatchFile, `${productId}/variants`); swatch = saved.url; swatchPath = saved.path; }
      const values = { product_id: productId, name: draft.name, type: 'color', sku: draft.sku.trim(), color_name: draft.color_name, swatch_mode: draft.swatch_mode, color_hex: draft.color_hex || null, secondary_color_hex: draft.swatch_mode === 'composite' ? draft.secondary_color_hex || null : null, swatch_image: draft.swatch_mode === 'image' ? swatch : null, swatch_storage_path: draft.swatch_mode === 'image' ? swatchPath : null, price: draft.price === '' ? null : Number(draft.price), price_adjustment: draft.price_adjustment === '' ? 0 : Number(draft.price_adjustment), stock: Number(draft.stock), low_stock_threshold: Number(draft.low_stock_threshold || 0), active: draft.active, default_variant: false, display_order: index };
      if (editorState.colorsAvailable) { values.color_id = draft.color_id || null; values.combination_color_id = draft.combination_color_id || null; }
      const result = draft.id ? await db.from('product_variants').update(values).eq('id', draft.id).select('id').single() : await db.from('product_variants').insert(values).select('id').single();
      if (result.error) throw result.error; const variantId = result.data.id; if (draft.default_variant) defaultId = variantId;
      if (draft.removedImageIds.length) { const removed = draft.variant_images.filter(image => draft.removedImageIds.includes(image.id)); const deletion = await db.from('variant_images').delete().in('id', draft.removedImageIds); if (deletion.error) throw deletion.error; const paths = removed.map(image => image.storage_path).filter(Boolean); if (paths.length) await db.storage.from('products').remove(paths); }
      const remaining = draft.variant_images.filter(image => !draft.removedImageIds.includes(image.id));
      const clearVariantCover = await db.from('variant_images').update({ is_cover: false }).eq('variant_id', variantId).eq('is_cover', true); if (clearVariantCover.error) throw clearVariantCover.error;
      for (const [fileIndex, file] of draft.galleryFiles.entries()) { const saved = await upload('products', file, `${productId}/variants/${variantId}`); const image = await db.from('variant_images').insert({ variant_id: variantId, image_url: saved.url, storage_path: saved.path, sort_order: remaining.length + fileIndex, is_cover: false }).select('id').single(); if (image.error) { await db.storage.from('products').remove([saved.path]); throw image.error; } }
      if (draft.swatchFile && draft.swatch_storage_path && draft.swatch_storage_path !== swatchPath) await db.storage.from('products').remove([draft.swatch_storage_path]);
    }
    if (defaultId) { const { error } = await db.from('product_variants').update({ default_variant: true }).eq('id', defaultId); if (error) throw error; }
  }
  async function productEditorMarkup(record) {
    const tabs = productEditorSections.map((section, index) => `<button type="button" role="tab" aria-selected="${index === 0}" tabindex="${index === 0 ? '0' : '-1'}" class="${index === 0 ? 'is-active' : ''}" data-product-tab="${section.key}">${esc(section.label)}</button>`).join('');
    const panels = [];
    for (const [index, section] of productEditorSections.entries()) {
      const fields = [];
      for (const field of section.fields) {
        if (field[0] === 'benefits') fields.push(productBenefitsEditorHtml(record));
        else if (field[0] === 'variations_ui') fields.push(productVariationsEditorHtml(record));
        else if (field[0] === 'product_options_ui') fields.push(productOptionsEditorHtml());
        else if (!['free_city_shipping', 'free_assembly'].includes(field[0])) fields.push(await fieldHtml(field, record));
      }
      panels.push(`<section class="product-editor-panel" role="tabpanel" data-product-panel="${section.key}" ${index === 0 ? '' : 'hidden'}><header><div><h3>${esc(section.label)}</h3><p>${esc(section.help)}</p></div><span>${index + 1} de ${productEditorSections.length}</span></header><div class="product-section-fields">${fields.join('')}</div></section>`);
    }
    return `<nav class="product-editor-tabs" role="tablist" aria-label="Seções do produto">${tabs}</nav><div class="product-editor-panels">${panels.join('')}</div>`;
  }
  async function productEditor(record = null) {
    if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.');
    resetEditorChrome();
    const commerceDefaults = {
      whatsapp_enabled: true,
      cart_enabled: true,
      free_city_shipping: false,
      free_assembly: false,
      is_campaign: false,
      max_installments: 12,
      stock_quantity: 0,
      low_stock_threshold: 5,
      sort_order: 0
    };
    const editRecord = record ? {
      ...commerceDefaults,
      ...record,
      specifications_text: formatSpecificationsText(record.specifications)
    } : { ...commerceDefaults, specifications_text: '' };
    const colorCatalog = await loadProductColorCatalog();
    let selectedTypeIds = record?.type_id ? [String(record.type_id)] : [];
    if (record?.id) {
      const assignmentResult = await db.from('product_category_types').select('category_type_id').eq('product_id', record.id);
      if (assignmentResult.error) throw assignmentResult.error;
      selectedTypeIds = [...new Set([...selectedTypeIds, ...(assignmentResult.data || []).map(item => String(item.category_type_id))])];
    }
    // Keep the defaults only for rendering a new product. The persistence
    // layer must receive a null record so it executes INSERT instead of
    // attempting PATCH /products?id=eq.undefined.
    editorState = {
      view: 'products', record: record ? editRecord : null, activeTab: 'basic', dirty: false, saving: false,
      typeIds: selectedTypeIds,
      existingGalleryCount: record?.product_images?.length || 0, pendingGalleryFiles: [], pendingCoverFile: null,
      previewObjectUrls: [], variantPreviewUrls: [], colors: colorCatalog.colors, colorsAvailable: colorCatalog.available,
      originColorId: record?.origin_color_id || '',
      variants: [...(record?.product_variants || [])].sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0)).map(newVariantDraft),
      productOptions: normaliseProductOptionGroups(record?.product_option_groups || [])
    };
    if (editorState.originColorId) {
      const hadPersistedVariants = editorState.variants.length > 0;
      const origin = ensureOriginVariant();
      if (!hadPersistedVariants && origin) origin.stock = Number(record?.stock_quantity || 0);
    }
    $('#editorDialog').classList.add('product-editor-dialog');
    $('#dialogEyebrow').textContent = 'CATÁLOGO';
    $('#dialogTitle').textContent = record ? 'Editar produto' : 'Novo produto';
    $('#editorFields').innerHTML = await productEditorMarkup(editRecord);
    renderVariantEditor();
    bindVariantEditor();
    renderProductOptionsEditor();
    bindProductOptionsEditor();
    const environmentSelect = $('[name="environment_id"]');
    const categorySelect = $('[name="category_id"]');
    const typeField = $('.product-type-field');
    const typeSelect = typeField?.querySelector('[name="type_id"]');
    if (environmentSelect && categorySelect) {
      const categoryOptions = [...categorySelect.options].slice(1).map(option => ({ value: option.value, label: option.textContent, environmentId: option.dataset.environmentId || '' }));
      const initialCategory = String(editRecord.category_id || '');
      const syncTypes = reset => {
        if (!typeSelect) return;
        const categoryId = categorySelect.value;
        typeField.querySelectorAll('.product-type-options label').forEach(label => {const match=String(label.dataset.categoryId)===String(categoryId);label.hidden=!match;if(reset&&!match)label.querySelector('input').checked=false});
        typeSelect.value=typeField.querySelector('.product-type-options input:checked:not([disabled])')?.value||'';
      };
      const syncSubcategories = reset => {
        const environmentId = environmentSelect.value;
        const selected = reset ? '' : (categorySelect.value || initialCategory);
        const matching = categoryOptions.filter(option => String(option.environmentId) === String(environmentId));
        categorySelect.innerHTML = `<option value="">${environmentId ? 'Selecione a subcategoria' : 'Selecione primeiro o ambiente'}</option>${matching.map(option => `<option value="${option.value}" data-environment-id="${option.environmentId}" ${String(option.value) === String(selected) ? 'selected' : ''}>${esc(option.label)}</option>`).join('')}`;
        categorySelect.disabled = !environmentId;
        categorySelect.setCustomValidity(environmentId && !matching.length ? 'Cadastre uma subcategoria ativa para este ambiente.' : '');
        syncTypes(reset);
      };
      syncSubcategories(false);
      environmentSelect.addEventListener('change', () => { syncSubcategories(true); setProductEditorDirty(); });
      categorySelect.addEventListener('change', () => { syncTypes(true); setProductEditorDirty(); });
      typeField?.querySelector('.product-type-options')?.addEventListener('change', () => {syncTypes(false);setProductEditorDirty()});
      typeField?.querySelector('.product-type-add button')?.addEventListener('click', async () => {
        const input=typeField.querySelector('.product-type-add input');const name=input.value.trim();const categoryId=categorySelect.value;
        if(!categoryId)return toast('Selecione uma subcategoria antes de adicionar um tipo.', 'error');
        if(!name)return input.focus();
        const button=typeField.querySelector('.product-type-add button');button.disabled=true;
        try {
          const result=await db.from('category_types').insert({category_id:categoryId,name,slug:slugify(name),active:true}).select('id,name,category_id').single();
          if(result.error)throw result.error;
          const label=document.createElement('label');label.dataset.categoryId=categoryId;const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.value=result.data.id;checkbox.checked=true;label.append(checkbox,document.createTextNode(` ${result.data.name}`));typeField.querySelector('.product-type-options').append(label);input.value='';syncTypes(false);setProductEditorDirty();notifyStorefront('category_types');
        } catch(error){toast(explain(error),'error')} finally {button.disabled=false}
      });
    }
    $('#existingGallery')?.insertAdjacentHTML('afterend', '<div class="pending-gallery-heading"><b>Novas mídias</b><small>Prévia antes de salvar</small></div><div id="pendingGalleryPreview" class="multi-images pending-gallery-preview product-media-grid"></div>');
    renderPendingProductGallery();
    $('#editorForm>footer .editor-footer-spacer')?.insertAdjacentHTML('beforebegin', '<span id="productUnsavedStatus" class="product-unsaved-status" role="status">Sem alterações pendentes</span>');
    $$('[data-product-tab]').forEach(button => {
      button.onclick = () => activateProductEditorTab(button.dataset.productTab);
      button.onkeydown = event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const tabs = $$('[data-product-tab]');
        const currentIndex = tabs.indexOf(button);
        const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (currentIndex + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        activateProductEditorTab(tabs[nextIndex].dataset.productTab, true);
      };
    });
    const numericRules = {
      price: { min: '0.01', step: '0.01' }, promotional_price: { min: '0.01', step: '0.01' },
      max_installments: { min: '1', max: '24', step: '1' }, sort_order: { min: '0', step: '1' }
    };
    Object.entries(numericRules).forEach(([name, rules]) => {
      const input = $(`[name="${name}"]`);
      Object.entries(rules).forEach(([attribute, value]) => input?.setAttribute(attribute, value));
    });
    $('[name="name"]')?.addEventListener('input', event => {
      if (!record) $('[name="slug"]').value = slugify(event.target.value);
      const previewName = $('#productBenefitPreviewName');
      if (previewName) previewName.textContent = event.target.value.trim() || 'Nome do produto';
    });
    $$('[name="free_city_shipping"], [name="free_assembly"]').forEach(input => input.addEventListener('change', syncProductBenefitPreview));
    $('[name="gallery"]')?.addEventListener('change', event => { addPendingProductMedia(event.target.files); event.target.value = ''; });
    $('[name="gallery_video"]')?.addEventListener('change', event => { addPendingProductMedia(event.target.files); event.target.value = ''; });
    $('[name="og_image_url"]')?.addEventListener('change', event => {
      const file = event.target.files?.[0];
      if (!file) return;
      try { validatePendingProductImages([file]); }
      catch (error) { event.target.value = ''; return toast(error.message, 'error'); }
      if (!editorState.pendingGalleryFiles.length) setProductBenefitPreviewImage(file);
    });
    if (record) await loadGallery(record.id, 'product_images', 'product_id');
    $$('[name="dimension_largura"], [name="dimension_altura"], [name="dimension_profundidade"]').forEach(input => input.addEventListener('input', syncDimensionsImageTool));
    $('#generateDimensionsImage')?.addEventListener('click', generateProductDimensionsImage);
    $('#saveDimensionsMapping')?.addEventListener('click', saveProductDimensionsImage);
    $('#cancelDimensionsMapping')?.addEventListener('click', closeDimensionsMappingEditor);
    bindDimensionsMappingEditor();
    syncDimensionsImageTool();
    $('#editorForm').oninput = () => setProductEditorDirty();
    $('#editorForm').onchange = () => setProductEditorDirty();
    $('#editorDialog').showModal();
  }
  async function saveProduct(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form) return;
    if (!form.checkValidity()) {
      const invalid = form.querySelector(':invalid');
      const panel = invalid?.closest('[data-product-panel]');
      if (panel) activateProductEditorTab(panel.dataset.productPanel);
      form.reportValidity();
      invalid?.focus();
      return toast('Revise os campos obrigatórios antes de salvar.', 'error');
    }
    const price = Number(form.elements.price.value);
    const promotionalPrice = form.elements.promotional_price.value === '' ? null : Number(form.elements.promotional_price.value);
    if (!Number.isFinite(price) || price <= 0) { activateProductEditorTab('price'); form.elements.price.focus(); return toast('Informe um preço normal maior que zero.', 'error'); }
    if (promotionalPrice != null && (!Number.isFinite(promotionalPrice) || promotionalPrice <= 0 || promotionalPrice >= price)) {
      activateProductEditorTab('price'); form.elements.promotional_price.focus();
      return toast('O preço promocional deve ser maior que zero e menor que o preço normal.', 'error');
    }
    for (const name of ['sort_order']) {
      const input = form.elements[name];
      if (input?.value !== '' && (!Number.isInteger(Number(input.value)) || Number(input.value) < 0)) {
        activateProductEditorTab('publication'); input.focus();
        return toast('A ordem deve usar um número inteiro positivo.', 'error');
      }
    }
    let variantSettings;
    try { variantSettings = validatedProductVariants(); }
    catch (error) { activateProductEditorTab('variations'); return toast(error.message, 'error'); }
    let productOptions;
    try { productOptions = selectedProductOptionPayload(editorState?.productOptions || []); }
    catch (error) { activateProductEditorTab('product_options'); return toast(error.message, 'error'); }
    const record = editorState?.record || null;
    if (record && String(form.elements.category_id.value) !== String(record.category_id) && editorState?.typeIds?.length) {
      activateProductEditorTab('basic');
      return toast('Para mudar a subcategoria, primeiro desmarque os tipos atuais e salve o produto. Depois escolha a nova subcategoria.', 'error');
    }
    const button = $('#saveEditor');
    button.disabled = true;
    button.textContent = 'Salvando…';
    if (editorState) editorState.saving = true;
    setProductEditorDirty(true, editorState?.pendingGalleryFiles?.length ? 'Salvando e enviando mídias…' : 'Salvando alterações…');
    let uploadedOgImage = null;
    let persisted = false;
    let createdProductId = null;
    let completed = false;
    try {
      await persistPendingVariantColors(variantSettings);
      const values = formValues(productFields.filter(field => !['section', 'benefits'].includes(field[0])), form);
      const selectedTypeIds = [...new Set($$('.product-type-options input:checked', form).filter(input => !input.closest('label')?.hidden).map(input => input.value))];
      values.type_id = selectedTypeIds[0] || null;
      values.dimensions = productDimensionsFromForm(form);
      values.specifications = parseSpecificationsText(values.specifications_text);
      values.sku = values.sku || null;
      values.origin_color_id = variantSettings.originColorId;
      values.variants_enabled = variantSettings.enabled;
      values.variation_type = variantSettings.type;
      values.stock_quantity = variantSettings.variants.reduce((total, item) => total + Number(item.stock || 0), 0);
      values.low_stock_threshold = Math.min(...variantSettings.variants.map(item => Number(item.low_stock_threshold || 0)));
      if (!record) values.active = true;
      delete values.specifications_text;
      const ogFile = form.elements.og_image_url?.files?.[0];
      if (ogFile) { uploadedOgImage = await upload('products', ogFile, 'sharing'); values.og_image_url = uploadedOgImage.url; }
      else delete values.og_image_url;
      const result = record
        ? await db.from('products').update(values).eq('id', record.id).select().single()
        : await db.from('products').insert(values).select().single();
      if (result.error) throw result.error;
      persisted = true;
      if (!record) createdProductId = result.data.id;
      const currentAssignments = await db.from('product_category_types').select('category_type_id').eq('product_id', result.data.id);
      if (currentAssignments.error) throw currentAssignments.error;
      const existingTypeIds = new Set((currentAssignments.data || []).map(item => String(item.category_type_id)));
      const additions = selectedTypeIds.filter(id => !existingTypeIds.has(String(id))).map(category_type_id => ({product_id:result.data.id,category_type_id}));
      if (additions.length) { const added = await db.from('product_category_types').insert(additions); if (added.error) throw added.error; }
      for (const id of existingTypeIds) {
        if (selectedTypeIds.includes(id)) continue;
        const removed = await db.from('product_category_types').delete().eq('product_id', result.data.id).eq('category_type_id', id);
        if (removed.error) throw removed.error;
      }
      if (uploadedOgImage && record?.og_image_url && record.og_image_url !== uploadedOgImage.url) await removeStoredUrl(record.og_image_url, 'products');
      const galleryColorUpdate = await db.from('product_images').update({ color_id: variantSettings.originColorId }).eq('product_id', result.data.id).or('image_role.is.null,image_role.neq.dimensions');
      if (galleryColorUpdate.error) throw galleryColorUpdate.error;
      await saveGallery(result.data.id, form.elements.gallery, 'products', {
        files: editorState?.pendingGalleryFiles || [], coverFile: editorState?.pendingCoverFile || null, colorId: variantSettings.originColorId
      });
      await saveProductVariants(result.data.id, variantSettings);
      await saveProductOptions(result.data.id, productOptions);
      completed = true;
      if (editorState) editorState.dirty = false;
      notifyStorefront('products'); $('#editorDialog').close(); toast(record ? 'Produto atualizado sem alterar o status de publicação.' : 'Produto cadastrado e publicado no site.'); render('products');
    } catch (error) {
      if (createdProductId && !completed) {
        const { error: rollbackError } = await db.from('products').delete().eq('id', createdProductId);
        if (!rollbackError && uploadedOgImage) await db.storage.from(uploadedOgImage.bucket).remove([uploadedOgImage.path]);
      } else if (uploadedOgImage && !persisted) await db.storage.from(uploadedOgImage.bucket).remove([uploadedOgImage.path]);
      if (error?.code === '23502' && /sku/i.test(error?.message || error?.details || '')) toast('Execute a migration 20260922_complete_product_editor.sql no Supabase para permitir produtos sem SKU.', 'error');
      else if (/media_type|poster_url|poster_storage_path/i.test(error?.message || '')) toast('Execute a migração 20261002_product_media_gallery.sql no Supabase antes de enviar vídeos.', 'error');
      else if (/origin_color_id|product_images_color_id_fkey/i.test(error?.message || '')) toast('Execute a migração 20261010_product_origin_color.sql no Supabase antes de salvar a cor de origem.', 'error');
      else if (/product_colors|color_id|combination_color_id/i.test(error?.message || '')) toast('Execute a migração 20261001_product_color_catalog.sql no Supabase antes de cadastrar cores.', 'error');
      else if (/product_variants|variant_images|variants_enabled|variation_type/i.test(error?.message || '')) toast('Execute a migração 20260930_product_variants.sql no Supabase antes de salvar variações.', 'error');
      else if (/mirror_feature|ribbed_feature/i.test(error?.message || '')) toast('Execute a migração 20261009_product_characteristics.sql no Supabase antes de salvar as características.', 'error');
      else if (/replace_product_options|product_option_groups|product_option_values/i.test(error?.message || '')) toast('Execute a migração 20261009_product_characteristics.sql no Supabase antes de salvar as opções do produto.', 'error');
      else if (/whatsapp_enabled|cart_enabled|free_city_shipping|free_assembly|is_campaign/i.test(error?.message || '')) toast('Execute a migration 20260920_product_commerce_cards.sql no Supabase antes de salvar estes campos.', 'error');
      else toast(explain(error), 'error');
      if (editorState) { editorState.saving = false; setProductEditorDirty(true); }
    }
    finally { button.disabled = false; button.textContent = 'Salvar alterações'; if (editorState) editorState.saving = false; }
  }
  const MASS_PRODUCT_DRAFT_KEY = 'atacarejo.mass-product-draft.v1';
  const massProductBaseDefaults = () => ({ environment_id: '', category_id: '', type_id: '', type_ids: [], material: '', mirror_feature: '', ribbed_feature: '', warranty: '', description: '', free_city_shipping: false, free_assembly: false, on_sale: false, featured: false });
  function massTypeIds(value) {
    return [...new Set((Array.isArray(value) ? value : value ? [value] : []).filter(Boolean).map(String))];
  }
  function massTypeChoices(mass, categoryId, selected, attribute) {
    const ids = new Set(massTypeIds(selected));
    const types = mass.types.filter(type => String(type.category_id) === String(categoryId));
    return types.length
      ? types.map(type => `<label><input type="checkbox" ${attribute} value="${esc(type.id)}" ${ids.has(String(type.id)) ? 'checked' : ''}> ${esc(type.name)}</label>`).join('')
      : `<small>${categoryId ? 'Nenhum tipo cadastrado. Adicione um novo tipo abaixo.' : 'Selecione uma subcategoria primeiro.'}</small>`;
  }
  function newMassColorSelection(source = {}) {
    const imageNames = Array.isArray(source.imageNames)
      ? source.imageNames.filter(Boolean)
      : (Array.isArray(source.imageItems) ? source.imageItems.map(item => item?.name).filter(Boolean) : []);
    return {
      color_id: source.color_id || null,
      combination_color_id: source.combination_color_id || null,
      stock: source.stock ?? 0,
      imageItems: [],
      imageNames
    };
  }
  function revokeMassColorSelectionImages(selection) {
    (selection?.imageItems || []).forEach(item => { if (item.url) URL.revokeObjectURL(item.url); });
  }
  function newMassProductRow(source = {}) {
    const imageNames = Array.isArray(source.imageNames) ? source.imageNames.filter(Boolean) : (source.imageName ? [source.imageName] : []);
    return {
      key: source.key || crypto.randomUUID(), name: source.name || '', price: source.price ?? '', promotional_price: source.promotional_price ?? '',
      altura: source.altura ?? '', largura: source.largura ?? '', profundidade: source.profundidade ?? '',
      imageItems: [], imageNames, coverKey: null,
      originColorId: source.originColorId || '',
      originStock: source.originStock ?? source.stock_quantity ?? 0,
      colorSelections: Array.isArray(source.colorSelections) ? source.colorSelections.map(newMassColorSelection) : [],
      productOptions: normaliseProductOptionGroups(source.productOptions || []),
      status: 'pending', createdId: null, errors: [], overrides: { ...(source.overrides || {}) }
    };
  }
  function newMassImageItem(file) {
    const url = URL.createObjectURL(file);
    editorState?.previewObjectUrls?.push(url);
    return { key: crypto.randomUUID(), file, url, name: file.name };
  }
  function readMassProductDraft() {
    try {
      const draft = JSON.parse(localStorage.getItem(MASS_PRODUCT_DRAFT_KEY) || 'null');
      return [1, 2, 3, 4, 5, 6].includes(draft?.version) && Array.isArray(draft.rows) && draft.rows.length ? draft : null;
    } catch { return null; }
  }
  function massProductDraftSnapshot() {
    const mass = editorState?.mass;
    if (!mass) return null;
    return {
      version: 6, savedAt: new Date().toISOString(), base: mass.base,
      colors: (editorState.colors || []).filter(color => String(color.id || '').startsWith('local:')).map(color => ({ ...color })),
      rows: mass.rows.filter(row => row.status !== 'success').map(row => ({
        key: row.key, name: row.name, price: row.price, promotional_price: row.promotional_price,
        altura: row.altura, largura: row.largura, profundidade: row.profundidade,
        imageNames: row.imageItems.length ? row.imageItems.map(item => item.name) : row.imageNames, originColorId: row.originColorId, originStock: row.originStock,
        coverIndex: 0,
        colorSelections: row.colorSelections.map(selection => ({
          color_id: selection.color_id,
          combination_color_id: selection.combination_color_id || null,
          stock: selection.stock,
          imageNames: selection.imageItems?.length ? selection.imageItems.map(item => item.name) : (selection.imageNames || [])
        })),
        productOptions: row.productOptions.map(group => ({
          name: group.name, slug: group.slug, custom: group.custom,
          values: group.values.map(value => ({ label: value.label, slug: value.slug, selected: Boolean(value.selected) }))
        })), overrides: row.overrides
      }))
    };
  }
  function persistMassProductDraft() {
    if (!editorState?.mass) return;
    clearTimeout(editorState.mass.draftTimer);
    editorState.mass.draftTimer = setTimeout(writeMassProductDraftNow, 180);
  }
  function writeMassProductDraftNow() {
    if (!editorState?.mass) return;
    clearTimeout(editorState.mass.draftTimer);
    const snapshot = massProductDraftSnapshot();
    try {
      if (snapshot?.rows.length) localStorage.setItem(MASS_PRODUCT_DRAFT_KEY, JSON.stringify(snapshot));
      else localStorage.removeItem(MASS_PRODUCT_DRAFT_KEY);
    } catch { /* o navegador pode bloquear armazenamento local */ }
  }
  function clearMassProductDraft() {
    try { localStorage.removeItem(MASS_PRODUCT_DRAFT_KEY); } catch { /* o navegador pode bloquear armazenamento local */ }
  }
  function massEffectiveValues(row, base) {
    const override = row.overrides || {};
    const typeIds = massTypeIds(override.type_ids ?? (Object.prototype.hasOwnProperty.call(override, 'type_id') ? override.type_id : base.type_ids ?? base.type_id));
    return {
      environment_id: override.environment_id ?? base.environment_id,
      category_id: override.category_id ?? base.category_id,
      type_id: typeIds[0] || '', type_ids: typeIds,
      material: override.material ?? base.material,
      mirror_feature: override.mirror_feature ?? base.mirror_feature,
      ribbed_feature: override.ribbed_feature ?? base.ribbed_feature,
      warranty: override.warranty ?? base.warranty,
      description: override.description ?? base.description,
      free_city_shipping: override.free_city_shipping ?? base.free_city_shipping,
      free_assembly: override.free_assembly ?? base.free_assembly,
      on_sale: override.on_sale ?? base.on_sale,
      featured: override.featured ?? base.featured
    };
  }
  function massProductErrors(row, mass) {
    const errors = [];
    const common = massEffectiveValues(row, mass.base);
    const price = parseProductDimension(row.price);
    const promotional = row.promotional_price === '' ? null : parseProductDimension(row.promotional_price);
    if (!row.name.trim()) errors.push('Falta nome');
    if (price === null || price <= 0) errors.push('Falta preço');
    if (promotional !== null && (promotional <= 0 || promotional >= price)) errors.push('Preço promocional inválido');
    if (!row.imageItems.length) errors.push(row.imageNames.length ? 'Selecione as imagens novamente' : 'Falta imagem');
    if (row.imageItems.length > 8) errors.push('Máximo de 8 fotos');
    if (!row.originColorId || !catalogColor(row.originColorId)) errors.push('Falta cor de origem');
    if (row.colorSelections.some(selection => !catalogColor(selection.color_id) || (selection.combination_color_id && !catalogColor(selection.combination_color_id)))) errors.push('Revise as cores');
    const colorPhotosToReselect = row.colorSelections.find(selection => selection.imageNames?.length && !selection.imageItems?.length);
    if (colorPhotosToReselect) errors.push(`Selecione novamente as fotos de ${massColorSelectionLabel(colorPhotosToReselect)}`);
    if (row.colorSelections.some(selection => (selection.imageItems || []).length > 8)) errors.push('Máximo de 8 fotos por cor');
    try { selectedProductOptionPayload(row.productOptions || []); } catch (error) { errors.push(error.message); }
    if (row.originStock === '' || !Number.isInteger(Number(row.originStock)) || Number(row.originStock) < 0) errors.push('Estoque da cor de origem inválido');
    const invalidColorStock = row.colorSelections.find(selection => selection.stock === '' || !Number.isInteger(Number(selection.stock)) || Number(selection.stock) < 0);
    if (invalidColorStock) errors.push(`Estoque de ${massColorSelectionLabel(invalidColorStock)} inválido`);
    if (!common.environment_id) errors.push('Falta ambiente');
    if (!common.category_id) errors.push('Falta subcategoria');
    if (common.type_ids.some(id => !mass.types.some(type => String(type.id) === String(id) && String(type.category_id) === String(common.category_id)))) errors.push('Tipo não pertence à subcategoria');
    for (const [key, label] of [['altura', 'Altura'], ['largura', 'Largura'], ['profundidade', 'Profundidade']]) {
      if (row[key] !== '' && parseProductDimension(row[key]) === null) errors.push(`${label} inválida`);
    }
    const slug = slugify(row.name.trim());
    if (slug && mass.rows.some(other => other.key !== row.key && other.status !== 'success' && slugify(other.name.trim()) === slug)) errors.push('Nome repetido na lista');
    return errors;
  }
  function massProductDimensions(row) {
    const dimensions = {};
    const values = { largura: parseProductDimension(row.largura), altura: parseProductDimension(row.altura), profundidade: parseProductDimension(row.profundidade) };
    Object.entries(values).forEach(([key, value]) => { if (value !== null) dimensions[key] = value; });
    const description = formatProductDimensions(values);
    if (description) dimensions.description = description;
    return dimensions;
  }
  function massSelectOptions(items, selected, placeholder, filter = null) {
    const visible = filter ? items.filter(filter) : items;
    return `<option value="">${esc(placeholder)}</option>${visible.map(item => `<option value="${esc(item.id)}" ${String(item.id) === String(selected || '') ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}`;
  }
  function massColorSelectionKey(selection) {
    return selection.combination_color_id ? `combo:${selection.color_id}:${selection.combination_color_id}` : `single:${selection.color_id}`;
  }
  function massColorSelectionDetails(selection) {
    return { primary: catalogColor(selection.color_id), secondary: selection.combination_color_id ? catalogColor(selection.combination_color_id) : null };
  }
  function massColorSelectionLabel(selection, separator = ' + ') {
    const { primary, secondary } = massColorSelectionDetails(selection);
    return `${primary?.name || 'Cor'}${secondary ? `${separator}${secondary.name}` : ''}`;
  }
  function massColorCellMarkup(row) {
    const selections = row.colorSelections || [];
    const origin = catalogColor(row.originColorId);
    if (!origin) return `<button type="button" class="mass-color-picker is-empty" data-mass-colors-open="${esc(row.key)}"><span>＋</span><b>Cor de origem *</b></button>`;
    const totalStock = Number(row.originStock || 0) + selections.reduce((sum, selection) => sum + Number(selection.stock || 0), 0);
    return `<button type="button" class="mass-color-picker" data-mass-colors-open="${esc(row.key)}" title="${esc([origin.name, ...selections.map(selection => massColorSelectionLabel(selection))].join(', '))}"><span class="mass-color-picker-swatch" style="background:${colorSwatchBackground(origin)}"></span><b>${esc(origin.name)}</b><small>ORIGEM${selections.length ? ` +${selections.length}` : ''} · Estoque ${totalStock}</small></button>`;
  }
  function massImageCellMarkup(row, index) {
    const items = row.imageItems || [], cover = items[0];
    if (!cover) return `<button type="button" class="mass-image-picker" data-mass-media-open="${esc(row.key)}" aria-label="Adicionar fotos ao produto ${index + 1}"><span aria-hidden="true">＋</span></button>`;
    return `<button type="button" class="mass-image-picker has-images" data-mass-media-open="${esc(row.key)}" aria-label="Gerenciar ${items.length} foto${items.length === 1 ? '' : 's'} de ${esc(row.name || `produto ${index + 1}`)}"><img src="${esc(cover.url)}" alt="Foto de capa de ${esc(row.name || `produto ${index + 1}`)}"><small>${items.length === 1 ? 'CAPA' : `+${items.length - 1}`}</small></button>`;
  }
  function massOptionsCellMarkup(row) {
    const selected = (row.productOptions || []).map(group => ({ group, values: group.values.filter(value => value.selected) })).filter(item => item.values.length);
    if (!selected.length) return `<button type="button" class="mass-options-picker is-empty" data-mass-options-open="${esc(row.key)}"><span>＋</span><b>Opções</b></button>`;
    return `<button type="button" class="mass-options-picker" data-mass-options-open="${esc(row.key)}" title="${esc(selected.map(item => `${item.group.name}: ${item.values.map(value => value.label).join(', ')}`).join(' · '))}"><b>${selected.map(item => esc(item.group.name)).join(' · ')}</b><small>${selected.reduce((total, item) => total + item.values.length, 0)} alternativa(s)</small></button>`;
  }
  function massDescriptionButtonMarkup(row, mass) {
    const custom = Object.prototype.hasOwnProperty.call(row.overrides || {}, 'description');
    const description = massEffectiveValues(row, mass.base).description || '';
    const status = custom ? 'Personalizada' : description ? 'Padrão' : 'Adicionar';
    const title = description ? description.replace(/\s+/g, ' ').trim().slice(0, 160) : 'Adicionar descrição completa';
    return `<button type="button" class="mass-description-button ${description ? 'has-description' : ''} ${custom ? 'is-custom' : ''}" data-mass-description-open="${esc(row.key)}" title="${esc(title)}" ${row.status === 'success' ? 'disabled' : ''}><span aria-hidden="true">✎</span><b>Descrição</b><small>${status}</small></button>`;
  }
  function massCharacteristicOptions(current, values, emptyLabel = 'Não informar') {
    return `<option value="">${emptyLabel}</option>${values.map(([value, label]) => `<option value="${value}" ${current === value ? 'selected' : ''}>${label}</option>`).join('')}`;
  }
  function massCharacteristicOverrideOptions(row, mass, field, values) {
    const custom = Object.prototype.hasOwnProperty.call(row.overrides || {}, field);
    const inherited = mass.base[field] || '';
    const current = custom ? row.overrides[field] : inherited;
    const inheritedLabel = values.find(([value]) => value === inherited)?.[1] || 'Não informar';
    return `<option value="__inherit__" ${!custom ? 'selected' : ''}>Padrão: ${esc(inheritedLabel)}</option><option value="" ${custom && current === '' ? 'selected' : ''}>Não informar</option>${values.map(([value, label]) => `<option value="${value}" ${custom && current === value ? 'selected' : ''}>${label}</option>`).join('')}`;
  }
  function massCharacteristicsCellMarkup(row, mass) {
    const categoryId = massEffectiveValues(row, mass.base).category_id;
    const selected = massEffectiveValues(row, mass.base).type_ids;
    const names = mass.types.filter(type => selected.includes(String(type.id))).map(type => type.name);
    return `<div class="mass-characteristics-cell"><div class="mass-row-types"><details><summary>Tipos: ${esc(names.join(', ') || 'Nenhum')}</summary><div class="mass-type-choices">${massTypeChoices(mass, categoryId, selected, `data-mass-row-type="${esc(row.key)}"`)}</div><div class="mass-type-actions"><button type="button" data-mass-type-inherit="${esc(row.key)}">Usar padrão</button><input data-mass-new-type-row="${esc(row.key)}" placeholder="Novo tipo" aria-label="Novo tipo para ${esc(row.name || 'produto')}"><button type="button" data-mass-type-add-row="${esc(row.key)}">+ Adicionar novo tipo</button></div></details></div><label>Material<select data-mass-override="material">${massCharacteristicOverrideOptions(row, mass, 'material', [['MDF', 'MDF'], ['MDP', 'MDP']])}</select></label><label>Espelho<select data-mass-override="mirror_feature">${massCharacteristicOverrideOptions(row, mass, 'mirror_feature', [['with', 'Com espelho'], ['without', 'Sem espelho']])}</select></label><label>Ripado<select data-mass-override="ribbed_feature">${massCharacteristicOverrideOptions(row, mass, 'ribbed_feature', [['with', 'Com ripado'], ['without', 'Sem ripado']])}</select></label></div>`;
  }
  function massProductManagersMarkup() {
    return `<div id="massMediaManager" class="mass-manager-layer" hidden><button type="button" class="mass-manager-backdrop" data-mass-media-close aria-label="Fechar fotos"></button><section class="mass-manager-panel" role="dialog" aria-modal="true" aria-labelledby="massMediaManagerTitle"><header><div><small>GALERIA PRINCIPAL / COR DE ORIGEM</small><h3 id="massMediaManagerTitle">Fotos</h3></div><button type="button" data-mass-media-close aria-label="Fechar">×</button></header><div class="mass-manager-toolbar"><span id="massMediaCount">0 de 8 fotos</span><label class="secondary">+ Adicionar fotos<input id="massMediaInput" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden></label></div><div id="massMediaGrid" class="mass-media-manager-grid"></div><footer><small>A primeira foto é sempre a capa. Todas pertencem à cor de origem definida nesta linha.</small><button type="button" data-mass-media-close>Concluir</button></footer></section></div>
    <div id="massColorManager" class="mass-manager-layer" hidden><button type="button" class="mass-manager-backdrop" data-mass-colors-close aria-label="Fechar cores"></button><section class="mass-manager-panel mass-color-manager-panel" role="dialog" aria-modal="true" aria-labelledby="massColorManagerTitle"><header><div><small>CORES DO PRODUTO</small><h3 id="massColorManagerTitle">Selecionar cores</h3></div><button type="button" data-mass-colors-close aria-label="Fechar">×</button></header><div id="massColorManagerBody"></div><footer><small>As cores usam o mesmo catálogo e as mesmas variações do cadastro normal.</small><button type="button" data-mass-colors-close>Concluir</button></footer></section></div>
    <div id="massOptionsManager" class="mass-manager-layer" hidden><button type="button" class="mass-manager-backdrop" data-mass-options-close aria-label="Fechar opções"></button><section class="mass-manager-panel mass-options-manager-panel" role="dialog" aria-modal="true" aria-labelledby="massOptionsManagerTitle"><header><div><small>OPÇÕES DO PRODUTO</small><h3 id="massOptionsManagerTitle">Configurar opções</h3></div><button type="button" data-mass-options-close aria-label="Fechar">×</button></header><div class="mass-options-manager-body"><p>Marque somente as alternativas disponíveis. Estas opções não alteram cores, fotos, preço ou estoque.</p><div id="massOptionsManagerContent"></div></div><footer><small>Opções sem alternativas marcadas não aparecem no site.</small><button type="button" data-mass-options-close>Concluir</button></footer></section></div>
    <div id="massDescriptionManager" class="mass-manager-layer" hidden><button type="button" class="mass-manager-backdrop" data-mass-description-close aria-label="Fechar descrição"></button><section class="mass-manager-panel mass-description-manager-panel" role="dialog" aria-modal="true" aria-labelledby="massDescriptionManagerTitle"><header><div><small>DESCRIÇÃO COMPLETA</small><h3 id="massDescriptionManagerTitle">Descrição do produto</h3></div><button type="button" data-mass-description-close aria-label="Fechar">×</button></header><div class="mass-description-manager-body"><label for="massDescriptionInput">Descrição completa</label><textarea id="massDescriptionInput" rows="7" placeholder="Apresente o produto e seus principais diferenciais."></textarea><small id="massDescriptionSource"></small></div><footer><button id="massDescriptionUseDefault" type="button" class="secondary">Usar descrição padrão</button><span></span><button type="button" class="secondary" data-mass-description-close>Cancelar</button><button id="massDescriptionSave" type="button">Salvar descrição</button></footer></section></div>`;
  }
  function massBaseTypeMarkup(mass) {
    return `<div class="mass-base-types"><b>Tipos</b><div class="mass-type-choices">${massTypeChoices(mass, mass.base.category_id, mass.base.type_ids, 'data-mass-base-type')}</div><div class="mass-type-actions"><input data-mass-new-type-base placeholder="Novo tipo" aria-label="Nome do novo tipo"><button type="button" data-mass-type-add-base>+ Adicionar novo tipo</button></div></div>`;
  }
  function massProductBaseMarkup(mass) {
    return `<section class="mass-product-base card"><header><div><h3>Informações aplicadas a todos</h3><p>Os dados abaixo serão herdados pelas linhas. Você poderá editar cada produto individualmente depois.</p></div><span id="massBaseCount">${mass.rows.length} linhas</span></header><div class="mass-product-base-grid"><label>Ambiente<select data-mass-base="environment_id">${massSelectOptions(mass.environments, mass.base.environment_id, 'Selecione o ambiente', item => item.active !== false)}</select></label><label>Subcategoria<select data-mass-base="category_id">${massSelectOptions(mass.categories, mass.base.category_id, 'Selecione a subcategoria', item => !mass.base.environment_id || String(item.environment_id) === String(mass.base.environment_id))}</select></label>${massBaseTypeMarkup(mass)}<label>Material<select data-mass-base="material">${massCharacteristicOptions(mass.base.material, [['MDF', 'MDF'], ['MDP', 'MDP']])}</select></label><label>Espelho<select data-mass-base="mirror_feature">${massCharacteristicOptions(mass.base.mirror_feature, [['with', 'Com espelho'], ['without', 'Sem espelho']])}</select></label><label>Ripado<select data-mass-base="ribbed_feature">${massCharacteristicOptions(mass.base.ribbed_feature, [['with', 'Com ripado'], ['without', 'Sem ripado']])}</select></label><label>Garantia<input data-mass-base="warranty" value="${esc(mass.base.warranty)}" placeholder="Ex.: 3 meses"></label><label class="mass-description-default">Descrição padrão <small>Opcional. Será herdada pelas linhas sem descrição personalizada.</small><textarea data-mass-base="description" rows="3" placeholder="Descrição completa aplicada inicialmente a todos os produtos.">${esc(mass.base.description || '')}</textarea></label><label class="mass-check"><input type="checkbox" data-mass-base="free_city_shipping" ${mass.base.free_city_shipping ? 'checked' : ''}> Frete grátis</label><label class="mass-check"><input type="checkbox" data-mass-base="free_assembly" ${mass.base.free_assembly ? 'checked' : ''}> Armação gratuita</label><label class="mass-check"><input type="checkbox" data-mass-base="on_sale" ${mass.base.on_sale ? 'checked' : ''}> Produto em promoção</label><label class="mass-check"><input type="checkbox" data-mass-base="featured" ${mass.base.featured ? 'checked' : ''}> Produto em destaque</label></div></section>`;
  }
  const massBulkFields = [['price', 'Preço normal'], ['promotional_price', 'Preço promocional'], ['environment_id', 'Ambiente'], ['category_id', 'Subcategoria'], ['type_id', 'Adicionar tipo'], ['material', 'Material'], ['mirror_feature', 'Espelho'], ['ribbed_feature', 'Ripado'], ['warranty', 'Garantia'], ['free_city_shipping', 'Frete grátis'], ['free_assembly', 'Armação gratuita'], ['on_sale', 'Promoção'], ['featured', 'Destaque']];
  function massBulkInputMarkup(mass, field) {
    if (field === 'environment_id') return `<select data-mass-bulk-value>${massSelectOptions(mass.environments, '', 'Selecione o ambiente', item => item.active !== false)}</select>`;
    if (field === 'category_id') return `<select data-mass-bulk-value>${massSelectOptions(mass.categories, '', 'Selecione a subcategoria')}</select>`;
    if (field === 'type_id') return `<select data-mass-bulk-value>${massSelectOptions(mass.types, '', 'Selecione o tipo')}</select>`;
    if (field === 'material') return '<select data-mass-bulk-value><option value="">Não informar</option><option value="MDF">MDF</option><option value="MDP">MDP</option></select>';
    if (field === 'mirror_feature') return '<select data-mass-bulk-value><option value="">Não informar</option><option value="with">Com espelho</option><option value="without">Sem espelho</option></select>';
    if (field === 'ribbed_feature') return '<select data-mass-bulk-value><option value="">Não informar</option><option value="with">Com ripado</option><option value="without">Sem ripado</option></select>';
    if (['free_city_shipping', 'free_assembly', 'on_sale', 'featured'].includes(field)) return '<select data-mass-bulk-value><option value="">Escolha</option><option value="true">Ativar</option><option value="false">Desativar</option></select>';
    const number = ['price', 'promotional_price'].includes(field);
    return `<input data-mass-bulk-value type="${number ? 'number' : 'text'}" ${number ? 'min="0" step="any"' : ''} placeholder="Informe o valor">`;
  }
  function massProductBulkMarkup(mass) {
    return `<section class="mass-product-bulk card" id="massProductBulk" hidden><div><b>Aplicar aos selecionados</b><small id="massBulkCount">0 produtos selecionados</small></div><label>Campo<select id="massBulkField">${massBulkFields.map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label><label id="massBulkValueWrap">Valor${massBulkInputMarkup(mass, 'price')}</label><button type="button" class="secondary" id="massBulkApply">Aplicar</button><button type="button" class="secondary" id="massDuplicateSelected">Duplicar selecionados</button></section>`;
  }
  function massRowStatusMarkup(row, errors) {
    if (row.status === 'success') return '<span class="mass-row-status is-success">✓ Cadastrado</span>';
    if (row.status === 'saving') return '<span class="mass-row-status">Salvando…</span>';
    if (row.status === 'failed') return `<span class="mass-row-status is-error">${esc(errors[0] || 'Falhou')}</span>`;
    return errors.length ? `<span class="mass-row-status is-error">${esc(errors[0])}</span>` : '<span class="mass-row-status is-ready">✓ Pronto</span>';
  }
  function massProductRowMarkup(row, index, mass) {
    row.errors = massProductErrors(row, mass);
    return `<tr data-mass-row="${esc(row.key)}" class="${row.errors.length ? 'has-errors' : ''} ${row.status === 'success' ? 'is-success' : ''}"><td class="mass-select-cell"><input type="checkbox" data-mass-select="${esc(row.key)}" ${mass.selected.has(row.key) ? 'checked' : ''} ${row.status === 'success' ? 'disabled' : ''} aria-label="Selecionar linha ${index + 1}"></td><td class="mass-image-cell">${massImageCellMarkup(row, index)}</td><td class="mass-name-cell"><input data-mass-field="name" value="${esc(row.name)}" placeholder="Nome do produto" ${row.status === 'success' ? 'disabled' : ''}>${massDescriptionButtonMarkup(row, mass)}<small data-mass-row-errors>${esc(row.errors.join(' · '))}</small></td><td class="mass-color-cell">${massColorCellMarkup(row)}</td><td class="mass-characteristics-column">${massCharacteristicsCellMarkup(row, mass)}</td><td class="mass-options-cell">${massOptionsCellMarkup(row)}</td><td><input data-mass-field="price" type="number" min="0.01" step="0.01" value="${esc(row.price)}" placeholder="0,00" ${row.status === 'success' ? 'disabled' : ''}></td><td><input data-mass-field="promotional_price" type="number" min="0" step="0.01" value="${esc(row.promotional_price)}" placeholder="Opcional" ${row.status === 'success' ? 'disabled' : ''}></td><td><input data-mass-field="altura" type="number" min="0" step="any" value="${esc(row.altura)}" placeholder="cm" ${row.status === 'success' ? 'disabled' : ''}></td><td><input data-mass-field="largura" type="number" min="0" step="any" value="${esc(row.largura)}" placeholder="cm" ${row.status === 'success' ? 'disabled' : ''}></td><td><input data-mass-field="profundidade" type="number" min="0" step="any" value="${esc(row.profundidade)}" placeholder="cm" ${row.status === 'success' ? 'disabled' : ''}></td><td class="mass-actions">${massRowStatusMarkup(row, row.errors)}<button type="button" class="small-action" data-mass-duplicate="${esc(row.key)}">Duplicar</button><button type="button" class="small-action danger" data-mass-remove="${esc(row.key)}" ${mass.rows.length === 1 || row.status === 'success' ? 'disabled' : ''}>Remover</button></td></tr>`;
  }
  function massProductRowsMarkup(mass) {
    return `<section class="mass-product-grid card"><div class="mass-product-grid-toolbar"><div><b>Produtos</b><small>Uma linha representa um produto. O estoque é informado dentro de Cores.</small></div><div class="mass-add-lines"><label>Quantidade<input id="massLineCount" type="number" min="1" max="100" value="10"></label><button type="button" class="secondary" id="massAddLine">+ Adicionar linha</button><button type="button" class="secondary" id="massAddManyLines">Criar linhas</button></div></div><div class="mass-product-table-wrap"><table class="mass-product-table"><thead><tr><th><input id="massSelectAll" type="checkbox" aria-label="Selecionar todas"></th><th>Fotos</th><th>Nome do produto</th><th>Cor e estoque</th><th>Características</th><th>Opções</th><th>Preço normal</th><th>Preço promocional</th><th>Altura</th><th>Largura</th><th>Profundidade</th><th>Ações</th></tr></thead><tbody id="massProductRows">${mass.rows.map((row, index) => massProductRowMarkup(row, index, mass)).join('')}</tbody></table></div><div class="mass-product-summary" id="massProductSummary"></div></section>`;
  }
  function massProductEditorMarkup(mass) {
    return `<div class="mass-product-workspace">${massProductBaseMarkup(mass)}${massProductBulkMarkup(mass)}${massProductRowsMarkup(mass)}<p class="mass-product-note">Os produtos são publicados automaticamente ao concluir o cadastro. Fotos usam a galeria principal, cores usam as variações existentes e medidas usam o mesmo JSONB do cadastro individual.</p>${massProductManagersMarkup()}</div>`;
  }
  function massRowElement(key) { return $(`[data-mass-row="${CSS.escape(key)}"]`); }
  function updateMassRowFeedback(row) {
    const mass = editorState?.mass;
    const element = massRowElement(row.key);
    if (!mass || !element) return;
    row.errors = massProductErrors(row, mass);
    element.classList.toggle('has-errors', row.errors.length > 0);
    element.classList.toggle('is-success', row.status === 'success');
    const error = $('[data-mass-row-errors]', element);
    if (error) error.textContent = row.errors.join(' · ');
    const current = $('.mass-row-status', element);
    if (current) current.outerHTML = massRowStatusMarkup(row, row.errors);
  }
  function updateMassSummary() {
    const mass = editorState?.mass;
    if (!mass) return;
    mass.rows.forEach(updateMassRowFeedback);
    const pending = mass.rows.filter(row => row.status !== 'success');
    const complete = pending.filter(row => !row.errors.length).length;
    const summary = $('#massProductSummary');
    if (summary) summary.innerHTML = `<span><b>${mass.rows.length}</b> produtos na grade</span><span class="is-ok">✓ ${mass.rows.filter(row => row.status === 'success').length} cadastrados</span><span>✓ ${pending.filter(row => row.name.trim()).length} nomes</span><span>✓ ${pending.filter(row => parseProductDimension(row.price) > 0).length} preços</span><span>✓ ${pending.filter(row => row.imageItems.length).length} com fotos</span><span>✓ ${pending.filter(row => row.originColorId).length} com cor de origem</span>${pending.length - complete ? `<span class="is-warning">⚠ ${pending.length - complete} precisam de correção</span>` : `<span class="is-ok">✓ ${complete} prontos</span>`}`;
    const save = $('#saveEditor');
    if (save && !mass.saving) save.textContent = mass.failedOnly ? `Tentar novamente ${pending.length} produto${pending.length === 1 ? '' : 's'}` : `Cadastrar ${pending.length} produto${pending.length === 1 ? '' : 's'}`;
    const selected = mass.selected.size;
    const bulk = $('#massProductBulk');
    if (bulk) bulk.hidden = selected === 0;
    if ($('#massBulkCount')) $('#massBulkCount').textContent = `${selected} produto${selected === 1 ? '' : 's'} selecionado${selected === 1 ? '' : 's'}`;
    if ($('#massBaseCount')) $('#massBaseCount').textContent = `${mass.rows.length} linha${mass.rows.length === 1 ? '' : 's'}`;
    if ($('#massSelectAll')) {
      const selectable = mass.rows.filter(row => row.status !== 'success');
      const count = selectable.filter(row => mass.selected.has(row.key)).length;
      $('#massSelectAll').checked = Boolean(selectable.length) && count === selectable.length;
      $('#massSelectAll').indeterminate = count > 0 && count < selectable.length;
    }
  }
  function renderMassRows() {
    const mass = editorState?.mass;
    if (!mass || !$('#massProductRows')) return;
    $('#massProductRows').innerHTML = mass.rows.map((row, index) => massProductRowMarkup(row, index, mass)).join('');
    updateMassSummary();
  }
  function markMassProductDirty() {
    const mass = editorState?.mass;
    if (!mass) return;
    mass.dirty = true; editorState.dirty = true;
    persistMassProductDraft();
  }
  function activeMassRow(keyName) {
    const mass = editorState?.mass;
    return mass?.rows.find(row => row.key === mass[keyName]) || null;
  }
  function closeMassMediaManager() {
    const layer = $('#massMediaManager');
    if (layer) layer.hidden = true;
    if (editorState?.mass) editorState.mass.activeMediaRowKey = null;
  }
  function renderMassMediaManager() {
    const row = activeMassRow('activeMediaRowKey'), grid = $('#massMediaGrid');
    if (!row || !grid) return closeMassMediaManager();
    const cover = row.imageItems[0];
    if (cover && row.coverKey !== cover.key) row.coverKey = cover.key;
    $('#massMediaManagerTitle').textContent = row.name.trim() || 'Fotos do produto';
    $('#massMediaCount').textContent = `${row.imageItems.length} de 8 fotos`;
    grid.innerHTML = row.imageItems.length ? row.imageItems.map((item, index) => `<figure class="${index === 0 ? 'is-cover' : ''}"><div><img src="${esc(item.url)}" alt="Foto ${index + 1} de ${esc(row.name || 'produto')}"><span>${index === 0 ? 'CAPA' : `FOTO ${index + 1}`}</span></div><figcaption title="${esc(item.name)}">${esc(item.name)}</figcaption><div><button type="button" data-mass-media-move="${esc(item.key)}" data-direction="-1" ${index === 0 ? 'disabled' : ''} aria-label="Mover foto para a esquerda">←</button><button type="button" data-mass-media-move="${esc(item.key)}" data-direction="1" ${index === row.imageItems.length - 1 ? 'disabled' : ''} aria-label="Mover foto para a direita">→</button><button type="button" class="danger" data-mass-media-remove="${esc(item.key)}">Excluir</button></div></figure>`).join('') : '<div class="mass-manager-empty"><b>Nenhuma foto adicionada</b><p>Envie até 8 imagens JPG, PNG ou WebP.</p></div>';
  }
  function openMassMediaManager(row) {
    if (!row || row.status === 'success') return;
    editorState.mass.activeMediaRowKey = row.key;
    $('#massMediaManager').hidden = false;
    renderMassMediaManager();
  }
  function renderMassColorManager() {
    const row = activeMassRow('activeColorRowKey'), root = $('#massColorManagerBody');
    if (!row || !root) return closeMassColorManager();
    const colors = (editorState.colors || []).filter(color => color.active !== false && color.type !== 'combination');
    const additionalColors = colors.filter(color => String(color.id) !== String(row.originColorId || ''));
    const selectedKeys = new Set(row.colorSelections.map(massColorSelectionKey));
    const options = additionalColors.map(color => {
      const selected = selectedKeys.has(`single:${color.id}`);
      return `<button type="button" class="mass-color-option ${selected ? 'is-selected' : ''}" data-mass-color-toggle="${esc(color.id)}" aria-pressed="${selected}"><span style="background:${colorSwatchBackground(color)}"></span><b>${esc(color.name)}</b>${selected ? '<i>✓</i>' : ''}</button>`;
    }).join('');
    const colorOptions = colors.map(color => `<option value="${esc(color.id)}">${esc(color.name)}</option>`).join('');
    const originOptions = `<option value="">Selecione a cor real das fotos principais</option>${colors.map(color => `<option value="${esc(color.id)}" ${String(color.id) === String(row.originColorId || '') ? 'selected' : ''}>${esc(color.name)}</option>`).join('')}`;
    const selected = row.colorSelections.length ? `<div class="mass-selected-colors">${row.colorSelections.map(selection => { const { primary, secondary } = massColorSelectionDetails(selection); return `<span><i style="background:${colorSwatchBackground(primary, secondary)}"></i><b>${esc(massColorSelectionLabel(selection))}</b><small>${Number(selection.stock || 0)} un.</small><button type="button" data-mass-color-remove="${esc(massColorSelectionKey(selection))}" aria-label="Remover ${esc(massColorSelectionLabel(selection))}">×</button></span>`; }).join('')}</div>` : '<p class="mass-color-empty">Nenhuma cor adicional. O produto terá somente a cor de origem.</p>';
    const colorPhotos = row.colorSelections.length ? row.colorSelections.map(selection => {
      const key = massColorSelectionKey(selection), label = massColorSelectionLabel(selection), { primary, secondary } = massColorSelectionDetails(selection);
      const items = selection.imageItems || [];
      const previews = items.length ? items.map(item => `<figure><img src="${esc(item.url)}" alt="Foto de ${esc(label)}"><button type="button" data-mass-color-photo-remove="${esc(item.key)}" data-selection-key="${esc(key)}" aria-label="Excluir ${esc(item.name)}">×</button><figcaption title="${esc(item.name)}">${esc(item.name)}</figcaption></figure>`).join('') : `<p>${selection.imageNames?.length ? 'Selecione novamente as fotos desta cor.' : 'Nenhuma foto adicionada para esta cor.'}</p>`;
      return `<article class="mass-color-photo-card ${Number(selection.stock || 0) > 0 ? '' : 'is-out-of-stock'}"><header><span style="background:${colorSwatchBackground(primary, secondary)}"></span><div><b>${esc(label)}</b><small>${items.length} de 8 fotos · sempre secundárias</small></div><label class="mass-color-stock-field">Estoque<input type="number" min="0" step="1" required value="${esc(selection.stock)}" data-mass-color-stock="${esc(key)}"></label><label>+ Enviar fotos<input type="file" accept="image/jpeg,image/png,image/webp" multiple data-mass-color-photo-input="${esc(key)}" hidden></label></header><div class="mass-color-photo-grid">${previews}</div></article>`;
    }).join('') : '<p class="mass-color-empty">Selecione uma ou mais cores para adicionar as fotos de cada variação.</p>';
    const totalStock = Number(row.originStock || 0) + row.colorSelections.reduce((sum, selection) => sum + Number(selection.stock || 0), 0);
    root.innerHTML = `<section class="mass-origin-color"><header><b>COR PRINCIPAL / COR DE ORIGEM *</b><small>As fotos principais desta linha pertencem a esta cor.</small></header><label>Cor de origem<select id="massOriginColor" required>${originOptions}</select></label><label class="mass-origin-stock-field">Estoque da cor de origem<input id="massOriginStock" type="number" min="0" step="1" required value="${esc(row.originStock)}"></label><p>A capa e a galeria principal nunca serão substituídas pelas fotos das outras cores.</p></section><aside class="mass-color-stock-total"><small>ESTOQUE TOTAL</small><b><output id="massColorStockTotal">${totalStock}</output> unidade(s)</b><span>Soma automática de todas as cores.</span></aside><section class="mass-selected-colors-wrap"><header><b>Outras cores (${row.colorSelections.length})</b></header>${selected}</section><section class="mass-color-catalog"><header><b>Cores adicionais</b><small>Selecione uma ou várias, se existirem.</small></header><div>${options}</div></section><div class="mass-color-actions"><button type="button" class="secondary" id="massShowColorCombination">+ Combinação</button><button type="button" class="secondary" id="massShowNewColor">+ Nova cor</button></div><section id="massColorCombinationBuilder" class="mass-color-builder" hidden><label>Cor 1<select id="massCombinationOne">${colorOptions}</select></label><label>Cor 2<select id="massCombinationTwo">${colorOptions}</select></label><button type="button" id="massAddColorCombination">Adicionar combinação</button></section><section id="massNewColorBuilder" class="mass-color-builder" hidden><label>Nome<input id="massNewColorName" maxlength="50" placeholder="Ex.: Champagne"></label><label>Acabamento<select id="massNewColorType"><option value="solid">Cor lisa</option><option value="wood">Madeira</option></select></label><label>Cor principal<input id="massNewColorHex" type="color" value="#d8c7a7"></label><label>Tom secundário<input id="massNewColorSecondary" type="color" value="#aa8861"></label><button type="button" id="massCreateColor">Criar e selecionar</button></section><section class="mass-color-photos"><header><div><b>Estoque e fotos das cores adicionais</b><small>Cada quantidade e cada foto pertencem somente à respectiva variação.</small></div></header><div>${colorPhotos}</div></section>`;
    const second = $('#massCombinationTwo');
    if (second?.options.length > 1) second.selectedIndex = 1;
    $('#massColorManagerTitle').textContent = row.name.trim() || 'Cores do produto';
  }
  function closeMassColorManager() {
    const layer = $('#massColorManager');
    if (layer) layer.hidden = true;
    if (editorState?.mass) editorState.mass.activeColorRowKey = null;
  }
  function openMassColorManager(row) {
    if (!row || row.status === 'success') return;
    editorState.mass.activeColorRowKey = row.key;
    $('#massColorManager').hidden = false;
    renderMassColorManager();
  }
  function closeMassOptionsManager() {
    const layer = $('#massOptionsManager');
    if (layer) layer.hidden = true;
    if (editorState?.mass) editorState.mass.activeOptionsRowKey = null;
  }
  function renderMassOptionsManager() {
    const row = activeMassRow('activeOptionsRowKey'), root = $('#massOptionsManagerContent');
    if (!row || !root) return closeMassOptionsManager();
    $('#massOptionsManagerTitle').textContent = row.name.trim() || 'Opções do produto';
    root.innerHTML = productOptionGroupsMarkup(row.productOptions || [], 'mass');
  }
  function openMassOptionsManager(row) {
    if (!row || row.status === 'success') return;
    editorState.mass.activeOptionsRowKey = row.key;
    $('#massOptionsManager').hidden = false;
    renderMassOptionsManager();
  }
  function closeMassDescriptionManager() {
    const layer = $('#massDescriptionManager');
    if (layer) layer.hidden = true;
    if (editorState?.mass) editorState.mass.activeDescriptionRowKey = null;
  }
  function openMassDescriptionManager(row) {
    const mass = editorState?.mass;
    if (!mass || !row || row.status === 'success') return;
    mass.activeDescriptionRowKey = row.key;
    const custom = Object.prototype.hasOwnProperty.call(row.overrides || {}, 'description');
    const inherited = mass.base.description || '';
    $('#massDescriptionManagerTitle').textContent = row.name.trim() || 'Descrição do produto';
    $('#massDescriptionInput').value = custom ? row.overrides.description || '' : inherited;
    $('#massDescriptionSource').textContent = custom
      ? 'Esta linha possui uma descrição personalizada.'
      : inherited
        ? 'Esta linha está usando a descrição padrão. Ao salvar, o texto passa a ser personalizado.'
        : 'Nenhuma descrição padrão foi informada. Escreva a descrição completa deste produto.';
    $('#massDescriptionUseDefault').hidden = !custom;
    $('#massDescriptionManager').hidden = false;
    requestAnimationFrame(() => $('#massDescriptionInput')?.focus());
  }
  function syncMassDescriptionButtons() {
    const mass = editorState?.mass;
    if (!mass) return;
    mass.rows.forEach(row => {
      const current = $('[data-mass-description-open]', massRowElement(row.key));
      if (current) current.outerHTML = massDescriptionButtonMarkup(row, mass);
    });
  }
  function saveMassDescriptionOverride() {
    const mass = editorState?.mass;
    const row = activeMassRow('activeDescriptionRowKey');
    const input = $('#massDescriptionInput');
    if (!mass || !row || !input) return;
    row.overrides.description = input.value;
    row.status = 'pending'; row.errors = [];
    closeMassDescriptionManager();
    renderMassRows(); markMassProductDirty();
  }
  function restoreMassDefaultDescription() {
    const row = activeMassRow('activeDescriptionRowKey');
    if (!row) return;
    delete row.overrides.description;
    row.status = 'pending'; row.errors = [];
    closeMassDescriptionManager();
    renderMassRows(); markMassProductDirty();
  }
  function refreshMassRowManagers() {
    renderMassRows();
    if (!$('#massMediaManager')?.hidden) renderMassMediaManager();
    if (!$('#massColorManager')?.hidden) renderMassColorManager();
    if (!$('#massOptionsManager')?.hidden) renderMassOptionsManager();
    markMassProductDirty();
  }
  function addMassRows(count = 1, source = null) {
    const mass = editorState?.mass;
    if (!mass) return;
    const amount = Math.max(1, Math.min(100, Number(count) || 1));
    for (let index = 0; index < amount; index++) {
      const copy = source ? newMassProductRow({ ...source, key: undefined, name: `${source.name} — cópia`, imageNames: source.imageItems.map(item => item.name), colorSelections: source.colorSelections, productOptions: source.productOptions, overrides: source.overrides }) : newMassProductRow();
      if (source?.imageItems?.length) {
        copy.imageItems = source.imageItems.map(item => newMassImageItem(item.file));
        copy.imageNames = copy.imageItems.map(item => item.name);
        copy.coverKey = copy.imageItems[0]?.key || null;
      }
      copy.colorSelections.forEach((selection, selectionIndex) => {
        const sourceSelection = source?.colorSelections?.[selectionIndex];
        if (!sourceSelection?.imageItems?.length) return;
        selection.imageItems = sourceSelection.imageItems.map(item => newMassImageItem(item.file));
        selection.imageNames = selection.imageItems.map(item => item.name);
      });
      mass.rows.push(copy);
    }
    mass.dirty = true; editorState.dirty = true;
    renderMassRows(); persistMassProductDraft();
  }
  function removeMassRow(row) {
    const mass = editorState?.mass;
    if (!mass || mass.rows.length === 1 || row.status === 'success') return;
    row.imageItems.forEach(item => URL.revokeObjectURL(item.url));
    row.colorSelections.forEach(revokeMassColorSelectionImages);
    mass.selected.delete(row.key);
    mass.rows.splice(mass.rows.indexOf(row), 1);
    mass.dirty = true; editorState.dirty = true;
    renderMassRows(); persistMassProductDraft();
  }
  function syncMassCategoryOptions() {
    const mass = editorState?.mass;
    const select = $('[data-mass-base="category_id"]');
    if (!mass || !select) return;
    const allowed = mass.categories.filter(item => !mass.base.environment_id || String(item.environment_id) === String(mass.base.environment_id));
    if (!allowed.some(item => String(item.id) === String(mass.base.category_id))) mass.base.category_id = '';
    select.innerHTML = massSelectOptions(allowed, mass.base.category_id, 'Selecione a subcategoria');
    syncMassTypeOptions();
  }
  function syncMassTypeOptions() {
    const mass = editorState?.mass;
    const choices = $('.mass-base-types .mass-type-choices');
    if (!mass || !choices) return;
    const allowed = mass.types.filter(item => String(item.category_id) === String(mass.base.category_id));
    const allowedIds = new Set(allowed.map(item => String(item.id)));
    mass.base.type_ids = massTypeIds(mass.base.type_ids).filter(id => allowedIds.has(id));
    mass.base.type_id = mass.base.type_ids[0] || '';
    choices.innerHTML = massTypeChoices(mass, mass.base.category_id, mass.base.type_ids, 'data-mass-base-type');
  }
  function applyMassBulkEdit() {
    const mass = editorState?.mass;
    const field = $('#massBulkField')?.value;
    const input = $('[data-mass-bulk-value]');
    const optionalCharacteristic = ['material', 'mirror_feature', 'ribbed_feature'].includes(field);
    if (!mass || !field || !input || (input.value === '' && !optionalCharacteristic)) return toast('Informe o valor que será aplicado.', 'error');
    let value = input.value;
    if (['free_city_shipping', 'free_assembly', 'on_sale', 'featured'].includes(field)) value = value === 'true';
    if (field === 'type_id' && mass.rows.some(row => mass.selected.has(row.key) && row.status !== 'success' && String(massEffectiveValues(row, mass.base).category_id) !== String(mass.types.find(type => String(type.id) === String(value))?.category_id))) return toast('O tipo deve pertencer à subcategoria de todos os produtos selecionados.', 'error');
    mass.rows.filter(row => mass.selected.has(row.key) && row.status !== 'success').forEach(row => {
      if (['price', 'promotional_price'].includes(field)) row[field] = value;
      else if (field === 'type_id') { row.overrides.type_ids = massTypeIds([...massEffectiveValues(row, mass.base).type_ids, value]); row.overrides.type_id = row.overrides.type_ids[0] || ''; }
      else {
        row.overrides[field] = value;
        if (field === 'category_id') { row.overrides.environment_id = mass.categories.find(item => String(item.id) === String(value))?.environment_id || row.overrides.environment_id; row.overrides.type_ids = []; delete row.overrides.type_id; }
        if (field === 'environment_id') {
          const currentCategory = massEffectiveValues(row, mass.base).category_id;
          const category = mass.categories.find(item => String(item.id) === String(currentCategory));
          if (category && String(category.environment_id) !== String(value)) { row.overrides.category_id = ''; row.overrides.type_ids = []; delete row.overrides.type_id; }
        }
      }
    });
    mass.dirty = true; editorState.dirty = true;
    renderMassRows(); persistMassProductDraft(); toast(`Valor aplicado a ${mass.selected.size} produtos.`);
  }
  async function createMassCategoryType(rowKey = '') {
    const mass = editorState?.mass;
    const row = rowKey ? mass?.rows.find(item => item.key === rowKey) : null;
    const input = rowKey ? $(`[data-mass-new-type-row="${CSS.escape(rowKey)}"]`) : $('[data-mass-new-type-base]');
    const button = rowKey ? $(`[data-mass-type-add-row="${CSS.escape(rowKey)}"]`) : $('[data-mass-type-add-base]');
    const categoryId = row ? massEffectiveValues(row, mass.base).category_id : mass?.base.category_id;
    const name = input?.value.trim();
    if (!mass || !input || !button) return;
    if (!categoryId) return toast('Selecione uma subcategoria antes de adicionar um tipo.', 'error');
    if (!name) return input.focus();
    button.disabled = true;
    try {
      const slug = slugify(name);
      let result = await db.from('category_types').insert({ category_id: categoryId, name, slug, active: true }).select('id,name,slug,category_id,active').single();
      if (result.error?.code === '23505') result = await db.from('category_types').select('id,name,slug,category_id,active').eq('category_id', categoryId).eq('slug', slug).single();
      if (result.error) throw result.error;
      if (result.data.active === false) throw new Error('Este tipo já existe e está inativo. Ative-o na aba Tipos.');
      if (!mass.types.some(type => String(type.id) === String(result.data.id))) mass.types.push(result.data);
      if (row) { row.overrides.type_ids = massTypeIds([...massEffectiveValues(row, mass.base).type_ids, result.data.id]); row.overrides.type_id = row.overrides.type_ids[0] || ''; renderMassRows(); }
      else { mass.base.type_ids = massTypeIds([...mass.base.type_ids, result.data.id]); mass.base.type_id = mass.base.type_ids[0] || ''; syncMassTypeOptions(); renderMassRows(); }
      input.value = ''; markMassProductDirty(); notifyStorefront('category_types');
    } catch (error) { toast(explain(error), 'error'); }
    finally { button.disabled = false; }
  }
  function bindMassProductEditor() {
    const mass = editorState.mass;
    const workspace = $('.mass-product-workspace');
    $('#massAddLine').onclick = () => addMassRows(1);
    $('#massAddManyLines').onclick = () => addMassRows($('#massLineCount').value);
    $('#massBulkField').onchange = event => { $('#massBulkValueWrap').innerHTML = `Valor${massBulkInputMarkup(mass, event.target.value)}`; };
    $('#massBulkApply').onclick = applyMassBulkEdit;
    $('#massDuplicateSelected').onclick = () => {
      const selected = mass.rows.filter(row => mass.selected.has(row.key) && row.status !== 'success');
      if (!selected.length) return;
      selected.forEach(row => addMassRows(1, row));
      mass.selected.clear(); renderMassRows();
    };
    workspace.addEventListener('input', event => {
      if (event.target.id === 'massOriginStock') {
        const row = activeMassRow('activeColorRowKey'); if (!row) return;
        row.originStock = event.target.value; row.status = 'pending'; row.errors = [];
        const total = Number(row.originStock || 0) + row.colorSelections.reduce((sum, selection) => sum + Number(selection.stock || 0), 0);
        if ($('#massColorStockTotal')) $('#massColorStockTotal').textContent = String(total);
        markMassProductDirty(); return;
      }
      const colorStockKey = event.target.dataset.massColorStock;
      if (colorStockKey) {
        const row = activeMassRow('activeColorRowKey');
        const selection = row?.colorSelections.find(item => massColorSelectionKey(item) === colorStockKey);
        if (!row || !selection) return;
        selection.stock = event.target.value; row.status = 'pending'; row.errors = [];
        const total = Number(row.originStock || 0) + row.colorSelections.reduce((sum, item) => sum + Number(item.stock || 0), 0);
        if ($('#massColorStockTotal')) $('#massColorStockTotal').textContent = String(total);
        markMassProductDirty(); return;
      }
      const optionGroupName = event.target.dataset.massOptionGroupName;
      if (optionGroupName) {
        const row = activeMassRow('activeOptionsRowKey'), group = optionGroupByKey(row?.productOptions, optionGroupName);
        if (group) { group.name = event.target.value; group.slug = slugify(event.target.value); markMassProductDirty(); }
        return;
      }
      const optionValueLabel = event.target.dataset.massOptionValueLabel;
      if (optionValueLabel) {
        const row = activeMassRow('activeOptionsRowKey'), group = optionGroupByKey(row?.productOptions, event.target.dataset.optionGroupKey);
        const value = group?.values.find(item => item.key === optionValueLabel);
        if (value) { value.label = event.target.value; value.slug = slugify(event.target.value); markMassProductDirty(); }
        return;
      }
      const baseField = event.target.dataset.massBase;
      if (baseField) {
        mass.base[baseField] = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
        if (baseField === 'environment_id') syncMassCategoryOptions();
        if (baseField === 'category_id') { mass.base.type_ids = []; mass.base.type_id = ''; syncMassTypeOptions(); }
        if (['environment_id','category_id','type_id'].includes(baseField)) renderMassRows();
        if (baseField === 'description') syncMassDescriptionButtons();
        mass.dirty = true; editorState.dirty = true; updateMassSummary(); persistMassProductDraft(); return;
      }
      const rowElement = event.target.closest('[data-mass-row]');
      const overrideField = event.target.dataset.massOverride;
      if (rowElement && overrideField) {
        const row = mass.rows.find(item => item.key === rowElement.dataset.massRow);
        if (!row || row.status === 'success') return;
        if (event.target.value === '__inherit__') delete row.overrides[overrideField];
        else row.overrides[overrideField] = event.target.value;
        if (overrideField === 'type_id' && event.target.value && event.target.value !== '__inherit__') {
          const type = mass.types.find(item => String(item.id) === String(event.target.value));
          if (type) { row.overrides.category_id = type.category_id; row.overrides.environment_id = mass.categories.find(item => String(item.id) === String(type.category_id))?.environment_id || row.overrides.environment_id; }
          renderMassRows();
        }
        row.status = 'pending'; row.errors = [];
        mass.dirty = true; editorState.dirty = true; updateMassSummary(); persistMassProductDraft();
        return;
      }
      const field = event.target.dataset.massField;
      if (!rowElement || !field) return;
      const row = mass.rows.find(item => item.key === rowElement.dataset.massRow);
      if (!row || row.status === 'success') return;
      row[field] = event.target.value; row.status = 'pending'; row.errors = [];
      mass.dirty = true; editorState.dirty = true; updateMassSummary(); persistMassProductDraft();
    });
    workspace.addEventListener('change', event => {
      if (event.target.matches('[data-mass-base-type]')) {
        mass.base.type_ids = [...workspace.querySelectorAll('[data-mass-base-type]:checked')].map(input => input.value);
        mass.base.type_id = mass.base.type_ids[0] || '';
        renderMassRows(); markMassProductDirty(); return;
      }
      const rowTypeKey = event.target.dataset.massRowType;
      if (rowTypeKey) {
        const row = mass.rows.find(item => item.key === rowTypeKey);
        if (!row || row.status === 'success') return;
        const details = event.target.closest('.mass-row-types details');
        row.overrides.type_ids = [...details.querySelectorAll('[data-mass-row-type]:checked')].map(input => input.value);
        row.overrides.type_id = row.overrides.type_ids[0] || '';
        row.status = 'pending';
        const names = mass.types.filter(type => row.overrides.type_ids.includes(String(type.id))).map(type => type.name);
        details.querySelector('summary').textContent = `Tipos: ${names.join(', ') || 'Nenhum'}`;
        updateMassSummary(); markMassProductDirty(); return;
      }
      if (event.target.id === 'massOriginColor') {
        const row = activeMassRow('activeColorRowKey'); if (!row) return;
        const next = event.target.value;
        const duplicated = row.colorSelections.find(selection => !selection.combination_color_id && String(selection.color_id) === String(next));
        if (duplicated && ((duplicated.imageItems || []).length || (duplicated.imageNames || []).length)) {
          event.target.value = row.originColorId || '';
          return toast('Remova primeiro as fotos secundárias desta cor antes de defini-la como cor de origem.', 'error');
        }
        if (duplicated) row.colorSelections = row.colorSelections.filter(selection => selection !== duplicated);
        row.originColorId = next; row.status = 'pending'; row.errors = [];
        refreshMassRowManagers(); return;
      }
      const optionValueKey = event.target.dataset.massOptionValueToggle;
      if (optionValueKey) {
        const row = activeMassRow('activeOptionsRowKey'), group = optionGroupByKey(row?.productOptions, event.target.dataset.optionGroupKey);
        const value = group?.values.find(item => item.key === optionValueKey);
        if (value) value.selected = event.target.checked;
        refreshMassRowManagers(); return;
      }
      if (event.target.matches('[data-mass-select]')) {
        event.target.checked ? mass.selected.add(event.target.dataset.massSelect) : mass.selected.delete(event.target.dataset.massSelect);
        updateMassSummary(); return;
      }
      if (event.target.id === 'massSelectAll') {
        mass.rows.filter(row => row.status !== 'success').forEach(row => event.target.checked ? mass.selected.add(row.key) : mass.selected.delete(row.key));
        renderMassRows(); return;
      }
      if (event.target.id === 'massMediaInput') {
        const row = activeMassRow('activeMediaRowKey');
        const files = [...(event.target.files || [])];
        event.target.value = '';
        if (!row || !files.length) return;
        try { validatePendingProductImages(files); } catch (error) { return toast(error.message, 'error'); }
        const known = new Set(row.imageItems.map(item => productGalleryFileKey(item.file)));
        const incoming = files.filter(file => !known.has(productGalleryFileKey(file)));
        if (row.imageItems.length + incoming.length > 8) return toast('Cada produto aceita no máximo 8 fotos.', 'error');
        row.imageItems.push(...incoming.map(newMassImageItem));
        row.imageNames = row.imageItems.map(item => item.name);
        row.coverKey = row.imageItems[0]?.key || null;
        refreshMassRowManagers();
        return;
      }
      const colorPhotoKey = event.target.dataset.massColorPhotoInput;
      if (colorPhotoKey) {
        const row = activeMassRow('activeColorRowKey');
        const selection = row?.colorSelections.find(item => massColorSelectionKey(item) === colorPhotoKey);
        const files = [...(event.target.files || [])];
        event.target.value = '';
        if (!row || !selection || !files.length) return;
        try { validatePendingProductImages(files); } catch (error) { return toast(error.message, 'error'); }
        const known = new Set((selection.imageItems || []).map(item => productGalleryFileKey(item.file)));
        const incoming = files.filter(file => !known.has(productGalleryFileKey(file)));
        if ((selection.imageItems || []).length + incoming.length > 8) return toast('Cada cor aceita no máximo 8 fotos.', 'error');
        selection.imageItems.push(...incoming.map(newMassImageItem));
        selection.imageNames = selection.imageItems.map(item => item.name);
        refreshMassRowManagers();
      }
    });
    workspace.addEventListener('click', event => {
      if (event.target.closest('[data-mass-type-add-base]')) { createMassCategoryType(); return; }
      const addRowType = event.target.closest('[data-mass-type-add-row]');
      if (addRowType) { createMassCategoryType(addRowType.dataset.massTypeAddRow); return; }
      const inheritType = event.target.closest('[data-mass-type-inherit]');
      if (inheritType) {
        const row = mass.rows.find(item => item.key === inheritType.dataset.massTypeInherit);
        if (row) { delete row.overrides.type_ids; delete row.overrides.type_id; row.status = 'pending'; renderMassRows(); markMassProductDirty(); }
        return;
      }
      if (event.target.closest('[data-mass-media-close]')) { closeMassMediaManager(); return; }
      if (event.target.closest('[data-mass-colors-close]')) { closeMassColorManager(); return; }
      if (event.target.closest('[data-mass-options-close]')) { closeMassOptionsManager(); return; }
      if (event.target.closest('[data-mass-description-close]')) { closeMassDescriptionManager(); return; }
      const mediaOpen = event.target.closest('[data-mass-media-open]');
      if (mediaOpen) { openMassMediaManager(mass.rows.find(item => item.key === mediaOpen.dataset.massMediaOpen)); return; }
      const colorsOpen = event.target.closest('[data-mass-colors-open]');
      if (colorsOpen) { openMassColorManager(mass.rows.find(item => item.key === colorsOpen.dataset.massColorsOpen)); return; }
      const optionsOpen = event.target.closest('[data-mass-options-open]');
      if (optionsOpen) { openMassOptionsManager(mass.rows.find(item => item.key === optionsOpen.dataset.massOptionsOpen)); return; }
      const descriptionOpen = event.target.closest('[data-mass-description-open]');
      if (descriptionOpen) { openMassDescriptionManager(mass.rows.find(item => item.key === descriptionOpen.dataset.massDescriptionOpen)); return; }
      if (event.target.closest('#massDescriptionSave')) { saveMassDescriptionOverride(); return; }
      if (event.target.closest('#massDescriptionUseDefault')) { restoreMassDefaultDescription(); return; }
      if (event.target.closest('[data-mass-option-group-add]')) {
        const row = activeMassRow('activeOptionsRowKey'); if (!row) return;
        addCustomProductOption(row.productOptions); refreshMassRowManagers(); return;
      }
      const optionValueAdd = event.target.closest('[data-mass-option-value-add]');
      if (optionValueAdd) {
        const row = activeMassRow('activeOptionsRowKey'), group = optionGroupByKey(row?.productOptions, optionValueAdd.dataset.massOptionValueAdd);
        if (group) group.values.push(newProductOptionValue());
        refreshMassRowManagers(); return;
      }
      const optionGroupRemove = event.target.closest('[data-mass-option-group-remove]');
      if (optionGroupRemove) {
        const row = activeMassRow('activeOptionsRowKey'); if (!row) return;
        row.productOptions = row.productOptions.filter(group => group.key !== optionGroupRemove.dataset.massOptionGroupRemove);
        refreshMassRowManagers(); return;
      }
      const optionValueRemove = event.target.closest('[data-mass-option-value-remove]');
      if (optionValueRemove) {
        const row = activeMassRow('activeOptionsRowKey'), group = optionGroupByKey(row?.productOptions, optionValueRemove.dataset.optionGroupKey);
        if (group) group.values = group.values.filter(value => value.key !== optionValueRemove.dataset.massOptionValueRemove);
        refreshMassRowManagers(); return;
      }
      const duplicate = event.target.closest('[data-mass-duplicate]');
      if (duplicate) { const row = mass.rows.find(item => item.key === duplicate.dataset.massDuplicate); if (row) addMassRows(1, row); return; }
      const remove = event.target.closest('[data-mass-remove]');
      if (remove) { const row = mass.rows.find(item => item.key === remove.dataset.massRemove); if (row) removeMassRow(row); return; }
      const move = event.target.closest('[data-mass-media-move]');
      if (move) {
        const row = activeMassRow('activeMediaRowKey'); if (!row) return;
        const from = row.imageItems.findIndex(item => item.key === move.dataset.massMediaMove), to = from + Number(move.dataset.direction || 0);
        if (from >= 0 && to >= 0 && to < row.imageItems.length) { [row.imageItems[from], row.imageItems[to]] = [row.imageItems[to], row.imageItems[from]]; row.coverKey = row.imageItems[0]?.key || null; refreshMassRowManagers(); }
        return;
      }
      const mediaRemove = event.target.closest('[data-mass-media-remove]');
      if (mediaRemove) {
        const row = activeMassRow('activeMediaRowKey'); if (!row) return;
        const index = row.imageItems.findIndex(item => item.key === mediaRemove.dataset.massMediaRemove); if (index < 0) return;
        const [removed] = row.imageItems.splice(index, 1); URL.revokeObjectURL(removed.url);
        row.imageNames = row.imageItems.map(item => item.name);
        row.coverKey = row.imageItems[0]?.key || null;
        refreshMassRowManagers(); return;
      }
      const colorPhotoRemove = event.target.closest('[data-mass-color-photo-remove]');
      if (colorPhotoRemove) {
        const row = activeMassRow('activeColorRowKey'); if (!row) return;
        const selection = row.colorSelections.find(item => massColorSelectionKey(item) === colorPhotoRemove.dataset.selectionKey);
        if (!selection) return;
        const index = selection.imageItems.findIndex(item => item.key === colorPhotoRemove.dataset.massColorPhotoRemove);
        if (index < 0) return;
        const [removed] = selection.imageItems.splice(index, 1); if (removed.url) URL.revokeObjectURL(removed.url);
        selection.imageNames = selection.imageItems.map(item => item.name);
        refreshMassRowManagers(); return;
      }
      const colorToggle = event.target.closest('[data-mass-color-toggle]');
      if (colorToggle) {
        const row = activeMassRow('activeColorRowKey'); if (!row) return;
        if (String(colorToggle.dataset.massColorToggle) === String(row.originColorId || '')) return;
        const selection = newMassColorSelection({ color_id: colorToggle.dataset.massColorToggle, combination_color_id: null }), key = massColorSelectionKey(selection);
        const index = row.colorSelections.findIndex(item => massColorSelectionKey(item) === key);
        if (index >= 0) { revokeMassColorSelectionImages(row.colorSelections[index]); row.colorSelections.splice(index, 1); } else row.colorSelections.push(selection);
        refreshMassRowManagers(); return;
      }
      const colorRemove = event.target.closest('[data-mass-color-remove]');
      if (colorRemove) {
        const row = activeMassRow('activeColorRowKey'); if (!row) return;
        const removedSelections = row.colorSelections.filter(selection => massColorSelectionKey(selection) === colorRemove.dataset.massColorRemove);
        removedSelections.forEach(revokeMassColorSelectionImages);
        row.colorSelections = row.colorSelections.filter(selection => massColorSelectionKey(selection) !== colorRemove.dataset.massColorRemove);
        refreshMassRowManagers(); return;
      }
      if (event.target.closest('#massShowColorCombination')) { $('#massColorCombinationBuilder').hidden = !$('#massColorCombinationBuilder').hidden; $('#massNewColorBuilder').hidden = true; return; }
      if (event.target.closest('#massShowNewColor')) { $('#massNewColorBuilder').hidden = !$('#massNewColorBuilder').hidden; $('#massColorCombinationBuilder').hidden = true; return; }
      if (event.target.closest('#massAddColorCombination')) {
        const row = activeMassRow('activeColorRowKey'), first = $('#massCombinationOne')?.value, second = $('#massCombinationTwo')?.value;
        if (!row || !first || !second) return toast('Selecione as duas cores.', 'error');
        if (first === second) return toast('Escolha duas cores diferentes.', 'error');
        const selection = newMassColorSelection({ color_id: first, combination_color_id: second }), key = massColorSelectionKey(selection);
        if (row.colorSelections.some(item => massColorSelectionKey(item) === key)) return toast('Essa combinação já foi adicionada.', 'error');
        row.colorSelections.push(selection); refreshMassRowManagers(); return;
      }
      if (event.target.closest('#massCreateColor')) {
        const row = activeMassRow('activeColorRowKey'), name = $('#massNewColorName')?.value.trim(), slug = slugify(name), type = $('#massNewColorType')?.value || 'solid';
        if (!row || !name) return toast('Informe o nome da nova cor.', 'error');
        if ((editorState.colors || []).some(color => color.slug === slug)) return toast('Essa cor já existe no catálogo.', 'error');
        const color = { id: `local:${crypto.randomUUID()}`, name, slug, type, hex: $('#massNewColorHex').value, secondary_hex: $('#massNewColorSecondary').value, active: true, sort_order: (editorState.colors || []).length * 10 + 10, persisted: false };
        editorState.colors.push(color);
        if (!row.originColorId) row.originColorId = color.id;
        else row.colorSelections.push(newMassColorSelection({ color_id: color.id, combination_color_id: null }));
        refreshMassRowManagers();
      }
    });
    updateMassSummary();
  }
  async function massProductEditor() {
    if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
    resetEditorChrome();
    const [environmentResult, categoryResult, typeResult, colorCatalog] = await Promise.all([
      db.from('environments').select('id,name,active').order('sort_order').order('name'),
      db.from('categories').select('id,name,environment_id,active').order('sort_order').order('name'),
      db.from('category_types').select('id,name,category_id,active').eq('active', true).order('sort_order').order('name'),
      loadProductColorCatalog()
    ]);
    if (environmentResult.error) return toast(explain(environmentResult.error), 'error');
    if (categoryResult.error) return toast(explain(categoryResult.error), 'error');
    if (typeResult.error) return toast(explain(typeResult.error), 'error');
    let draft = readMassProductDraft();
    if (draft) {
      const draftAction = await chooseMassDraftAction();
      if (draftAction === 'exit') return;
      if (draftAction === 'restart') { clearMassProductDraft(); draft = null; }
    }
    const rows = (draft?.rows || [null]).map(item => newMassProductRow(item || {}));
    const base = { ...massProductBaseDefaults(), ...(draft?.base || {}) };
    base.type_ids = massTypeIds(draft?.base?.type_ids ?? draft?.base?.type_id);
    base.type_id = base.type_ids[0] || '';
    const colors = [...(colorCatalog.colors || [])];
    for (const pendingColor of (draft?.colors || [])) if (!colors.some(color => color.id === pendingColor.id || color.slug === pendingColor.slug)) colors.push({ ...pendingColor });
    editorState = {
      view: 'mass-products', dirty: Boolean(draft), saving: false, previewObjectUrls: [], colors, colorsAvailable: colorCatalog.available,
      mass: {
        base, rows, selected: new Set(), saving: false, failedOnly: false,
        environments: environmentResult.data || [], categories: (categoryResult.data || []).filter(item => item.active !== false), types: typeResult.data || [], draftTimer: null,
        activeMediaRowKey: null, activeColorRowKey: null, activeOptionsRowKey: null, activeDescriptionRowKey: null
      }
    };
    $('#editorDialog').classList.add('mass-product-dialog');
    $('#dialogEyebrow').textContent = 'CATÁLOGO';
    $('#dialogTitle').textContent = 'Cadastro em Massa';
    $('#editorFields').innerHTML = massProductEditorMarkup(editorState.mass);
    $('#editorForm>footer .editor-footer-spacer')?.insertAdjacentHTML('beforebegin', '<span id="productUnsavedStatus" class="product-unsaved-status" role="status">Rascunho automático ativo</span>');
    $('#saveEditor').textContent = `Cadastrar ${rows.length} produto${rows.length === 1 ? '' : 's'}`;
    bindMassProductEditor();
    $('#editorDialog').showModal();
  }
  function massProductPayload(row, base) {
    const common = massEffectiveValues(row, base);
    const promotional = row.promotional_price === '' ? null : parseProductDimension(row.promotional_price);
    const origin = catalogColor(row.originColorId);
    const colorText = [origin?.name, ...row.colorSelections.map(selection => massColorSelectionLabel(selection, ' / '))].filter(Boolean).join(', ');
    const hasColors = Boolean(origin);
    const stockTotal = Number(row.originStock || 0) + row.colorSelections.reduce((sum, selection) => sum + Number(selection.stock || 0), 0);
    return {
      name: row.name.trim(), slug: slugify(row.name), sku: null,
      short_description: '', description: common.description || '', category_id: common.category_id || null, type_id: common.type_id || null, environment_id: common.environment_id || null, brand_id: null,
      price: parseProductDimension(row.price), promotional_price: promotional, stock_quantity: stockTotal, low_stock_threshold: 0,
      featured: Boolean(common.featured), best_seller: false, new_arrival: false, on_sale: Boolean(common.on_sale || promotional), sort_order: 0,
      active: true, warranty: common.warranty || '', dimensions: massProductDimensions(row), material: common.material || '',
      mirror_feature: common.mirror_feature || null, ribbed_feature: common.ribbed_feature || null, color: colorText, specifications: {},
      origin_color_id: row.originColorId,
      installment_enabled: true, max_installments: 12, whatsapp_enabled: true, cart_enabled: true,
      free_city_shipping: Boolean(common.free_city_shipping), free_assembly: Boolean(common.free_assembly), is_campaign: false,
      variants_enabled: hasColors, variation_type: hasColors ? 'color' : null
    };
  }
  function massProductVariantSettings(row) {
    const origin = catalogColor(row.originColorId);
    const selections = [newMassColorSelection({ color_id: origin.id }), ...row.colorSelections.filter(selection => selection.combination_color_id || String(selection.color_id) !== String(row.originColorId))];
    const variants = selections.map((selection, index) => {
      const { primary, secondary } = massColorSelectionDetails(selection);
      const name = `${primary.name}${secondary ? ` / ${secondary.name}` : ''}`;
      const draft = newVariantDraft({
        name, color_name: name, color_id: primary.id, combination_color_id: secondary?.id || null,
        swatch_mode: secondary ? 'composite' : 'simple', color_hex: primary.hex,
        secondary_color_hex: secondary?.hex || primary.secondary_hex || primary.hex,
        stock: Number(index === 0 ? row.originStock || 0 : selection.stock || 0), active: true, default_variant: index === 0, display_order: index
      });
      draft.galleryFiles = index === 0 ? [] : (selection.imageItems || []).map(item => item.file);
      const productPart = slugify(row.name || 'produto').replace(/-/g, '').slice(0, 18).toUpperCase() || 'PRODUTO';
      const colorPart = slugify(name).replace(/-/g, '').slice(0, 12).toUpperCase() || `COR${index + 1}`;
      draft.sku = `${productPart}-${colorPart}-${crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()}`;
      return draft;
    });
    return { enabled: true, type: 'color', originColorId: row.originColorId, variants };
  }
  async function persistMassPendingColors(mass) {
    const pendingIds = new Set(mass.rows.flatMap(row => [row.originColorId, ...row.colorSelections.flatMap(selection => [selection.color_id, selection.combination_color_id])]).filter(id => String(id || '').startsWith('local:') || String(id || '').startsWith('preset:')));
    if (!pendingIds.size) return;
    if (!editorState.colorsAvailable) throw new Error('Execute a migração 20261001_product_color_catalog.sql antes de cadastrar cores.');
    for (const pendingId of pendingIds) {
      const color = catalogColor(pendingId);
      if (!color) continue;
      const values = { name: color.name, slug: color.slug, hex: color.hex, secondary_hex: color.secondary_hex || null, type: color.type || 'solid', active: true, sort_order: Number(color.sort_order || 0) };
      const { data, error } = await db.from('product_colors').upsert(values, { onConflict: 'slug' }).select().single();
      if (error) throw error;
      mass.rows.forEach(row => {
        if (row.originColorId === pendingId) row.originColorId = data.id;
        row.colorSelections.forEach(selection => {
          if (selection.color_id === pendingId) selection.color_id = data.id;
          if (selection.combination_color_id === pendingId) selection.combination_color_id = data.id;
        });
      });
      Object.assign(color, data, { persisted: true });
    }
  }
  function massProductFailureMessage(error) {
    if (error?.code === '23505' || /duplicate|unique/i.test(error?.message || '')) return 'Já existe um produto com este nome ou endereço.';
    if (/mirror_feature|ribbed_feature/i.test(error?.message || '')) return 'Execute a migração 20261009_product_characteristics.sql antes de salvar as características.';
    if (/replace_product_options|product_option_groups|product_option_values/i.test(error?.message || '')) return 'Execute a migração 20261009_product_characteristics.sql antes de salvar opções do produto.';
    if (/origin_color_id|product_images_color_id_fkey/i.test(error?.message || '')) return 'Execute a migração 20261010_product_origin_color.sql antes de salvar a cor de origem.';
    return explain(error);
  }
  async function persistMassProductRow(row, mass) {
    let createdId = null;
    let galleryUploads = [];
    try {
      row.status = 'saving'; row.errors = []; updateMassRowFeedback(row);
      const { data, error } = await db.from('products').insert(massProductPayload(row, mass.base)).select().single();
      if (error) throw error;
      createdId = data.id; row.createdId = data.id;
      const typeIds = massEffectiveValues(row, mass.base).type_ids;
      if (typeIds.length) {
        const assigned = await db.from('product_category_types').insert(typeIds.map(category_type_id => ({ product_id: data.id, category_type_id })));
        if (assigned.error) throw assigned.error;
      }
      const cover = row.imageItems[0];
      galleryUploads = await saveGallery(data.id, null, 'products', { files: row.imageItems.map(item => item.file), coverFile: cover?.file || null, colorId: row.originColorId });
      const variants = massProductVariantSettings(row);
      if (variants.enabled) await saveProductVariants(data.id, variants);
      await saveProductOptions(data.id, selectedProductOptionPayload(row.productOptions || []));
      row.status = 'success'; row.errors = []; row.createdId = data.id;
      updateMassRowFeedback(row);
      return { ok: true, row, id: data.id };
    } catch (error) {
      let rollbackError = null;
      const uploadedPaths = galleryUploads.flatMap(item => [item.path, item.posterPath]).filter(Boolean);
      if (createdId) {
        const rollback = await db.from('products').delete().eq('id', createdId);
        rollbackError = rollback.error;
        if (!rollbackError && uploadedPaths.length) await db.storage.from('products').remove(uploadedPaths);
      }
      row.createdId = rollbackError ? createdId : null;
      row.status = 'failed';
      row.errors = [rollbackError ? 'Falha após criar o produto; revise-o no catálogo antes de tentar novamente.' : massProductFailureMessage(error)];
      updateMassRowFeedback(row);
      return { ok: false, row, error: row.errors[0] };
    }
  }
  function showMassProductResult(results) {
    const success = results.filter(item => item.ok);
    const failed = results.filter(item => !item.ok);
    $('#massProductResult')?.remove();
    $('.mass-product-workspace').insertAdjacentHTML('afterbegin', `<section id="massProductResult" class="mass-product-result ${failed.length ? 'has-failures' : ''}" role="status"><b>${success.length} produto${success.length === 1 ? '' : 's'} cadastrado${success.length === 1 ? '' : 's'} com sucesso.</b><p>${failed.length ? `${failed.length} produto${failed.length === 1 ? '' : 's'} não ${failed.length === 1 ? 'foi cadastrado' : 'foram cadastrados'}.` : 'Todos os produtos foram cadastrados.'}</p>${failed.length ? `<ul>${failed.map(item => `<li><b>${esc(item.row.name || 'Produto sem nome')}</b><span>${esc(item.error)}</span></li>`).join('')}</ul>` : ''}</section>`);
  }
  async function saveMassProducts(event) {
    event.preventDefault();
    const mass = editorState?.mass;
    if (!mass || mass.saving) return;
    const pending = mass.rows.filter(row => row.status !== 'success' && !row.createdId);
    pending.forEach(row => { row.errors = massProductErrors(row, mass); });
    const invalid = pending.filter(row => row.errors.length);
    if (!pending.length) return toast('Não há produtos pendentes para cadastrar.', 'info');
    if (invalid.length) {
      updateMassSummary();
      massRowElement(invalid[0].key)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return toast(`${invalid.length} produto${invalid.length === 1 ? '' : 's'} precisam de correção.`, 'error');
    }
    const confirmed = await confirmAction({ title: `Cadastrar ${pending.length} produto${pending.length === 1 ? '' : 's'}?`, message: `Você está prestes a cadastrar e publicar ${pending.length} produto${pending.length === 1 ? '' : 's'} no site.`, confirmLabel: 'Confirmar cadastro' });
    if (!confirmed) return;
    try { await persistMassPendingColors(mass); }
    catch (error) { return toast(explain(error), 'error'); }
    mass.saving = true; editorState.saving = true;
    const button = $('#saveEditor'); button.disabled = true;
    const results = [];
    for (let index = 0; index < pending.length; index++) {
      button.textContent = `Cadastrando ${index + 1} de ${pending.length}…`;
      results.push(await persistMassProductRow(pending[index], mass));
      writeMassProductDraftNow();
      updateMassSummary();
    }
    mass.saving = false; editorState.saving = false; button.disabled = false;
    const failed = results.filter(item => !item.ok);
    showMassProductResult(results);
    notifyStorefront('products');
    if (!failed.length) {
      clearMassProductDraft(); editorState.dirty = false;
      toast(`${results.length} produtos cadastrados e publicados no site.`);
      setTimeout(() => { if ($('#editorDialog').open) $('#editorDialog').close(); render('products'); }, 700);
      return;
    }
    mass.failedOnly = true;
    mass.selected.clear();
    persistMassProductDraft(); updateMassSummary();
    button.textContent = `Tentar novamente ${failed.length} produto${failed.length === 1 ? '' : 's'}`;
    toast(`${results.length - failed.length} cadastrados; ${failed.length} precisam ser tentados novamente.`, 'error');
  }
  function productStockState(row) {
    if (Number(row.stock_quantity) === 0) return { key: 'out', label: 'Sem estoque' };
    if (Number(row.stock_quantity) <= Number(row.low_stock_threshold)) return { key: 'low', label: 'Estoque baixo' };
    return { key: 'in', label: 'Em estoque' };
  }
  function productCover(row) {
    return [...(row.product_images || [])]
      .filter(item => item.media_type !== 'video' && !isDimensionsProductImage(item))
      .sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || Number(a.sort_order || 0) - Number(b.sort_order || 0))[0]?.image_url;
  }
  function productRow(row) {
    const image = productCover(row);
    const stock = productStockState(row);
    const currentPrice = row.promotional_price ?? row.price;
    const actions = ActionMenu({
      id: `product-${row.id}`,
      label: row.name,
      primary: { label: 'Editar', icon: 'edit', attributes: { 'data-product-edit': row.id } },
      actions: [
        { label: 'Visualizar', icon: 'view', attributes: { 'data-product-view': row.id } },
        { label: 'Editar', icon: 'edit', attributes: { 'data-product-edit': row.id } },
        { label: 'Duplicar', icon: 'copy', attributes: { 'data-product-duplicate': row.id } },
        { label: row.active ? 'Desativar' : 'Ativar', icon: row.active ? 'pause' : 'play', attributes: { 'data-product-toggle': row.id } },
        { separator: true },
        { label: 'Excluir', icon: 'trash', danger: true, attributes: { 'data-product-delete': row.id } }
      ]
    });
    return `<tr data-product-id="${row.id}">
      <td class="product-select-cell"><input type="checkbox" data-product-select="${row.id}" aria-label="Selecionar ${esc(row.name)}" ${productViewState.selected.has(row.id) ? 'checked' : ''}></td>
      <td><div class="product-identity">${image ? `<img class="thumb" src="${esc(image)}" alt="${esc(row.name)}">` : '<span class="product-thumb-placeholder" aria-hidden="true">▦</span>'}<span><b>${esc(row.name)}</b><small>${row.sku ? `SKU: ${esc(row.sku)}` : 'SKU não informado'}</small>${row.origin_color_id ? '' : '<small class="origin-color-pending">⚠ Cor de origem pendente</small>'}</span></div></td>
      <td><span class="product-category-chip">${esc(row.categories?.name || 'Sem categoria')}</span></td>
      <td class="product-price">${row.promotional_price ? `<del>${brl(row.price)}</del>` : ''}<strong>${brl(currentPrice)}</strong></td>
      <td class="product-stock"><b>${Number(row.stock_quantity)}</b><span class="stock-chip ${stock.key}">${stock.label}</span></td>
      <td><span class="product-status ${row.active ? 'published' : 'inactive'}"><i aria-hidden="true"></i>${row.active ? 'Publicado' : 'Inativo'}</span></td>
      <td><label class="product-switch" title="${row.featured ? 'Remover dos destaques' : 'Adicionar aos destaques'}"><input type="checkbox" data-product-featured="${row.id}" ${row.featured ? 'checked' : ''} ${canWrite() ? '' : 'disabled'}><span></span><em>${row.featured ? 'ON' : 'OFF'}</em></label></td>
      <td><label class="product-switch" title="${row.home_featured ? 'Remover da Home' : '⭐ Destacar na Home'}"><input type="checkbox" data-product-home-featured="${row.id}" ${row.home_featured ? 'checked' : ''} ${canWrite() ? '' : 'disabled'} aria-label="⭐ Destacar na Home"><span></span><em>${row.home_featured ? 'HOME' : 'OFF'}</em></label></td>
      <td class="product-actions action-cell">${actions}</td>
    </tr>`;
  }
  function productPagination(current, total) {
    if (total <= 1) return `<button class="current" type="button" aria-current="page">1</button>`;
    const pages = total <= 7 ? Array.from({ length: total }, (_, index) => index + 1) : [1, ...(current > 3 ? ['…'] : []), ...[current - 1, current, current + 1].filter(page => page > 1 && page < total), ...(current < total - 2 ? ['…'] : []), total];
    return `<button type="button" data-product-page="${Math.max(1, current - 1)}" ${current === 1 ? 'disabled' : ''} aria-label="Página anterior">‹</button>${pages.map(page => page === '…' ? '<span>…</span>' : `<button type="button" data-product-page="${page}" class="${page === current ? 'current' : ''}" ${page === current ? 'aria-current="page"' : ''}>${page}</button>`).join('')}<button type="button" data-product-page="${Math.min(total, current + 1)}" ${current === total ? 'disabled' : ''} aria-label="Próxima página">›</button>`;
  }
  async function fetchAdminProducts(client) {
    const selections = [
      '*,categories(name),product_images(*),product_variants(*,variant_images(id,image_url,storage_path,alt_text,is_cover,sort_order)),product_option_groups(id,name,slug,display_order,active,product_option_values(id,label,slug,display_order,active))',
      '*,categories(name),product_images(*),product_variants(*,variant_images(id,image_url,storage_path,alt_text,is_cover,sort_order))',
      '*,categories(name),product_images(*)'
    ];
    for (const selection of selections) {
      const collected = [];
      let error = null;
      for (let offset = 0; ; offset += 500) {
        const result = await client.from('products').select(selection).is('deleted_at', null).order('created_at', { ascending: false }).order('id').range(offset, offset + 499);
        if (result.error) { error = result.error; break; }
        collected.push(...(result.data || []));
        if ((result.data || []).length < 500) break;
      }
      if (!error) return collected;
      const missingOptions = /product_option_groups|product_option_values/i.test(error.message || '') || ['42P01','PGRST200','PGRST205'].includes(error.code);
      const missingVariants = /product_variants|variants_enabled|variation_type|relationship/i.test(error.message || '') || ['42703','42P01','PGRST200','PGRST205'].includes(error.code);
      if ((selection === selections[0] && (missingOptions || missingVariants)) || (selection === selections[1] && missingVariants)) continue;
      throw error;
    }
    return [];
  }
  function selectFilteredProductIds(selected, filtered) {
    filtered.forEach(row => selected.add(row.id));
    return selected;
  }
  async function renderProducts(revision) {
    let rows = await fetchAdminProducts(db);
    if (revision !== viewRevision) return;
    const rowFor = id => rows.find(row => row.id === id);
    const categories = [...new Set(rows.map(row => row.categories?.name).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    productViewState.selected = new Set([...productViewState.selected].filter(id => rowFor(id)));
    if (productViewState.category && !categories.includes(productViewState.category)) productViewState.category = '';
    const active = rows.filter(row => row.active).length;
    const inactive = rows.length - active;
    const lowStock = rows.filter(row => Number(row.stock_quantity) <= Number(row.low_stock_threshold)).length;
    const homeFeatured = rows.filter(row => row.home_featured).length;
    const pageBadge = $('#pageBadge');
    pageBadge.hidden = false;
    pageBadge.textContent = `Total de ${rows.length} produtos`;
    const pageAction = $('#pageAction');
    pageAction.hidden = false;
    pageAction.textContent = '+  Novo produto';
    pageAction.onclick = () => productEditor();
    pageAction.insertAdjacentHTML('afterend', '<button id="massProductAction" class="secondary page-action mass-product-page-action" type="button">+  Cadastro em Massa</button>');
    $('#massProductAction').onclick = () => massProductEditor();
    $('#content').innerHTML = `<div class="product-metrics">
      <article class="product-metric total"><span class="metric-icon" aria-hidden="true">▦</span><div><b>${rows.length}</b><small>Total de produtos</small></div></article>
      <article class="product-metric active"><span class="metric-icon" aria-hidden="true">✓</span><div><b>${active}</b><small>Produtos ativos</small></div></article>
      <article class="product-metric inactive"><span class="metric-icon" aria-hidden="true">Ⅱ</span><div><b>${inactive}</b><small>Produtos inativos</small></div></article>
      <article class="product-metric low"><span class="metric-icon" aria-hidden="true">!</span><div><b>${lowStock}</b><small>Estoque baixo</small></div></article>
    </div>
    <div class="product-controls card"><label class="product-search"><span aria-hidden="true">⌕</span><input id="searchList" type="search" placeholder="Buscar produto ou SKU..." value="${esc(productViewState.search)}"></label><div class="product-filter-row"><select id="categoryFilter" aria-label="Filtrar por categoria"><option value="">Todas as categorias</option>${categories.map(name => `<option value="${esc(name)}" ${productViewState.category === name ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select><select id="statusFilter" aria-label="Filtrar por status"><option value="">Todos os status</option><option value="active" ${productViewState.status === 'active' ? 'selected' : ''}>Publicados</option><option value="inactive" ${productViewState.status === 'inactive' ? 'selected' : ''}>Inativos</option></select><select id="stockFilter" aria-label="Filtrar por estoque"><option value="">Todo estoque</option><option value="out" ${productViewState.stock === 'out' ? 'selected' : ''}>Sem estoque</option><option value="low" ${productViewState.stock === 'low' ? 'selected' : ''}>Estoque baixo</option><option value="in" ${productViewState.stock === 'in' ? 'selected' : ''}>Em estoque</option></select><select id="productSort" aria-label="Ordenar produtos"><option value="newest" ${productViewState.sort === 'newest' ? 'selected' : ''}>Ordenar por: recentes</option><option value="name" ${productViewState.sort === 'name' ? 'selected' : ''}>Nome (A–Z)</option><option value="price-asc" ${productViewState.sort === 'price-asc' ? 'selected' : ''}>Menor preço</option><option value="price-desc" ${productViewState.sort === 'price-desc' ? 'selected' : ''}>Maior preço</option><option value="stock" ${productViewState.sort === 'stock' ? 'selected' : ''}>Menor estoque</option></select></div><span class="home-featured-count" id="homeFeaturedCount">⭐ ${homeFeatured} de ${HOME_FEATURED_LIMIT} produtos na Home</span><div class="product-view-toggle" role="group" aria-label="Modo de visualização"><button type="button" data-product-view-mode="list" class="${productViewState.view === 'list' ? 'is-active' : ''}" aria-label="Visualização em lista">${actionIcon('list')}</button><button type="button" data-product-view-mode="grid" class="${productViewState.view === 'grid' ? 'is-active' : ''}" aria-label="Visualização em grade">${actionIcon('grid')}</button></div><button class="advanced-filters" id="openProductFilters" type="button">${actionIcon('filter')}<span>Filtros avançados</span></button></div>
    <div class="card product-table-card ${productViewState.view === 'grid' ? 'grid-mode' : ''}" id="productTableCard"><div class="table-wrap"><table class="data-table product-table" id="productTable"><thead><tr><th><input id="selectPageProducts" type="checkbox" aria-label="Selecionar produtos desta página"></th><th>Produto</th><th>Categoria</th><th>Preço</th><th>Estoque</th><th>Status</th><th>Destaque</th><th>⭐ Home</th><th>Ações</th></tr></thead><tbody id="productRows"></tbody></table></div><div class="empty product-empty admin-empty" id="productEmpty" hidden><span class="admin-empty-icon" aria-hidden="true">⌕</span><h2>Nenhum produto encontrado</h2><p>Ajuste os filtros ou cadastre um novo produto.</p><button id="emptyNewProduct" class="secondary" type="button">+ Novo produto</button></div><footer class="product-pagination" id="productPagination"></footer></div>
    <div class="product-filter-drawer" id="productFilterDrawer" hidden><button class="product-filter-backdrop" type="button" data-product-filters-close aria-label="Fechar filtros"></button><aside role="dialog" aria-modal="true" aria-labelledby="productFilterTitle"><header><div><small>CATÁLOGO</small><h2 id="productFilterTitle">Filtros avançados</h2></div><button type="button" data-product-filters-close aria-label="Fechar filtros">×</button></header><div class="product-filter-fields"><label>Categoria<select id="mobileCategoryFilter"><option value="">Todas as categorias</option>${categories.map(name => `<option value="${esc(name)}" ${productViewState.category === name ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></label><label>Status<select id="mobileStatusFilter"><option value="">Todos os status</option><option value="active" ${productViewState.status === 'active' ? 'selected' : ''}>Publicados</option><option value="inactive" ${productViewState.status === 'inactive' ? 'selected' : ''}>Inativos</option></select></label><label>Estoque<select id="mobileStockFilter"><option value="">Todo estoque</option><option value="out" ${productViewState.stock === 'out' ? 'selected' : ''}>Sem estoque</option><option value="low" ${productViewState.stock === 'low' ? 'selected' : ''}>Estoque baixo</option><option value="in" ${productViewState.stock === 'in' ? 'selected' : ''}>Em estoque</option></select></label><label>Ordenação<select id="mobileProductSort"><option value="newest" ${productViewState.sort === 'newest' ? 'selected' : ''}>Mais recentes</option><option value="name" ${productViewState.sort === 'name' ? 'selected' : ''}>Nome (A–Z)</option><option value="price-asc" ${productViewState.sort === 'price-asc' ? 'selected' : ''}>Menor preço</option><option value="price-desc" ${productViewState.sort === 'price-desc' ? 'selected' : ''}>Maior preço</option><option value="stock" ${productViewState.sort === 'stock' ? 'selected' : ''}>Menor estoque</option></select></label><label class="drawer-check"><input id="featuredOnly" type="checkbox" ${productViewState.featuredOnly ? 'checked' : ''}> Somente produtos em destaque</label><label class="drawer-check"><input id="promotionOnly" type="checkbox" ${productViewState.promotionOnly ? 'checked' : ''}> Somente produtos em promoção</label></div><footer><button class="secondary" id="clearProductFilters" type="button">Limpar filtros</button><button type="button" data-product-filters-close>Aplicar filtros</button></footer></aside></div>`;

    $('#productTableCard').insertAdjacentHTML('beforebegin', `<div class="product-bulk-bar card" id="productBulkBar">
      <strong id="productBulkCount">0 produtos selecionados</strong>
      <button class="secondary" id="selectFilteredProducts" type="button">Selecionar todos os resultados</button>
      <button class="secondary" id="clearSelectedProducts" type="button">Limpar seleção</button>
      <select id="productBulkAction" aria-label="Ação para produtos selecionados"><option value="">Escolha uma ação</option><option value="move">Mover para outra categoria</option><option value="activate">Ativar</option><option value="deactivate">Desativar</option><option value="delete">Excluir</option></select>
      <button id="applyProductBulkAction" type="button">Continuar</button>
    </div>`);
    $('#productTableCard').insertAdjacentHTML('afterend', `<dialog id="productBulkMoveDialog" class="product-bulk-dialog" aria-labelledby="productBulkMoveTitle"><div class="product-bulk-dialog-body">
      <h2 id="productBulkMoveTitle">Mover produtos</h2><p id="productBulkMoveCount"></p>
      <label>Ambiente<select id="productBulkEnvironment"><option value="">Selecione o ambiente</option></select></label>
      <label>Subcategoria<select id="productBulkCategory" disabled><option value="">Selecione a subcategoria</option></select></label>
      <label>Tipo (opcional)<select id="productBulkType" disabled><option value="">Sem tipo</option></select></label>
      <div class="product-bulk-dialog-actions"><button class="secondary" id="cancelProductBulkMove" type="button">Cancelar</button><button id="confirmProductBulkMove" type="button">Confirmar movimentação</button></div>
    </div></dialog>`);

    const filteredProducts = () => {
      const term = productViewState.search.trim().toLowerCase();
      const filtered = rows.filter(row => {
        const stock = productStockState(row).key;
        return (!term || `${row.name} ${row.sku || ''}`.toLowerCase().includes(term))
          && (!productViewState.category || row.categories?.name === productViewState.category)
          && (!productViewState.status || (productViewState.status === 'active') === Boolean(row.active))
          && (!productViewState.stock || stock === productViewState.stock)
          && (!productViewState.featuredOnly || row.featured)
          && (!productViewState.promotionOnly || row.promotional_price);
      });
      return filtered.sort((left, right) => {
        if (productViewState.sort === 'name') return left.name.localeCompare(right.name, 'pt-BR');
        if (productViewState.sort === 'price-asc') return Number(left.promotional_price ?? left.price) - Number(right.promotional_price ?? right.price);
        if (productViewState.sort === 'price-desc') return Number(right.promotional_price ?? right.price) - Number(left.promotional_price ?? left.price);
        if (productViewState.sort === 'stock') return Number(left.stock_quantity) - Number(right.stock_quantity);
        return new Date(right.created_at) - new Date(left.created_at);
      });
    };
    const updateBulkBar = () => {
      const count = productViewState.selected.size;
      $('#productBulkBar').classList.toggle('has-selection', Boolean(count));
      $('#productBulkCount').textContent = `${count} produto${count === 1 ? '' : 's'} selecionado${count === 1 ? '' : 's'}`;
      const filtered = filteredProducts();
      const remaining = filtered.filter(row => !productViewState.selected.has(row.id)).length;
      const selectFiltered = $('#selectFilteredProducts');
      selectFiltered.textContent = `Selecionar todos os ${filtered.length} resultados filtrados`;
      selectFiltered.disabled = !remaining;
      $('#clearSelectedProducts').disabled = !count;
      $('#productBulkAction').disabled = !count;
      $('#applyProductBulkAction').disabled = !count;
    };
    const runBulkAction = async (action, categoryId = null, typeId = null) => {
      if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
      const ids = [...productViewState.selected];
      if (!ids.length) return toast('Selecione ao menos um produto.', 'info');
      const labels = { move: 'mover', activate: 'ativar', deactivate: 'desativar', delete: 'excluir' };
      if (!labels[action]) return;
      const confirmed = await confirmAction({
        title: `${labels[action][0].toUpperCase()}${labels[action].slice(1)} ${ids.length} produto${ids.length === 1 ? '' : 's'}?`,
        message: action === 'move' ? `Os ${ids.length} produtos serão transferidos para a subcategoria escolhida. Fotos, preços, estoque e status serão preservados.` : action === 'delete' ? `Os ${ids.length} produtos serão removidos do catálogo. Esta ação não poderá ser desfeita pelo painel.` : `O status de publicação de ${ids.length} produto${ids.length === 1 ? '' : 's'} será alterado.`,
        confirmLabel: 'Confirmar', tone: action === 'delete' ? 'danger' : 'default'
      });
      if (!confirmed) return;
      const button = $('#applyProductBulkAction');
      button.disabled = true;
      $('#confirmProductBulkMove').disabled = true;
      try {
        const { data: changed, error } = await db.rpc('bulk_product_action', {
          product_ids: ids, action_name: action,
          destination_category_id: categoryId, destination_type_id: typeId
        });
        if (error) throw error;
        productViewState.selected.clear();
        $('#productBulkMoveDialog').close();
        notifyStorefront('products');
        toast(`${changed} produto${changed === 1 ? '' : 's'} alterado${changed === 1 ? '' : 's'} com sucesso.`);
        await render('products');
      } catch (error) {
        toast(error.code === 'PGRST202' ? 'A atualização do banco para ações em massa ainda não foi aplicada.' : explain(error), 'error');
      } finally {
        button.disabled = false;
        const moveButton = $('#confirmProductBulkMove');
        if (moveButton) moveButton.disabled = false;
      }
    };
    let bulkTaxonomy;
    const openBulkMove = async () => {
      if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
      try {
        if (!bulkTaxonomy) {
          const [environments, categoriesResult, typesResult] = await Promise.all([
            db.from('environments').select('id,name,active').order('name'),
            db.from('categories').select('id,name,environment_id,active').order('name'),
            db.from('category_types').select('id,name,category_id,active').order('name')
          ]);
          for (const result of [environments, categoriesResult, typesResult]) if (result.error) throw result.error;
          bulkTaxonomy = { environments: environments.data || [], categories: categoriesResult.data || [], types: typesResult.data || [] };
        }
        const environmentSelect = $('#productBulkEnvironment');
        const categorySelect = $('#productBulkCategory');
        const typeSelect = $('#productBulkType');
        environmentSelect.innerHTML = '<option value="">Selecione o ambiente</option>' + bulkTaxonomy.environments.filter(item => item.active !== false).map(item => `<option value="${esc(item.id)}">${esc(item.name)}</option>`).join('');
        const updateCategories = () => {
          categorySelect.innerHTML = '<option value="">Selecione a subcategoria</option>' + bulkTaxonomy.categories.filter(item => item.environment_id === environmentSelect.value && item.active !== false).map(item => `<option value="${esc(item.id)}">${esc(item.name)}</option>`).join('');
          categorySelect.disabled = !environmentSelect.value;
          updateTypes();
        };
        const updateTypes = () => {
          typeSelect.innerHTML = '<option value="">Sem tipo</option>' + bulkTaxonomy.types.filter(item => item.category_id === categorySelect.value && item.active !== false).map(item => `<option value="${esc(item.id)}">${esc(item.name)}</option>`).join('');
          typeSelect.disabled = !categorySelect.value;
        };
        environmentSelect.onchange = updateCategories;
        categorySelect.onchange = updateTypes;
        environmentSelect.value = '';
        updateCategories();
        $('#productBulkMoveCount').textContent = `${productViewState.selected.size} produtos selecionados`;
        $('#productBulkMoveDialog').showModal();
        environmentSelect.focus();
      } catch (error) { toast(explain(error), 'error'); }
    };
    $('#selectFilteredProducts').onclick = () => { selectFilteredProductIds(productViewState.selected, filteredProducts()); paintProducts(); };
    $('#clearSelectedProducts').onclick = () => { productViewState.selected.clear(); paintProducts(); };
    $('#applyProductBulkAction').onclick = () => {
      const action = $('#productBulkAction').value;
      if (!action) return toast('Escolha uma ação.', 'info');
      if (action === 'move') openBulkMove();
      else runBulkAction(action);
    };
    $('#cancelProductBulkMove').onclick = () => $('#productBulkMoveDialog').close();
    $('#confirmProductBulkMove').onclick = () => {
      const categoryId = $('#productBulkCategory').value;
      if (!categoryId) return toast('Escolha a subcategoria de destino.', 'info');
      runBulkAction('move', categoryId, $('#productBulkType').value || null);
    };
    const duplicateProduct = async source => {
      if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
      const allowed = ['short_description','description','category_id','type_id','brand_id','environment_id','price','promotional_price','stock_quantity','low_stock_threshold','featured','best_seller','new_arrival','on_sale','sort_order','warranty','dimensions','material','mirror_feature','ribbed_feature','color','specifications','installment_enabled','max_installments','meta_title','meta_description','og_image_url','whatsapp_enabled','cart_enabled','free_city_shipping','free_assembly','is_campaign'];
      const copy = Object.fromEntries(allowed.map(key => [key, source[key]]));
      copy.name = `${source.name} — cópia`;
      copy.slug = `${source.slug}-copia-${Date.now().toString().slice(-6)}`;
      copy.sku = source.sku ? `${source.sku}-C${Date.now().toString().slice(-5)}` : null;
      copy.active = true;
      copy.view_count = 0;
      const { data: duplicate, error: duplicateError } = await db.from('products').insert(copy).select().single();
      if (duplicateError) return toast(explain(duplicateError), 'error');
      if (source.product_images?.length) {
        const imageCopies = source.product_images.map(image => ({ product_id: duplicate.id, image_url: image.image_url, storage_path: `references/${duplicate.id}/${crypto.randomUUID()}`, alt_text: image.alt_text, media_type: image.media_type || 'image', poster_url: image.poster_url || null, poster_storage_path: image.poster_url ? `references/${duplicate.id}/posters/${crypto.randomUUID()}` : null, is_cover: image.media_type === 'video' ? false : image.is_cover, sort_order: image.sort_order }));
        const { error: imageError } = await db.from('product_images').insert(imageCopies);
        if (imageError) toast(`Produto duplicado, mas as fotos não foram copiadas: ${explain(imageError)}`, 'error');
      }
      notifyStorefront('products'); toast('Produto duplicado e publicado no site.'); render('products');
    };
    const bindProductRows = pageRows => {
      bindActionMenus($('#productRows'));
      $$('[data-product-view]').forEach(button => button.onclick = () => window.open(`index.html?product=${encodeURIComponent(button.dataset.productView)}#catalogo`, '_blank', 'noopener'));
      $$('[data-product-edit]').forEach(button => button.onclick = () => productEditor(rowFor(button.dataset.productEdit)));
      $$('[data-product-duplicate]').forEach(button => button.onclick = () => runAction(button, () => duplicateProduct(rowFor(button.dataset.productDuplicate))));
      $$('[data-product-toggle]').forEach(button => button.onclick = () => runAction(button, async () => {
        if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
        const row = rowFor(button.dataset.productToggle);
        if (!await confirmAction({ title: `${row.active ? 'Desativar' : 'Ativar'} este produto?`, message: `“${row.name}” será ${row.active ? 'retirado da vitrine' : 'publicado novamente na vitrine'}.`, confirmLabel: row.active ? 'Desativar' : 'Ativar' })) return;
        const { error: toggleError } = await db.from('products').update({ active: !row.active }).eq('id', row.id);
        if (toggleError) return toast(explain(toggleError), 'error');
        notifyStorefront('products'); toast(row.active ? 'Produto desativado no site.' : 'Produto publicado no site.'); render('products');
      }));
      $$('[data-product-delete]').forEach(button => button.onclick = () => runAction(button, async () => {
        const row = rowFor(button.dataset.productDelete);
        if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
        if (!await confirmAction({ title: 'Excluir este produto?', message: `“${row.name}” será removido do catálogo. Esta ação não poderá ser desfeita pelo painel.`, confirmLabel: 'Excluir', tone: 'danger' })) return;
        const { error: updateError } = await db.from('products').update({ deleted_at: new Date().toISOString(), active: false }).eq('id', row.id);
        if (updateError) return toast(explain(updateError), 'error');
        productViewState.selected.delete(row.id);
        notifyStorefront('products'); toast('Produto excluído com sucesso.'); render('products');
      }));
      $$('[data-product-featured]').forEach(input => input.onchange = async () => {
        if (!canWrite()) { input.checked = !input.checked; return toast('Seu perfil possui acesso somente para consulta.'); }
        input.disabled = true;
        const row = rowFor(input.dataset.productFeatured);
        const { error: updateError } = await db.from('products').update({ featured: input.checked }).eq('id', row.id);
        input.disabled = false;
        if (updateError) { input.checked = !input.checked; return toast(explain(updateError)); }
        row.featured = input.checked;
        input.closest('.product-switch').querySelector('em').textContent = input.checked ? 'ON' : 'OFF';
        notifyStorefront('products'); toast(input.checked ? 'Produto adicionado aos destaques.' : 'Produto removido dos destaques.');
      });
      $$('[data-product-home-featured]').forEach(input => input.onchange = async () => {
        if (!canWrite()) { input.checked = !input.checked; return toast('Seu perfil possui acesso somente para consulta.'); }
        const row = rowFor(input.dataset.productHomeFeatured);
        if (input.checked && rows.filter(item => item.home_featured && item.id !== row.id).length >= HOME_FEATURED_LIMIT) {
          input.checked = false;
          return toast(HOME_FEATURED_LIMIT_MESSAGE, 'error');
        }
        input.disabled = true;
        const { error: updateError } = await db.from('products').update({ home_featured: input.checked }).eq('id', row.id);
        input.disabled = false;
        if (updateError) {
          input.checked = !input.checked;
          const limitError = /HOME_FEATURED_LIMIT_REACHED|limite de 4/i.test(`${updateError.message || ''} ${updateError.details || ''}`);
          return toast(limitError ? HOME_FEATURED_LIMIT_MESSAGE : explain(updateError), 'error');
        }
        row.home_featured = input.checked;
        input.closest('.product-switch').querySelector('em').textContent = input.checked ? 'HOME' : 'OFF';
        const count = rows.filter(item => item.home_featured).length;
        $('#homeFeaturedCount').textContent = `⭐ ${count} de ${HOME_FEATURED_LIMIT} produtos na Home`;
        notifyStorefront('products');
        toast(input.checked ? 'Produto destacado na Home.' : 'Produto removido da Home.');
      });
      const updateSelection = () => {
        const selectedOnPage = pageRows.filter(row => productViewState.selected.has(row.id)).length;
        const selectAll = $('#selectPageProducts');
        if (selectAll) {
          selectAll.checked = Boolean(pageRows.length) && selectedOnPage === pageRows.length;
          selectAll.indeterminate = selectedOnPage > 0 && selectedOnPage < pageRows.length;
        }
        $('#selectedProductCount').textContent = `${productViewState.selected.size} produto${productViewState.selected.size === 1 ? '' : 's'} selecionado${productViewState.selected.size === 1 ? '' : 's'}`;
        updateBulkBar();
      };
      $$('[data-product-select]').forEach(input => input.onchange = () => {
        if (input.checked) productViewState.selected.add(input.dataset.productSelect);
        else productViewState.selected.delete(input.dataset.productSelect);
        updateSelection();
      });
      $('#selectPageProducts').onchange = event => {
        pageRows.forEach(row => event.target.checked ? productViewState.selected.add(row.id) : productViewState.selected.delete(row.id));
        $$('[data-product-select]').forEach(input => { input.checked = event.target.checked; });
        updateSelection();
      };
      updateSelection();
    };
    const paintProducts = () => {
      const filtered = filteredProducts();
      const totalPages = Math.max(1, Math.ceil(filtered.length / productViewState.pageSize));
      productViewState.page = Math.min(Math.max(1, productViewState.page), totalPages);
      const start = (productViewState.page - 1) * productViewState.pageSize;
      const pageRows = filtered.slice(start, start + productViewState.pageSize);
      $('#productRows').innerHTML = pageRows.map(productRow).join('');
      $('#productTable').hidden = !filtered.length;
      $('#productEmpty').hidden = Boolean(filtered.length);
      $('#productPagination').innerHTML = `<span id="selectedProductCount">${productViewState.selected.size} produtos selecionados</span><div><label>Itens por página <select id="productPageSize"><option value="10" ${productViewState.pageSize === 10 ? 'selected' : ''}>10</option><option value="20" ${productViewState.pageSize === 20 ? 'selected' : ''}>20</option><option value="50" ${productViewState.pageSize === 50 ? 'selected' : ''}>50</option></select></label><nav aria-label="Paginação dos produtos">${productPagination(productViewState.page, totalPages)}</nav></div>`;
      updateBulkBar();
      bindProductRows(pageRows);
      $$('[data-product-page]').forEach(button => button.onclick = () => { productViewState.page = Number(button.dataset.productPage); paintProducts(); $('#productTableCard').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      $('#productPageSize').onchange = event => { productViewState.pageSize = Number(event.target.value); productViewState.page = 1; paintProducts(); };
      $('#emptyNewProduct')?.addEventListener('click', () => productEditor());
    };
    const applyDesktopFilters = () => {
      productViewState.search = $('#searchList').value;
      productViewState.category = $('#categoryFilter').value;
      productViewState.status = $('#statusFilter').value;
      productViewState.stock = $('#stockFilter').value;
      productViewState.sort = $('#productSort').value;
      $('#mobileCategoryFilter').value = productViewState.category;
      $('#mobileStatusFilter').value = productViewState.status;
      $('#mobileStockFilter').value = productViewState.stock;
      $('#mobileProductSort').value = productViewState.sort;
      productViewState.page = 1;
      paintProducts();
    };
    $('#searchList').addEventListener('input', applyDesktopFilters);
    ['categoryFilter', 'statusFilter', 'stockFilter', 'productSort'].forEach(id => $('#' + id).addEventListener('change', applyDesktopFilters));
    [['mobileCategoryFilter','category','categoryFilter'],['mobileStatusFilter','status','statusFilter'],['mobileStockFilter','stock','stockFilter'],['mobileProductSort','sort','productSort']].forEach(([id, key, desktopId]) => $('#' + id).addEventListener('change', event => { productViewState[key] = event.target.value; $('#' + desktopId).value = event.target.value; productViewState.page = 1; paintProducts(); }));
    $('#featuredOnly').onchange = event => { productViewState.featuredOnly = event.target.checked; productViewState.page = 1; paintProducts(); };
    $('#promotionOnly').onchange = event => { productViewState.promotionOnly = event.target.checked; productViewState.page = 1; paintProducts(); };
    $$('[data-product-view-mode]').forEach(button => button.onclick = () => {
      productViewState.view = button.dataset.productViewMode;
      $$('[data-product-view-mode]').forEach(item => item.classList.toggle('is-active', item === button));
      $('#productTableCard').classList.toggle('grid-mode', productViewState.view === 'grid');
    });
    const filterDrawer = $('#productFilterDrawer');
    const closeFilters = () => { filterDrawer.hidden = true; document.body.classList.remove('product-filters-open'); };
    $('#openProductFilters').onclick = () => { filterDrawer.hidden = false; document.body.classList.add('product-filters-open'); requestAnimationFrame(() => $('#mobileCategoryFilter').focus()); };
    $$('[data-product-filters-close]').forEach(button => button.onclick = closeFilters);
    $('#clearProductFilters').onclick = () => {
      Object.assign(productViewState, { page: 1, search: '', category: '', status: '', stock: '', sort: 'newest', featuredOnly: false, promotionOnly: false });
      $('#searchList').value = '';
      ['categoryFilter','statusFilter','stockFilter','mobileCategoryFilter','mobileStatusFilter','mobileStockFilter'].forEach(id => { $('#' + id).value = ''; });
      $('#productSort').value = $('#mobileProductSort').value = 'newest';
      $('#featuredOnly').checked = $('#promotionOnly').checked = false;
      paintProducts();
    };
    paintProducts();
  }

  async function renderStock(revision) {
    const [productsResult, historyResult] = await Promise.all([
      db.from('products').select('id,name,sku,stock_quantity,low_stock_threshold,variants_enabled,product_variants(id,name,sku,stock,low_stock_threshold,active,display_order)').is('deleted_at', null).order('name'),
      db.from('stock_history').select('id,product_id,previous_quantity,new_quantity,change_quantity,reason,user_id,created_at').order('created_at', { ascending: false }).limit(100)
    ]);
    if (productsResult.error) throw productsResult.error;
    if (historyResult.error) throw historyResult.error;
    if (revision !== viewRevision) return;
    const productNames = Object.fromEntries((productsResult.data || []).map(item => [item.id, item.name]));
    const stockRows = (productsResult.data || []).flatMap(product => product.variants_enabled && product.product_variants?.length ? [...product.product_variants].sort((a,b) => Number(a.display_order)-Number(b.display_order)).map(variant => ({ ...variant, product_name: product.name, is_variant: true, stock_quantity: variant.stock })) : [product]);
    $('#content').innerHTML = `<div class="toolbar"><input id="searchList" placeholder="Buscar produto ou cor…"><select id="stockFilter"><option value="">Todos</option><option>Sem estoque</option><option>Estoque baixo</option></select></div><div class="card table-wrap"><table class="data-table"><thead><tr><th>Produto / variação</th><th>SKU</th><th>Quantidade</th><th>Mínimo</th><th>Situação</th><th>Ação</th></tr></thead><tbody>${stockRows.map(stockRow).join('')}</tbody></table></div><details class="card history"><summary>Histórico de movimentações (${(historyResult.data || []).length})</summary><div class="table-wrap"><table class="data-table"><thead><tr><th>Data</th><th>Produto</th><th>Anterior</th><th>Novo</th><th>Alteração</th><th>Motivo</th></tr></thead><tbody>${(historyResult.data || []).map(row => `<tr><td>${dateTime(row.created_at)}</td><td>${esc(productNames[row.product_id] || row.product_id)}</td><td>${row.previous_quantity}</td><td>${row.new_quantity}</td><td>${row.change_quantity > 0 ? '+' : ''}${row.change_quantity}</td><td>${esc(row.reason)}</td></tr>`).join('')}</tbody></table></div></details>`;
    bindSearch();
    $('#stockFilter').onchange = event => $$('tbody tr').forEach(row => { if (row.dataset.stock) row.hidden = event.target.value && row.dataset.stock !== event.target.value; });
    $$('[data-stock-save]').forEach(button => button.onclick = () => runAction(button, async () => {
      if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
      const id = button.dataset.stockSave;
      const variant = button.dataset.stockVariant === 'true';
      const values = variant ? { stock: Number($(`[data-stock-qty="${id}"]`).value), low_stock_threshold: Number($(`[data-stock-min="${id}"]`).value) } : { stock_quantity: Number($(`[data-stock-qty="${id}"]`).value), low_stock_threshold: Number($(`[data-stock-min="${id}"]`).value) };
      const { error } = await db.from(variant ? 'product_variants' : 'products').update(values).eq('id', id);
      if (error) return toast(explain(error), 'error');
      notifyStorefront(variant ? 'product_variants' : 'products'); toast(variant ? 'Estoque da cor atualizado.' : 'Estoque atualizado e histórico registrado.'); render('stock');
    }));
  }
  function stockRow(row) {
    const label = row.stock_quantity === 0 ? 'Sem estoque' : row.stock_quantity <= row.low_stock_threshold ? 'Estoque baixo' : 'Disponível';
    const action = ActionMenu({ id: `stock-${row.id}`, label: row.name, primary: { label: 'Salvar', icon: 'save', attributes: { 'data-stock-save': row.id, 'data-stock-variant': String(Boolean(row.is_variant)) } } });
    return `<tr data-stock="${label}"><td><b>${esc(row.product_name || row.name)}</b>${row.is_variant ? `<small class="stock-variant-label">Cor: ${esc(row.name)}${row.active ? '' : ' · inativa'}</small>` : ''}</td><td>${row.sku ? esc(row.sku) : '—'}</td><td><input style="width:90px" type="number" min="0" value="${row.stock_quantity}" data-stock-qty="${row.id}"></td><td><input style="width:90px" type="number" min="0" value="${row.low_stock_threshold}" data-stock-min="${row.id}"></td><td><span class="badge ${label === 'Sem estoque' ? 'off' : label === 'Estoque baixo' ? 'warn' : ''}">${label}</span></td><td class="action-cell">${action}</td></tr>`;
  }

  async function renderLeads(revision) {
    const { data, error } = await db.from('leads').select('*,products(name)').order('created_at', { ascending: false }).limit(300);
    if (error) throw error;
    if (revision !== viewRevision) return;
    $('#content').innerHTML = `<div class="toolbar"><input id="searchList" placeholder="Buscar lead…"><select id="leadFilter"><option value="">Todos os status</option><option value="novo">Novo</option><option value="em_atendimento">Em atendimento</option><option value="convertido">Convertido</option><option value="encerrado">Encerrado</option></select></div><div class="card table-wrap"><table class="data-table"><thead><tr><th>Cliente</th><th>Contato</th><th>Produto</th><th>Origem</th><th>Mensagem</th><th>Status</th></tr></thead><tbody>${(data || []).map(row => `<tr data-status="${row.status}"><td><b>${esc(row.name)}</b><small class="price-old">${dateTime(row.created_at)}</small></td><td>${esc(row.phone || row.email)}</td><td>${esc(row.products?.name || '—')}</td><td>${esc(row.source || 'Site')}</td><td title="${esc(row.message)}">${esc((row.message || '').slice(0, 45))}</td><td><select data-lead-status="${row.id}"><option value="novo" ${row.status === 'novo' ? 'selected' : ''}>Novo</option><option value="em_atendimento" ${row.status === 'em_atendimento' ? 'selected' : ''}>Em atendimento</option><option value="convertido" ${row.status === 'convertido' ? 'selected' : ''}>Convertido</option><option value="encerrado" ${row.status === 'encerrado' ? 'selected' : ''}>Encerrado</option></select></td></tr>`).join('')}</tbody></table></div>`;
    bindSearch();
    $('#leadFilter').onchange = event => $$('tbody tr').forEach(row => { row.hidden = event.target.value && row.dataset.status !== event.target.value; });
    $$('[data-lead-status]').forEach(select => select.onchange = async () => {
      if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
      select.disabled = true;
      const { error: saveError } = await db.from('leads').update({ status: select.value }).eq('id', select.dataset.leadStatus);
      select.disabled = false;
      toast(saveError ? explain(saveError) : 'Status do atendimento atualizado.', saveError ? 'error' : 'success');
    });
  }

  function ecommerceSchemaMissing(error) {
    return ['42P01', 'PGRST205'].includes(error?.code) || /online_sales_settings|orders|does not exist|schema cache/i.test(error?.message || '');
  }
  function ecommerceMigrationNotice() {
    return `<div class="card empty ecommerce-migration"><h2>Estrutura pronta para ativação</h2><p>Execute a migration <b>20260923_ecommerce_foundation.sql</b> no Supabase para habilitar pedidos, reservas de estoque e configurações de vendas.</p><small>Nenhuma cobrança será criada enquanto um gateway oficial não estiver configurado.</small></div>`;
  }
  function orderStatusGroup(order) {
    if (['cancelled', 'refunded'].includes(order.status)) return 'cancelled';
    if (order.status === 'completed') return 'completed';
    if (['ready_for_pickup', 'out_for_delivery'].includes(order.status)) return 'fulfillment';
    if (order.status === 'preparing') return 'preparing';
    if (order.payment_status === 'approved') return 'paid';
    return 'pending';
  }
  function orderStatusTone(status) {
    if (['cancelled', 'refunded'].includes(status)) return 'off';
    if (['payment_approved', 'completed'].includes(status)) return 'success';
    if (['awaiting_payment', 'received'].includes(status)) return 'warn';
    return 'info';
  }
  function allowedOrderTransitions(order) {
    if (['received', 'awaiting_payment'].includes(order.status)) return [['cancelled', 'Cancelar pedido']];
    if (order.status === 'payment_approved') return [['preparing', 'Iniciar preparação']];
    if (order.status === 'preparing') return order.delivery_method === 'pickup' ? [['ready_for_pickup', 'Pronto para retirada']] : [['out_for_delivery', 'Saiu para entrega']];
    if (['ready_for_pickup', 'out_for_delivery'].includes(order.status)) return [['completed', 'Concluir pedido']];
    return [];
  }
  function orderAddress(order) {
    if (order.delivery_method === 'pickup') return 'Retirada na loja';
    const address = order.delivery_address || {};
    return [address.street && `${address.street}, ${address.number || 's/n'}`, address.complement, address.neighborhood, [address.city, address.state].filter(Boolean).join(' - '), address.postal_code].filter(Boolean).join(' · ') || 'Endereço não informado';
  }
  function openOrderDetail(order) {
    const dialog = $('#orderDetailDialog');
    const items = order.order_items || [];
    const events = [...(order.order_events || [])].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    const transitions = allowedOrderTransitions(order);
    dialog.innerHTML = `<div class="order-detail-shell"><header><div><small>PEDIDO</small><h2>${esc(order.order_number)}</h2><span class="badge ${orderStatusTone(order.status)}">${esc(ORDER_STATUS_LABELS[order.status] || order.status)}</span></div><button class="icon-close" type="button" data-order-close aria-label="Fechar">×</button></header><div class="order-detail-grid"><section><h3>Cliente</h3><p><b>${esc(order.customer_name)}</b><br>${esc(order.customer_email)}<br>${esc(order.customer_phone)}${order.customer_cpf ? `<br>CPF: ${esc(order.customer_cpf)}` : ''}</p></section><section><h3>Entrega</h3><p>${esc(orderAddress(order))}</p></section><section><h3>Pagamento</h3><p><b>${order.payment_method === 'pix' ? 'PIX' : 'Cartão de crédito'}</b><br>${esc(PAYMENT_STATUS_LABELS[order.payment_status] || order.payment_status)}${order.gateway_transaction_id ? `<br>Transação: ${esc(order.gateway_transaction_id)}` : ''}</p></section></div><section class="order-items"><h3>Itens do pedido</h3>${items.map(item => `<div><img src="${esc(item.product_image_url || 'assets/logo-atacarejo-2026-v2.png')}" alt=""><span><b>${esc(item.product_name)}</b>${item.variant_name ? `<small>Cor: <b>${esc(item.variant_name)}</b>${item.variant_sku ? ` · SKU: ${esc(item.variant_sku)}` : ''}</small>` : item.product_sku ? `<small>SKU: ${esc(item.product_sku)}</small>` : ''}<small>${item.quantity} × ${brl(item.unit_price)}</small></span><strong>${brl(item.line_total)}</strong></div>`).join('') || '<p>Nenhum item registrado.</p>'}</section><section class="order-money"><span>Subtotal <b>${brl(order.subtotal)}</b></span><span>Descontos <b>− ${brl(order.discount_total)}</b></span><span>Frete <b>${brl(order.shipping_total)}</b></span><strong>Total <b>${brl(order.total)}</b></strong></section><section class="order-timeline"><h3>Histórico</h3>${events.map(event => `<div><i></i><span><b>${esc(event.title)}</b><small>${dateTime(event.created_at)}${event.description ? ` · ${esc(event.description)}` : ''}</small></span></div>`).join('') || '<p>O histórico aparecerá conforme o pedido avançar.</p>'}</section><footer>${transitions.map(([status, label]) => `<button type="button" data-order-next="${status}" class="${status === 'cancelled' ? 'secondary' : ''}">${esc(label)}</button>`).join('')}<button class="secondary" type="button" data-order-close>Fechar</button></footer><p class="payment-safety-note">O pagamento não pode ser aprovado manualmente. Essa confirmação será feita somente pelo webhook autenticado do gateway.</p></div>`;
    $$('[data-order-close]', dialog).forEach(button => button.onclick = () => dialog.close());
    $$('[data-order-next]', dialog).forEach(button => button.onclick = () => runAction(button, async () => {
      if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
      const next = button.dataset.orderNext;
      const label = ORDER_STATUS_LABELS[next] || next;
      if (!await confirmAction({ title: `Atualizar para “${label}”?`, message: `O pedido ${order.order_number} avançará no fluxo operacional.`, confirmLabel: label, tone: next === 'cancelled' ? 'danger' : 'default' })) return;
      const { error } = await db.rpc('admin_transition_order', { target_order_id: order.id, target_status: next });
      if (error) throw error;
      dialog.close(); toast('Status operacional atualizado.'); render('orders');
    }));
    dialog.showModal();
  }
  async function renderOrders(revision) {
    const { data, error } = await db.from('orders').select('*,order_items(*),order_events(*)').order('created_at', { ascending: false }).limit(300);
    if (error) {
      if (ecommerceSchemaMissing(error)) { if (revision === viewRevision) $('#content').innerHTML = ecommerceMigrationNotice(); return; }
      throw error;
    }
    if (revision !== viewRevision) return;
    const rows = data || [];
    const filters = [['all','Todos'],['pending','Aguardando pagamento'],['paid','Pagos'],['preparing','Preparando'],['fulfillment','Entrega / Retirada'],['completed','Concluídos'],['cancelled','Cancelados']];
    $('#content').innerHTML = `<div class="order-toolbar"><label><span aria-hidden="true">⌕</span><input id="searchOrders" type="search" placeholder="Buscar número, cliente ou telefone…"></label><div class="order-filters">${filters.map(([key,label]) => `<button type="button" data-order-filter="${key}" class="${key === 'all' ? 'is-active' : ''}">${label}</button>`).join('')}</div></div>${rows.length ? `<div class="card table-wrap"><table class="data-table order-table"><thead><tr><th>Número</th><th>Cliente</th><th>Data</th><th>Valor</th><th>Pagamento</th><th>Entrega</th><th>Status</th><th></th></tr></thead><tbody>${rows.map(order => `<tr data-order-group="${orderStatusGroup(order)}" data-order-search="${esc(`${order.order_number} ${order.customer_name} ${order.customer_phone}`.toLowerCase())}"><td><b>${esc(order.order_number)}</b></td><td><b>${esc(order.customer_name)}</b><small>${esc(order.customer_phone)}</small></td><td>${dateTime(order.created_at)}</td><td><b>${brl(order.total)}</b></td><td><span class="badge ${order.payment_status === 'approved' ? 'success' : order.payment_status === 'pending' ? 'warn' : 'off'}">${esc(PAYMENT_STATUS_LABELS[order.payment_status] || order.payment_status)}</span></td><td>${order.delivery_method === 'pickup' ? 'Retirada' : 'Entrega'}</td><td><span class="badge ${orderStatusTone(order.status)}">${esc(ORDER_STATUS_LABELS[order.status] || order.status)}</span></td><td><button class="secondary compact" type="button" data-order-open="${order.id}">Ver pedido</button></td></tr>`).join('')}</tbody></table></div>` : `<div class="card empty"><h2>Nenhum pedido recebido</h2><p>Os pedidos reais aparecerão aqui quando o checkout e o gateway forem ativados.</p><small>A estrutura não cria pedidos ou pagamentos demonstrativos.</small></div>`}<dialog id="orderDetailDialog" class="order-detail-dialog"></dialog>`;
    let activeFilter = 'all';
    const apply = () => {
      const term = ($('#searchOrders')?.value || '').trim().toLowerCase();
      $$('tbody tr', $('#content')).forEach(row => { row.hidden = (activeFilter !== 'all' && row.dataset.orderGroup !== activeFilter) || !row.dataset.orderSearch.includes(term); });
    };
    $('#searchOrders')?.addEventListener('input', apply);
    $$('[data-order-filter]').forEach(button => button.onclick = () => { activeFilter = button.dataset.orderFilter; $$('[data-order-filter]').forEach(item => item.classList.toggle('is-active', item === button)); apply(); });
    $$('[data-order-open]').forEach(button => button.onclick = () => openOrderDetail(rows.find(order => order.id === button.dataset.orderOpen)));
  }
  async function renderOnlineSales(revision) {
    const { data, error } = await db.from('online_sales_settings').select('*').eq('id', true).maybeSingle();
    if (error) {
      if (ecommerceSchemaMissing(error)) { if (revision === viewRevision) $('#content').innerHTML = ecommerceMigrationNotice(); return; }
      throw error;
    }
    if (revision !== viewRevision) return;
    const settings = data || {};
    const providerReady = Boolean(settings.gateway_provider);
    const rule = Array.isArray(settings.shipping_rules) ? settings.shipping_rules[0] || {} : {};
    $('#content').innerHTML = `<form id="onlineSalesForm" class="online-sales-layout"><section class="card panel"><div class="online-sales-heading"><div><small>STATUS DA VENDA ONLINE</small><h2>${providerReady ? 'Gateway preparado' : 'Integração financeira pendente'}</h2><p>${providerReady ? `Provedor: ${esc(settings.gateway_provider)}` : 'PIX e cartão permanecerão bloqueados até a configuração segura do provedor.'}</p></div><span class="online-status ${providerReady ? 'ready' : ''}">${providerReady ? 'PRONTO' : 'ESTRUTURA'}</span></div><div class="settings-toggles"><label class="toggle"><input name="online_sales_enabled" type="checkbox" ${settings.online_sales_enabled ? 'checked' : ''} ${providerReady ? '' : 'disabled'}> Venda online ativa</label><label class="toggle"><input name="pix_enabled" type="checkbox" ${settings.pix_enabled ? 'checked' : ''} ${providerReady ? '' : 'disabled'}> PIX</label><label class="toggle"><input name="card_enabled" type="checkbox" ${settings.card_enabled ? 'checked' : ''} ${providerReady ? '' : 'disabled'}> Cartão de crédito</label><label class="toggle"><input name="pickup_enabled" type="checkbox" ${settings.pickup_enabled !== false ? 'checked' : ''}> Retirada na loja</label><label class="toggle"><input name="delivery_enabled" type="checkbox" ${settings.delivery_enabled ? 'checked' : ''}> Entrega</label><label class="toggle"><input name="require_cpf" type="checkbox" ${settings.require_cpf ? 'checked' : ''}> Solicitar CPF no checkout</label></div></section><section class="card panel"><h2>Condições comerciais</h2><div class="form-grid compact-settings"><div class="field"><label>Pedido mínimo</label><input name="minimum_order_amount" type="number" min="0" step="0.01" value="${Number(settings.minimum_order_amount || 0)}"></div><div class="field"><label>Máximo de parcelas</label><input name="max_installments" type="number" min="1" max="24" value="${Number(settings.max_installments || 10)}"></div><div class="field"><label>Reserva de estoque (minutos)</label><input name="reservation_minutes" type="number" min="5" max="1440" value="${Number(settings.reservation_minutes || 30)}"></div></div></section><section class="card panel"><h2>Regra principal de entrega</h2><p class="helper">A regra será aplicada somente aos CEPs informados. Frete grátis nunca será presumido para todo o Brasil.</p><div class="form-grid compact-settings"><div class="field"><label>Nome da região</label><input name="region_label" value="${esc(rule.label || '')}" placeholder="Ex.: Ribeira do Pombal"></div><div class="field"><label>Prefixos de CEP</label><input name="cep_prefixes" value="${esc((rule.cep_prefixes || []).join(', '))}" placeholder="Ex.: 48400, 48401"></div><div class="field"><label>Frete fixo</label><input name="flat_rate" type="number" min="0" step="0.01" value="${Number(rule.flat_rate || 0)}"></div><div class="field"><label>Frete grátis acima de</label><input name="free_shipping_min" type="number" min="0" step="0.01" value="${Number(rule.free_shipping_min || 0)}"></div><label class="toggle field-span"><input name="allow_product_free_shipping" type="checkbox" ${rule.allow_product_free_shipping ? 'checked' : ''}> Respeitar selo “Frete Grátis” nesta região</label></div></section><section class="card panel gateway-security"><h2>Segurança do gateway</h2><p>As credenciais secretas serão configuradas somente no ambiente seguro da função backend. Elas não aparecerão neste painel nem no navegador.</p><dl><div><dt>Provedor</dt><dd>${esc(settings.gateway_provider || 'A definir com o cliente')}</dd></div><div><dt>Webhook</dt><dd>${providerReady ? 'Aguardando endpoint oficial' : 'Será criado após a escolha do provedor'}</dd></div></dl></section><footer class="online-sales-save"><button type="submit">Salvar estrutura</button></footer></form>`;
    $('#onlineSalesForm .settings-toggles').insertAdjacentHTML('beforeend', `<label class="toggle"><input name="guest_checkout_enabled" type="checkbox" ${settings.guest_checkout_enabled !== false ? 'checked' : ''}> Permitir compra sem cadastro</label>`);
    $('#onlineSalesForm').onsubmit = async event => {
      event.preventDefault();
      if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
      const form = event.currentTarget; const button = form.querySelector('[type="submit"]');
      if (button.disabled) return; button.disabled = true; button.classList.add('is-loading');
      try {
        const prefixes = form.elements.cep_prefixes.value.split(',').map(value => value.replace(/\D/g, '')).filter(Boolean);
        const shippingRules = prefixes.length ? [{ id: rule.id || crypto.randomUUID(), label: form.elements.region_label.value.trim() || 'Região de entrega', active: true, cep_prefixes: prefixes, flat_rate: Number(form.elements.flat_rate.value || 0), free_shipping_min: Number(form.elements.free_shipping_min.value || 0), allow_product_free_shipping: form.elements.allow_product_free_shipping.checked }] : [];
        const values = { pickup_enabled: form.elements.pickup_enabled.checked, delivery_enabled: form.elements.delivery_enabled.checked, require_cpf: form.elements.require_cpf.checked, guest_checkout_enabled: form.elements.guest_checkout_enabled.checked, minimum_order_amount: Number(form.elements.minimum_order_amount.value || 0), max_installments: Number(form.elements.max_installments.value || 10), reservation_minutes: Number(form.elements.reservation_minutes.value || 30), shipping_rules: shippingRules };
        if (providerReady) Object.assign(values, { online_sales_enabled: form.elements.online_sales_enabled.checked, pix_enabled: form.elements.pix_enabled.checked, card_enabled: form.elements.card_enabled.checked });
        const { error: saveError } = await db.from('online_sales_settings').update(values).eq('id', true);
        if (saveError) throw saveError;
        notifyStorefront('online_sales_settings'); toast('Estrutura de vendas online salva.'); render('online-sales');
      } catch (saveError) { toast(explain(saveError), 'error'); }
      finally { button.disabled = false; button.classList.remove('is-loading'); }
    };
  }

  const settingGroups = {
    store: { title: 'Dados da loja e WhatsApp', fields: [['store_name', 'Nome da loja', 'text'], ['phone', 'Telefone', 'text'], ['whatsapp', 'Número oficial do WhatsApp', 'text'], ['whatsapp_message', 'Mensagem padrão do WhatsApp', 'textarea'], ['whatsapp_button_text', 'Texto do botão de produto', 'text'], ['whatsapp_button_subtitle', 'Texto de apoio do botão', 'text'], ['product_benefit_secure_text', 'Benefício: compra segura', 'text'], ['product_benefit_pickup_text', 'Benefício: retirada na loja', 'text'], ['service_region', 'Cidade / região atendida', 'text'], ['address', 'Endereço', 'text'], ['city', 'Cidade', 'text'], ['state', 'Estado', 'text'], ['postal_code', 'CEP', 'text'], ['map_url', 'Link do Google Maps', 'text'], ['instagram', 'Instagram', 'text'], ['facebook', 'Facebook', 'text'], ['opening_hours', 'Horários', 'textarea']] },
    assistant: { title: 'Assistente Virtual', fields: [['assistant_enabled', 'Assistente ativo', 'checkbox'], ['assistant_welcome_message', 'Mensagem de boas-vindas', 'textarea'], ['assistant_show_sala', 'Mostrar Sala', 'checkbox'], ['assistant_show_quarto', 'Mostrar Quarto', 'checkbox'], ['assistant_show_cozinha', 'Mostrar Cozinha', 'checkbox'], ['assistant_show_eletros', 'Mostrar Eletros', 'checkbox'], ['assistant_show_offers', 'Mostrar Ofertas', 'checkbox'], ['assistant_show_whatsapp', 'Mostrar WhatsApp', 'checkbox']] },
    seo: { title: 'SEO padrão do site', fields: [['default_meta_title', 'Título do site', 'text'], ['default_meta_description', 'Descrição', 'textarea'], ['default_og_image_url', 'Imagem de compartilhamento', 'file']] },
    settings: { title: 'Identidade e informações gerais', fields: [['logo_url', 'Logo oficial', 'file'], ['favicon_url', 'Favicon', 'file'], ['primary_color', 'Cor principal', 'color'], ['accent_color', 'Cor de destaque', 'color'], ['institutional_text', 'Texto institucional', 'textarea'], ['footer_text', 'Texto do rodapé', 'textarea']] }
  };
  async function renderSettings(view, revision) {
    const { data, error } = await db.from('store_settings').select('*').eq('id', true).single();
    if (error) throw error;
    if (revision !== viewRevision) return;
    const group = settingGroups[view];
    $('#content').innerHTML = `<form id="settingsForm" class="card panel settings-form admin-settings-form"><header class="admin-section-header"><div><h2>${group.title}</h2><p>Revise os dados abaixo e salve para atualizar a loja.</p></div></header><div class="form-grid admin-settings-fields">${(await Promise.all(group.fields.map(field => fieldHtml(field, data)))).join('')}</div><footer class="admin-form-footer"><button class="primary-action" type="submit">Salvar configurações</button></footer></form>`;
    $('#settingsForm').onsubmit = async event => {
      event.preventDefault();
      if (!canWrite()) return toast('Seu perfil possui acesso somente para consulta.', 'error');
      const form = event.currentTarget;
      const submit = form.querySelector('[type="submit"]');
      if (submit.disabled) return;
      submit.disabled = true;
      submit.classList.add('is-loading');
      try {
        const values = formValues(group.fields, form);
        for (const [key, , type] of group.fields) if (type === 'file') {
          const file = form.elements[key].files?.[0];
          if (file) values[key] = (await upload('site', file, view)).url; else delete values[key];
        }
        const { error: saveError } = await db.from('store_settings').update(values).eq('id', true);
        if (saveError) throw saveError;
        notifyStorefront('store_settings');
        toast('Configurações salvas e disponíveis para o site.');
      } catch (saveError) {
        if (saveError?.code === '42703' || /assistant_|whatsapp_button_text|whatsapp_button_subtitle|product_benefit_secure_text|product_benefit_pickup_text|service_region/i.test(saveError?.message || '')) toast(view === 'assistant' ? 'Execute a migration 20260927_virtual_assistant.sql no Supabase antes de salvar.' : 'Execute a migration 20260920_product_commerce_cards.sql no Supabase antes de salvar estas configurações.', 'error');
        else toast(explain(saveError), 'error');
      }
      finally { submit.disabled = false; submit.classList.remove('is-loading'); }
    };
  }

  async function renderUsers(revision) {
    if (!canAdmin()) { $('#content').innerHTML = '<div class="card empty">Somente administradores podem gerenciar usuários.</div>'; return; }
    const { data, error } = await db.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    if (revision !== viewRevision) return;
    $('#content').innerHTML = `<div class="toolbar"><input id="searchList" placeholder="Buscar usuário…"><button class="secondary" id="newUser" type="button">Como convidar usuário</button></div><div class="card table-wrap"><table class="data-table"><thead><tr><th>Usuário</th><th>E-mail</th><th>Função</th><th>Status</th><th>Ação</th></tr></thead><tbody>${(data || []).map(row => {
      const saveAction = ActionMenu({
        id: `user-${row.id}`,
        label: row.full_name || row.email,
        primary: { label: 'Salvar', icon: 'save', ariaLabel: `Salvar permissões de ${row.full_name || row.email}`, attributes: { 'data-user-save': row.id, ...(row.id === profile.id ? { disabled: true } : {}) } }
      });
      return `<tr><td>${esc(row.full_name || 'Sem nome')}</td><td>${esc(row.email)}</td><td><select data-user-role="${row.id}" ${row.id === profile.id ? 'disabled' : ''}>${['viewer', 'editor', 'admin', 'super_admin'].map(role => `<option ${row.role === role ? 'selected' : ''}>${role}</option>`).join('')}</select></td><td><label class="toggle"><input type="checkbox" data-user-active="${row.id}" ${row.active ? 'checked' : ''} ${row.id === profile.id ? 'disabled' : ''}> Ativo</label></td><td class="action-cell">${saveAction}</td></tr>`;
    }).join('')}</tbody></table></div><p class="helper">Viewer consulta; editor altera conteúdo; admin gerencia usuários; super_admin possui acesso total.</p>`;
    bindSearch();
    $('#newUser').onclick = openNewUser;
    $$('[data-user-save]').forEach(button => button.onclick = () => runAction(button, async () => {
      const id = button.dataset.userSave;
      const active = $(`[data-user-active="${id}"]`).checked;
      const values = { role: $(`[data-user-role="${id}"]`).value, active };
      if ((data || []).some(row => String(row.id) === id && Object.hasOwn(row, 'access_approved'))) values.access_approved = active;
      const { error: saveError } = await db.from('profiles').update(values).eq('id', id);
      toast(saveError ? explain(saveError) : 'Permissões atualizadas.', saveError ? 'error' : 'success');
    }));
  }
  function openNewUser() {
    toast('Convide o usuário em Supabase → Authentication → Users. Depois, defina a função e ative o perfil nesta tela.', 'info');
  }
  async function renderAudit(revision) {
    if (!canAdmin()) { $('#content').innerHTML = '<div class="card empty">Somente administradores podem consultar a auditoria.</div>'; return; }
    const { data, error } = await db.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(500);
    if (error) throw error;
    const people = await profilesMap((data || []).map(item => item.user_id));
    if (revision !== viewRevision) return;
    $('#content').innerHTML = `<div class="toolbar"><input id="searchList" placeholder="Buscar na auditoria…"></div><div class="card table-wrap"><table class="data-table"><thead><tr><th>Data</th><th>Usuário</th><th>Ação</th><th>Entidade</th><th>Registro</th><th>Alteração</th></tr></thead><tbody>${(data || []).map(row => `<tr><td>${dateTime(row.created_at)}</td><td>${esc(people[row.user_id] || 'Sistema')}</td><td><span class="badge info">${esc(row.action)}</span></td><td>${esc(row.entity)}</td><td>${esc(row.record_id)}</td><td class="audit-json">${esc(JSON.stringify(row.new_data || row.old_data || {}))}</td></tr>`).join('')}</tbody></table></div>`;
    bindSearch();
  }

  function enhanceTables(root = document) {
    $$('.data-table', root).forEach(table => {
      const labels = $$('thead th', table).map(cell => cell.textContent.trim());
      $$('tbody tr', table).forEach(row => $$('td', row).forEach((cell, index) => cell.dataset.label = labels[index] || 'Informação'));
    });
  }

  async function render(view) {
    if (!profile || !titles[view]) return;
    current = view;
    const revision = ++viewRevision;
    const meta = viewMeta[view] || ['▦', 'Gerencie o conteúdo e as configurações da loja.'];
    $('#pageTitle').textContent = titles[view];
    $('#breadcrumbRoot').textContent = view === 'products' ? 'Dashboard' : 'Atacarejo dos Móveis';
    $('#breadcrumbTitle').textContent = titles[view];
    $('#pageIcon').textContent = meta[0];
    $('#pageSubtitle').textContent = meta[1];
    $('#pageAction').hidden = true;
    $('#pageAction').onclick = null;
    $('#massProductAction')?.remove();
    $('#pageBadge').hidden = true;
    $('#panelSearch').value = '';
    $$('nav button').forEach(button => button.classList.toggle('active', button.dataset.view === view));
    $('#content').dataset.view = view;
    $('#content').innerHTML = `<div class="admin-loading" role="status" aria-label="Carregando ${esc(titles[view])}"><span class="sr-only">Carregando dados…</span><div class="admin-loading-cards" aria-hidden="true"><span class="admin-skeleton"></span><span class="admin-skeleton"></span><span class="admin-skeleton"></span></div><div class="admin-skeleton admin-loading-table" aria-hidden="true"><span></span><span></span><span></span><span></span></div></div>`;
    $('#refresh').disabled = true;
    try {
      if (view === 'dashboard') await dashboard(revision);
      else if (view === 'products') await renderProducts(revision);
      else if (view === 'categories') await renderCategories(revision);
      else if (view === 'banners') await renderVisualHomeEditor(revision);
      else if (view === 'stock') await renderStock(revision);
      else if (view === 'leads') await renderLeads(revision);
      else if (view === 'orders') await renderOrders(revision);
      else if (view === 'online-sales') await renderOnlineSales(revision);
      else if (['store', 'assistant', 'seo', 'settings'].includes(view)) await renderSettings(view, revision);
      else if (view === 'users') await renderUsers(revision);
      else if (view === 'audit') await renderAudit(revision);
      else await renderSimple(view, revision);
    } catch (error) {
      if (revision === viewRevision) $('#content').innerHTML = `<div class="card empty error admin-empty" role="alert"><span class="admin-empty-icon" aria-hidden="true">!</span><h2>Não foi possível carregar ${esc(titles[view])}</h2><p>${esc(explain(error))}</p><button class="secondary" id="retryView" type="button">Tentar novamente</button></div>`;
      if (revision === viewRevision) $('#retryView').onclick = () => render(view);
    } finally {
      if (revision === viewRevision) {
        enhanceTables($('#content'));
        bindActionMenus($('#content'));
        $('#refresh').disabled = false;
      }
    }
  }
  let menuHistoryPushed = false;
  function openMobileMenu() {
    if (window.matchMedia('(min-width: 851px)').matches) {
      const collapsed = document.body.classList.toggle('sidebar-collapsed');
      $('#openMenu').setAttribute('aria-expanded', String(!collapsed));
      return;
    }
    if ($('#sidebar').classList.contains('open')) return;
    $('#sidebar').classList.add('open');
    $('#openMenu').setAttribute('aria-expanded', 'true');
    document.body.classList.add('menu-open');
    history.pushState({ ...history.state, adminMenu: true }, '');
    menuHistoryPushed = true;
    requestAnimationFrame(() => $('#closeMenu').focus());
  }
  function closeMobileMenu(fromHistory = false) {
    if (!$('#sidebar').classList.contains('open')) return;
    $('#sidebar').classList.remove('open');
    $('#openMenu').setAttribute('aria-expanded', 'false');
    document.body.classList.remove('menu-open');
    if (!fromHistory && menuHistoryPushed && history.state?.adminMenu) { menuHistoryPushed = false; history.back(); }
    else menuHistoryPushed = false;
    $('#openMenu').focus();
  }
  function bindNav(root = document) {
    $$('[data-view]', root).forEach(button => button.onclick = () => { render(button.dataset.view); closeMobileMenu(); });
  }

  window.AdminUI = Object.freeze({
    ActionMenu,
    bindActionMenus,
    confirmAction,
    toast,
    syncProductBenefitPreview
  });

  $('#loginForm').addEventListener('submit', login);
  $('#logout').onclick = logout;
  $('#refresh').onclick = () => render(current);
  $('#openMenu').onclick = openMobileMenu;
  $('#closeMenu').onclick = () => closeMobileMenu();
  $('#menuBackdrop').onclick = () => closeMobileMenu();
  $('#panelSearch').addEventListener('input', event => {
    const listSearch = $('#searchList');
    if (!listSearch) return;
    listSearch.value = event.target.value;
    listSearch.dispatchEvent(new Event('input', { bubbles: true }));
  });
  async function requestEditorClose() {
    const dialog = $('#editorDialog');
    if (!dialog.open) return;
    if (editorState?.view === 'products' && editorState.dirty && !editorState.saving) {
      const discard = await confirmAction({
        title: 'Descartar alterações?',
        message: 'Este produto possui alterações que ainda não foram salvas.',
        confirmLabel: 'Descartar', tone: 'danger'
      });
      if (!discard) return;
    }
    if (editorState?.view === 'mass-products' && editorState.dirty && !editorState.saving) {
      writeMassProductDraftNow();
      const leave = await confirmAction({
        title: 'Sair do cadastro em massa?',
        message: 'O rascunho foi salvo automaticamente. Você poderá continuar quando voltar.',
        confirmLabel: 'Sair'
      });
      if (!leave) return;
    }
    dialog.close();
  }
  $$('[data-close]').forEach(button => button.onclick = requestEditorClose);
  $('#editorForm').addEventListener('submit', event => {
    if (editorState?.quick) { event.preventDefault(); return; }
    if (editorState?.view === 'mass-products') return saveMassProducts(event);
    if (editorState?.view === 'products') return saveProduct(event);
    if (editorState?.view === 'categories') return saveCategory(event);
    if (editorState?.view === 'banners') return saveBanner(event);
    if (editorState?.view === 'home-slide') return saveVisualHomeSlide(event);
    if (editorState?.view === 'home-highlight') return saveHomeHighlight(event);
    return saveGeneric(event);
  });
  const editorDialog = $('#editorDialog');
  new MutationObserver(() => document.body.classList.toggle('dialog-open', editorDialog.open)).observe(editorDialog, { attributes: true, attributeFilter: ['open'] });
  editorDialog.addEventListener('click', event => {
    if (event.target === editorDialog && editorState?.view !== 'mass-products') requestEditorClose();
  });
  editorDialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (editorState?.view !== 'mass-products') requestEditorClose();
  });
  editorDialog.addEventListener('close', () => {
    document.body.classList.remove('dialog-open');
    if (editorState?.previewObjectUrl) URL.revokeObjectURL(editorState.previewObjectUrl);
    (editorState?.previewObjectUrls || []).forEach(url => URL.revokeObjectURL(url));
    if (editorState?.quick?.uploadObjectUrl) URL.revokeObjectURL(editorState.quick.uploadObjectUrl);
    if (editorState?.mass?.draftTimer) clearTimeout(editorState.mass.draftTimer);
    editorState = null;
    $('#editorFields').replaceChildren();
    resetEditorChrome();
  });
  window.addEventListener('popstate', () => { if ($('#sidebar').classList.contains('open')) closeMobileMenu(true); });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (activeActionTrigger) closeActionMenus({ restoreFocus: true });
    if ($('#sidebar').classList.contains('open')) closeMobileMenu();
    const drawer = $('#productFilterDrawer');
    if (drawer && !drawer.hidden) { drawer.hidden = true; document.body.classList.remove('product-filters-open'); }
  });
  document.addEventListener('click', () => closeActionMenus());
  window.addEventListener('resize', () => closeActionMenus());
  document.addEventListener('scroll', event => { if (!event.target.closest?.('.action-menu-popover')) closeActionMenus(); }, true);
  window.addEventListener('offline', () => toast('Conexão interrompida.'));
  bindNav();
  restore();
})();
