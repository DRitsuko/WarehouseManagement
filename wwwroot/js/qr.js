// ==================== QR.JS ====================
// QR code generation, scanning, and modal functions

// Ensure QR modal DOM elements exist and load QR libraries
async function ensureQrModalExists() {
    let injected = false;

    if (!document.getElementById('product-qr-modal') || !document.getElementById('scan-qr-modal')) {
        const modalHtml = `
        <!-- Product QR Modal (injected) -->
        <div id="product-qr-modal" class="modal">
            <div class="modal-content">
                <span class="close" onclick="closeModal()">&times;</span>
                <h3>QR код товара</h3>
                <div id="qrcode" style="text-align:center; margin: 10px;"></div>
                <div style="text-align:center; margin-top:10px;">
                    <button id="download-qr-btn">Скачать QR</button>
                </div>
            </div>
        </div>
        <!-- Scan QR Modal (injected) -->
        <div id="scan-qr-modal" class="modal">
            <div class="modal-content">
                <span class="close" onclick="closeModal()">&times;</span>
                <h3>Сканирование QR кода</h3>
                <div id="qr-reader" style="width:100%;"></div>
                <div id="qr-scan-result" style="margin-top:10px; text-align:center;"></div>
                <div style="text-align:center; margin-top:10px;">
                    <button id="stop-qr-btn">Остановить сканирование</button>
                </div>
            </div>
        </div>`;

        document.body.insertAdjacentHTML('beforeend', modalHtml);
        injected = true;
    }

    // Load qrcodejs
    if (typeof QRCode === 'undefined') {
        await new Promise(resolve => {
            const s = document.createElement('script');
            s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
            s.onload = () => resolve(true);
            s.onerror = () => resolve(false);
            document.head.appendChild(s);
        });
    }

    // Load html5-qrcode
    if (typeof Html5Qrcode === 'undefined') {
        await new Promise(resolve => {
            const s = document.createElement('script');
            s.src = 'https://unpkg.com/html5-qrcode@2.3.8/minified/html5-qrcode.min.js';
            s.onload = () => resolve(true);
            s.onerror = () => resolve(false);
            document.head.appendChild(s);
        });
    }

    return injected;
}

// Generate QR data URL
async function generateQrDataUrl(content, size = 250) {
    if (window.QRCode && typeof window.QRCode.toDataURL === 'function') {
        return new Promise((resolve, reject) => {
            try {
                QRCode.toDataURL(content, { width: size }, (err, url) => {
                    if (err) return reject(err);
                    resolve(url);
                });
            } catch (e) {
                reject(e);
            }
        });
    }

    if (!window.QRCode) {
        await new Promise((resolve) => {
            const s = document.createElement('script');
            s.src = 'https://cdn.jsdelivr.net/npm/qrcode@1.5.1/build/qrcode.min.js';
            s.onload = () => resolve(true);
            s.onerror = () => resolve(false);
            document.head.appendChild(s);
        });
    }

    if (window.QRCode && typeof window.QRCode.toDataURL === 'function') {
        return new Promise((resolve, reject) => {
            try {
                QRCode.toDataURL(content, { width: size }, (err, url) => {
                    if (err) return reject(err);
                    resolve(url);
                });
            } catch (e) {
                reject(e);
            }
        });
    }

    // Fallback to remote API
    const apiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(content)}`;
    const resp = await fetch(apiUrl);
    if (!resp.ok) throw new Error('QR API error');
    const blob = await resp.blob();
    return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

// Open product QR modal and display QR code
async function openProductQR(productId) {
    try {
        await ensureQrModalExists();
        const response = await fetch(`/api/products/${productId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!response.ok) {
            alert('Ошибка загрузки товара');
            return;
        }
        const product = await response.json();
        const modal = document.getElementById('product-qr-modal');
        const qrDiv = document.getElementById('qrcode');
        if (!modal || !qrDiv) {
            alert('QR modal или контейнер QR не найдены. Обновите страницу.');
            return;
        }
        qrDiv.innerHTML = '';

        const content = product.article || String(product.id);

        function setImgFromDataUrl(dataUrl) {
            if (!qrDiv) return;
            qrDiv.innerHTML = '';
            const img = document.createElement('img');
            img.src = dataUrl;
            img.alt = `QR ${product.article || product.id}`;
            qrDiv.appendChild(img);
        }

        function fallbackToApi() {
            const apiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(content)}`;
            qrDiv.innerHTML = `<img src="${apiUrl}" alt="QR">`;
        }

        let generated = false;
        if (typeof QRCode === 'function') {
            try {
                new QRCode(qrDiv, { text: content, width: 250, height: 250 });
                generated = true;
            } catch (e) {
                console.warn('qrcodejs generation failed', e);
            }
        }

        if (!generated) {
            if (window.QRCode && typeof window.QRCode.toDataURL === 'function') {
                try {
                    QRCode.toDataURL(content, { width: 250 }, (err, url) => {
                        if (!err && url) setImgFromDataUrl(url);
                        else fallbackToApi();
                    });
                    generated = true;
                } catch (e) {
                    console.warn('qrcode.toDataURL failed', e);
                }
            } else {
                await new Promise((resolve) => {
                    const s = document.createElement('script');
                    s.src = 'https://cdn.jsdelivr.net/npm/qrcode@1.5.1/build/qrcode.min.js';
                    s.onload = () => resolve(true);
                    s.onerror = () => resolve(false);
                    document.head.appendChild(s);
                });

                if (window.QRCode && typeof window.QRCode.toDataURL === 'function') {
                    try {
                        QRCode.toDataURL(content, { width: 250 }, (err, url) => {
                            if (!err && url) setImgFromDataUrl(url);
                            else fallbackToApi();
                        });
                        generated = true;
                    } catch (e) {
                        console.warn('dynamic qrcode.toDataURL failed', e);
                    }
                }
            }
        }

        if (!generated) {
            fallbackToApi();
        }

        // Setup download button
        const downloadBtn = document.getElementById('download-qr-btn');
        if (downloadBtn) {
            downloadBtn.onclick = () => {
                const img = qrDiv.querySelector('img');
                if (img && img.src) {
                    const a = document.createElement('a');
                    a.href = img.src;
                    a.download = `${product.article || 'product'}_${product.id}.png`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    return;
                }
                const canvas = qrDiv.querySelector('canvas');
                if (canvas) {
                    const url = canvas.toDataURL('image/png');
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${product.article || 'product'}_${product.id}.png`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                }
            };
        }

        modal.style.display = 'block';
    } catch (error) {
        console.error('Error generating QR:', error);
        alert('Ошибка при генерации QR');
    }
}

