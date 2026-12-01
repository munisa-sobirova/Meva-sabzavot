window.AgroCharts = {
  // 1. Grouped Bar Chart (Xarid va Sotuv taqqoslanishi / Kunlik savdo)
  barCompare(items, keyA, keyB, labelA, labelB, colorA = '#0f766e', colorB = '#f59e0b') {
    if (!items || !items.length) return '<div class="empty-state">Ma\'lumot yo\'q</div>';
    const maxVal = Math.max(1, ...items.map(i => Math.max(Number(i[keyA] || 0), Number(i[keyB] || 0))));
    const w = 520, h = 210, padL = 48, padB = 28, padT = 16;
    const chartW = w - padL - 12, chartH = h - padB - padT;
    const step = chartW / items.length;
    const barW = Math.min(20, step * 0.34);

    let bars = '';
    items.forEach((it, idx) => {
      const cx = padL + idx * step + step / 2;
      const vA = Number(it[keyA] || 0);
      const vB = Number(it[keyB] || 0);
      const hA = (vA / maxVal) * chartH;
      const hB = (vB / maxVal) * chartH;
      bars += `
        <g>
          <rect x="${cx - barW - 2}" y="${padT + chartH - hA}" width="${barW}" height="${Math.max(2, hA)}" rx="3" fill="${colorA}">
            <title>${it.label}: ${labelA} — ${AgroApp.fmtMoney(vA)}</title>
          </rect>
          <rect x="${cx + 2}" y="${padT + chartH - hB}" width="${barW}" height="${Math.max(2, hB)}" rx="3" fill="${colorB}">
            <title>${it.label}: ${labelB} — ${AgroApp.fmtMoney(vB)}</title>
          </rect>
          <text x="${cx}" y="${h - 8}" text-anchor="middle" font-size="11" fill="#64748b">${AgroApp.esc(it.label)}</text>
        </g>`;
    });

    let grid = '';
    for (let g = 0; g <= 3; g++) {
      const y = padT + (chartH * g) / 3;
      const val = Math.round(maxVal * (1 - g / 3) / 1000000 * 10) / 10;
      grid += `<line x1="${padL}" y1="${y}" x2="${w - 8}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="3 3" />`;
      grid += `<text x="${padL - 6}" y="${y + 4}" text-anchor="end" font-size="10" fill="#94a3b8">${val}M</text>`;
    }

    return `
      <div>
        <div class="flex mb-3" style="font-size:12px; gap:16px;">
          <span><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${colorA}"></span> ${labelA}</span>
          <span><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${colorB}"></span> ${labelB}</span>
        </div>
        <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;">${grid}${bars}</svg>
      </div>`;
  },

  // 2. Smooth Area Line Chart (Kunlik / Oylik savdo grafigi)
  areaLine(items, valueKey, color = '#16a34a') {
    if (!items || !items.length) return '<div class="empty-state">Ma\'lumot yo\'q</div>';
    const maxVal = Math.max(1, ...items.map(i => Number(i[valueKey] || 0)));
    const w = 520, h = 210, padL = 48, padB = 28, padT = 18;
    const chartW = w - padL - 16, chartH = h - padB - padT;
    const step = items.length > 1 ? chartW / (items.length - 1) : chartW;

    const pts = items.map((it, idx) => {
      const x = padL + (items.length > 1 ? idx * step : chartW / 2);
      const y = padT + chartH - (Number(it[valueKey] || 0) / maxVal) * chartH;
      return { x, y, it };
    });

    const poly = pts.map(p => `${p.x},${p.y}`).join(' ');
    const area = `${pts[0].x},${padT + chartH} ${poly} ${pts[pts.length - 1].x},${padT + chartH}`;

    let grid = '';
    for (let g = 0; g <= 3; g++) {
      const y = padT + (chartH * g) / 3;
      const val = Math.round(maxVal * (1 - g / 3) / 1000000 * 10) / 10;
      grid += `<line x1="${padL}" y1="${y}" x2="${w - 8}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="3 3" />`;
      grid += `<text x="${padL - 6}" y="${y + 4}" text-anchor="end" font-size="10" fill="#94a3b8">${val}M</text>`;
    }

    const dots = pts.map(p => `
      <circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#fff" stroke="${color}" stroke-width="2.5">
        <title>${p.it.label}: ${AgroApp.fmtMoney(p.it[valueKey])}</title>
      </circle>
      <text x="${p.x}" y="${h - 8}" text-anchor="middle" font-size="11" fill="#64748b">${AgroApp.esc(p.it.label)}</text>
    `).join('');

    return `
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;">
        ${grid}
        <polygon points="${area}" fill="${color}" fill-opacity="0.14" />
        <polyline points="${poly}" fill="none" stroke="${color}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
        ${dots}
      </svg>`;
  },

  // 3. Horizontal Ranking Bars (Eng ko'p sotilgan / Foyda bo'yicha)
  horizontalBars(items, valueKey, color = '#0f766e', unitSuffix = " so'm") {
    if (!items || !items.length) return '<div class="empty-state">Ma\'lumot yo\'q</div>';
    const maxVal = Math.max(1, ...items.map(i => Number(i[valueKey] || 0)));
    return `<div style="display:flex;flex-direction:column;gap:10px;">` + items.map(it => {
      const val = Number(it[valueKey] || 0);
      const pct = Math.max(3, Math.round((val / maxVal) * 100));
      return `
        <div>
          <div class="between" style="font-size:12.5px;margin-bottom:4px;">
            <span><strong>${AgroApp.esc(it.image_url || '')} ${AgroApp.esc(it.name)}</strong></span>
            <span class="num"><strong>${AgroApp.fmtNum(val)}${unitSuffix}</strong></span>
          </div>
          <div style="height:8px;background:#e2e8f0;border-radius:999px;overflow:hidden;">
            <div style="width:${pct}%;height:100%;background:${color};border-radius:999px;"></div>
          </div>
        </div>`;
    }).join('') + `</div>`;
  },

  // 4. Donut Chart (Ombor qoldiqlari taqsimoti)
  donut(items) {
    if (!items || !items.length) return '<div class="empty-state">Ma\'lumot yo\'q</div>';
    const total = items.reduce((acc, i) => acc + Number(i.qty || 0), 0);
    if (total <= 0) return '<div class="empty-state">Ombor bo\'sh</div>';
    const palette = ['#0f766e', '#2563eb', '#f59e0b', '#16a34a', '#8b5cf6'];
    let offset = 0;
    const r = 56, c = 2 * Math.PI * r;
    const arcs = items.map((it, idx) => {
      const val = Number(it.qty || 0);
      const frac = val / total;
      const dash = frac * c;
      const seg = `<circle cx="75" cy="75" r="${r}" fill="transparent" stroke="${palette[idx % palette.length]}" stroke-width="22" stroke-dasharray="${dash} ${c - dash}" stroke-dashoffset="${-offset}" />`;
      offset += dash;
      return seg;
    }).join('');

    const legend = items.map((it, idx) => `
      <div class="between" style="font-size:12.5px;padding:4px 0;">
        <span class="flex" style="gap:8px;">
          <span style="width:10px;height:10px;border-radius:3px;background:${palette[idx % palette.length]};display:inline-block;"></span>
          <span>${AgroApp.esc(it.name)}</span>
        </span>
        <strong>${AgroApp.fmtNum(it.qty)} kg</strong>
      </div>`).join('');

    return `
      <div class="flex" style="gap:20px;flex-wrap:wrap;">
        <svg width="150" height="150" viewBox="0 0 150 150" style="transform:rotate(-90deg);flex-shrink:0;">
          ${arcs}
        </svg>
        <div style="flex:1;min-width:180px;">
          <div class="muted" style="font-size:12px;margin-bottom:6px;">Jami: <strong>${AgroApp.fmtNum(total)} kg</strong></div>
          ${legend}
        </div>
      </div>`;
  }
};
