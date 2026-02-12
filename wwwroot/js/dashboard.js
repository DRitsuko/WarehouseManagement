// ==================== DASHBOARD.JS ====================
// Dashboard and movement chart functions

// Load dashboard data
async function loadDashboard() {
    // Load top 10 low stock alerts
    try {
        const response = await fetch('/api/products?lowStock=true', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const products = await response.json();
        const top10LowStock = products.slice(0, 10);
        const lowStockList = document.getElementById('low-stock-list');
        lowStockList.innerHTML = top10LowStock.map(p =>
            `<p><strong>${p.article}</strong> ${p.name}: ${p.currentStock} ${p.unit} (мин: ${p.minStock})</p>`
        ).join('');
    } catch (error) {
        console.error('Error loading low stock:', error);
    }

    // Load weekly movement chart
    loadMovementChart();
}

// Load and render movement chart
async function loadMovementChart() {
    const from = new Date();
    from.setDate(from.getDate() - 7);
    const to = new Date();

    try {
        const canvas = document.getElementById('movementChart');
        if (!canvas) {
            console.warn('Canvas not found, retrying...');
            setTimeout(loadMovementChart, 200);
            return;
        }

        canvas.width = 800;
        canvas.height = 350;

        const response = await fetch(`/api/reports/movement?from=${from.toISOString().split('T')[0]}&to=${to.toISOString().split('T')[0]}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) {
            console.error('API error:', response.status);
            return;
        }
        
        const data = await response.json();
        console.log('Movement chart data:', data);

        if (!data || data.length === 0) {
            console.warn('No data for chart');
            return;
        }

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            console.error('Cannot get canvas context');
            return;
        }

        // Destroy existing chart
        if (window.movementChart && typeof window.movementChart.destroy === 'function') {
            window.movementChart.destroy();
        }

        // Create new chart
        window.movementChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: data.map(item => item.article),
                datasets: [
                    {
                        label: 'Приход',
                        data: data.map(item => item.incoming),
                        backgroundColor: 'rgba(75, 192, 192, 0.6)',
                        borderColor: 'rgba(75, 192, 192, 1)',
                        borderWidth: 1
                    },
                    {
                        label: 'Расход',
                        data: data.map(item => item.outgoing),
                        backgroundColor: 'rgba(255, 99, 132, 0.6)',
                        borderColor: 'rgba(255, 99, 132, 1)',
                        borderWidth: 1
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });
        
        console.log('✓ Chart rendered successfully');
    } catch (error) {
        console.error('Error loading movement chart:', error);
    }
}
