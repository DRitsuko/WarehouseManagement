// ==================== REPORTS.JS ====================
// Reporting functions (ABC, Movement, Turnover)

// Generate ABC report
async function generateAbcReport() {
    try {
        const response = await fetch('/api/reports/abc', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await response.json();

        const content = document.getElementById('report-content');
        content.innerHTML = `
            <h3>ABC-анализ</h3>
            <table>
                <thead>
                    <tr>
                        <th>Артикул</th>
                        <th>Название</th>
                        <th>Оборот</th>
                        <th>Накопительный %</th>
                        <th>Категория</th>
                    </tr>
                </thead>
                <tbody>
                    ${data.map(item => `
                        <tr>
                            <td>${item.article}</td>
                            <td>${item.name}</td>
                            <td>${item.turnover.toFixed(2)}</td>
                            <td>${item.cumulativePercentage.toFixed(2)}%</td>
                            <td>${item.category}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        document.getElementById('export-buttons').style.display = 'block';
        window.currentReportData = data;
        window.currentReportType = 'abc';
    } catch (error) {
        console.error('Error generating ABC report:', error);
    }
}

// Generate movement report
async function generateMovementReport() {
    const defaultFrom = new Date(Date.now() - 30*24*60*60*1000).toISOString().split('T')[0];
    const defaultTo = new Date().toISOString().split('T')[0];

    const content = document.getElementById('report-content');
    content.innerHTML = `
        <h3>Движение товаров</h3>
        <div class="report-controls">
            <label>От: <input type="date" id="movement-from" value="${defaultFrom}"></label>
            <label>До: <input type="date" id="movement-to" value="${defaultTo}"></label>
            <label>Товар: <select id="movement-product"><option value="all">Все товары</option></select></label>
            <button id="movement-refresh">Обновить</button>
            <button id="movement-trend-btn" disabled>Показать тренд по товару</button>
        </div>
        <div style="margin-top:16px;">
            <canvas id="movementReportChart" style="width:100%;height:350px"></canvas>
        </div>
        <div style="margin-top:12px;">
            <canvas id="movementTrendChart" style="width:100%;height:250px"></canvas>
        </div>
        <div id="movement-table" style="margin-top:16px;"></div>
    `;

    document.getElementById('movement-refresh').addEventListener('click', async () => {
        const from = document.getElementById('movement-from').value;
        const to = document.getElementById('movement-to').value;
        await refreshMovementReport(from, to);
    });

    document.getElementById('movement-trend-btn').addEventListener('click', async () => {
        const productId = document.getElementById('movement-product').value;
        const from = document.getElementById('movement-from').value;
        const to = document.getElementById('movement-to').value;
        if (!productId || productId === 'all') return;
        await renderProductTrend(productId, from, to);
    });

    await loadProductsForReports();
    await refreshMovementReport(defaultFrom, defaultTo);
}

// Load product list for report filters
async function loadProductsForReports() {
    try {
        const response = await fetch('/api/products', { headers: { 'Authorization': `Bearer ${token}` } });
        if (!response.ok) return;
        const products = await response.json();
        const sel = document.getElementById('movement-product');
        sel.innerHTML = '<option value="all">Все товары</option>' + products.map(p => `<option value="${p.id}">${p.article} - ${p.name}</option>`).join('');
        sel.addEventListener('change', () => {
            document.getElementById('movement-trend-btn').disabled = sel.value === 'all';
        });
    } catch (error) {
        console.error('Error loading products for reports:', error);
    }
}

// Refresh movement report data and chart
async function refreshMovementReport(from, to) {
    try {
        const response = await fetch(`/api/reports/movement?from=${from}&to=${to}`, { headers: { 'Authorization': `Bearer ${token}` } });
        if (!response.ok) { console.error('API error', response.status); return; }
        const data = await response.json();
        renderMovementBarChart(data);
        renderMovementTable(data, from, to);
        document.getElementById('export-buttons').style.display = 'block';
        window.currentReportData = data;
        window.currentReportType = 'movement';
    } catch (error) {
        console.error('Error refreshing movement report:', error);
    }
}

// Render movement report table
function renderMovementTable(data, from, to) {
    const table = document.getElementById('movement-table');
    table.innerHTML = `
        <h4>Таблица (итоги: ${from} — ${to})</h4>
        <table>
            <thead>
                <tr><th>Артикул</th><th>Название</th><th>Приход</th><th>Расход</th><th>Чистое движение</th></tr>
            </thead>
            <tbody>
                ${data.map(item => `
                    <tr>
                        <td>${item.article}</td>
                        <td>${item.name}</td>
                        <td>${item.incoming}</td>
                        <td>${item.outgoing}</td>
                        <td>${item.netMovement}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

// Render movement bar chart
function renderMovementBarChart(data) {
    const canvas = document.getElementById('movementReportChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const labels = data.map(d => d.article);
    const incoming = data.map(d => d.incoming);
    const outgoing = data.map(d => d.outgoing);

    if (window.movementReportChart && typeof window.movementReportChart.destroy === 'function') {
        window.movementReportChart.destroy();
    }

    window.movementReportChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                { label: 'Приход', data: incoming, backgroundColor: 'rgba(75,192,192,0.6)', borderColor: 'rgba(75,192,192,1)', borderWidth: 1 },
                { label: 'Расход', data: outgoing, backgroundColor: 'rgba(255,99,132,0.6)', borderColor: 'rgba(255,99,132,1)', borderWidth: 1 }
            ]
        },
        options: {
            responsive: true,
            scales: {
                x: { stacked: false, ticks: { maxRotation: 45, minRotation: 0 } },
                y: { beginAtZero: true }
            },
            plugins: { legend: { display: true } }
        }
    });
}