// Open and start QR scanner modal
async function openScanQRModal() {
    await ensureQrModalExists();
    const modal = document.getElementById('scan-qr-modal');
    const result = document.getElementById('qr-scan-result');
    if (!modal || !result) {
        alert('QR модаль или контейнер результата не найдены. Обновите страницу.');
        return;
    }
    result.textContent = '';
    modal.style.display = 'block';
    startQrScanner();
}

// Start QR code scanner
function startQrScanner() {
    const qrRegionId = 'qr-reader';
    const resultDiv = document.getElementById('qr-scan-result');

    if (currentQrScanner) {
        currentQrScanner.stop().then(() => { 
            currentQrScanner = null; 
            document.getElementById('qr-scan-result').textContent = ''; 
        }).catch(() => {});
    }

    Html5Qrcode.getCameras().then(cameras => {
        if (cameras && cameras.length) {
            const cameraId = cameras[0].id;
            currentQrScanner = new Html5Qrcode(qrRegionId);
            currentQrScanner.start(cameraId, { fps: 10, qrbox: 250 }, qrCodeMessage => {
                resultDiv.textContent = `Результат: ${qrCodeMessage}`;
                
                if (qrCodeMessage.startsWith('product:')) {
                    const id = parseInt(qrCodeMessage.split(':')[1]);
                    if (!isNaN(id)) {
                        currentQrScanner.stop().then(() => { 
                            currentQrScanner = null; 
                            document.getElementById('scan-qr-modal').style.display = 'none'; 
                            openProductModal(id); 
                        }).catch(err => console.warn(err));
                    }
                } else {
                    fetch('/api/products', { headers: { 'Authorization': `Bearer ${token}` } })
                        .then(r => r.json())
                        .then(products => {
                            const matched = products.find(p => `${p.article}` === qrCodeMessage);
                            if (matched) {
                                currentQrScanner.stop().then(() => { 
                                    currentQrScanner = null; 
                                    document.getElementById('scan-qr-modal').style.display = 'none'; 
                                    openProductModal(matched.id); 
                                }).catch(err => console.warn(err));
                            }
                        }).catch(err => console.warn('Error fetching products for QR match', err));
                }
            }, errorMessage => {
                // ignore scan errors
            }).catch(err => {
                console.error('Unable to start QR scanner', err);
                resultDiv.textContent = 'Ошибка доступа к камере';
            });

            document.getElementById('stop-qr-btn').onclick = () => {
                if (currentQrScanner) {
                    currentQrScanner.stop().then(() => { 
                        currentQrScanner = null; 
                        resultDiv.textContent = ''; 
                        document.getElementById('scan-qr-modal').style.display = 'none'; 
                    }).catch(err => console.warn(err));
                } else {
                    document.getElementById('scan-qr-modal').style.display = 'none';
                }
            };
        } else {
            document.getElementById('qr-scan-result').textContent = 'Камера не найдена';
        }
    }).catch(err => {
        console.error('Error enumerating cameras', err);
        document.getElementById('qr-scan-result').textContent = 'Ошибка доступа к камере';
    });
}
