// ==================== LABELS.JS ====================
// Label printing functionality using PDF and QR codes

// Print a single label as PDF
async function printLabel(productId, qtyArg) {
    try {
        const qty = typeof qtyArg === 'number' && qtyArg > 0 ? qtyArg : Math.max(1, parseInt(prompt('Количество этикеток', '1') || '1'));

        const productResp = await fetch(`/api/products/${productId}`, { headers: { 'Authorization': `Bearer ${token}` } });
        if (!productResp.ok) { alert('Ошибка загрузки товара'); return; }
        const product = await productResp.json();

        // Fetch recent operation
        let lastOp = null;
        try {
            const opsResp = await fetch(`/api/operations?productId=${productId}&limit=1`, { headers: { 'Authorization': `Bearer ${token}` } });
            if (opsResp.ok) {
                const ops = await opsResp.json();
                if (ops && ops.length) lastOp = ops[0];
            }
        } catch (e) { }

        // Ensure jsPDF
        await ensurePdfLibExists();
        if (!(window.jspdf && window.jspdf.jsPDF)) { alert('PDF library not available'); return; }
        const { jsPDF } = window.jspdf;

        // Ensure html2canvas
        await ensureHtml2Canvas();
        if (typeof html2canvas === 'undefined') { alert('Canvas library not available'); return; }

        // Standard label dimensions: 100mm width x 150mm height (portrait)
        const labelW = 100; // mm
        const labelH = 150; // mm
        const mmToPx = 3.7795275591;
        const pxW = Math.round(labelW * mmToPx);
        const pxH = Math.round(labelH * mmToPx);
        const padding = Math.round(3 * mmToPx);
        const spacing = Math.round(2 * mmToPx);

        let doc = null;
        for (let i = 0; i < qty; i++) {
            const container = document.createElement('div');
            container.style.width = pxW + 'px';
            container.style.height = pxH + 'px';
            container.style.background = '#fff';
            container.style.boxSizing = 'border-box';
            container.style.padding = padding + 'px';
            container.style.fontFamily = 'Arial, sans-serif';
            container.style.fontSize = '10px';
            container.style.lineHeight = '1.2';
            container.style.color = '#000';
            container.style.display = 'flex';
            container.style.flexDirection = 'column';
            container.style.overflow = 'hidden';

            // Text section (top part)
            const textDiv = document.createElement('div');
            textDiv.style.flex = '1';
            textDiv.style.fontSize = '10px';
            textDiv.style.marginBottom = spacing + 'px';

            const fmtPrice = v => {
                const n = Number(v);
                return Number.isFinite(n) ? n.toFixed(2) : '';
            };

            const lines = [];
            lines.push(`<div style="margin-bottom:2px;"><strong>Артикул:</strong> ${escapeHtml(product.article || '')}</div>`);
            lines.push(`<div style="margin-bottom:2px;"><strong>Товар:</strong> ${escapeHtml(product.name || '')}</div>`);
            lines.push(`<div style="margin-bottom:2px;"><strong>Категория:</strong> ${escapeHtml(product.category || '')}</div>`);
            lines.push(`<div style="margin-bottom:2px;"><strong>Закуп:</strong> ${fmtPrice(product.purchasePrice)} руб</div>`);
            lines.push(`<div style="margin-bottom:2px;"><strong>Розница:</strong> ${fmtPrice(product.retailPrice)} руб</div>`);
            
            if (product.currentStock != null && product.minStock != null && product.currentStock < product.minStock) {
                lines.push(`<div style="margin-bottom:2px; color:#c00;"><strong>Остаток: ${product.currentStock}</strong> (мин: ${product.minStock})</div>`);
            }

            if (lastOp && lastOp.documentNumber) {
                lines.push(`<div style="margin-top:2px; font-size:9px;"><strong>Опер.:</strong> ${escapeHtml(lastOp.documentNumber)}</div>`);
            }

            textDiv.innerHTML = lines.join('');
            container.appendChild(textDiv);

            // QR Code section (bottom center)
            const qrContainerDiv = document.createElement('div');
            qrContainerDiv.style.display = 'flex';
            qrContainerDiv.style.justifyContent = 'center';
            qrContainerDiv.style.alignItems = 'center';
            qrContainerDiv.style.width = '100%';
            qrContainerDiv.style.height = Math.round(35 * mmToPx) + 'px';
            qrContainerDiv.style.flexShrink = '0';

            // Add QR code
            try {
                const qrData = await generateQrDataUrl(`product:${product.id}`, 600);
                const qrImg = document.createElement('img');
                qrImg.src = qrData;
                qrImg.style.width = Math.round(30 * mmToPx) + 'px';
                qrImg.style.height = Math.round(30 * mmToPx) + 'px';
                qrImg.style.objectFit = 'contain';
                qrContainerDiv.appendChild(qrImg);
            } catch (e) {
                console.warn('QR generation failed', e);
            }

            container.appendChild(qrContainerDiv);

            // Render to canvas
            document.body.appendChild(container);
            const canvas = await html2canvas(container, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false });
            const dataUrl = canvas.toDataURL('image/png');
            document.body.removeChild(container);

            if (i === 0) {
                doc = new jsPDF({ unit: 'mm', format: [labelW, labelH], orientation: 'portrait' });
            } else {
                doc.addPage([labelW, labelH], 'portrait');
            }

            doc.addImage(dataUrl, 'PNG', 0, 0, labelW, labelH);
        }

        const filename = `label_${product.article || product.id}.pdf`;
        doc.save(filename);
    } catch (error) {
        console.error('Error printing label:', error);
        alert('Ошибка при печати этикетки');
    }
}