// Render product trend chart
async function renderProductTrend(productId, from, to) {
    try {
        const response = await fetch(`/api/reports/movement/product/${productId}?from=${from}&to=${to}`, { headers: { 'Authorization': `Bearer ${token}` } });
        if (!response.ok) { console.error('API error', response.status); return; }
        const data = await response.json();
        const canvas = document.getElementById('movementTrendChart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const labels = data.map(d => new Date(d.date).toLocaleDateString());
        const incoming = data.map(d => d.incoming);
        const outgoing = data.map(d => d.outgoing);

        if (window.movementTrendChart && typeof window.movementTrendChart.destroy === 'function') {
            window.movementTrendChart.destroy();
        }

        window.movementTrendChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels,
                datasets: [
                    { label: 'Приход', data: incoming, fill: false, borderColor: 'rgba(75,192,192,1)', backgroundColor: 'rgba(75,192,192,0.4)' },
                    { label: 'Расход', data: outgoing, fill: false, borderColor: 'rgba(255,99,132,1)', backgroundColor: 'rgba(255,99,132,0.4)' }
                ]
            },
            options: { responsive: true, scales: { y: { beginAtZero: true } }, plugins: { legend: { display: true } } }
        });
    } catch (error) {
        console.error('Error rendering product trend:', error);
    }
}

// Generate turnover report
async function generateTurnoverReport() {
    try {
        const response = await fetch('/api/reports/turnover', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await response.json();

        const content = document.getElementById('report-content');
        content.innerHTML = `
            <h3>Оборотно-сальдовая ведомость</h3>
            <table>
                <thead>
                    <tr>
                        <th>Артикул</th>
                        <th>Название</th>
                        <th>Начальный остаток</th>
                        <th>Приход</th>
                        <th>Расход</th>
                        <th>Конечный остаток</th>
                    </tr>
                </thead>
                <tbody>
                    ${data.map(item => `
                        <tr>
                            <td>${item.article}</td>
                            <td>${item.name}</td>
                            <td>${item.openingStock}</td>
                            <td>${item.incoming}</td>
                            <td>${item.outgoing}</td>
                            <td>${item.closingStock}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        document.getElementById('export-buttons').style.display = 'block';
        window.currentReportData = data;
        window.currentReportType = 'turnover';
    } catch (error) {
        console.error('Error generating turnover report:', error);
    }
}

// Export report to CSV
function exportToCSV() {
    if (!window.currentReportData || !window.currentReportType) return;

    function esc(v) {
        if (v === null || v === undefined) return '';
        const s = String(v);
        return '"' + s.replace(/"/g, '""') + '"';
    }

    let csvRows = [];

    if (window.currentReportType === 'movement') {
        csvRows.push(['Артикул','Название','Приход','Расход','Чистое движение']);
        window.currentReportData.forEach(item => {
            csvRows.push([item.article, item.name, item.incoming, item.outgoing, item.netMovement]);
        });
    } else if (window.currentReportType === 'abc') {
        csvRows.push(['Артикул','Название','Оборот','Накопительный %','Категория']);
        window.currentReportData.forEach(item => {
            csvRows.push([item.article, item.name, item.turnover, item.cumulativePercentage, item.category]);
        });
    } else if (window.currentReportType === 'turnover') {
        csvRows.push(['Артикул','Название','Начальный остаток','Приход','Расход','Конечный остаток']);
        window.currentReportData.forEach(item => {
            csvRows.push([item.article, item.name, item.openingStock, item.incoming, item.outgoing, item.closingStock]);
        });
    } else {
        alert('Неведомый тип отчета для экспорта');
        return;
    }

    const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.map(r => r.map(esc).join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `report_${window.currentReportType}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
