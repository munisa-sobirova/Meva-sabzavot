window.AgroExport = {
  downloadExcel(title, rows) {
    if (!rows || !rows.length) {
      AgroApp.toast("Yuklab olish uchun ma'lumot mavjud emas.", true);
      return;
    }
    const headers = Object.keys(rows[0]);
    const ths = headers.map(h => `<th style="background:#0f766e;color:#fff;padding:6px 10px;border:1px solid #cbd5e1;">${AgroApp.esc(h.toUpperCase())}</th>`).join('');
    const trs = rows.map(r => '<tr>' + headers.map(h => `<td style="padding:5px 10px;border:1px solid #cbd5e1;">${AgroApp.esc(r[h])}</td>`).join('') + '</tr>').join('');

    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="UTF-8" /></head>
      <body>
        <h3>${AgroApp.esc(title)} (${new Date().toLocaleDateString('uz-UZ')})</h3>
        <table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>
      </body></html>`;

    const blob = new Blob(['\ufeff' + html], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = title.toLowerCase().replace(/[^a-z0-9]+/gi, '_') + '_' + new Date().toISOString().slice(0, 10) + '.xls';
    a.click();
    AgroApp.toast('Excel fayli yuklab olindi.');
  },

  printReportPdf(title, rows) {
    if (!rows || !rows.length) {
      AgroApp.toast("Chop etish uchun ma'lumot mavjud emas.", true);
      return;
    }
    const headers = Object.keys(rows[0]);
    const ths = headers.map(h => `<th style="border:1px solid #94a3b8;padding:6px 8px;background:#f1f5f9;text-align:left;">${AgroApp.esc(h.toUpperCase())}</th>`).join('');
    const trs = rows.map(r => '<tr>' + headers.map(h => `<td style="border:1px solid #cbd5e1;padding:6px 8px;">${AgroApp.esc(r[h])}</td>`).join('') + '</tr>').join('');

    const root = document.getElementById('print-root');
    root.innerHTML = `
      <div style="font-family:Segoe UI, sans-serif;">
        <h2 style="margin:0 0 4px;">AgroBaza — ${AgroApp.esc(title)}</h2>
        <p style="margin:0 0 14px;color:#475569;font-size:12px;">Sana: ${new Date().toLocaleString('uz-UZ')} | Yozuvlar soni: ${rows.length}</p>
        <table style="width:100%;border-collapse:collapse;font-size:12px;">
          <thead><tr>${ths}</tr></thead>
          <tbody>${trs}</tbody>
        </table>
      </div>`;
    window.print();
  },

  printReceipt(receipt) {
    const s = receipt.sale;
    const rows = receipt.items.map(it => `
      <tr>
        <td>${AgroApp.esc(it.product_name)}</td>
        <td style="text-align:right;">${AgroApp.fmtNum(it.quantity)} kg</td>
        <td style="text-align:right;">${AgroApp.fmtNum(it.sale_price)}</td>
        <td style="text-align:right;">${AgroApp.fmtNum(it.line_total)}</td>
      </tr>`).join('');

    const html = `
      <div class="receipt-box">
        <div style="text-align:center;border-bottom:1px dashed #94a3b8;padding-bottom:8px;margin-bottom:8px;">
          <strong style="font-size:16px;">AGROBAZA SAVDO MARKAZI</strong><br/>
          <span>Meva-sabzavot savdo va ombor tizimi</span><br/>
          <span>Chek: <strong>${AgroApp.esc(s.doc_number)}</strong></span>
        </div>
        <div style="font-size:12px;margin-bottom:8px;">
          <div>Sana: ${AgroApp.esc(s.sale_date)}</div>
          <div>Ombor: ${AgroApp.esc(receipt.warehouse_name)}</div>
          <div>Mijoz: ${AgroApp.esc(receipt.customer_name)}</div>
          <div>To'lov: ${AgroApp.esc(s.payment_type)}</div>
        </div>
        <table style="width:100%;font-size:12px;border-collapse:collapse;">
          <thead><tr><th style="text-align:left;">Mahsulot</th><th style="text-align:right;">Miqdor</th><th style="text-align:right;">Narx</th><th style="text-align:right;">Jami</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div style="border-top:1px dashed #94a3b8;margin-top:8px;padding-top:8px;font-size:13px;">
          <div class="between"><span>Jami:</span><strong>${AgroApp.fmtMoney(s.subtotal)}</strong></div>
          <div class="between"><span>Chegirma:</span><span>${AgroApp.fmtMoney(s.discount)}</span></div>
          <div class="between" style="font-size:15px;"><strong>TO'LOVGA:</strong><strong>${AgroApp.fmtMoney(s.total_amount)}</strong></div>
          <div class="between"><span>To'landi:</span><span>${AgroApp.fmtMoney(s.paid_amount)}</span></div>
          ${s.debt_amount > 0 ? `<div class="between" style="color:#dc2626;"><span>Qarz (Nasiya):</span><strong>${AgroApp.fmtMoney(s.debt_amount)}</strong></div>` : ''}
        </div>
        <div style="text-align:center;margin-top:12px;font-size:12px;">Xaridingiz uchun rahmat!</div>
      </div>`;

    document.getElementById('print-root').innerHTML = html;
    AgroApp.openModal('Savdo cheki — ' + s.doc_number, html, `<button class="btn btn-primary" onclick="window.print()">🖨️ Chop etish (PDF)</button><button class="btn btn-secondary" onclick="AgroApp.closeModal()">Yopish</button>`);
  }
};
