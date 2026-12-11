// Деректер қабаты: pharmacy_db кестелері браузердің localStorage-інде сақталады.
// SQL-дағы процедуралар, функциялар мен триггерлердің логикасы осында JS-ке көшірілген.
(function () {
  const KEY = 'darikhana_db_v1';
  const USER = 'web_admin@darikhana';
  const TABLE_IDS = {
    suppliers: 'supplier_id', medicines: 'medicine_id', customers: 'customer_id',
    sales: 'sale_id', sale_items: 'item_id', stock_alerts: 'alert_id', audit_log: 'log_id'
  };

  class DbError extends Error {}

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const nowIso = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  };

  let state;

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { state = JSON.parse(raw); return; }
    } catch (e) { /* бүлінген немесе қолжетімсіз — бастапқы деректер */ }
    state = clone(window.SEED);
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* жеке режимде сақталмауы мүмкін */ }
  }
  function nextId(table) {
    const id = TABLE_IDS[table];
    return state[table].reduce((m, r) => Math.max(m, r[id]), 0) + 1;
  }
  const byId = (table, value) => state[table].find((r) => r[TABLE_IDS[table]] === value);

  // ---------------------------------------------------------------- ТРАНЗАКЦИЯ
  // START TRANSACTION ... COMMIT / ROLLBACK: қате болса, күй толық қайтарылады
  function transaction(fn) {
    const snapshot = clone(state);
    try {
      const result = fn();
      save();                       // COMMIT
      return result;
    } catch (e) {
      state = snapshot;             // ROLLBACK
      throw e;
    }
  }

  // ---------------------------------------------------------------- ТРИГГЕРЛЕР
  function audit(table_name, action, record_id, old_value, new_value) {
    state.audit_log.push({
      log_id: nextId('audit_log'), table_name, action, record_id,
      old_value: old_value == null ? null : String(old_value),
      new_value: new_value == null ? null : String(new_value),
      changed_by: USER, changed_at: nowIso()
    });
  }

  // trg_medicines_after_update
  function afterMedicineUpdate(OLD, NEW) {
    if (NEW.stock < NEW.min_stock && OLD.stock >= OLD.min_stock) {
      state.stock_alerts.push({
        alert_id: nextId('stock_alerts'), medicine_id: NEW.medicine_id,
        stock_left: NEW.stock, min_stock: NEW.min_stock,
        message: `«${NEW.name}» қалдығы ${NEW.stock} дана — минимумнан (${NEW.min_stock}) төмен. Тапсырыс беру керек!`,
        created_at: nowIso()
      });
    }
    if (Number(OLD.price) !== Number(NEW.price)) {
      audit('medicines', 'UPDATE', OLD.medicine_id, OLD.price.toFixed(2), Number(NEW.price).toFixed(2));
    }
  }

  // UPDATE medicines ... (триггермен бірге)
  function updateMedicineRow(id, patch) {
    const row = byId('medicines', id);
    if (!row) throw new DbError('Мұндай дәрі жоқ');
    const OLD = { ...row };
    Object.assign(row, patch);
    afterMedicineUpdate(OLD, row);
    return row;
  }

  // trg_sale_items_before_insert
  function insertSaleItem(item) {
    if (!(item.quantity > 0)) throw new DbError('Дәрі саны оң сан болуы керек');
    const med = byId('medicines', item.medicine_id);
    if (!med) throw new DbError('Мұндай дәрі жоқ');
    if (item.quantity > med.stock) throw new DbError(`Қоймада дәрі жеткіліксіз: «${med.name}» (қалдық ${med.stock})`);
    if (item.price == null || item.price === 0) item.price = med.price;
    const row = { item_id: nextId('sale_items'), ...item };
    state.sale_items.push(row);
    return row;
  }

  // trg_sale_items_after_delete: дәрі қоймаға қайтарылады + аудит
  function deleteSaleItemRow(itemId) {
    const idx = state.sale_items.findIndex((r) => r.item_id === itemId);
    if (idx < 0) throw new DbError('Чек жолы табылмады');
    const OLD = state.sale_items[idx];
    state.sale_items.splice(idx, 1);
    const med = byId('medicines', OLD.medicine_id);
    if (med) updateMedicineRow(med.medicine_id, { stock: med.stock + OLD.quantity });
    audit('sale_items', 'DELETE', OLD.item_id,
      `sale_id=${OLD.sale_id}, medicine_id=${OLD.medicine_id}, quantity=${OLD.quantity}, price=${Number(OLD.price).toFixed(2)}`, null);
  }

  // ---------------------------------------------------------------- ФУНКЦИЯЛАР
  // fn_sale_total
  const fnSaleTotal = (saleId) => state.sale_items
    .filter((i) => i.sale_id === saleId)
    .reduce((s, i) => s + i.quantity * i.price, 0);

  // fn_discount: 5000 ₸-ден — 7%, 3000 ₸-ден — 3%
  const fnDiscount = (total) => {
    if (total >= 5000) return Math.round(total * 0.07 * 100) / 100;
    if (total >= 3000) return Math.round(total * 0.03 * 100) / 100;
    return 0;
  };

  // ---------------------------------------------------------------- API
  const DB = {
    DbError,
    init() { load(); },
    reset() { state = clone(window.SEED); save(); },
    get: (table) => state[table],
    byId,
    fnSaleTotal,
    fnDiscount,

    supplierName(id) { const s = byId('suppliers', id); return s ? s.name : '—'; },
    customerName(id) { const c = id == null ? null : byId('customers', id); return c ? c.full_name : 'Аноним'; },
    medicineName(id) { const m = byId('medicines', id); return m ? m.name : '—'; },

    // v_sale_receipt
    receipt(saleId) {
      const sale = byId('sales', saleId);
      if (!sale) return null;
      const lines = state.sale_items.filter((i) => i.sale_id === saleId).map((i) => ({
        ...i, medicine: DB.medicineName(i.medicine_id), line_total: i.quantity * i.price
      }));
      const total = fnSaleTotal(saleId);
      const discount = fnDiscount(total);
      return { sale, customer: DB.customerName(sale.customer_id), lines, total, discount, to_pay: total - discount };
    },

    // v_customer_totals (+ әлі сатып алмағандар үшін 0)
    customerTotals(customerId) {
      const sales = state.sales.filter((s) => s.customer_id === customerId);
      return { purchases: sales.length, total_spent: sales.reduce((s, x) => s + fnSaleTotal(x.sale_id), 0) };
    },

    // sp_sale_report(date_from, date_to)
    saleReport(from, to) {
      const rows = state.sales
        .filter((s) => { const d = s.sale_date.slice(0, 10); return (!from || d >= from) && (!to || d <= to); })
        .sort((a, b) => a.sale_date.localeCompare(b.sale_date))
        .map((s) => ({ ...s, customer: DB.customerName(s.customer_id), total: fnSaleTotal(s.sale_id) }));
      return { rows, sales_count: rows.length, revenue: rows.reduce((s, r) => s + r.total, 0) };
    },

    // sp_sell_medicine (кеңейтілген): бір чекте бірнеше дәрі, бәрі бір транзакцияда
    sell({ customer_id, payment_method, items, hasPrescription }) {
      return transaction(() => {
        if (!items.length) throw new DbError('Себет бос');
        if (!['cash', 'card'].includes(payment_method)) throw new DbError('Төлем тәсілі: cash немесе card');
        const needsRx = items.some((it) => byId('medicines', it.medicine_id)?.prescription_required);
        if (needsRx && !hasPrescription) throw new DbError('Себетте рецептпен берілетін дәрі бар — рецептті растаңыз');
        const sale = { sale_id: nextId('sales'), customer_id: customer_id ?? null, sale_date: nowIso(), payment_method };
        state.sales.push(sale);
        for (const it of items) {
          const med = byId('medicines', it.medicine_id);
          insertSaleItem({ sale_id: sale.sale_id, medicine_id: it.medicine_id, quantity: it.quantity, price: med ? med.price : 0 });
          // UPDATE medicines SET stock = stock - qty WHERE ... AND stock >= qty
          updateMedicineRow(med.medicine_id, { stock: med.stock - it.quantity });
        }
        return sale.sale_id;
      });
    },

    // Чек жолын қайтару (DELETE FROM sale_items → триггер қалдықты қалпына келтіреді)
    returnItem(itemId) {
      return transaction(() => {
        const item = state.sale_items.find((i) => i.item_id === itemId);
        if (!item) throw new DbError('Чек жолы табылмады');
        deleteSaleItemRow(itemId);
        // Чекте жол қалмаса — бос чек те жойылады
        if (!state.sale_items.some((i) => i.sale_id === item.sale_id)) {
          state.sales = state.sales.filter((s) => s.sale_id !== item.sale_id);
          return { saleDeleted: true };
        }
        return { saleDeleted: false };
      });
    },

    // Чекті толық жою: алдымен барлық жолдар (триггер), сосын sales жолы
    deleteSale(saleId) {
      return transaction(() => {
        state.sale_items.filter((i) => i.sale_id === saleId).map((i) => i.item_id).forEach(deleteSaleItemRow);
        state.sales = state.sales.filter((s) => s.sale_id !== saleId);
      });
    },

    // sp_restock
    restock(medicineId, qty) {
      return transaction(() => {
        qty = Number(qty);
        if (!Number.isInteger(qty) || qty <= 0) throw new DbError('Саны оң бүтін сан болуы керек');
        const med = byId('medicines', medicineId);
        if (!med) throw new DbError('Мұндай дәрі жоқ');
        updateMedicineRow(medicineId, { stock: med.stock + qty });
      });
    },

    // sp_restock_low: stock < min_stock*2 болса, min_stock*3-ке дейін толтырады
    restockLow() {
      return transaction(() => {
        const list = state.medicines.filter((m) => m.stock < m.min_stock * 2);
        list.forEach((m) => updateMedicineRow(m.medicine_id, { stock: m.min_stock * 3 }));
        return list.map((m) => m.name);
      });
    },

    // ---- medicines CRUD
    saveMedicine(data) {
      return transaction(() => {
        if (!data.name) throw new DbError('Дәрі атауы міндетті');
        if (!data.form) throw new DbError('Түрі міндетті');
        if (!(data.price > 0)) throw new DbError('Баға 0-ден үлкен болуы керек (CHECK price > 0)');
        if (!(data.stock >= 0)) throw new DbError('Қалдық теріс болмауы керек (CHECK stock >= 0)');
        if (!(data.min_stock >= 0)) throw new DbError('Минимум теріс болмауы керек');
        if (!data.expiry_date) throw new DbError('Жарамдылық мерзімі міндетті');
        if (data.supplier_id != null && !byId('suppliers', data.supplier_id)) throw new DbError('Жеткізуші табылмады');
        if (data.medicine_id) { updateMedicineRow(data.medicine_id, data); return data.medicine_id; }
        const row = { ...data, medicine_id: nextId('medicines') };
        state.medicines.push(row);
        return row.medicine_id;
      });
    },
    deleteMedicine(id) {
      return transaction(() => {
        if (state.sale_items.some((i) => i.medicine_id === id)) throw new DbError('Бұл дәрі чектерде бар — жоюға болмайды (FOREIGN KEY sale_items)');
        state.stock_alerts = state.stock_alerts.filter((a) => a.medicine_id !== id);
        state.medicines = state.medicines.filter((m) => m.medicine_id !== id);
      });
    },

    // ---- customers CRUD
    saveCustomer(data) {
      return transaction(() => {
        if (!data.full_name) throw new DbError('Аты-жөні міндетті');
        if (data.phone && state.customers.some((c) => c.phone === data.phone && c.customer_id !== data.customer_id)) {
          throw new DbError('Бұл телефон нөмірі бар клиент тіркелген (UNIQUE phone)');
        }
        if (data.customer_id) { Object.assign(byId('customers', data.customer_id), data); return data.customer_id; }
        const row = { ...data, customer_id: nextId('customers') };
        state.customers.push(row);
        return row.customer_id;
      });
    },
    deleteCustomer(id) {
      return transaction(() => {
        if (state.sales.some((s) => s.customer_id === id)) throw new DbError('Клиенттің сатылымдары бар — жоюға болмайды (FOREIGN KEY sales)');
        state.customers = state.customers.filter((c) => c.customer_id !== id);
      });
    },

    // ---- suppliers CRUD
    saveSupplier(data) {
      return transaction(() => {
        if (!data.name) throw new DbError('Атауы міндетті');
        if (data.email && state.suppliers.some((s) => s.email === data.email && s.supplier_id !== data.supplier_id)) {
          throw new DbError('Бұл email бар жеткізуші тіркелген (UNIQUE email)');
        }
        if (data.supplier_id) { Object.assign(byId('suppliers', data.supplier_id), data); return data.supplier_id; }
        const row = { ...data, supplier_id: nextId('suppliers') };
        state.suppliers.push(row);
        return row.supplier_id;
      });
    },
    deleteSupplier(id) {
      return transaction(() => {
        if (state.medicines.some((m) => m.supplier_id === id)) throw new DbError('Жеткізушінің дәрілері бар — жоюға болмайды (FOREIGN KEY medicines)');
        state.suppliers = state.suppliers.filter((s) => s.supplier_id !== id);
      });
    },

    clearJournal(table) {
      return transaction(() => { state[table] = []; });
    }
  };

  window.DB = DB;
})();
