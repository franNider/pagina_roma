document.addEventListener('DOMContentLoaded', () => {
    
    const SHEET_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRSR4A9NvVXZpgcqT6BApTYI_JWnVfVqgwXo9ElxGtJ0KIuwSEYfbvvi33vYxZ3TkaeTgQEWjcNYb4p/pub?output=csv';
    
    const tabsContainer = document.getElementById('days-tabs');
    const slotsContainer = document.getElementById('slots-container');
    const openHours = ['13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00', '23:00'];
    
    let bookingDataMatrix = {}; 

    /* =========================================
       1. Menú Móvil y Animaciones
    ========================================= */
    const hamburger = document.querySelector('.hamburger');
    const navLinks = document.querySelector('.nav-links');

    if (hamburger) {
        hamburger.addEventListener('click', () => {
            navLinks.classList.toggle('active');
            const icon = hamburger.querySelector('i');
            icon.classList.toggle('fa-bars');
            icon.classList.toggle('fa-xmark');
        });
    }

    document.querySelectorAll('.nav-links a').forEach(link => {
        link.addEventListener('click', () => {
            navLinks.classList.remove('active');
            const icon = hamburger.querySelector('i');
            if (icon) icon.classList.replace('fa-xmark', 'fa-bars');
        });
    });

    const observer = new IntersectionObserver(entries => {
        entries.forEach(e => { if(e.isIntersecting) e.target.classList.add('visible'); });
    }, { threshold: 0.15 });
    document.querySelectorAll('.fade-in').forEach(el => observer.observe(el));

    /* =========================================
       2. Lógica de Fechas
    ========================================= */
    function getNext7Days() {
        const days = [];
        const today = new Date();
        for (let i = 0; i < 7; i++) {
            const nextDay = new Date(today);
            nextDay.setDate(today.getDate() + i);
            days.push(nextDay);
        }
        return days;
    }

    function formatDateUI(dateObj) {
        const daysES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
        return `${daysES[dateObj.getDay()]} ${dateObj.getDate()}/${dateObj.getMonth() + 1}`;
    }

    /* =========================================
       3. Lector Inteligente del CSV (Rotativo)
    ========================================= */
    async function loadData() {
        try {
            const response = await fetch(`${SHEET_URL}&t=${Date.now()}`);
            if (!response.ok) throw new Error("Error en la conexión con Google.");
            
            const rawText = await response.text();
            const cleanText = rawText.trim().replace(/^\uFEFF/, '');
            const rows = cleanText.split(/\r?\n/);

            if (rows.length < 3) throw new Error("CSV vacío o mal cargado");

            const sep = rows[0].includes(';') ? ';' : ',';
            
            const headers = rows[0].split(sep).map(c => c.replace(/"/g, '').trim().toLowerCase());
            
            const dynamicColMap = {};
            const nombresDias = { 
                'lunes': 1, 'martes': 2, 'miércoles': 3, 'miercoles': 3, 
                'jueves': 4, 'viernes': 5, 'sábado': 6, 'sabado': 6, 'domingo': 0 
            };

            headers.forEach((colText, index) => {
                if (nombresDias[colText] !== undefined) {
                    dynamicColMap[nombresDias[colText]] = [index, index + 1];
                }
            });

            // Leemos los datos (horarios) saltando los encabezados (filas 0 y 1)
            for (let i = 2; i < rows.length; i++) {
                const cols = rows[i].split(sep).map(c => c.replace(/"/g, '').trim());
                if (cols.length < 3 || !cols[0].includes(':')) continue;

                const hora = cols[0];
                bookingDataMatrix[hora] = {};

                Object.keys(dynamicColMap).forEach(dayNum => {
                    const indices = dynamicColMap[dayNum];
                    bookingDataMatrix[hora][dayNum] = {
                        c1: cols[indices[0]] || 'Disponible',
                        c2: cols[indices[1]] || 'Disponible'
                    };
                });
            }

            initTabs();

        } catch (err) {
            console.error("Error leyendo Sheets:", err);
            slotsContainer.innerHTML = `<div style="text-align: center; color: red; padding: 20px;">
                Error al cargar los turnos.<br><small>${err.message}</small>
            </div>`;
        }
    }

    /* =========================================
       4. Renderizado (Diseño de Pestañas)
    ========================================= */
    function initTabs() {
        const next7Days = getNext7Days();
        if (!tabsContainer) return;
        tabsContainer.innerHTML = ''; 

        next7Days.forEach((dateObj, index) => {
            const btn = document.createElement('button');
            btn.textContent = index === 0 ? "Hoy" : formatDateUI(dateObj);
            if (index === 0) btn.classList.add('active');
            
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.turnos-tabs button').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                renderSlotsForDay(dateObj.getDay());
            });
            tabsContainer.appendChild(btn);
        });

        renderSlotsForDay(next7Days[0].getDay());
    }

    function renderSlotsForDay(jsDayIndex) {
        if (!slotsContainer) return;
        slotsContainer.innerHTML = ''; 
        
        const grid = document.createElement('div');
        grid.className = 'turnos-grid';

        grid.innerHTML = `
            <div class="grid-header">Hora</div>
            <div class="grid-header">Cancha 1</div>
            <div class="grid-header">Cancha 2</div>
        `;
        
        openHours.forEach(hour => {
            const rowData = bookingDataMatrix[hour] || {};
            const dayData = rowData[jsDayIndex] || { c1: 'Disponible', c2: 'Disponible' };
            
            const getStatusClass = (statusTxt) => {
                const txt = statusTxt.toLowerCase();
                if (txt.includes('fijo')) return 'fijo';
                if (txt.includes('ocupado')) return 'ocupado';
                return 'disponible';
            };

            const c1ViewText = dayData.c1.toLowerCase().includes('fijo') ? 'Fijo' : dayData.c1;
            const c2ViewText = dayData.c2.toLowerCase().includes('fijo') ? 'Fijo' : dayData.c2;

            grid.innerHTML += `
                <div class="grid-time">${hour}</div>
                <div class="slot ${getStatusClass(dayData.c1)}">${c1ViewText}</div>
                <div class="slot ${getStatusClass(dayData.c2)}">${c2ViewText}</div>
            `;
        });
        slotsContainer.appendChild(grid);
    }

    loadData();
});