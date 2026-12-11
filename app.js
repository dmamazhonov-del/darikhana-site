(function () {
  'use strict';

  // ================================================================ көмекші функциялар
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(Number(n) || 0).replace(/ /g, ' ') + ' ₸';
  const num = (n) => new Intl.NumberFormat('ru-RU').format(n).replace(/ /g, ' ');
  const pad = (n) => String(n).padStart(2, '0');
  const MONTHS = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
  const DAYS = ['жексенбі', 'дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі'];
  const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const fmtDate = (iso) => { if (!iso) return '—'; const [y, m, d] = iso.slice(0, 10).split('-'); return `${d}.${m}.${y}`; };
  const fmtDateTime = (iso) => iso ? `${fmtDate(iso)} ${iso.slice(11, 16)}` : '—';
  const daysUntil = (iso) => Math.round((new Date(iso + 'T00:00:00') - new Date(todayIso() + 'T00:00:00')) / 86400000);
  const payLabel = (p) => (p === 'card' ? 'Карта' : 'Қолма-қол');
  const ICON = {
    edit: '<svg viewBox="0 0 24 24"><path d="M4 17.2V20h2.8l8.3-8.3-2.8-2.8zM19.7 7.3a1 1 0 0 0 0-1.4l-1.6-1.6a1 1 0 0 0-1.4 0l-1.3 1.3 2.8 2.8z"/></svg>',
    del: '<svg viewBox="0 0 24 24"><path d="M7 6h10l-1 14H8zm2-3h6l1 2h4v2H4V5h4z"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg>',
    search: '<svg viewBox="0 0 24 24"><path d="M10 4a6 6 0 1 0 3.5 10.9l4.3 4.3 1.4-1.4-4.3-4.3A6 6 0 0 0 10 4m0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8"/></svg>',
    box: '<svg viewBox="0 0 24 24"><path d="M12 2 3 6.5v11L12 22l9-4.5v-11zm0 2.2 6.3 3.1L12 10.5 5.7 7.3zM5 9l6 3v7.5l-6-3zm8 10.5V12l6-3v7.5z"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M11 4h2v9l3.5-3.5 1.4 1.4L12 16.8l-5.9-5.9 1.4-1.4L11 13zM5 18h14v2H5z"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>',
    mail: '<svg viewBox="0 0 24 24"><path d="M3 5h18v14H3zm2 2v.5l7 4.5 7-4.5V7zm0 2.9V17h14V9.9l-7 4.5z"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7m0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5"/></svg>',
    receipt: '<svg viewBox="0 0 24 24"><path d="M6 2h12v20l-3-2-3 2-3-2-3 2zm3 5v2h6V7zm0 4v2h6v-2z"/></svg>',
    cart: '<svg viewBox="0 0 24 24"><path d="M7 4h-3v2h2l3 9h9l3-7H8.7zM9 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4m8 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4"/></svg>'
  };

  // ================================================================ хабарламалар
  function toast(message, type = 'ok') {
    const el = document.createElement('div');
    el.className = `toast ${type === 'ok' ? '' : type}`;
    el.textContent = message;
    $('#toasts').appendChild(el);
    setTimeout(() => el.remove(), type === 'error' ? 5200 : 3400);
  }
  function fail(e) {
    toast(e instanceof DB.DbError ? `${e.message} · ROLLBACK` : `Қате: ${e.message}`, 'error');
  }

  // ================================================================ модаль терезе
  const Modal = {
    onClose: null,
    open(title, html, { wide = false } = {}) {
      $('#modalTitle').textContent = title;
      const old = $('#modalBody');
      const body = old.cloneNode(false);          // ескі тыңдаушыларды алып тастау
      old.replaceWith(body);
      body.innerHTML = html;
      $('.modal').classList.toggle('wide', wide);
      $('#modalRoot').hidden = false;
      const first = $('#modalBody input:not([type=hidden]):not([type=checkbox]), #modalBody select');
      if (first) setTimeout(() => first.focus(), 30);
    },
    close() {
      $('#modalRoot').hidden = true;
      $('#modalBody').innerHTML = '';
      const cb = Modal.onClose; Modal.onClose = null;
      if (cb) cb(false);
    },
    confirm(text, { ok = 'Растау', danger = false, title = 'Растау қажет' } = {}) {
      return new Promise((resolve) => {
        Modal.open(title, `
          <p class="confirm-text">${esc(text)}</p>
          <div class="form-actions">
            <button class="btn btn-ghost" type="button" data-close>Болдырмау</button>
            <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" type="button" id="confirmOk">${esc(ok)}</button>
          </div>`);
        Modal.onClose = resolve;
        $('#confirmOk').addEventListener('click', () => { Modal.onClose = null; Modal.close(); resolve(true); });
      });
    }
  };
  document.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) Modal.close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#modalRoot').hidden) Modal.close(); });

  function formError(form, message) {
    let box = form.querySelector('.form-error');
    if (!box) { box = document.createElement('p'); box.className = 'form-error'; form.prepend(box); }
    box.textContent = message;
  }

  // ================================================================ CSV экспорт
  function downloadCsv(filename, header, rows) {
    const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = '﻿' + [header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`${filename} жүктелді`);
  }

  // ================================================================ күй (UI)
  const ui = {
    med: { q: '', form: 'all', rx: 'all', status: 'all', sort: 'name', dir: 1 },
    sell: { q: '', customer: '', payment: 'card', rx: false },
    cart: [],
    sales: { from: '', to: '', pay: 'all', q: '' },
    cust: { q: '', sort: 'name' },
    sup: { q: '' },
    journal: 'alerts'
  };

  // ================================================================ ортақ модальдар
  function stockState(m) {
    if (m.stock < m.min_stock) return 'low';
    if (m.stock < m.min_stock * 2) return 'mid';
    return 'ok';
  }
  function expiryBadge(iso) {
    const d = daysUntil(iso);
    if (d < 0) return '<span class="badge low">Мерзімі өткен</span>';
    if (d <= 90) return `<span class="badge warn">${d} күн қалды</span>`;
    return '';
  }

  function openRestock(medicineId, after) {
    const m = DB.byId('medicines', medicineId);
    if (!m) return;
    const toTarget = Math.max(m.min_stock * 3 - m.stock, 1);
    Modal.open('Қоймаға қабылдау', `
      <form class="form" id="restockForm">
        <div class="receipt-head">
          <div><small>Дәрі</small><b>${esc(m.name)}</b></div>
          <div><small>Қазіргі қалдық</small><b>${m.stock} / мин. ${m.min_stock}</b></div>
          <div><small>Жеткізуші</small><b>${esc(DB.supplierName(m.supplier_id))}</b></div>
        </div>
        <label class="field"><span>Келген саны (sp_restock)</span>
          <input class="input" name="qty" type="number" min="1" step="1" required value="${toTarget}">
        </label>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" type="button" data-qty="10">+10</button>
          <button class="btn btn-ghost btn-sm" type="button" data-qty="50">+50</button>
          <button class="btn btn-ghost btn-sm" type="button" data-qty="${toTarget}">min×3 деңгейіне дейін (${toTarget})</button>
        </div>
        <div class="form-actions">
          <button class="btn btn-ghost" type="button" data-close>Болдырмау</button>
          <button class="btn btn-primary" type="submit">Қабылдау</button>
        </div>
      </form>`);
    const form = $('#restockForm');
    form.addEventListener('click', (e) => { const b = e.target.closest('[data-qty]'); if (b) form.qty.value = b.dataset.qty; });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      try {
        DB.restock(m.medicine_id, Number(form.qty.value));
        Modal.close();
        toast(`«${m.name}» +${form.qty.value} дана қабылданды`);
        (after || render)();
      } catch (err) { formError(form, err.message); }
    });
  }

  function openMedicineForm(id, presetSupplier) {
    const m = id ? DB.byId('medicines', id) : null;
    const forms = [...new Set(DB.get('medicines').map((x) => x.form))].sort();
    const sup = m ? m.supplier_id : (presetSupplier ?? DB.get('suppliers')[0]?.supplier_id);
    Modal.open(m ? 'Дәріні өңдеу' : 'Жаңа дәрі', `
      <form class="form" id="medForm" novalidate>
        <label class="field"><span>Атауы *</span><input class="input" name="name" required maxlength="100" value="${esc(m?.name)}"></label>
        <div class="form-row">
          <label class="field"><span>Түрі *</span>
            <input class="input" name="dosage" list="formsList" required maxlength="30" value="${esc(m?.form ?? 'таблетка')}">
            <datalist id="formsList">${forms.map((f) => `<option value="${esc(f)}">`).join('')}</datalist>
          </label>
          <label class="field"><span>Жеткізуші</span>
            <select class="select" name="supplier_id">
              ${DB.get('suppliers').map((s) => `<option value="${s.supplier_id}" ${s.supplier_id === sup ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
            </select>
          </label>
        </div>
        <div class="form-row">
          <label class="field"><span>Бағасы, ₸ *</span><input class="input" name="price" type="number" min="0.01" step="0.01" required value="${m?.price ?? ''}"></label>
          <label class="field"><span>Жарамдылық мерзімі *</span><input class="input" name="expiry_date" type="date" required value="${esc(m?.expiry_date ?? '')}"></label>
        </div>
        <div class="form-row">
          <label class="field"><span>Қалдық, дана</span><input class="input" name="stock" type="number" min="0" step="1" required value="${m?.stock ?? 0}"></label>
          <label class="field"><span>Ең аз қалдық (min_stock)</span><input class="input" name="min_stock" type="number" min="0" step="1" required value="${m?.min_stock ?? 10}"></label>
        </div>
        <label class="switch"><input type="checkbox" name="rx" ${m?.prescription_required ? 'checked' : ''}> Рецептпен ғана сатылады</label>
        <div class="form-actions">
          <button class="btn btn-ghost" type="button" data-close>Болдырмау</button>
          <button class="btn btn-primary" type="submit">${m ? 'Сақтау' : 'Қосу'}</button>
        </div>
      </form>`);
    const form = $('#medForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = {
        name: form.name.value.trim(), form: form.dosage.value.trim(),
        price: Number(form.price.value), stock: Number(form.stock.value), min_stock: Number(form.min_stock.value),
        expiry_date: form.expiry_date.value, prescription_required: form.rx.checked,
        supplier_id: form.supplier_id.value ? Number(form.supplier_id.value) : null
      };
      if (!Number.isInteger(data.stock) || !Number.isInteger(data.min_stock)) return formError(form, 'Қалдық пен минимум бүтін сан болуы керек');
      if (m) data.medicine_id = m.medicine_id;
      try {
        DB.saveMedicine(data);
        Modal.close();
        toast(m ? 'Дәрі жаңартылды' : 'Жаңа дәрі қосылды');
        render();
      } catch (err) { formError(form, err.message); }
    });
  }

  async function deleteMedicine(id) {
    const m = DB.byId('medicines', id);
    if (!m) return;
    if (!(await Modal.confirm(`«${m.name}» дәрісін жою керек пе?`, { ok: 'Жою', danger: true }))) return;
    try { DB.deleteMedicine(id); toast('Дәрі жойылды'); render(); } catch (e) { fail(e); }
  }

  function openReceipt(saleId) {
    const r = DB.receipt(saleId);
    if (!r) { toast('Чек табылмады', 'error'); return; }
    const pct = r.total >= 5000 ? '7%' : r.total >= 3000 ? '3%' : '0%';
    Modal.open(`Чек №${r.sale.sale_id}`, `
      <div class="receipt">
        <div class="receipt-head">
          <div><small>Күні</small><b>${fmtDateTime(r.sale.sale_date)}</b></div>
          <div><small>Клиент</small><b>${esc(r.customer)}</b></div>
          <div><small>Төлем</small><b>${payLabel(r.sale.payment_method)}</b></div>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Дәрі</th><th class="num">Саны</th><th class="num">Баға</th><th class="num">Сома</th><th class="no-print"></th></tr></thead>
          <tbody>${r.lines.map((l) => `
            <tr>
              <td class="cell-main">${esc(l.medicine)}</td>
              <td class="num">${l.quantity}</td>
              <td class="num">${money(l.price)}</td>
              <td class="num">${money(l.line_total)}</td>
              <td class="actions no-print"><button class="btn btn-ghost btn-sm" type="button" data-return="${l.item_id}" title="Позицияны қайтару: дәрі қоймаға қайтады">Қайтару</button></td>
            </tr>`).join('')}
          </tbody>
        </table></div>
        <div class="totals">
          <div class="line"><span>Сома (fn_sale_total)</span><span>${money(r.total)}</span></div>
          <div class="line"><span>Жеңілдік ${pct} (fn_discount)</span><span>− ${money(r.discount)}</span></div>
          <div class="line big"><span>Төлеуге</span><span>${money(r.to_pay)}</span></div>
        </div>
        <div class="receipt-actions">
          <button class="btn btn-danger" type="button" id="deleteSaleBtn">${ICON.del} Чекті жою</button>
          <button class="btn btn-ghost" type="button" id="printBtn">Басып шығару</button>
          <button class="btn btn-primary" type="button" data-close>Жабу</button>
        </div>
      </div>`, { wide: true });

    $('#printBtn').addEventListener('click', () => window.print());
    $('#deleteSaleBtn').addEventListener('click', async () => {
      if (!(await Modal.confirm(`Чек №${saleId} толық жойылады, барлық дәрі қоймаға қайтарылады. Жалғастырамыз ба?`, { ok: 'Чекті жою', danger: true }))) { openReceipt(saleId); return; }
      try { DB.deleteSale(saleId); toast(`Чек №${saleId} жойылды, қалдықтар қалпына келді`); render(); } catch (e) { fail(e); }
    });
    $('#modalBody').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-return]');
      if (!b) return;
      const item = DB.get('sale_items').find((i) => i.item_id === Number(b.dataset.return));
      if (!item) return;
      const name = DB.medicineName(item.medicine_id);
      if (!(await Modal.confirm(`«${name}» × ${item.quantity} қайтарылады. Триггер дәріні қоймаға қайтарып, аудит журналына жазады.`, { ok: 'Қайтару' }))) { openReceipt(saleId); return; }
      try {
        const res = DB.returnItem(item.item_id);
        toast(`«${name}» қайтарылды`);
        render();
        if (!res.saleDeleted) openReceipt(saleId); else toast(`Чек №${saleId} бос қалды және жойылды`, 'warn');
      } catch (err) { fail(err); }
    });
  }

  // ================================================================ БЕТТЕР
  const pages = {};

  // ---------------------------------------------------------------- Шолу
  pages.dashboard = {
    eyebrow: 'Бүгінгі жағдай', title: 'Шолу',
    mount(view) {
      const meds = DB.get('medicines');
      const sales = DB.get('sales');
      const items = DB.get('sale_items');
      const revenue = sales.reduce((s, x) => s + DB.fnSaleTotal(x.sale_id), 0);
      const units = meds.reduce((s, m) => s + m.stock, 0);
      const low = meds.filter((m) => m.stock < m.min_stock);
      const few = meds.filter((m) => m.stock < m.min_stock * 2).sort((a, b) => a.stock / a.min_stock - b.stock / b.min_stock);
      const expiring = meds.filter((m) => daysUntil(m.expiry_date) <= 90);

      // соңғы 42 күн бойынша түсім
      const days = [];
      for (let i = 41; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`); }
      const byDay = Object.fromEntries(days.map((d) => [d, 0]));
      sales.forEach((s) => { const d = s.sale_date.slice(0, 10); if (d in byDay) byDay[d] += DB.fnSaleTotal(s.sale_id); });
      const max = Math.max(...Object.values(byDay), 1000);
      const W = 840, H = 220, top = 12, bottom = 26, left = 46;
      const bw = (W - left) / days.length;
      const yTicks = [0, .5, 1].map((t) => Math.round(max * t));
      const chart = `
        <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Күндік түсім">
          ${yTicks.map((v) => { const y = H - bottom - (v / max) * (H - top - bottom); return `<line class="grid" x1="${left}" x2="${W}" y1="${y}" y2="${y}"/><text class="axis" x="${left - 8}" y="${y + 4}" text-anchor="end">${v >= 1000 ? Math.round(v / 1000) + 'k' : v}</text>`; }).join('')}
          ${days.map((d, i) => {
            const v = byDay[d]; const h = (v / max) * (H - top - bottom);
            const x = left + i * bw + 2;
            return `<rect class="bar" x="${x}" y="${H - bottom - Math.max(h, v ? 2 : 0)}" width="${bw - 4}" height="${Math.max(h, v ? 2 : 0)}" rx="3" data-day="${d}" data-v="${v}"/>
                    <rect x="${x}" y="${top}" width="${bw - 4}" height="${H - top - bottom}" fill="transparent" data-day="${d}" data-v="${v}"/>
                    ${i % 7 === 0 ? `<text class="axis" x="${x + bw / 2}" y="${H - 8}" text-anchor="middle">${d.slice(8, 10)}.${d.slice(5, 7)}</text>` : ''}`;
          }).join('')}
        </svg>`;

      // ең көп сатылатын дәрілер
      const agg = {};
      items.forEach((i) => { agg[i.medicine_id] = agg[i.medicine_id] || { q: 0, sum: 0 }; agg[i.medicine_id].q += i.quantity; agg[i.medicine_id].sum += i.quantity * i.price; });
      const top5 = Object.entries(agg).sort((a, b) => b[1].q - a[1].q).slice(0, 5);
      const topMax = top5[0]?.[1].q || 1;
      const recent = [...sales].sort((a, b) => b.sale_date.localeCompare(a.sale_date)).slice(0, 6);

      view.innerHTML = `
        <div class="kpis">
          <div class="card kpi tone-green"><div class="label">Жалпы түсім</div><div class="value">${money(revenue)}</div><div class="hint">${sales.length} чек бойынша</div></div>
          <div class="card kpi"><div class="label">Орташа чек</div><div class="value">${money(sales.length ? Math.round(revenue / sales.length) : 0)}</div><div class="hint">${num(items.reduce((s, i) => s + i.quantity, 0))} дана дәрі сатылды</div></div>
          <div class="card kpi"><div class="label">Дәрілер ассортименті</div><div class="value">${meds.length}</div><div class="hint">қоймада ${num(units)} дана</div></div>
          <div class="card kpi tone-sand"><div class="label">Назар аудару керек</div><div class="value">${low.length + expiring.length}</div>
            <div class="hint">${low.length} — минимумнан төмен, ${expiring.length} — мерзімі жақын</div>
            <button class="link" type="button" data-go-med="${low.length ? 'low' : 'expiring'}">Тізімді ашу</button></div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-head"><div><h2>Күндік түсім</h2><p>Соңғы 42 күн · fn_sale_total бойынша</p></div>
              <a class="btn btn-ghost btn-sm" href="#/sales">Сатылымдар</a></div>
            <div class="chart">${chart}<div class="chart-tip" id="chartTip">Бағанға меңзерді апарыңыз</div></div>
          </div>
          <div class="card">
            <div class="card-head"><div><h2>Ең көп сатылатын</h2><p>sale_items бойынша, дана</p></div></div>
            <ul class="list">${top5.map(([id, v], i) => `
              <li><span class="rank">${i + 1}</span>
                <div class="grow"><div class="cell-main">${esc(DB.medicineName(Number(id)))}</div>
                  <div class="meter"><i style="width:${(v.q / topMax) * 100}%"></i></div></div>
                <div class="num" style="text-align:right"><b>${v.q}</b><div class="cell-sub">${money(v.sum)}</div></div></li>`).join('') || '<li class="empty">Сатылым жоқ</li>'}
            </ul>
          </div>
        </div>

        <div class="grid-2-eq">
          <div class="card">
            <div class="card-head"><div><h2>Қалдығы аз дәрілер</h2><p>stock &lt; min_stock × 2</p></div>
              ${few.length ? '<button class="btn btn-accent btn-sm" type="button" id="dashRestockAll">Барлығын толтыру</button>' : ''}</div>
            <ul class="list">${few.map((m) => `
              <li><div class="grow"><div class="cell-main">${esc(m.name)}</div><div class="cell-sub">${m.stock} дана · минимум ${m.min_stock}</div></div>
                ${m.stock < m.min_stock ? '<span class="badge low">Төмен</span>' : '<span class="badge warn">Аз</span>'}
                <button class="btn btn-ghost btn-sm" type="button" data-restock="${m.medicine_id}">Қабылдау</button></li>`).join('') || '<li class="empty">Барлық дәрі жеткілікті</li>'}
            </ul>
          </div>
          <div class="card">
            <div class="card-head"><div><h2>Соңғы сатылымдар</h2><p>v_sale_receipt</p></div><a class="btn btn-primary btn-sm" href="#/sell">${ICON.plus} Жаңа сату</a></div>
            <ul class="list">${recent.map((s) => `
              <li><span class="rank">${ICON.receipt}</span>
                <div class="grow"><div class="cell-main">Чек №${s.sale_id} · ${esc(DB.customerName(s.customer_id))}</div><div class="cell-sub">${fmtDateTime(s.sale_date)} · ${payLabel(s.payment_method)}</div></div>
                <b class="num">${money(DB.fnSaleTotal(s.sale_id))}</b>
                <button class="btn btn-ghost btn-sm" type="button" data-receipt="${s.sale_id}">Чек</button></li>`).join('') || '<li class="empty">Сатылым жоқ</li>'}
            </ul>
          </div>
        </div>`;

      const tip = $('#chartTip');
      view.querySelector('.chart svg').addEventListener('mouseover', (e) => {
        const r = e.target.closest('[data-day]');
        if (r) tip.textContent = `${fmtDate(r.dataset.day)} — ${money(r.dataset.v)}`;
      });
      view.addEventListener('click', (e) => {
        const go = e.target.closest('[data-go-med]');
        if (go) { Object.assign(ui.med, { q: '', form: 'all', rx: 'all', status: go.dataset.goMed }); location.hash = '#/medicines'; }
      });
      const all = $('#dashRestockAll');
      if (all) all.addEventListener('click', restockLowFlow);
    }
  };

  async function restockLowFlow() {
    const list = DB.get('medicines').filter((m) => m.stock < m.min_stock * 2);
    if (!list.length) { toast('Толтыруды қажет ететін дәрі жоқ'); return; }
    if (!(await Modal.confirm(`sp_restock_low: ${list.length} дәрі min_stock × 3 деңгейіне дейін толтырылады (${list.map((m) => m.name).join(', ')}).`, { ok: 'Толтыру' }))) return;
    try { const names = DB.restockLow(); toast(`${names.length} дәрі толтырылды`); render(); } catch (e) { fail(e); }
  }

  // ---------------------------------------------------------------- Дәрілер
  pages.medicines = {
    eyebrow: 'medicines · v_medicine_supplier', title: 'Дәрілер',
    mount(view) {
      const f = ui.med;
      const forms = [...new Set(DB.get('medicines').map((m) => m.form))].sort();
      view.innerHTML = `
        <div class="card">
          <div class="toolbar">
            <label class="search">${ICON.search}<input class="input" id="medQ" placeholder="Атауы немесе жеткізуші" value="${esc(f.q)}"></label>
            <select class="select" id="medFormSel"><option value="all">Барлық түрі</option>${forms.map((x) => `<option ${f.form === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
            <select class="select" id="medRx">
              <option value="all">Рецепт: бәрі</option><option value="yes" ${f.rx === 'yes' ? 'selected' : ''}>Рецептпен</option><option value="no" ${f.rx === 'no' ? 'selected' : ''}>Рецептсіз</option>
            </select>
            <select class="select" id="medStatus">
              <option value="all">Күйі: бәрі</option>
              <option value="low" ${f.status === 'low' ? 'selected' : ''}>Минимумнан төмен</option>
              <option value="few" ${f.status === 'few' ? 'selected' : ''}>Қалдығы аз (&lt; min×2)</option>
              <option value="expiring" ${f.status === 'expiring' ? 'selected' : ''}>Мерзімі жақын (90 күн)</option>
            </select>
            <span class="spacer"></span>
            <button class="btn btn-ghost" type="button" id="medCsv">${ICON.down} CSV</button>
            <button class="btn btn-accent" type="button" id="medRestockLow">${ICON.box} Аздарын толтыру</button>
            <button class="btn btn-primary" type="button" id="medAdd">${ICON.plus} Дәрі қосу</button>
          </div>
          <div class="table-wrap" id="medTable"></div>
        </div>`;

      const bind = (id, key) => $(id).addEventListener(id === '#medQ' ? 'input' : 'change', (e) => { f[key] = e.target.value; this.refresh(); });
      bind('#medQ', 'q'); bind('#medFormSel', 'form'); bind('#medRx', 'rx'); bind('#medStatus', 'status');
      $('#medAdd').addEventListener('click', () => openMedicineForm(null));
      $('#medRestockLow').addEventListener('click', restockLowFlow);
      $('#medCsv').addEventListener('click', () => {
        downloadCsv('medicines.csv', ['ID', 'Атауы', 'Түрі', 'Баға', 'Қалдық', 'Минимум', 'Жарамдылық', 'Рецепт', 'Жеткізуші'],
          this.rows().map((m) => [m.medicine_id, m.name, m.form, m.price, m.stock, m.min_stock, m.expiry_date, m.prescription_required ? 'иә' : 'жоқ', DB.supplierName(m.supplier_id)]));
      });
      $('#medTable').addEventListener('click', (e) => {
        const s = e.target.closest('[data-sort]');
        if (s) { if (f.sort === s.dataset.sort) f.dir *= -1; else { f.sort = s.dataset.sort; f.dir = 1; } this.refresh(); return; }
        const ed = e.target.closest('[data-edit]'); if (ed) return openMedicineForm(Number(ed.dataset.edit));
        const dl = e.target.closest('[data-del]'); if (dl) return deleteMedicine(Number(dl.dataset.del));
      });
      this.refresh();
    },
    rows() {
      const f = ui.med;
      const q = f.q.trim().toLowerCase();
      return DB.get('medicines').filter((m) => {
        if (q && !(m.name.toLowerCase().includes(q) || DB.supplierName(m.supplier_id).toLowerCase().includes(q))) return false;
        if (f.form !== 'all' && m.form !== f.form) return false;
        if (f.rx === 'yes' && !m.prescription_required) return false;
        if (f.rx === 'no' && m.prescription_required) return false;
        if (f.status === 'low' && !(m.stock < m.min_stock)) return false;
        if (f.status === 'few' && !(m.stock < m.min_stock * 2)) return false;
        if (f.status === 'expiring' && !(daysUntil(m.expiry_date) <= 90)) return false;
        return true;
      }).sort((a, b) => {
        const k = f.sort;
        const va = k === 'supplier' ? DB.supplierName(a.supplier_id) : a[k];
        const vb = k === 'supplier' ? DB.supplierName(b.supplier_id) : b[k];
        return (typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb), 'kk')) * f.dir;
      });
    },
    refresh() {
      const f = ui.med;
      const rows = this.rows();
      const th = (key, label, cls = '') => `<th class="sortable ${cls}" data-sort="${key}">${label}<span class="arrow">${f.sort === key ? (f.dir > 0 ? '↑' : '↓') : '↕'}</span></th>`;
      $('#medTable').innerHTML = rows.length ? `
        <table>
          <thead><tr>${th('name', 'Атауы')}${th('supplier', 'Жеткізуші')}${th('price', 'Баға', 'num')}${th('stock', 'Қалдық')}${th('expiry_date', 'Жарамдылық')}<th>Рецепт</th><th></th></tr></thead>
          <tbody>${rows.map((m) => {
            const st = stockState(m);
            const pct = Math.min(100, (m.stock / Math.max(m.min_stock * 3, 1)) * 100);
            return `<tr>
              <td><div class="cell-main">${esc(m.name)}</div><div class="cell-sub">${esc(m.form)} · ID ${m.medicine_id}</div></td>
              <td>${esc(DB.supplierName(m.supplier_id))}</td>
              <td class="num">${money(m.price)}</td>
              <td><div class="stockbar"><div class="track"><div class="fill ${st === 'low' ? 'low' : st === 'mid' ? 'mid' : ''}" style="width:${pct}%"></div></div>
                <span>${m.stock} <span class="cell-sub">/ ${m.min_stock}</span></span></div></td>
              <td><div>${fmtDate(m.expiry_date)}</div>${expiryBadge(m.expiry_date)}</td>
              <td>${m.prescription_required ? '<span class="badge rx">Рецептпен</span>' : '<span class="badge muted">Еркін</span>'}</td>
              <td class="actions">
                <button class="btn btn-ghost btn-sm" type="button" data-restock="${m.medicine_id}">Қабылдау</button>
                <button class="icon-btn" type="button" data-edit="${m.medicine_id}" title="Өңдеу" aria-label="Өңдеу">${ICON.edit}</button>
                <button class="icon-btn danger" type="button" data-del="${m.medicine_id}" title="Жою" aria-label="Жою">${ICON.del}</button>
              </td></tr>`;
          }).join('')}</tbody>
        </table>
        <div class="toolbar" style="border:0;border-top:1px solid var(--line-2);color:var(--ink-3);font-size:13px">Көрсетілді: ${rows.length} / ${DB.get('medicines').length}</div>`
        : '<div class="empty">Сүзгіге сәйкес дәрі табылмады</div>';
    }
  };

  // ---------------------------------------------------------------- Сату (POS)
  pages.sell = {
    eyebrow: 'sp_sell_medicine · бір транзакция', title: 'Сату',
    mount(view) {
      const s = ui.sell;
      view.innerHTML = `
        <div class="pos">
          <div class="card">
            <div class="toolbar">
              <label class="search" style="flex:1">${ICON.search}<input class="input" id="posQ" style="width:100%" placeholder="Дәріні іздеу" value="${esc(s.q)}"></label>
            </div>
            <div class="catalog" id="catalog"></div>
          </div>
          <div class="card cart" id="cart"></div>
        </div>
        <button class="cart-fab" type="button" id="cartFab" hidden></button>`;
      $('#cartFab').addEventListener('click', () => $('#cart').scrollIntoView({ behavior: 'smooth' }));
      $('#posQ').addEventListener('input', (e) => { s.q = e.target.value; this.renderCatalog(); });
      $('#catalog').addEventListener('click', (e) => {
        const b = e.target.closest('[data-add]');
        if (b) { this.add(Number(b.dataset.add)); }
      });
      const cart = $('#cart');
      cart.addEventListener('click', (e) => {
        const inc = e.target.closest('[data-inc]'); if (inc) return this.setQty(Number(inc.dataset.inc), (q) => q + 1);
        const dec = e.target.closest('[data-dec]'); if (dec) return this.setQty(Number(dec.dataset.dec), (q) => q - 1);
        const rm = e.target.closest('[data-rm]'); if (rm) { ui.cart = ui.cart.filter((c) => c.medicine_id !== Number(rm.dataset.rm)); return this.refresh(); }
        if (e.target.closest('#cartClear')) { ui.cart = []; s.rx = false; return this.refresh(); }
        if (e.target.closest('#cartPay')) return this.checkout();
      });
      cart.addEventListener('change', (e) => {
        if (e.target.matches('[data-qty-in]')) return this.setQty(Number(e.target.dataset.qtyIn), () => Number(e.target.value) || 1);
        if (e.target.id === 'posCustomer') s.customer = e.target.value;
        if (e.target.name === 'pay') s.payment = e.target.value;
        if (e.target.id === 'posRx') s.rx = e.target.checked;
      });
      this.refresh();
    },
    add(id) {
      const m = DB.byId('medicines', id);
      const line = ui.cart.find((c) => c.medicine_id === id);
      if (line) {
        if (line.quantity >= m.stock) { toast(`«${m.name}»: қоймада тек ${m.stock} дана`, 'warn'); return; }
        line.quantity++;
      } else ui.cart.push({ medicine_id: id, quantity: 1 });
      this.refresh();
    },
    setQty(id, fn) {
      const line = ui.cart.find((c) => c.medicine_id === id);
      const m = DB.byId('medicines', id);
      if (!line || !m) return;
      let q = Math.floor(fn(line.quantity));
      if (q < 1) q = 1;
      if (q > m.stock) { q = m.stock; toast(`«${m.name}»: қоймада тек ${m.stock} дана`, 'warn'); }
      line.quantity = q;
      this.refresh();
    },
    refresh() { this.renderCatalog(); this.renderCart(); },
    renderCatalog() {
      const q = ui.sell.q.trim().toLowerCase();
      const list = DB.get('medicines').filter((m) => !q || m.name.toLowerCase().includes(q) || m.form.toLowerCase().includes(q))
        .sort((a, b) => a.name.localeCompare(b.name, 'kk'));
      $('#catalog').innerHTML = list.map((m) => {
        const inCart = ui.cart.find((c) => c.medicine_id === m.medicine_id)?.quantity || 0;
        const left = m.stock - inCart;
        return `<div class="product ${m.stock === 0 ? 'out' : ''}">
          <h4>${esc(m.name)}</h4>
          <div class="meta">${esc(m.form)} · қалдық ${m.stock}${inCart ? ` · себетте ${inCart}` : ''}</div>
          <div>${m.prescription_required ? '<span class="badge rx">Рецептпен</span>' : ''} ${daysUntil(m.expiry_date) <= 90 ? expiryBadge(m.expiry_date) : ''}</div>
          <div class="row"><span class="price">${money(m.price)}</span>
            <button class="btn btn-accent btn-sm" type="button" data-add="${m.medicine_id}" ${left <= 0 ? 'disabled' : ''}>${m.stock === 0 ? 'Қоймада жоқ' : ICON.plus + ' Қосу'}</button></div>
        </div>`;
      }).join('') || '<div class="empty" style="grid-column:1/-1">Дәрі табылмады</div>';
    },
    renderCart() {
      const s = ui.sell;
      ui.cart = ui.cart.filter((c) => DB.byId('medicines', c.medicine_id));
      const lines = ui.cart.map((c) => ({ ...c, m: DB.byId('medicines', c.medicine_id) }));
      const total = lines.reduce((sum, l) => sum + l.quantity * l.m.price, 0);
      const discount = DB.fnDiscount(total);
      const needsRx = lines.some((l) => l.m.prescription_required);
      if (s.customer && !DB.byId('customers', Number(s.customer))) s.customer = '';
      const fab = $('#cartFab');
      fab.hidden = !lines.length;
      fab.innerHTML = `<span>${ICON.cart} Себет · ${lines.reduce((n, l) => n + l.quantity, 0)} дана</span><span>${money(total - discount)}</span>`;
      const nextHint = total < 3000 ? `Тағы ${money(3000 - total)} — 3% жеңілдік` : total < 5000 ? `Тағы ${money(5000 - total)} — 7% жеңілдік` : 'Ең үлкен жеңілдік қолданылды';
      $('#cart').innerHTML = `
        <div class="card-head"><div><h2>Себет</h2><p>${lines.length ? `${lines.length} позиция` : 'Каталогтан дәрі қосыңыз'}</p></div>
          ${lines.length ? '<button class="btn btn-ghost btn-sm" type="button" id="cartClear">Тазалау</button>' : ''}</div>
        ${lines.length ? `<ul class="cart-lines">${lines.map((l) => `
          <li>
            <div><div class="nm">${esc(l.m.name)}</div><div class="sub">${money(l.m.price)} × ${l.quantity} = <b>${money(l.m.price * l.quantity)}</b></div></div>
            <button class="icon-btn danger" type="button" data-rm="${l.medicine_id}" aria-label="Алып тастау">${ICON.del}</button>
            <div class="stepper">
              <button type="button" data-dec="${l.medicine_id}" aria-label="Азайту">−</button>
              <input type="number" min="1" max="${l.m.stock}" value="${l.quantity}" data-qty-in="${l.medicine_id}" aria-label="Саны">
              <button type="button" data-inc="${l.medicine_id}" aria-label="Көбейту">+</button>
            </div>
            <span class="sub" style="align-self:center;text-align:right">қоймада ${l.m.stock}</span>
          </li>`).join('')}</ul>` : `<div class="empty">${ICON.cart}<br>Себет бос</div>`}
        <div class="cart-form">
          <label class="field"><span>Клиент</span>
            <select class="select" id="posCustomer">
              <option value="">Аноним (тіркелмеген)</option>
              ${DB.get('customers').map((c) => `<option value="${c.customer_id}" ${String(c.customer_id) === String(s.customer) ? 'selected' : ''}>${esc(c.full_name)} · ${esc(c.phone || '')}</option>`).join('')}
            </select></label>
          <div class="field"><span>Төлем тәсілі</span>
            <div class="seg">
              <label><input type="radio" name="pay" value="card" ${s.payment === 'card' ? 'checked' : ''}><span>Карта</span></label>
              <label><input type="radio" name="pay" value="cash" ${s.payment === 'cash' ? 'checked' : ''}><span>Қолма-қол</span></label>
            </div></div>
          ${needsRx ? `<label class="check"><input type="checkbox" id="posRx" ${s.rx ? 'checked' : ''}><span>Себетте рецептпен берілетін дәрі бар. Клиент рецепт көрсетті.</span></label>` : ''}
        </div>
        <div class="totals">
          <div class="line"><span>Сома</span><span>${money(total)}</span></div>
          <div class="line"><span>Жеңілдік (fn_discount)</span><span>− ${money(discount)}</span></div>
          <div class="line big"><span>Төлеуге</span><span>${money(total - discount)}</span></div>
          <div class="note">${lines.length ? nextHint : '3 000 ₸-ден 3%, 5 000 ₸-ден 7% жеңілдік'}</div>
          <button class="btn btn-primary btn-block" type="button" id="cartPay" ${lines.length ? '' : 'disabled'}>Сатуды растау</button>
        </div>`;
    },
    checkout() {
      const s = ui.sell;
      const alertsBefore = DB.get('stock_alerts').length;
      try {
        const saleId = DB.sell({
          customer_id: s.customer ? Number(s.customer) : null,
          payment_method: s.payment,
          items: ui.cart.map((c) => ({ medicine_id: c.medicine_id, quantity: c.quantity })),
          hasPrescription: s.rx
        });
        ui.cart = []; s.rx = false;
        toast(`Сатылды · Чек №${saleId} · COMMIT`);
        DB.get('stock_alerts').slice(alertsBefore).forEach((a) => toast(a.message, 'warn'));
        updateBadge();
        this.refresh();
        openReceipt(saleId);
      } catch (e) { fail(e); this.refresh(); }
    }
  };

  // ---------------------------------------------------------------- Сатылымдар
  pages.sales = {
    eyebrow: 'sales · sp_sale_report', title: 'Сатылымдар',
    mount(view) {
      const f = ui.sales;
      const firstSale = DB.get('sales').map((s) => s.sale_date.slice(0, 10)).sort()[0] || todayIso();
      if (!f.from) f.from = firstSale;
      if (!f.to) f.to = todayIso();
      view.innerHTML = `
        <div class="card">
          <div class="toolbar">
            <label class="field" style="grid-auto-flow:column;align-items:center;gap:8px"><span>Кезең</span><input class="input" type="date" id="sFrom" value="${f.from}"></label>
            <span>—</span>
            <input class="input" type="date" id="sTo" value="${f.to}">
            <button class="btn btn-ghost btn-sm" type="button" data-range="month">Осы ай</button>
            <button class="btn btn-ghost btn-sm" type="button" data-range="prev">Өткен ай</button>
            <button class="btn btn-ghost btn-sm" type="button" data-range="all">Барлығы</button>
            <select class="select" id="sPay"><option value="all">Төлем: бәрі</option><option value="card" ${f.pay === 'card' ? 'selected' : ''}>Карта</option><option value="cash" ${f.pay === 'cash' ? 'selected' : ''}>Қолма-қол</option></select>
            <label class="search">${ICON.search}<input class="input" id="sQ" placeholder="Клиент немесе чек №" value="${esc(f.q)}"></label>
            <span class="spacer"></span>
            <button class="btn btn-ghost" type="button" id="sCsv">${ICON.down} CSV</button>
            <a class="btn btn-primary" href="#/sell">${ICON.plus} Жаңа сату</a>
          </div>
          <div id="salesBody"></div>
        </div>`;
      $('#sFrom').addEventListener('change', (e) => { f.from = e.target.value; this.refresh(); });
      $('#sTo').addEventListener('change', (e) => { f.to = e.target.value; this.refresh(); });
      $('#sPay').addEventListener('change', (e) => { f.pay = e.target.value; this.refresh(); });
      $('#sQ').addEventListener('input', (e) => { f.q = e.target.value; this.refresh(); });
      view.addEventListener('click', (e) => {
        const r = e.target.closest('[data-range]');
        if (!r) return;
        const d = new Date();
        if (r.dataset.range === 'month') { f.from = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`; f.to = todayIso(); }
        if (r.dataset.range === 'prev') {
          const p = new Date(d.getFullYear(), d.getMonth() - 1, 1); const last = new Date(d.getFullYear(), d.getMonth(), 0);
          f.from = `${p.getFullYear()}-${pad(p.getMonth() + 1)}-01`; f.to = `${last.getFullYear()}-${pad(last.getMonth() + 1)}-${pad(last.getDate())}`;
        }
        if (r.dataset.range === 'all') { f.from = DB.get('sales').map((s) => s.sale_date.slice(0, 10)).sort()[0] || todayIso(); f.to = todayIso(); }
        $('#sFrom').value = f.from; $('#sTo').value = f.to;
        this.refresh();
      });
      $('#sCsv').addEventListener('click', () => {
        downloadCsv(`sales_${f.from}_${f.to}.csv`, ['Чек №', 'Күні', 'Клиент', 'Төлем', 'Сома', 'Жеңілдік', 'Төленді'],
          this.rows().map((r) => [r.sale_id, fmtDateTime(r.sale_date), r.customer, payLabel(r.payment_method), r.total, DB.fnDiscount(r.total), r.total - DB.fnDiscount(r.total)]));
      });
      this.refresh();
    },
    rows() {
      const f = ui.sales;
      const q = f.q.trim().toLowerCase().replace('№', '');
      return DB.saleReport(f.from, f.to).rows
        .filter((r) => (f.pay === 'all' || r.payment_method === f.pay) && (!q || r.customer.toLowerCase().includes(q) || String(r.sale_id) === q))
        .reverse();
    },
    refresh() {
      const rows = this.rows();
      const revenue = rows.reduce((s, r) => s + r.total, 0);
      const disc = rows.reduce((s, r) => s + DB.fnDiscount(r.total), 0);
      $('#salesBody').innerHTML = `
        <div class="summary">
          <div><small>Чектер саны</small><b>${rows.length}</b></div>
          <div><small>Түсім (сома)</small><b>${money(revenue)}</b></div>
          <div><small>Орташа чек</small><b>${money(rows.length ? Math.round(revenue / rows.length) : 0)}</b></div>
          <div><small>Жеңілдіктер</small><b>${money(disc)}</b></div>
        </div>
        ${rows.length ? `<div class="table-wrap"><table>
          <thead><tr><th>Чек</th><th>Күні</th><th>Клиент</th><th class="num">Позиция</th><th>Төлем</th><th class="num">Сома</th><th class="num">Жеңілдік</th><th class="num">Төленді</th><th></th></tr></thead>
          <tbody>${rows.map((r) => {
            const d = DB.fnDiscount(r.total);
            const n = DB.get('sale_items').filter((i) => i.sale_id === r.sale_id).length;
            return `<tr>
              <td class="cell-main">№${r.sale_id}</td>
              <td>${fmtDateTime(r.sale_date)}</td>
              <td>${r.customer_id == null ? '<span class="badge muted">Аноним</span>' : esc(r.customer)}</td>
              <td class="num">${n}</td>
              <td><span class="badge ${r.payment_method === 'card' ? 'card' : 'muted'}">${payLabel(r.payment_method)}</span></td>
              <td class="num">${money(r.total)}</td>
              <td class="num">${d ? '− ' + money(d) : '—'}</td>
              <td class="num cell-main">${money(r.total - d)}</td>
              <td class="actions"><button class="btn btn-ghost btn-sm" type="button" data-receipt="${r.sale_id}">${ICON.receipt} Чек</button></td>
            </tr>`;
          }).join('')}</tbody></table></div>` : '<div class="empty">Бұл кезеңде сатылым жоқ</div>'}`;
    }
  };

  // ---------------------------------------------------------------- Клиенттер
  function openCustomerForm(id) {
    const c = id ? DB.byId('customers', id) : null;
    Modal.open(c ? 'Клиентті өңдеу' : 'Жаңа клиент', `
      <form class="form" id="custForm" novalidate>
        <label class="field"><span>Аты-жөні *</span><input class="input" name="full_name" required maxlength="100" value="${esc(c?.full_name)}"></label>
        <div class="form-row">
          <label class="field"><span>Телефон</span><input class="input" name="phone" maxlength="20" placeholder="+7 7__ ___ ____" value="${esc(c?.phone)}"></label>
          <label class="field"><span>Қала</span><input class="input" name="city" maxlength="50" value="${esc(c?.city)}"></label>
        </div>
        <div class="form-actions"><button class="btn btn-ghost" type="button" data-close>Болдырмау</button><button class="btn btn-primary" type="submit">${c ? 'Сақтау' : 'Қосу'}</button></div>
      </form>`);
    const form = $('#custForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = { full_name: form.full_name.value.trim(), phone: form.phone.value.trim() || null, city: form.city.value.trim() || null };
      if (c) data.customer_id = c.customer_id;
      try { DB.saveCustomer(data); Modal.close(); toast(c ? 'Клиент жаңартылды' : 'Клиент қосылды'); render(); } catch (err) { formError(form, err.message); }
    });
  }

  function openCustomerHistory(id) {
    const c = DB.byId('customers', id);
    const t = DB.customerTotals(id);
    const sales = DB.get('sales').filter((s) => s.customer_id === id).sort((a, b) => b.sale_date.localeCompare(a.sale_date));
    Modal.open(c.full_name, `
      <div class="receipt-head">
        <div><small>Телефон</small><b>${esc(c.phone || '—')}</b></div>
        <div><small>Сатып алу</small><b>${t.purchases}</b></div>
        <div><small>Жалпы шығын</small><b>${money(t.total_spent)}</b></div>
      </div>
      ${sales.length ? `<div class="table-wrap"><table><thead><tr><th>Чек</th><th>Күні</th><th>Дәрілер</th><th class="num">Сома</th><th></th></tr></thead><tbody>
        ${sales.map((s) => `<tr><td class="cell-main">№${s.sale_id}</td><td>${fmtDateTime(s.sale_date)}</td>
          <td class="cell-sub">${DB.get('sale_items').filter((i) => i.sale_id === s.sale_id).map((i) => esc(DB.medicineName(i.medicine_id)) + ' ×' + i.quantity).join(', ')}</td>
          <td class="num">${money(DB.fnSaleTotal(s.sale_id))}</td>
          <td class="actions"><button class="btn btn-ghost btn-sm" type="button" data-receipt="${s.sale_id}">Чек</button></td></tr>`).join('')}
      </tbody></table></div>` : '<div class="empty">Бұл клиент әлі сатып алмаған</div>'}
      <div class="receipt-actions">
        <button class="btn btn-accent" type="button" id="sellToCustomer">${ICON.cart} Осы клиентке сату</button>
        <button class="btn btn-primary" type="button" data-close>Жабу</button>
      </div>`, { wide: true });
    $('#sellToCustomer').addEventListener('click', () => { ui.sell.customer = String(id); Modal.close(); location.hash = '#/sell'; });
  }

  pages.customers = {
    eyebrow: 'customers · v_customer_totals', title: 'Клиенттер',
    mount(view) {
      const f = ui.cust;
      view.innerHTML = `
        <div class="card">
          <div class="toolbar">
            <label class="search">${ICON.search}<input class="input" id="cQ" placeholder="Аты, телефон, қала" value="${esc(f.q)}"></label>
            <select class="select" id="cSort">
              <option value="name">Аты бойынша</option>
              <option value="spent" ${f.sort === 'spent' ? 'selected' : ''}>Шығыны бойынша</option>
              <option value="purchases" ${f.sort === 'purchases' ? 'selected' : ''}>Сатып алу саны бойынша</option>
            </select>
            <span class="spacer"></span>
            <button class="btn btn-ghost" type="button" id="cCsv">${ICON.down} CSV</button>
            <button class="btn btn-primary" type="button" id="cAdd">${ICON.plus} Клиент қосу</button>
          </div>
          <div class="table-wrap" id="custTable"></div>
        </div>`;
      $('#cQ').addEventListener('input', (e) => { f.q = e.target.value; this.refresh(); });
      $('#cSort').addEventListener('change', (e) => { f.sort = e.target.value; this.refresh(); });
      $('#cAdd').addEventListener('click', () => openCustomerForm(null));
      $('#cCsv').addEventListener('click', () => downloadCsv('customers.csv', ['ID', 'Аты-жөні', 'Телефон', 'Қала', 'Сатып алу', 'Жалпы шығын'],
        this.rows().map((c) => [c.customer_id, c.full_name, c.phone, c.city, c.t.purchases, c.t.total_spent])));
      $('#custTable').addEventListener('click', async (e) => {
        const h = e.target.closest('[data-hist]'); if (h) return openCustomerHistory(Number(h.dataset.hist));
        const ed = e.target.closest('[data-edit]'); if (ed) return openCustomerForm(Number(ed.dataset.edit));
        const dl = e.target.closest('[data-del]');
        if (dl) {
          const c = DB.byId('customers', Number(dl.dataset.del));
          if (!(await Modal.confirm(`«${c.full_name}» клиентін жою керек пе?`, { ok: 'Жою', danger: true }))) return;
          try { DB.deleteCustomer(c.customer_id); toast('Клиент жойылды'); render(); } catch (err) { fail(err); }
        }
      });
      this.refresh();
    },
    rows() {
      const f = ui.cust; const q = f.q.trim().toLowerCase();
      return DB.get('customers')
        .filter((c) => !q || [c.full_name, c.phone, c.city].some((v) => String(v || '').toLowerCase().includes(q)))
        .map((c) => ({ ...c, t: DB.customerTotals(c.customer_id) }))
        .sort((a, b) => f.sort === 'spent' ? b.t.total_spent - a.t.total_spent : f.sort === 'purchases' ? b.t.purchases - a.t.purchases : a.full_name.localeCompare(b.full_name, 'kk'));
    },
    refresh() {
      const rows = this.rows();
      const max = Math.max(...rows.map((r) => r.t.total_spent), 1);
      $('#custTable').innerHTML = rows.length ? `<table>
        <thead><tr><th>Клиент</th><th>Телефон</th><th class="num">Сатып алу</th><th>Жалпы шығын</th><th></th></tr></thead>
        <tbody>${rows.map((c) => `<tr>
          <td><div class="cell-main">${esc(c.full_name)}</div><div class="cell-sub">${esc(c.city || '—')}</div></td>
          <td>${esc(c.phone || '—')}</td>
          <td class="num">${c.t.purchases || '<span class="badge muted">әлі жоқ</span>'}</td>
          <td style="min-width:180px"><b class="num">${money(c.t.total_spent)}</b><div class="meter"><i style="width:${(c.t.total_spent / max) * 100}%"></i></div></td>
          <td class="actions">
            <button class="btn btn-ghost btn-sm" type="button" data-hist="${c.customer_id}">Тарихы</button>
            <button class="icon-btn" type="button" data-edit="${c.customer_id}" aria-label="Өңдеу" title="Өңдеу">${ICON.edit}</button>
            <button class="icon-btn danger" type="button" data-del="${c.customer_id}" aria-label="Жою" title="Жою">${ICON.del}</button>
          </td></tr>`).join('')}</tbody></table>` : '<div class="empty">Клиент табылмады</div>';
    }
  };

  // ---------------------------------------------------------------- Жеткізушілер
  function openSupplierForm(id) {
    const s = id ? DB.byId('suppliers', id) : null;
    Modal.open(s ? 'Жеткізушіні өңдеу' : 'Жаңа жеткізуші', `
      <form class="form" id="supForm" novalidate>
        <label class="field"><span>Атауы *</span><input class="input" name="name" required maxlength="100" value="${esc(s?.name)}"></label>
        <div class="form-row">
          <label class="field"><span>Телефон</span><input class="input" name="phone" maxlength="20" value="${esc(s?.phone)}"></label>
          <label class="field"><span>Қала</span><input class="input" name="city" maxlength="50" value="${esc(s?.city)}"></label>
        </div>
        <label class="field"><span>Email</span><input class="input" name="email" type="email" maxlength="100" value="${esc(s?.email)}"></label>
        <div class="form-actions"><button class="btn btn-ghost" type="button" data-close>Болдырмау</button><button class="btn btn-primary" type="submit">${s ? 'Сақтау' : 'Қосу'}</button></div>
      </form>`);
    const form = $('#supForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = form.email.value.trim();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return formError(form, 'Email дұрыс емес');
      const data = { name: form.name.value.trim(), phone: form.phone.value.trim() || null, city: form.city.value.trim() || null, email: email || null };
      if (s) data.supplier_id = s.supplier_id;
      try { DB.saveSupplier(data); Modal.close(); toast(s ? 'Жеткізуші жаңартылды' : 'Жеткізуші қосылды'); render(); } catch (err) { formError(form, err.message); }
    });
  }

  function openSupplierMeds(id) {
    const s = DB.byId('suppliers', id);
    const meds = DB.get('medicines').filter((m) => m.supplier_id === id);
    Modal.open(`${s.name} — дәрілері`, `
      ${meds.length ? `<div class="table-wrap"><table><thead><tr><th>Дәрі</th><th class="num">Баға</th><th class="num">Қалдық</th><th></th></tr></thead><tbody>
        ${meds.map((m) => `<tr><td class="cell-main">${esc(m.name)}<div class="cell-sub">${esc(m.form)}</div></td><td class="num">${money(m.price)}</td>
          <td class="num">${m.stock} ${m.stock < m.min_stock ? '<span class="badge low">Төмен</span>' : ''}</td>
          <td class="actions"><button class="btn btn-ghost btn-sm" type="button" data-restock="${m.medicine_id}">Қабылдау</button></td></tr>`).join('')}
      </tbody></table></div>` : '<div class="empty">Бұл жеткізушінің әзірге дәрісі жоқ</div>'}
      <div class="receipt-actions">
        <button class="btn btn-accent" type="button" id="supAddMed">${ICON.plus} Дәрі қосу</button>
        <button class="btn btn-primary" type="button" data-close>Жабу</button>
      </div>`, { wide: true });
    $('#supAddMed').addEventListener('click', () => openMedicineForm(null, id));
  }

  pages.suppliers = {
    eyebrow: 'suppliers · 1:M medicines', title: 'Жеткізушілер',
    mount(view) {
      view.innerHTML = `
        <div class="card"><div class="toolbar" style="border:0">
          <label class="search">${ICON.search}<input class="input" id="supQ" placeholder="Атауы, қала, email" value="${esc(ui.sup.q)}"></label>
          <span class="spacer"></span>
          <button class="btn btn-ghost" type="button" id="supCsv">${ICON.down} CSV</button>
          <button class="btn btn-primary" type="button" id="supAdd">${ICON.plus} Жеткізуші қосу</button>
        </div></div>
        <div class="supplier-grid" id="supGrid"></div>`;
      $('#supQ').addEventListener('input', (e) => { ui.sup.q = e.target.value; this.refresh(); });
      $('#supAdd').addEventListener('click', () => openSupplierForm(null));
      $('#supCsv').addEventListener('click', () => downloadCsv('suppliers.csv', ['ID', 'Атауы', 'Телефон', 'Қала', 'Email', 'Дәрі саны'],
        this.rows().map((s) => [s.supplier_id, s.name, s.phone, s.city, s.email, DB.get('medicines').filter((m) => m.supplier_id === s.supplier_id).length])));
      $('#supGrid').addEventListener('click', async (e) => {
        const md = e.target.closest('[data-meds]'); if (md) return openSupplierMeds(Number(md.dataset.meds));
        const ed = e.target.closest('[data-edit]'); if (ed) return openSupplierForm(Number(ed.dataset.edit));
        const dl = e.target.closest('[data-del]');
        if (dl) {
          const s = DB.byId('suppliers', Number(dl.dataset.del));
          if (!(await Modal.confirm(`«${s.name}» жеткізушісін жою керек пе?`, { ok: 'Жою', danger: true }))) return;
          try { DB.deleteSupplier(s.supplier_id); toast('Жеткізуші жойылды'); render(); } catch (err) { fail(err); }
        }
      });
      this.refresh();
    },
    rows() {
      const q = ui.sup.q.trim().toLowerCase();
      return DB.get('suppliers').filter((s) => !q || [s.name, s.city, s.email, s.phone].some((v) => String(v || '').toLowerCase().includes(q)));
    },
    refresh() {
      const rows = this.rows();
      $('#supGrid').innerHTML = rows.map((s) => {
        const meds = DB.get('medicines').filter((m) => m.supplier_id === s.supplier_id);
        const value = meds.reduce((sum, m) => sum + m.price * m.stock, 0);
        const low = meds.filter((m) => m.stock < m.min_stock).length;
        return `<div class="card supplier">
          <div style="display:flex;justify-content:space-between;gap:10px;align-items:start"><h3>${esc(s.name)}</h3><span class="badge">${esc(s.city || '—')}</span></div>
          <div class="contacts">
            <span>${ICON.phone}${esc(s.phone || '—')}</span>
            <span>${ICON.mail}${s.email ? `<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>` : '—'}</span>
          </div>
          <div class="stats">
            <span class="badge ${meds.length ? '' : 'muted'}">${meds.length} дәрі</span>
            <span class="badge muted">Қойма құны ${money(value)}</span>
            ${low ? `<span class="badge low">${low} төмен</span>` : ''}
          </div>
          <div class="foot">
            <button class="btn btn-accent btn-sm" type="button" data-meds="${s.supplier_id}">Дәрілері</button>
            <span class="spacer" style="flex:1"></span>
            <button class="icon-btn" type="button" data-edit="${s.supplier_id}" aria-label="Өңдеу" title="Өңдеу">${ICON.edit}</button>
            <button class="icon-btn danger" type="button" data-del="${s.supplier_id}" aria-label="Жою" title="Жою">${ICON.del}</button>
          </div>
        </div>`;
      }).join('') || '<div class="card empty" style="grid-column:1/-1">Жеткізуші табылмады</div>';
    }
  };

  // ---------------------------------------------------------------- Журналдар
  pages.journals = {
    eyebrow: 'stock_alerts · audit_log · триггерлер', title: 'Журналдар',
    mount(view) {
      const tab = ui.journal;
      const alerts = [...DB.get('stock_alerts')].reverse();
      const logs = [...DB.get('audit_log')].reverse();
      view.innerHTML = `
        <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center">
          <div class="tabs">
            <button type="button" data-tab="alerts" class="${tab === 'alerts' ? 'active' : ''}">Қалдық ескертулері (${alerts.length})</button>
            <button type="button" data-tab="audit" class="${tab === 'audit' ? 'active' : ''}">Аудит (${logs.length})</button>
          </div>
          <button class="btn btn-danger btn-sm" type="button" id="jClear" ${(tab === 'alerts' ? alerts : logs).length ? '' : 'disabled'}>${ICON.del} Журналды тазалау</button>
        </div>
        <div class="card">
          <div class="card-head"><div>
            <h2>${tab === 'alerts' ? 'Қалдық минимумнан төмен түскенде' : 'Өзгерістер журналы'}</h2>
            <p>${tab === 'alerts' ? 'trg_medicines_after_update: stock &lt; min_stock болған сәтте жазылады' : 'Баға өзгерісі (trg_medicines_after_update) және чек жолын қайтару (trg_sale_items_after_delete)'}</p>
          </div></div>
          <div class="table-wrap">${tab === 'alerts' ? this.alerts(alerts) : this.audit(logs)}</div>
        </div>`;
      view.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { ui.journal = b.dataset.tab; render(); }));
      $('#jClear').addEventListener('click', async () => {
        const table = tab === 'alerts' ? 'stock_alerts' : 'audit_log';
        if (!(await Modal.confirm(`${table} кестесіндегі барлық жазба жойылады.`, { ok: 'Тазалау', danger: true }))) return;
        try { DB.clearJournal(table); toast('Журнал тазаланды'); render(); } catch (e) { fail(e); }
      });
    },
    alerts(rows) {
      if (!rows.length) return '<div class="empty">Ескерту жоқ. Дәріні сатып, қалдығын минимумнан төмен түсіріп көріңіз — триггер осында жазады.</div>';
      return `<table><thead><tr><th>Уақыты</th><th>Дәрі</th><th class="num">Қалдық / мин.</th><th>Хабарлама</th><th class="num">Қазір</th><th></th></tr></thead><tbody>
        ${rows.map((a) => { const m = DB.byId('medicines', a.medicine_id); return `<tr>
          <td>${fmtDateTime(a.created_at)}</td><td class="cell-main">${esc(m ? m.name : '—')}</td>
          <td class="num">${a.stock_left} / ${a.min_stock}</td><td class="cell-sub">${esc(a.message)}</td>
          <td class="num">${m ? `${m.stock} ${m.stock < m.min_stock ? '<span class="badge low">төмен</span>' : '<span class="badge">ok</span>'}` : '—'}</td>
          <td class="actions">${m ? `<button class="btn btn-ghost btn-sm" type="button" data-restock="${m.medicine_id}">Қабылдау</button>` : ''}</td></tr>`; }).join('')}
      </tbody></table>`;
    },
    audit(rows) {
      if (!rows.length) return '<div class="empty">Жазба жоқ. Дәрі бағасын өзгертіңіз немесе чектен позицияны қайтарыңыз.</div>';
      return `<table><thead><tr><th>Уақыты</th><th>Кесте</th><th>Әрекет</th><th class="num">ID</th><th>Ескі мән</th><th>Жаңа мән</th><th>Кім</th></tr></thead><tbody>
        ${rows.map((l) => `<tr><td>${fmtDateTime(l.changed_at)}</td><td><code>${esc(l.table_name)}</code></td>
          <td><span class="badge ${l.action === 'DELETE' ? 'low' : 'warn'}">${esc(l.action)}</span></td><td class="num">${l.record_id}</td>
          <td class="cell-sub">${esc(l.old_value ?? '—')}</td><td>${esc(l.new_value ?? '—')}</td><td class="cell-sub">${esc(l.changed_by)}</td></tr>`).join('')}
      </tbody></table>`;
    }
  };

  // ================================================================ маршрутизатор
  const ROUTES = { '': 'dashboard', medicines: 'medicines', sell: 'sell', sales: 'sales', customers: 'customers', suppliers: 'suppliers', journals: 'journals' };
  function currentRoute() { return ROUTES[location.hash.replace(/^#\/?/, '').split('?')[0]] || 'dashboard'; }

  function updateBadge() {
    const active = new Set(DB.get('stock_alerts').map((a) => a.medicine_id).filter((id) => { const m = DB.byId('medicines', id); return m && m.stock < m.min_stock; }));
    const b = $('#alertBadge');
    b.hidden = !active.size; b.textContent = active.size;
  }

  function render() {
    const name = currentRoute();
    const page = pages[name];
    document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.route === name));
    $('#pageEyebrow').textContent = page.eyebrow;
    $('#pageTitle').textContent = page.title;
    document.title = `${page.title} — Дәріхана`;
    const old = $('#view');
    const view = old.cloneNode(false);            // ескі тыңдаушыларды тазалау
    old.replaceWith(view);
    page.mount(view);
    updateBadge();
  }

  // Беттер арасында ортақ батырмалар (чек, қабылдау)
  document.addEventListener('click', (e) => {
    const r = e.target.closest('[data-receipt]'); if (r) { openReceipt(Number(r.dataset.receipt)); return; }
    const s = e.target.closest('[data-restock]'); if (s) { openRestock(Number(s.dataset.restock)); }
  });

  $('#resetBtn').addEventListener('click', async () => {
    if (!(await Modal.confirm('Барлық өзгеріс өшіріліп, pharmacy_db бастапқы деректері (00_create_db.sql) қайта жүктеледі.', { ok: 'Қалпына келтіру', danger: true }))) return;
    DB.reset(); ui.cart = []; ui.sales.from = ''; ui.sales.to = '';
    toast('Деректер бастапқы күйге қайтарылды');
    render();
  });

  // ================================================================ іске қосу
  DB.init();
  const d = new Date();
  $('#todayLabel').textContent = `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${DAYS[d.getDay()]}`;
  window.addEventListener('hashchange', () => { Modal.close(); render(); window.scrollTo(0, 0); });
  render();
})();
